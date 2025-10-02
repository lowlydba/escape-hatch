const { JSDOM } = require('jsdom');

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFlexiblePattern(find) {
  let s = escapeRegex(find);
  s = s.replace(/\s+/g, '\\s+');
  s = s.replace(/-/g, '[-\\u2010-\\u2015\\u2212\\u2012\\u2013\\u2014\\u2011\\-]');
  return s;
}

function getRegexForFind(find) {
  const pattern = buildFlexiblePattern(find || '');
  return new RegExp(pattern, 'gi');
}

// Apply replacements within a document-like root (JSDOM document.body)
function applyReplacements(document, replacements) {
  // TreeWalker needs NodeFilter from the document's window
  const NF = (document.defaultView && document.defaultView.NodeFilter) || global.NodeFilter;
  const walker = document.createTreeWalker(document.body, NF.SHOW_TEXT, null, false);
  const nodes = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (!n.nodeValue || !n.nodeValue.trim()) continue;
    nodes.push(n);
  }

  // Perform replacement for each entry using a combined-text approach so matches
  // that span multiple adjacent text nodes are handled (using Range replacements).
  for (const { find, replace } of replacements) {
    if (!find) continue;
    const re = getRegexForFind(find);
    let madeChange = true;
    while (madeChange) {
      madeChange = false;
      if (!nodes.length) break;
      const texts = nodes.map(n => n.nodeValue);
      const prefix = [];
      let acc = 0;
      for (let i = 0; i < texts.length; i++) { prefix.push(acc); acc += texts[i].length; }
      const combined = texts.join('');
      re.lastIndex = 0;
      const m = re.exec(combined);
      if (m && typeof m.index === 'number') {
        const startIndex = m.index;
        const endIndex = m.index + m[0].length;
        // find start/end node indices
        let startNodeIndex = 0;
        for (let i = 0; i < prefix.length; i++) {
          if (startIndex >= prefix[i] && startIndex < (prefix[i] + texts[i].length)) { startNodeIndex = i; break; }
        }
        let endNodeIndex = prefix.length - 1;
        for (let i = 0; i < prefix.length; i++) {
          if (endIndex > prefix[i] && endIndex <= (prefix[i] + texts[i].length)) { endNodeIndex = i; break; }
        }
        const startNode = nodes[startNodeIndex];
        const endNode = nodes[endNodeIndex];
        const startOffset = startIndex - prefix[startNodeIndex];
        const endOffset = endIndex - prefix[endNodeIndex];

        const matchedText = m[0];
        const finalReplacement = (matchedText[0] === matchedText[0].toUpperCase()) ? (replace.charAt(0).toUpperCase() + replace.slice(1)) : replace;

        const range = document.createRange();
        try {
          range.setStart(startNode, startOffset);
          range.setEnd(endNode, endOffset);
          range.deleteContents();
          range.insertNode(document.createTextNode(finalReplacement));
          madeChange = true;
          // Update nodes list: rebuild text nodes under body
          const newNodes = [];
          const walker2 = document.createTreeWalker(document.body, NF.SHOW_TEXT, null, false);
          while (walker2.nextNode()) {
            const nn = walker2.currentNode;
            if (!nn.nodeValue || !nn.nodeValue.trim()) continue;
            newNodes.push(nn);
          }
          // replace nodes array for next iteration
          nodes.length = 0;
          for (const nn of newNodes) nodes.push(nn);
        } catch (e) {
          // If Range failed, bail out
          madeChange = false;
          break;
        } finally {
          range.detach && range.detach();
        }
      }
    }
  }
}

module.exports = { applyReplacements };
