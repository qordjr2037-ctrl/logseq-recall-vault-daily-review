'use strict';
const assert = require('assert');
const blocks = [
  { uuid: '11111111-1111-1111-1111-111111111111', content: 'Reading notes: ^^Attention is the scarcest resource a knowledge worker has.^^ and more', page: { 'original-name': 'Deep Work' } },
  { uuid: '22222222-2222-2222-2222-222222222222', content: 'id:: abc\nAlso ==spaced review beats rereading every time== here', page: { 'original-name': 'Learning' } },
  { uuid: '33333333-3333-3333-3333-333333333333', content: '> Write it down, or it did not happen at all.', page: { 'original-name': 'highlights/Kindle' } },
  { uuid: '44444444-4444-4444-4444-444444444444', content: 'short ^^tiny^^', page: { 'original-name': 'Misc' } }
];
let settings = {};
let shown = 0;
global.logseq = {
  get settings() { return settings; },
  updateSettings: async (s) => { settings = Object.assign({}, settings, s); },
  DB: {
    datascriptQuery: async (q) => {
      if (q.indexOf(':block/content') < 0) return [];
      if (q.indexOf('starts-with?') >= 0) return blocks.filter((b) => b.page['original-name'].toLowerCase().startsWith('highlights')).map((b) => [b]);
      const needle = /includes\? \?c "([^"]+)"/.exec(q)[1];
      return blocks.filter((b) => b.content.indexOf(needle) >= 0).map((b) => [b]);
    }
  },
  useSettingsSchema: () => {}, setMainUIInlineStyle: () => {}, provideModel: () => {},
  App: { registerUIItem: () => {}, registerCommandPalette: () => {}, pushState: async () => {} },
  Editor: { scrollToBlockInPage: async () => {} },
  showMainUI: () => { shown++; }, hideMainUI: () => {}, isMainUIVisible: false
};
const rv = require('./index.js');
(async () => {
  await rv.main();
  await rv.scan();
  const texts = rv.state.live.map((c) => c.text).sort();
  assert.deepStrictEqual(texts, ['Attention is the scarcest resource a knowledge worker has.', 'Write it down, or it did not happen at all.', 'spaced review beats rereading every time']);
  assert.strictEqual(rv.dueCards().length, 0);
  const now = Date.now();
  for (const id of Object.keys(rv.state.cards)) rv.state.cards[id].due = now - 1000;
  assert.strictEqual(rv.dueCards().length, 3);
  rv.render();
  assert.ok(rv.state.html.indexOf('3 due today') >= 0);
  const first = rv.state.current.id;
  await rv.onAct('good');
  assert.strictEqual(rv.state.cards[first].interval, 1);
  const second = rv.state.current.id;
  await rv.onAct('again');
  assert.strictEqual(rv.state.cards[second].interval, 1);
  await rv.onAct('skip');
  assert.strictEqual(rv.dueCards().length, 0);
  assert.ok(JSON.parse(settings.rvCards)[first].reps === 1);
  const c = { due: 0, interval: 1, ease: 2.5, reps: 0 };
  rv.grade(c, true, 0); rv.grade(c, true, 0); rv.grade(c, true, 0);
  assert.deepStrictEqual([c.reps, c.interval], [3, 8]);
  console.log('ok', texts.length, 'cards');
})().catch((e) => { console.error(e); process.exit(1); });
