const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Stats DB ─────────────────────────────────────────────────────────────────
const statsDb = new Database(path.join(__dirname, 'stats.db'));
statsDb.exec(`
  CREATE TABLE IF NOT EXISTS stats (
    event TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 0,
    first_seen TEXT,
    last_seen  TEXT
  );
  INSERT OR IGNORE INTO stats (event, count, first_seen, last_seen)
    VALUES ('page_views', 0, datetime('now'), datetime('now'));
  INSERT OR IGNORE INTO stats (event, count, first_seen, last_seen)
    VALUES ('solves', 0, datetime('now'), datetime('now'));
`);
const incrStat = statsDb.prepare(`
  UPDATE stats
  SET count = count + 1, last_seen = datetime('now')
  WHERE event = ?
`);

// Track page views on every HTML page load
app.use((req, res, next) => {
  if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html')) {
    incrStat.run('page_views');
  }
  next();
});

// ─── Letter values ────────────────────────────────────────────────────────────
const LETTER_VALUES = {
  A:1,B:4,C:4,D:2,E:1,F:4,G:3,H:3,I:1,J:10,K:5,
  L:2,M:4,N:2,O:1,P:4,Q:10,R:1,S:1,T:1,U:2,V:5,
  W:4,X:8,Y:3,Z:10
};

function lv(ch) { return LETTER_VALUES[ch.toUpperCase()] || 1; }

// ─── Scoring formula ──────────────────────────────────────────────────────────
// Sorted descending: vals[0]=highest, vals[1]=2nd highest
// word_score = 3*vals[0] + 2*vals[1] + vals[2] + vals[3] + vals[4]
// final_score = word_score * 3  (Triple Word row)
function computeWordScore(word) {
  const v = word.toUpperCase().split('').map(lv).sort((a, b) => b - a);
  return 3*v[0] + 2*v[1] + v[2] + v[3] + v[4];
}

// ─── Precompute all valid sorted letter-value patterns ─────────────────────────
// Valid WWF letter values: 1,2,3,4,5,8,10
const VALID_VALS = [1, 2, 3, 4, 5, 8, 10];

// VALID_PATTERNS[target] = Set of pattern strings e.g. "4·3·2·1·1"
const VALID_PATTERNS = new Map();
for (const b1 of VALID_VALS)
  for (const b2 of VALID_VALS.filter(v => v <= b1))
    for (const b3 of VALID_VALS.filter(v => v <= b2))
      for (const b4 of VALID_VALS.filter(v => v <= b3))
        for (const b5 of VALID_VALS.filter(v => v <= b4)) {
          const ws = 3*b1 + 2*b2 + b3 + b4 + b5;
          const target = ws * 3;
          const key = `${b1}·${b2}·${b3}·${b4}·${b5}`;
          if (!VALID_PATTERNS.has(target)) VALID_PATTERNS.set(target, new Set());
          VALID_PATTERNS.get(target).add(key);
        }

// ─── Result word priority (most common letters first) ─────────────────────────
const PRIORITY_ORDER = 'TSROIEAUNLDYHGWPMFCBVKXZQJ'.split('');
const PRIORITY = Object.fromEntries(PRIORITY_ORDER.map((c, i) => [c, i]));

function wordPriority(word) {
  return word.toUpperCase().split('').reduce((s, ch) => s + (PRIORITY[ch] ?? 99), 0);
}

// ─── Letter pattern of a word (sorted desc, dot-joined) ───────────────────────
function letterPattern(word) {
  return word.toUpperCase().split('').map(lv).sort((a, b) => b - a).join('·');
}

// ─── Which positions are the top-3 highest-value letters ──────────────────────
// Tiebreaker: reverse alpha (Z beats A), then leftmost position wins
function top3Positions(word) {
  const w = word.toUpperCase();
  const ranked = w.split('').map((ch, i) => ({
    i, v: lv(ch), a: ch.charCodeAt(0) - 65
  }));
  ranked.sort((a, b) => {
    if (b.v !== a.v) return b.v - a.v;
    if (b.a !== a.a) return b.a - a.a;
    return a.i - b.i;
  });
  return new Set(ranked.slice(0, 3).map(r => r.i));
}

