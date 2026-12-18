'use strict';

const DAY = 86400000;

function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

function cleanText(t) {
  return String(t)
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\(\(([0-9a-f-]{36})\)\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripProps(text) {
  return String(text)
    .split('\n')
    .filter((l) => !/^\s*[A-Za-z0-9_.-]+::(\s|$)/.test(l))
    .join('\n');
}

function extractHighlights(text, opts) {
  const out = [];
  const seen = new Set();
  const push = (t) => {
    const clean = cleanText(t);
    if (clean.length < opts.minLength || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };
  const body = stripProps(text);
  if (opts.marks) {
    for (const re of [/\^\^([^\^\n][^\n]*?)\^\^/g, /==([^=\n][^\n]*?)==/g]) {
      let m;
      while ((m = re.exec(body)) !== null) push(m[1]);
    }
  }
  if (opts.whole) {
    const quoted = /#\+BEGIN_QUOTE\n([\s\S]*?)\n#\+END_QUOTE/i.exec(body);
    let t = quoted ? quoted[1] : body;
    t = t.split('\n').map((l) => l.replace(/^>\s?/, '')).join(' ');
    if (!/^\s*#/.test(body) && !/^\s*\[!/.test(t)) push(t);
  }
  return out;
}

function grade(card, good, now) {
  if (good) {
    card.reps += 1;
    card.interval = card.reps === 1 ? 1 : card.reps === 2 ? 3 : Math.round(card.interval * card.ease);
    card.ease = Math.min(3, card.ease + 0.05);
  } else {
    card.reps = 0;
    card.interval = 1;
    card.ease = Math.max(1.3, card.ease - 0.2);
  }
  card.due = now + card.interval * DAY;
  return card;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function edn(s) {
  return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

const state = { cards: {}, live: [], count: 0, current: null, html: '' };

function conf() {
  const s = (typeof logseq !== 'undefined' && logseq.settings) || {};
  return {
    limit: Number(s.rvDailyLimit) || 20,
    marks: s.rvMarks !== false,
    prefix: String(s.rvQuotePrefix == null ? 'highlights' : s.rvQuotePrefix).trim().toLowerCase(),
    minLength: s.rvMinLength == null ? 12 : Number(s.rvMinLength) || 0
  };
}

function loadCards() {
  try {
    state.cards = JSON.parse((logseq.settings && logseq.settings.rvCards) || '{}') || {};
  } catch (e) {
    state.cards = {};
  }
}

async function saveCards() {
  await logseq.updateSettings({ rvCards: JSON.stringify(state.cards) });
}

function field(b, names) {
  for (const n of names) if (b && b[n] != null) return b[n];
  return null;
}

function norm(r) {
  const b = Array.isArray(r) ? r[0] : r;
  const page = field(b, ['page', 'block/page']) || {};
  return {
    uuid: (function (u) { return u && typeof u === 'object' ? String(u.$uuid$ || u.uuid || '') : String(u || ''); })(field(b, ['uuid', 'block/uuid'])),
    text: String(field(b, ['content', 'block/content', 'title', 'block/title']) || ''),
    page: String(field(page, ['originalName', 'original-name', 'block/original-name', 'title', 'block/title', 'name', 'block/name']) || '')
  };
}

async function query(where) {
  const forms = [
    ['content', 'original-name'],
    ['title', 'title']
  ];
  for (const [f, p] of forms) {
    const q = '[:find (pull ?b [:block/uuid :block/' + f + ' {:block/page [:block/name :block/' + p + ']}]) :where [?b :block/' + f + ' ?c] ' + where + ']';
    try {
      const res = await logseq.DB.datascriptQuery(q);
      if (Array.isArray(res) && res.length) return res.map(norm);
    } catch (e) {}
  }
  return [];
}

async function scan() {
  const now = Date.now();
  const c = conf();
  const blocks = [];
  if (c.marks) {
    for (const needle of ['^^', '==']) {
      for (const b of await query('[(clojure.string/includes? ?c ' + edn(needle) + ')]')) blocks.push([b, false]);
    }
  }
  if (c.prefix) {
    for (const b of await query('[?b :block/page ?p] [?p :block/name ?n] [(clojure.string/starts-with? ?n ' + edn(c.prefix) + ')]')) blocks.push([b, true]);
  }
  const live = [];
  const ids = new Set();
  for (const [b, whole] of blocks) {
    const found = extractHighlights(b.text, { marks: c.marks, whole, minLength: c.minLength });
    for (const t of found) {
      const id = hash(t);
      if (ids.has(id)) continue;
      ids.add(id);
      if (!state.cards[id]) state.cards[id] = { due: now + DAY, interval: 1, ease: 2.5, reps: 0 };
      live.push({ id, text: t, uuid: b.uuid, page: b.page || 'Untitled' });
    }
  }
  state.live = live;
  state.count = live.length;
  await saveCards();
}

function dueCards() {
  const now = Date.now();
  const today = new Date().toDateString();
  const doneToday = Object.values(state.cards).filter((c) => c.last && new Date(c.last).toDateString() === today).length;
  const left = Math.max(0, conf().limit - doneToday);
  return state.live
    .filter((c) => state.cards[c.id] && state.cards[c.id].due <= now)
    .sort((a, b) => state.cards[a.id].due - state.cards[b.id].due)
    .slice(0, left);
}

function render() {
  const due = dueCards();
  state.current = due[0] || null;
  let html = '<div class="rv-back" data-act="close"></div><div class="rv"><div class="rv-head"><span>' + due.length + ' due today</span><span class="rv-muted">' + state.count + ' highlights</span><button class="rv-x" data-act="close" title="Close">&times;</button></div>';
  if (!state.current) {
    html += '<p class="rv-muted">Nothing due. New highlights come up the day after they are found, then after 1, 3, 8 days and so on.</p>';
    html += '<button data-act="rescan">Rescan graph</button>';
  } else {
    html += '<div class="rv-card"><blockquote>' + esc(state.current.text) + '</blockquote>';
    html += '<a href="#" class="rv-source" data-act="open">' + esc(state.current.page) + '</a></div>';
    html += '<div class="rv-buttons"><button class="rv-cta" data-act="good">Got it</button><button data-act="again">Again</button><button data-act="skip">Skip today</button></div>';
  }
  html += '</div>';
  state.html = html;
  if (typeof document !== 'undefined') {
    const app = document.getElementById('app');
    if (app) app.innerHTML = html;
  }
}

async function answer(kind) {
  const c = state.current;
  if (!c || !state.cards[c.id]) return;
  const card = state.cards[c.id];
  const now = Date.now();
  if (kind === 'skip') {
    card.due = now + DAY;
  } else {
    grade(card, kind === 'good', now);
    card.last = now;
  }
  await saveCards();
}

async function onAct(act) {
  if (act === 'good' || act === 'again' || act === 'skip') {
    await answer(act);
  } else if (act === 'open') {
    const c = state.current;
    if (c) {
      logseq.hideMainUI();
      if (c.uuid) await logseq.Editor.scrollToBlockInPage(c.page, c.uuid);
      else await logseq.App.pushState('page', { name: c.page });
    }
    return;
  } else if (act === 'close') {
    logseq.hideMainUI();
    return;
  } else if (act === 'rescan') {
    await scan();
  }
  render();
}

async function open() {
  await scan();
  render();
  logseq.showMainUI();
}

async function toggle() {
  if (logseq.isMainUIVisible) {
    logseq.hideMainUI();
    return;
  }
  await open();
}

const ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>';

async function main() {
  logseq.useSettingsSchema([
    { key: 'rvDailyLimit', type: 'number', default: 20, title: 'Cards per day', description: 'How many cards to review per day.' },
    { key: 'rvMarks', type: 'boolean', default: true, title: 'Use highlighted text', description: 'Every ^^highlighted^^ or ==marked== passage in any block becomes a card.' },
    { key: 'rvQuotePrefix', type: 'string', default: 'highlights', title: 'Highlight pages', description: 'Every block on pages whose name starts with this text (for example highlights/Deep Work) also becomes a card. Good for Kindle or read-later imports. Leave empty to skip.' },
    { key: 'rvMinLength', type: 'number', default: 12, title: 'Shortest highlight', description: 'Highlights shorter than this many characters are ignored.' }
  ]);
  loadCards();
  logseq.setMainUIInlineStyle({ zIndex: 11 });
  logseq.provideModel({ rvToggle: toggle });
  logseq.App.registerUIItem('toolbar', { key: 'recall-vault-review', template: '<a class="button" data-on-click="rvToggle" title="Daily review (Recall Vault)">' + ICON + '</a>' });
  logseq.App.registerCommandPalette({ key: 'recall-vault-open', label: 'Recall Vault: Open daily review' }, open);
  logseq.App.registerCommandPalette({ key: 'recall-vault-rescan', label: 'Recall Vault: Rescan graph for highlights' }, async () => { await scan(); render(); });
  if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
      const el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!el) return;
      e.preventDefault();
      onAct(el.getAttribute('data-act'));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') logseq.hideMainUI();
    });
  }
}

if (typeof logseq !== 'undefined' && typeof module === 'undefined') logseq.ready(main).catch(console.error);
if (typeof module !== 'undefined') module.exports = { main, state, extractHighlights, grade, scan, dueCards, onAct, render };
