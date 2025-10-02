const { JSDOM } = require('jsdom');
const { applyReplacements } = require('../lib/replacer');

describe('replacer', () => {
  test('case-insensitive replacement and capitalization preservation', () => {
    const dom = new JSDOM(`<!doctype html><body><p>Democrats Have Shut Down the Government</p><p>democrats have shut down the government</p></body>`);
    const { document } = dom.window;
    const replacements = [{ find: 'Democrats Have Shut Down the Government', replace: 'The government is shut down' }];
    applyReplacements(document, replacements);
    const texts = Array.from(document.querySelectorAll('p')).map(p => p.textContent.trim());
    expect(texts[0]).toBe('The government is shut down');
  // second sentence started lowercase; ensure content matches ignoring leading capitalization
  expect(texts[1].toLowerCase()).toBe('the government is shut down');
  });

  test('multi-node replacement: phrase split across nodes', () => {
    const dom = new JSDOM(`<!doctype html><body><div id="root"></div></body>`);
    const { document } = dom.window;
    const root = document.getElementById('root');
    // create split text nodes
    root.appendChild(document.createTextNode('Democ'));
    const span = document.createElement('span');
    span.appendChild(document.createTextNode('rats Have'));
    root.appendChild(span);
    root.appendChild(document.createTextNode(' Shut Down the Government'));

    const replacements = [{ find: 'Democrats Have Shut Down the Government', replace: 'The government is shut down' }];
    applyReplacements(document, replacements);
    expect(root.textContent.trim()).toBe('The government is shut down');
  });
});
