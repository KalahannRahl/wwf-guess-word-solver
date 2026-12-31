'use strict';

// Explicit exceptions protect real words without accepting every -ES or -AS plural.
// The wider suffix rules and the original ATLAS / TAPAS exceptions are preserved.
const keepS = new Set([
  'ATLAS', 'TAPAS', 'ALIAS', 'APRES', 'ARRAS', 'AVENS', 'AVGAS', 'BANNS',
  'BLUES', 'CAMAS', 'CORPS', 'DEGAS', 'FECES', 'FRONS', 'GLANS', 'JEANS',
  'MATHS', 'MEANS', 'PANTS', 'PSOAS', 'TONGS', 'TRANS', 'YIKES', 'YONKS', 'YOURS'
]);

function hiddenEnding(word) {
  return word.endsWith('S') && !/(SS|US|IS|OS)$/.test(word) && !keepS.has(word);
}

// Use familiar, distinct-letter guesses for optional tests outside the answer list.
// Only words in the installed dictionary are eligible. These never enter the answers.
const testWords = `
ABOUT ABOVE ABUSE ACORN ACTOR ACUTE ADOPT AFTER AGENT AGILE ALIEN ALIVE ALONE ALTER AMONG ANGEL
ANGER ANGLE ARISE ARMOR ASIDE AUDIO AVOID BADGE BASIC BEACH BEARD BEAST BEGIN BELOW BENCH BIRTH
BLACK BLAME BLANK BLAST BLEND BLIND BLOCK BLOOM BOARD BOUND BRAIN BRAND BRAVE BREAD BREAK BRICK
BRIDE BRING BROKE BROWN BRUSH BUILD BUILT CABIN CABLE CAMEL CANDY CARVE CAUSE CHAIN CHAIR CHART
CHASE CHEAP CHEST CHIEF CHILD CHIME CHOIR CHORD CHOSE CLAIM CLASS CLEAN CLEAR CLERK CLIMB CLOSE
CLOUD COAST COULD COUNT COURT COVER CRAFT CRANE CRASH CRATE CREAM CRIED CRIME CRISP CROWD CROWN
DAILY DANCE DEALT DEATH DELTA DEPTH DIRTY DOUBT DOZEN DRAFT DREAM DRINK DRIVE DROVE DUSTY EARLY
EARTH EIGHT EMPTY ENJOY ENTER EQUAL EVENT EVERY EXACT EXTRA FAINT FAITH FALSE FAULT FIELD FIGHT
FINAL FIRST FLAME FLASH FLESH FLOAT FLOUR FOCUS FORCE FOUND FRAME FRESH FRONT FRUIT GHOST GIANT
GIVEN GLARE GLOVE GOING GRACE GRADE GRAIN GRAND GRAPE GRAVE GREAT GREEN GROUP GROWN GUARD GUIDE
HEART HEAVY HONEY HORSE HOTEL HOUSE HUMAN IDEAL IMAGE INDEX INPUT IRATE JOINT KNIFE LARGE
LATER LAUGH LEARN LEAST LIGHT LIVER LOCAL LOGIC LUNCH LUNAR MAGIC MAJOR MAKER MARCH MATCH MAYBE
METAL MIGHT MODEL MONEY MONTH MOUSE MOUTH MOVIE MUSIC NIGHT NOISE NORTH NOVEL NURSE OCEAN OFTEN
OTHER OUNCE OWNER PAINT PANEL PAPER PARTY PAUSE PEACH PEARL PHASE PHONE PIANO PLACE PLAIN PLANE
PLANT PLATE POINT POWER PRICE PRIDE PRIME PRINT PROUD PROVE QUICK QUIET QUITE RADIO RAISE RANGE
RATIO REACH REACT READY RIGHT ROAST ROUND ROUTE ROYAL SCALE SCARE SCORE SCOUT SHADE SHAPE
SHARE SHARP SHELF SHINE SHIRT SHOCK SHORT SHOUT SIGHT SINCE SKATE SLATE SLEEP SLICE SLIDE SLOPE
SMALL SMART SMILE SMOKE SOLAR SOLID SOLVE SOUND SOUTH SPACE SPADE SPARE SPEAK SPEND SPENT SPIRE
SPORT STAGE STAIR STAND STARE STEAL STICK STOCK STONE STORE STORM STORY STUDY STYLE SUGAR TABLE
TAKEN TEACH THEIR THERE THESE THICK THING THINK THIRD THOSE THREE THROW TIGER TIRED TODAY TRAIN
TRACE TRADE TRAIL TRIAL TRIED TRUCK TRULY TWICE UNDER UNION UNTIL VALUE VIDEO VISIT VOICE WATCH
WATER WHEEL WHERE WHITE WHOLE WOMAN WORLD WORST WOULD WRITE WRONG YOUNG ZEBRA
`.trim().split(/\s+/).filter(w => new Set(w).size === 5);