// Which positions get the TL (×3) and DL (×2) bonuses for display purposes
function bonusPositions(word) {
  const w = word.toUpperCase();
  const ranked = w.split('').map((ch, i) => ({
    i, v: lv(ch), a: ch.charCodeAt(0) - 65
  }));
  ranked.sort((a, b) => {
    if (b.v !== a.v) return b.v - a.v;
    if (b.a !== a.a) return b.a - a.a;
    return a.i - b.i;
  });
  return { tl: ranked[0].i, dl: ranked[1].i, t3: ranked[2].i };
}

// ─── Word cache ───────────────────────────────────────────────────────────────
let _words = null;
// Answers observed in Guess Word but missing from the seeded dictionaries.
const observedAnswers = new Set(['VIRGO', 'POOPY']);
const widerWords = require('./expanded.json');
const validWord = word => typeof word === 'string' && /^[A-Z]{5}$/.test(word);
function allWords() {
  if (!_words) {
    const db = new Database(path.join(__dirname, 'words.db'), { readonly: true });
    _words = db.prepare('SELECT word FROM words').all().map(r => r.word.toUpperCase());
    db.close();
    _words = [...new Set([..._words, ...observedAnswers])];
    console.log(`Loaded ${_words.length} words into memory`);
  }
  return _words;
}

// ─── Smart starter suggestions ────────────────────────────────────────────────
function computeStarters(candidates) {
  if (candidates.length === 0) return [];

  // Positional letter frequency across all candidates
  const freq = [{},{},{},{},{}];
  for (const word of candidates)
    for (let i = 0; i < 5; i++)
      freq[i][word[i]] = (freq[i][word[i]] || 0) + 1;

  // Score each candidate by how often its letters appear at those positions
  const scored = candidates.map(word => {
    let score = 0;
    for (let i = 0; i < 5; i++) score += freq[i][word[i]] || 0;
    return { word, score };
  });
  scored.sort((a, b) => b.score - a.score || wordPriority(a.word) - wordPriority(b.word));

  // Return top 6, de-duplicated by pattern
  const seen = new Set();
  const starters = [];
  for (const { word } of scored) {
    const pat = letterPattern(word);
    if (!seen.has(pat)) { seen.add(pat); starters.push(word); }
    if (starters.length >= 6) break;
  }
  return starters;
}

// ─── /api/solve ───────────────────────────────────────────────────────────────
app.use(express.json({ limit: '4mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Digital Asset Links — required for TWA / Google Play verification
app.get('/.well-known/assetlinks.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.sendFile(path.join(__dirname, 'public', '.well-known', 'assetlinks.json'));
});

app.get('/api/word', (req, res) => {
  const word = req.query.word;
  if (!validWord(word)) return res.status(400).json({error: 'Enter five letters.'});
  res.json({known: allWords().includes(word), score: computeWordScore(word) * 3,
    hidden: hiddenEnding(word) && !observedAnswers.has(word)});
});

function hiddenEnding(word) {
  return word.endsWith('S') && !/(SS|US|IS|OS)$/.test(word)
    && word !== 'ATLAS' && word !== 'TAPAS';
}

// Keep the original GET API. Personal additions only affect the current request.
app.post('/api/solve', solve);
app.get('/api/solve', solve);
function solve(req, res) {
  const extras = req.method === 'POST' ? req.body?.words : [];
  if (!Array.isArray(extras) || extras.length > 500 || !extras.every(validWord))
    return res.status(400).json({error: 'Use up to 500 five-letter words.'});
  const personal = new Set(extras);
  const {
    score,
    tlPositions = '',
    mustInclude = '',
    mustExclude = '',
    blocked = '',
    excludeS = '',
    pos0, pos1, pos2, pos3, pos4,
    notPos0 = '', notPos1 = '', notPos2 = '', notPos3 = '', notPos4 = ''
  } = req.query;

  const targetScore = parseInt(score);

  if (!targetScore || targetScore % 3 !== 0 || targetScore < 24) {
    return res.json({ error: 'Score must be a positive multiple of 3 (minimum 24)' });
  }

  const baseScore = targetScore / 3;

  // Bonus position set — top-K letters must collectively land in these K positions
  // tlPositions = comma-separated 0-indexed positions, e.g. "1,2,3"
  const tlPosSet = tlPositions
    ? new Set(tlPositions.split(',').map(Number).filter(n => n >= 0 && n <= 4))
    : new Set();

  // Letter filters
  // Each occurrence in mustInclude requires a separate copy in the answer.
  const minimum = new Map();
  for (const ch of mustInclude.toUpperCase())
    minimum.set(ch, (minimum.get(ch) || 0) + 1);
  const requiredCounts = [...minimum];
  const blockedSet = new Set([
    ...blocked.toUpperCase().split(''),
    ...mustExclude.toUpperCase().split('')
  ].filter(Boolean));
  const filterS = excludeS === '1' || excludeS === 'true';

  // Exact position filters (pos0–pos4) — from green tiles
  const posFilters = [pos0, pos1, pos2, pos3, pos4].map(p => p ? p.toUpperCase() : null);

  // Not-at-position filters — letters that must NOT appear at each position (yellow tiles)
  const notPosFilters = [notPos0, notPos1, notPos2, notPos3, notPos4]
    .map(p => p ? p.toUpperCase().split('') : []);

  const words = personal.size ? new Set([...allWords(), ...personal]) : allWords();
  function matches(word) {
    // ① Score check (fastest: arithmetic only)
    if (computeWordScore(word) !== baseScore) return false;

    // Keep confirmed answers even if the S-ending heuristic would hide them.
    if (filterS && hiddenEnding(word) && !personal.has(word) && !observedAnswers.has(word)) return false;

    // ② Bonus position set — top-K letters must ALL be at the K marked positions
    if (tlPosSet.size > 0) {
      const ranked = word.split('').map((ch, i) => ({ i, v: lv(ch), a: ch.charCodeAt(0) - 65 }));
      ranked.sort((a, b) => b.v !== a.v ? b.v - a.v : b.a !== a.a ? b.a - a.a : a.i - b.i);
      const topK = ranked.slice(0, tlPosSet.size);
      if (!topK.every(r => tlPosSet.has(r.i))) return false;
    }

    // ③ Exact position filters (green tiles)
    let posOk = true;
    for (let i = 0; i < 5; i++)
      if (posFilters[i] && word[i] !== posFilters[i]) { posOk = false; break; }
    if (!posOk) return false;

    // ④ Not-at-position (yellow tiles — letter present but not at this spot)
    let notPosOk = true;
    for (let i = 0; i < 5; i++)
      if (notPosFilters[i].length && notPosFilters[i].includes(word[i])) { notPosOk = false; break; }
    if (!notPosOk) return false;

    // ⑤ Minimum copies from green and yellow tiles in a single guess.
    if (requiredCounts.some(([ch, n]) =>
      n === 1 ? !word.includes(ch) : word.split(ch).length - 1 < n
    )) return false;

    // ⑥ Blocked / must-exclude (grey tiles — letter not in word at all)
    if ([...word].some(ch => blockedSet.has(ch))) return false;

    return true;
  }

  const matched = Array.from(words).filter(matches);
  // Extra candidates never influence regular counts, rankings or smart starters.
  let extra;
  if (req.query.expand === '1') {
    const regular = new Set(words);
    extra = widerWords.filter(w => !regular.has(w) && matches(w));
    extra.sort((a, b) => wordPriority(a) - wordPriority(b));
  }

  incrStat.run('solves');
  matched.sort((a, b) => wordPriority(a) - wordPriority(b));

  // Group by sorted letter-value pattern
  const groupMap = new Map();
  for (const word of matched) {
    const pat = letterPattern(word);
    if (!groupMap.has(pat)) groupMap.set(pat, []);
    groupMap.get(pat).push({ word, bonus: bonusPositions(word) });
  }

  const groups = Array.from(groupMap.entries())
    .map(([pattern, words]) => ({ pattern, words }))
    .sort((a, b) => b.words.length - a.words.length);

  const starters = computeStarters(matched);

  res.json({ total: matched.length, groups, starters, extra });
}

// ─── /api/stats — usage counters ─────────────────────────────────────────────
app.get('/api/stats', (req, res) => {
  const rows = statsDb.prepare('SELECT event, count, first_seen, last_seen FROM stats').all();
  const out = {};
  for (const r of rows) out[r.event] = { count: r.count, first_seen: r.first_seen, last_seen: r.last_seen };
  res.json(out);
});

// ─── /api/patterns — list valid breakdowns for a score ────────────────────────
app.get('/api/patterns', (req, res) => {
  const target = parseInt(req.query.score);
  const patterns = VALID_PATTERNS.get(target);
  res.json({ patterns: patterns ? [...patterns].sort() : [] });
});

app.listen(PORT, () => {
  console.log(`Grok Guess Word — http://localhost:${PORT}`);
  allWords(); // preload word cache on startup
});