const places = [1, 3, 9, 27, 81];
// One base-three digit per tile. Green consumes a copy before yellow.
function feedback(guess, answer) {
  let green = 0, code = 0;
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) {
      green |= 1 << i;
      code += 2 * places[i];
    }
  }
  let used = green;
  for (let i = 0; i < 5; i++) {
    if (green & (1 << i)) continue;
    for (let j = 0; j < 5; j++) {
      if (!(used & (1 << j)) && guess[i] === answer[j]) {
        used |= 1 << j;
        code += places[i];
        break;
      }
    }
  }
  return code;
}

// The solver treats mixed plain/coloured copies as a minimum, with no upper cap.
// Count the other feedback groups it would also retain for those ambiguous rows.
function compatiblePatterns(code, positions) {
  let options = [code];
  for (const slots of positions) {
    const digit = i => Math.floor(code / places[i]) % 3;
    const hits = slots.filter(i => digit(i) !== 0).length;
    if (!hits || hits === slots.length) continue;
    // A yellow can turn plain if a previously plain copy is green instead.
    // The green slots stay fixed, and yellow slots may never become green.
    const deltas = [];
    function visit(k, count, delta) {
      if (k === slots.length) {
        if (count >= hits) deltas.push(delta);
        return;
      }
      const i = slots[k], d = digit(i);
      const allowed = d === 2 ? [2] : d === 1 ? [0, 1] : [0, 1, 2];
      for (const x of allowed)
        visit(k + 1, count + Number(x !== 0), delta + (x - d) * places[i]);
    }
    visit(0, 0, 0);
    options = options.flatMap(base => deltas.map(delta => base + delta));
  }
  return options;
}

function rate(guess, candidates, hiddenS = [], counts = new Uint16Array(243)) {
  counts.fill(0);
  for (const word of candidates) counts[feedback(guess, word)]++;
  // Green in the final slot can bring hidden S words back into the results.
  // Count those as possible survivors, never as targets for this prediction.
  const survivors = guess.endsWith('S') && hiddenS.length ? counts.slice() : counts;
  if (survivors !== counts) {
    for (const word of hiddenS) survivors[feedback(guess, word)]++;
  }
  const groups = new Map();
  for (let i = 0; i < 5; i++) {
    if (!groups.has(guess[i])) groups.set(guess[i], []);
    groups.get(guess[i]).push(i);
  }
  const repeated = [...groups.values()].filter(g => g.length > 1);
  let total = 0, worst = 0;
  for (let code = 0; code < counts.length; code++) {
    if (!counts[code]) continue;
    const eligible = code >= 2 * places[4] ? survivors : counts;
    let kept = eligible[code];
    if (repeated.length) {
      for (const other of compatiblePatterns(code, repeated))
        if (other !== code) kept += eligible[other];
    }
    total += counts[code] * kept;
    worst = Math.max(worst, kept);
  }
  return {word: guess, total, worst};
}

// Assume each remaining answer is equally likely. Smaller groups mean more
// possibilities eliminated. The existing result order breaks remaining ties.
function recommend(candidates, dictionary, played = [], hiddenS = []) {
  const n = candidates.length;
  if (!n) return {starters: []};
  if (n === 1) return {starters: candidates.slice()};
  const counts = new Uint16Array(243);
  const compare = (a, b) => a.total - b.total || a.worst - b.worst;
  const ranked = candidates.map(w => rate(w, candidates, hiddenS, counts)).sort(compare);
  const best = ranked[0];
  const result = {
    starters: ranked.slice(0, 3).map(r => r.word),
    averageLeft: best.total / n
  };
  if (n <= 2 || best.total === n) return result;
  const taken = new Set([...candidates, ...played]);
  let test;
  for (const word of testWords) {
    if (taken.has(word) || !dictionary.has(word)) continue;
    const score = rate(word, candidates, hiddenS, counts);
    if (!test || compare(score, test) < 0) test = score;
    if (test.total === n) break;
  }
  // Spending a turn on a non-answer should buy a real improvement.
  if (test && (test.total === n || best.total - test.total >= n))
    result.letterTest = {word: test.word, averageLeft: test.total / n};
  return result;
}

module.exports = {hiddenEnding, feedback, rate, recommend};
