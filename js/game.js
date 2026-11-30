/* SMART QUIZ DUEL – game logic */
(() => {
'use strict';

/* ---------- constants ---------- */
const CATEGORIES = {
  general: ['General Knowledge', '🧠'], design: ['Graphic Design (DKV)', '🎨'],
  technology: ['Technology', '💻'], science: ['Science', '🔬'],
  history: ['History', '🏛️'], geography: ['Geography', '🌍'],
  sports: ['Sports', '🏆'], entertainment: ['Entertainment', '🎬']
};
const DIFFICULTIES = {
  easy: ['Easy', 'Warm-up round. Everyday facts most players know.', 1],
  medium: ['Medium', 'Solid knowledge needed. Terms, places and people.', 2],
  hard: ['Hard', 'Expert level. Dates, details and tricky choices.', 3]
};
const AVATARS = ['🦊', '🐼', '🦁', '🐸', '🤖', '👾', '🦄', '🐯'];
const COLORS = [['#2563EB', 'Electric blue'], ['#8B5CF6', 'Neon purple'], ['#EC4899', 'Hot pink'], ['#F97316', 'Orange'], ['#14B8A6', 'Teal'], ['#EAB308', 'Gold']];
const LETTERS = ['A', 'B', 'C', 'D'];
const POINTS = 100, MAX_BONUS = 50, REVEAL_MS = 3800, INTRO_SECONDS = 3;
const KEY_SETTINGS = 'sqd.settings.v1', KEY_HISTORY = 'sqd.history.v1', KEY_SETUP = 'sqd.setup.v1';

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const store = {
  get(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch (e) { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage may be blocked */ } }
};
function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const reducedMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function avatarNode(player, extra = '') {
  const n = el('div', 'avatar ' + extra, player.avatar);
  n.style.setProperty('--pc', player.color);
  return n;
}

/* ---------- saved data ---------- */
const savedSettings = store.get(KEY_SETTINGS, {});
const settings = {
  sound: savedSettings.sound !== false,
  volume: Number.isFinite(savedSettings.volume) ? savedSettings.volume : 70,
  timer: [10, 15, 20, 30].includes(savedSettings.timer) ? savedSettings.timer : 15,
  length: [10, 16].includes(savedSettings.length) ? savedSettings.length : 16
};
const savedSetup = store.get(KEY_SETUP, {});
const setup = {
  players: [0, 1].map(i => {
    const p = (savedSetup.players || [])[i] || {};
    return {
      name: typeof p.name === 'string' ? p.name.slice(0, 14) : '',
      avatar: AVATARS.includes(p.avatar) ? p.avatar : AVATARS[i],
      color: COLORS.some(c => c[0] === p.color) ? p.color : COLORS[i][0]
    };
  }),
  category: CATEGORIES[savedSetup.category] ? savedSetup.category : 'general',
  difficulty: DIFFICULTIES[savedSetup.difficulty] ? savedSetup.difficulty : 'easy'
};
const history = () => { const h = store.get(KEY_HISTORY, memoryHistory); return Array.isArray(h) ? h : []; };
let memoryHistory = [];

/* ---------- navigation ---------- */
let currentScreen = 'menu';
function show(name) {
  currentScreen = name;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
  document.body.dataset.screen = name;
  window.scrollTo(0, 0);
  if (name !== 'result') { Confetti.stop(); clearResultTimers(); }
  if (name === 'players') renderRegister();
  if (name === 'category') renderCategories();
  if (name === 'difficulty') renderDifficulties();
  if (name === 'board') renderBoard();
  if (name === 'settings') renderSettings();
}

/* ---------- setup screens ---------- */
function renderRegister() {
  const box = $('register');
  box.textContent = '';
  $('playerError').textContent = '';
  setup.players.forEach((p, i) => {
    const card = el('fieldset', 'reg-card');
    card.style.setProperty('--pc', p.color);
    card.append(el('legend', '', 'Player ' + (i + 1)));
    const preview = avatarNode(p, 'big');
    const input = el('input');
    Object.assign(input, { type: 'text', id: 'name' + i, maxLength: 14, value: p.name, placeholder: `Player ${i + 1} name` });
    input.setAttribute('aria-label', `Player ${i + 1} name`);
    input.addEventListener('input', () => { p.name = input.value; $('playerError').textContent = ''; });

    const avatars = el('div', 'picker avatars');
    AVATARS.forEach(a => {
      const b = el('button', '', a);
      b.type = 'button';
      b.setAttribute('aria-label', `Avatar ${a}`);
      b.setAttribute('aria-pressed', p.avatar === a);
      b.addEventListener('click', () => {
        p.avatar = a; preview.textContent = a;
        [...avatars.children].forEach(c => c.setAttribute('aria-pressed', c === b));
      });
      avatars.append(b);
    });
    const colors = el('div', 'picker colors');
    COLORS.forEach(([hex, label]) => {
      const b = el('button');
      b.type = 'button';
      b.style.background = hex;
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-pressed', p.color === hex);
      b.addEventListener('click', () => {
        p.color = hex;
        card.style.setProperty('--pc', hex);
        preview.style.setProperty('--pc', hex);
        [...colors.children].forEach(c => c.setAttribute('aria-pressed', c === b));
      });
      colors.append(b);
    });
    card.append(preview, input, el('p', 'label', 'Avatar'), avatars, el('p', 'label', 'Profile color'), colors);
    box.append(card);
    if (i === 0) box.append(el('div', 'versus', 'VS'));
  });
}

function submitPlayers(e) {
  e.preventDefault();
  const [a, b] = setup.players;
  a.name = a.name.trim(); b.name = b.name.trim();
  const fail = (msg, i) => { $('playerError').textContent = msg; $('name' + i).focus(); Sound.play('wrong'); };
  if (!a.name) return fail('Enter a name for Player 1.', 0);
  if (!b.name) return fail('Enter a name for Player 2.', 1);
  if (a.name.toLowerCase() === b.name.toLowerCase()) return fail('Use two different names so the scores stay clear.', 1);
  if (a.color === b.color) return fail('Pick a different profile color for each player.', 1);
  store.set(KEY_SETUP, setup);
  show('category');
}

function choiceGroup(box, entries, selected, build, onPick) {
  box.textContent = '';
  entries.forEach(([key, data]) => {
    const b = el('button', 'choice');
    b.type = 'button';
    b.dataset.key = key;
    b.setAttribute('aria-pressed', key === selected);
    build(b, data, key);
    b.addEventListener('click', () => {
      onPick(key);
      [...box.children].forEach(c => c.setAttribute('aria-pressed', c === b));
    });
    box.append(b);
  });
}
function renderCategories() {
  choiceGroup($('categories'), Object.entries(CATEGORIES), setup.category, (b, [label, icon]) => {
    b.append(el('span', 'icon', icon), el('strong', '', label));
  }, k => { setup.category = k; store.set(KEY_SETUP, setup); });
}
function renderDifficulties() {
  choiceGroup($('difficulties'), Object.entries(DIFFICULTIES), setup.difficulty, (b, [label, desc, level], key) => {
    b.classList.add(key);
    b.append(el('span', 'stars', '★'.repeat(level) + '☆'.repeat(3 - level)), el('strong', '', label), el('small', '', desc));
  }, k => { setup.difficulty = k; store.set(KEY_SETUP, setup); renderSummary(); });
  renderSummary();
}
function renderSummary() {
  const [a, b] = setup.players;
  $('matchSummary').textContent = `${a.avatar} ${a.name}  vs  ${b.name} ${b.avatar} · ${CATEGORIES[setup.category][0]} · ${DIFFICULTIES[setup.difficulty][0]} · ${settings.length} questions · ${settings.timer} s each`;
}

/* ---------- pausable scheduler (one pending step at a time) ---------- */
const Step = {
  id: null, fn: null, ms: 0, began: 0,
  set(fn, ms) { this.clear(); this.fn = fn; this.ms = ms; this.run(); },
  run() { this.began = performance.now(); this.id = setTimeout(() => { const f = this.fn; this.clear(); f(); }, this.ms); },
  hold() { if (this.id !== null) { clearTimeout(this.id); this.id = null; this.ms = Math.max(0, this.ms - (performance.now() - this.began)); } },
  resume() { if (this.fn && this.id === null) this.run(); },
  clear() { clearTimeout(this.id); this.id = null; this.fn = null; }
};

/* ---------- game ---------- */
let game = null;
let ticker = null;

function pickQuestions(category, difficulty, count) {
  return shuffle(QUESTION_BANK[category][difficulty]).slice(0, count).map(([text, correct, ...wrong]) => {
    const options = shuffle([correct, ...wrong]);
    return { text, options, answer: options.indexOf(correct) };
  });
}

function startGame() {
  stopGame();
  game = {
    category: setup.category, difficulty: setup.difficulty,
    limit: settings.timer * 1000,
    questions: pickQuestions(setup.category, setup.difficulty, settings.length),
    index: 0, phase: 'intro', paused: false, remaining: 0, deadline: 0, lastSecond: null,
    players: setup.players.map(p => ({ ...p, score: 0, correct: 0, wrong: 0, timeouts: 0, bonus: 0 })),
    log: []
  };
  store.set(KEY_SETUP, setup);
  show('game');
  $('matchInfo').textContent = `${CATEGORIES[game.category][0]} · ${DIFFICULTIES[game.difficulty][0]}`;
  [0, 1].forEach(buildPodium);
  Sound.play('start');
  loadTurn(true);
}

function stopGame() {
  Step.clear();
  clearInterval(ticker);
  ticker = null;
  game = null;
  $('turnOverlay').hidden = true;
  $('pauseOverlay').hidden = true;
}

const activeIndex = () => game.index % 2;

function buildPodium(i) {
  const p = game.players[i], box = $('podium' + i);
  box.textContent = '';
  box.style.setProperty('--pc', p.color);
  const info = el('div', 'pinfo');
  const score = el('strong', 'pscore', '0');
  score.id = 'score' + i;
  info.append(el('span', 'pname', p.name), score);
  box.append(avatarNode(p), info, el('span', 'on-air', 'YOUR TURN'));
}

function renderProgress() {
  const box = $('progress');
  box.textContent = '';
  game.questions.forEach((_, i) => {
    const log = game.log[i];
    const seg = el('i', log ? (log.correct ? 'ok' : 'no') : (i === game.index ? 'now' : ''));
    seg.style.setProperty('--pc', game.players[i % 2].color);
    box.append(seg);
  });
}

function loadTurn(first) {
  const who = activeIndex(), p = game.players[who], q = game.questions[game.index];
  game.phase = 'intro';
  game.remaining = game.limit;
  $('screen-game').style.setProperty('--active', p.color);
  [0, 1].forEach(i => {
    $('podium' + i).classList.toggle('active', i === who);
    $('podium' + i).setAttribute('aria-current', i === who ? 'true' : 'false');
  });
  $('qCounter').textContent = `Question ${game.index + 1} / ${game.questions.length}`;
  $('turnBanner').textContent = `${p.avatar} ${p.name}’s turn (Player ${who + 1})`;
  $('qTag').textContent = `Question ${game.index + 1}`;
  $('questionText').textContent = '';
  $('answers').textContent = '';
  $('feedback').className = 'feedback';
  $('nextBtn').disabled = true;
  $('questionCard').classList.remove('enter');
  paintTimer(game.limit);
  renderProgress();

  // turn card hides the question until the active player is ready
  const av = $('turnAvatar');
  av.textContent = p.avatar;
  av.style.setProperty('--pc', p.color);
  $('turnRound').textContent = `Question ${game.index + 1} of ${game.questions.length} · Player ${who + 1}`;
  $('turnName').textContent = `${p.name}, you’re up!`;
  $('turnOverlay').hidden = false;
  $('readyBtn').focus({ preventScroll: true });
  if (!first) Sound.play('turn');

  let count = INTRO_SECONDS;
  $('turnCount').textContent = count;
  const countDown = () => {
    count -= 1;
    if (count <= 0) return openQuestion(q);
    $('turnCount').textContent = count;
    Sound.play('tick', false);
    Step.set(countDown, 1000);
  };
  // the opening turn waits a little longer so the start fanfare can finish
  Step.set(countDown, first ? 1500 : 1000);
}

function openQuestion(q) {
  if (!game || game.phase !== 'intro') return;
  Step.clear();
  $('turnOverlay').hidden = true;
  $('questionText').textContent = q.text;
  void $('questionCard').offsetWidth; // restart the entrance animation
  $('questionCard').classList.add('enter');
  q.options.forEach((text, i) => {
    const b = el('button', 'answer');
    b.type = 'button';
    b.style.setProperty('--d', `${i * 70}ms`);
    b.append(el('span', 'letter', LETTERS[i]), el('span', 'atext', text), el('span', 'mark'));
    b.addEventListener('click', () => answer(i));
    $('answers').append(b);
  });
  document.activeElement?.blur();
  game.phase = 'answering';
  game.lastSecond = Math.ceil(game.limit / 1000);
  startClock();
}

function startClock() {
  game.deadline = performance.now() + game.remaining;
  clearInterval(ticker);
  ticker = setInterval(tick, 50);
  tick();
}

function tick() {
  if (!game || game.phase !== 'answering' || game.paused) return;
  const left = Math.max(0, game.deadline - performance.now());
  game.remaining = left;
  paintTimer(left);
  const second = Math.ceil(left / 1000);
  if (second !== game.lastSecond) {
    game.lastSecond = second;
    if (second > 0) Sound.play('tick', second <= 5);
  }
  if (left <= 0) resolve(null, 0);
}

function paintTimer(ms) {
  $('timerNum').textContent = Math.ceil(ms / 1000);
  $('timerRing').style.strokeDashoffset = 100 - (ms / game.limit) * 100;
  const t = $('timer');
  t.classList.toggle('warn', ms <= game.limit * 0.5 && ms > 5000);
  t.classList.toggle('danger', ms <= 5000);
}

function answer(choice) {
  if (!game || game.phase !== 'answering' || game.paused) return; // one answer only, never after time-up
  const left = game.deadline - performance.now();
  if (left <= 0) return resolve(null, 0);
  resolve(choice, left);
}

const speedBonus = (left, limit) => Math.min(MAX_BONUS, Math.max(0, Math.round(MAX_BONUS * left / limit)));

function resolve(choice, left) {
  game.phase = 'reveal';
  clearInterval(ticker);
  game.remaining = left;
  paintTimer(left);

  const who = activeIndex(), p = game.players[who], q = game.questions[game.index];
  const correct = choice === q.answer;
  const bonus = correct ? speedBonus(left, game.limit) : 0;
  const gained = correct ? POINTS + bonus : 0;
  if (correct) { p.correct++; p.bonus += bonus; }
  else if (choice === null) p.timeouts++;
  else p.wrong++;
  const before = p.score;
  p.score += gained;
  game.log[game.index] = { who, choice, correct, gained };

  [...$('answers').children].forEach((b, i) => {
    b.disabled = true;
    if (i === q.answer) { b.classList.add('is-correct'); b.querySelector('.mark').textContent = '✓'; }
    else if (i === choice) { b.classList.add('is-wrong'); b.querySelector('.mark').textContent = '✕'; }
    else b.classList.add('dim');
  });

  const right = `Correct answer: ${LETTERS[q.answer]}. ${q.options[q.answer]}`;
  $('fbTitle').textContent = correct ? `Correct! +${gained}` : choice === null ? 'Time’s up! +0' : 'Wrong answer! +0';
  $('fbDetail').textContent = correct ? `${POINTS} points + ${bonus} speed bonus` : right;
  $('feedback').className = 'feedback show ' + (correct ? 'good' : 'bad');
  const last = game.index === game.questions.length - 1;
  $('nextBtn').textContent = last ? 'See the winner' : `Next: ${game.players[1 - who].name}`;
  $('nextBtn').disabled = false;
  const bar = $('autoBar');
  bar.style.animation = 'none';
  void bar.offsetWidth;
  bar.style.animation = `shrink ${REVEAL_MS}ms linear forwards`;

  Sound.play(correct ? 'correct' : choice === null ? 'timeout' : 'wrong');
  if (gained) {
    countUp($('score' + who), before, p.score);
    const pop = el('span', 'pop', '+' + gained);
    $('podium' + who).append(pop);
    setTimeout(() => pop.remove(), 1500);
  }
  renderProgress();
  Step.set(advance, REVEAL_MS);
  $('feedback').scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
}

function countUp(node, from, to) {
  // set the final value on a timer as well, in case animation frames are throttled
  const start = performance.now(), dur = 700;
  const frame = now => {
    const t = Math.min(1, (now - start) / dur);
    node.textContent = Math.round(from + (to - from) * t);
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  setTimeout(() => { node.textContent = to; }, dur + 60);
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
}

function advance() {
  if (!game || game.phase !== 'reveal' || game.paused) return;
  Step.clear();
  if (game.index >= game.questions.length - 1) return finishGame();
  game.index++;
  window.scrollTo(0, 0);
  loadTurn(false);
}

function pause() {
  if (!game || game.paused) return;
  if (game.phase === 'answering') {
    game.remaining = Math.max(0, game.deadline - performance.now());
    clearInterval(ticker);
  }
  game.paused = true;
  Step.hold();
  $('screen-game').classList.add('paused');
  $('pauseOverlay').hidden = false;
  resetConfirm($('quitBtn'));
  $('resumeBtn').focus({ preventScroll: true });
}
function resume() {
  if (!game || !game.paused) return;
  game.paused = false;
  $('screen-game').classList.remove('paused');
  $('pauseOverlay').hidden = true;
  document.activeElement?.blur();
  if (game.phase === 'answering') startClock();
  else Step.resume();
}

/* two-step confirmation without browser dialogs */
function resetConfirm(btn) {
  if (btn.dataset.label) btn.textContent = btn.dataset.label;
  delete btn.dataset.armed;
}
function confirmClick(btn, question, action) {
  if (!btn.dataset.label) btn.dataset.label = btn.textContent;
  if (btn.dataset.armed) { resetConfirm(btn); return action(); }
  btn.dataset.armed = '1';
  btn.textContent = question;
}

/* ---------- result ---------- */
let resultTimers = [];
function clearResultTimers() {
  resultTimers.forEach(clearTimeout);
  resultTimers = [];
  $('drumOverlay').hidden = true;
}

function finishGame() {
  const g = game;
  stopGame();
  $('screen-game').classList.remove('paused');
  const [a, b] = g.players;
  const winner = a.score === b.score ? -1 : (a.score > b.score ? 0 : 1);

  const record = {
    date: new Date().toISOString(), category: g.category, difficulty: g.difficulty, total: g.questions.length, winner,
    players: g.players.map(({ name, avatar, color, score, correct, wrong, timeouts }) => ({ name, avatar, color, score, correct, wrong, timeouts }))
  };
  memoryHistory = [record, ...history()].slice(0, 50);
  store.set(KEY_HISTORY, memoryHistory);

  renderResult(g, winner);
  show('result');
  $('result').classList.remove('reveal');
  $('drumOverlay').hidden = false;
  Sound.play('drumroll');
  resultTimers.push(setTimeout(() => {
    $('drumOverlay').hidden = true;
    $('result').classList.add('reveal');
    if (winner === -1) { Sound.play('draw'); Confetti.start(['#FACC15', '#FFFFFF', a.color, b.color]); }
    else {
      Sound.play('win');
      Confetti.start(['#FACC15', '#FFFFFF', '#8B5CF6', '#2563EB', g.players[winner].color]);
      resultTimers.push(setTimeout(() => Sound.play('lose'), 2800));
    }
    $('againBtn').focus({ preventScroll: true });
  }, 1700));
}

function renderResult(g, winner) {
  const [a, b] = g.players, diff = Math.abs(a.score - b.score);
  const champ = $('champion');
  champ.textContent = '';
  if (winner === -1) {
    const pair = el('div', 'pair');
    pair.append(avatarNode(a, 'huge'), avatarNode(b, 'huge'));
    champ.append(pair, el('h2', 'headline', 'DRAW!'), el('p', 'sub', `${a.name} and ${b.name} finish level on ${a.score} points.`));
    champ.style.setProperty('--pc', '#FACC15');
  } else {
    const w = g.players[winner];
    const crown = el('div', 'crowned');
    crown.append(el('span', 'crown', '👑'), avatarNode(w, 'huge'));
    champ.style.setProperty('--pc', w.color);
    champ.append(crown, el('p', 'kicker', 'The champion is'), el('h2', 'headline', w.name), el('p', 'sub', `Wins by ${diff} points with a score of ${w.score}!`));
  }

  const box = $('finalists');
  box.textContent = '';
  g.players.forEach((p, i) => {
    const card = el('article', 'finalist' + (i === winner ? ' won' : ''));
    card.style.setProperty('--pc', p.color);
    const head = el('header');
    const title = el('div');
    title.append(el('h3', '', p.name), el('span', 'badge', winner === -1 ? 'Draw' : i === winner ? 'Winner' : 'Runner-up'));
    head.append(avatarNode(p), title, el('strong', 'final-score', String(p.score)));
    const dl = el('dl');
    [['Correct', p.correct], ['Incorrect', p.wrong], ['Timed out', p.timeouts], ['Answered', p.correct + p.wrong], ['Speed bonus', '+' + p.bonus]].forEach(([k, v]) => {
      const row = el('div');
      row.append(el('dt', '', k), el('dd', '', String(v)));
      dl.append(row);
    });
    card.append(head, dl);
    box.append(card);
  });

  const stats = $('matchStats');
  stats.textContent = '';
  [['Score difference', diff],
   ['Total correct', a.correct + b.correct],
   ['Total incorrect', a.wrong + b.wrong],
   ['Questions answered', `${a.correct + a.wrong + b.correct + b.wrong} / ${g.questions.length}`],
   ['Timed out', a.timeouts + b.timeouts]].forEach(([k, v]) => {
    const d = el('div');
    d.append(el('strong', '', String(v)), el('span', '', k));
    stats.append(d);
  });

  const review = $('review');
  review.textContent = '';
  g.questions.forEach((q, i) => {
    const log = g.log[i], li = el('li', log.correct ? 'ok' : 'no');
    const mine = log.choice === null ? 'no answer (time out)' : q.options[log.choice];
    li.append(el('b', '', q.text), el('span', '', `${g.players[log.who].name}: ${mine} (+${log.gained})`));
    if (!log.correct) li.append(el('span', 'fix', 'Correct answer: ' + q.options[q.answer]));
    review.append(li);
  });
  review.parentElement.open = false;
}

/* ---------- leaderboard & history ---------- */
let boardTab = 'leaders';
function renderBoard() {
  resetConfirm($('clearHistory'));
  document.querySelectorAll('[data-tab]').forEach(t => t.setAttribute('aria-selected', t.dataset.tab === boardTab));
  const box = $('boardContent'), list = history().filter(m => m && Array.isArray(m.players) && m.players.length === 2);
  box.textContent = '';
  $('clearHistory').disabled = !list.length;
  if (!list.length) {
    box.append(el('p', 'empty', 'No matches yet. Finish a duel and the results will appear here.'));
    return;
  }
  if (boardTab === 'leaders') {
    const people = new Map();
    list.forEach(m => m.players.forEach((p, i) => {
      const key = String(p.name).toLowerCase();
      const row = people.get(key) || { name: p.name, avatar: p.avatar, played: 0, wins: 0, draws: 0, best: 0, total: 0 };
      row.played++; row.total += p.score; row.best = Math.max(row.best, p.score);
      if (m.winner === i) row.wins++;
      if (m.winner === -1) row.draws++;
      people.set(key, row);
    }));
    const rows = [...people.values()].sort((x, y) => y.wins - x.wins || y.best - x.best || y.total - x.total);
    const wrap = el('div', 'table-wrap'), table = el('table'), head = el('tr');
    ['#', 'Player', 'Wins', 'Draws', 'Played', 'Best', 'Total'].forEach(h => head.append(el('th', '', h)));
    table.append(head);
    rows.forEach((r, i) => {
      const tr = el('tr');
      [i + 1, `${r.avatar} ${r.name}`, r.wins, r.draws, r.played, r.best, r.total].forEach(v => tr.append(el('td', '', String(v))));
      table.append(tr);
    });
    wrap.append(table);
    box.append(wrap);
  } else {
    const ul = el('ul', 'matches');
    list.forEach(m => {
      const li = el('li');
      const when = new Date(m.date);
      li.append(el('small', '', `${isNaN(when) ? '' : when.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + ' · '}${CATEGORIES[m.category]?.[0] || m.category} · ${DIFFICULTIES[m.difficulty]?.[0] || m.difficulty} · ${m.total} questions`));
      const row = el('div', 'match-row');
      m.players.forEach((p, i) => {
        const s = el('span', m.winner === i ? 'won' : '');
        s.append(document.createTextNode(`${p.avatar} ${p.name} `), el('b', '', String(p.score)));
        if (m.winner === i) s.append(document.createTextNode(' 👑'));
        row.append(s);
        if (i === 0) row.append(el('em', '', m.winner === -1 ? 'DRAW' : 'vs'));
      });
      li.append(row);
      ul.append(li);
    });
    box.append(ul);
  }
}

/* ---------- settings ---------- */
function applySettings() {
  Sound.setEnabled(settings.sound);
  Sound.setVolume(settings.volume / 100);
  const btn = $('soundToggle');
  btn.textContent = settings.sound ? '🔊' : '🔇';
  btn.setAttribute('aria-label', settings.sound ? 'Turn sound effects off' : 'Turn sound effects on');
  $('setSound').checked = settings.sound;
  store.set(KEY_SETTINGS, settings);
}
function renderSettings() {
  $('setSound').checked = settings.sound;
  $('setVolume').value = settings.volume;
  $('setTimer').value = settings.timer;
  $('setLength').value = settings.length;
}

/* ---------- confetti ---------- */
const Confetti = (() => {
  const canvas = $('confetti'), ctx = canvas.getContext('2d');
  let parts = [], raf = null, started = 0, colors = [];
  const size = () => {
    const r = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = innerWidth * r; canvas.height = innerHeight * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
  };
  const make = (x, y, vx, vy) => ({ x, y, vx, vy, w: 6 + Math.random() * 7, h: 4 + Math.random() * 5, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: colors[Math.floor(Math.random() * colors.length)] });
  const burst = side => {
    for (let i = 0; i < 70; i++) {
      const dir = side ? -1 : 1;
      parts.push(make(side ? innerWidth : 0, innerHeight * .75, dir * (3 + Math.random() * 10), -(6 + Math.random() * 12)));
    }
  };
  function loop(now) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (now - started < 5000 && parts.length < 320) parts.push(make(Math.random() * innerWidth, -10, (Math.random() - .5) * 2, 2 + Math.random() * 2));
    parts.forEach(p => {
      p.vy = Math.min(p.vy + .22, 4.5); p.vx *= .985; p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(1, Math.cos(p.a * 2));
      ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    });
    parts = parts.filter(p => p.y < innerHeight + 20);
    if (parts.length) raf = requestAnimationFrame(loop);
    else { raf = null; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }
  window.addEventListener('resize', () => { if (raf) size(); });
  return {
    start(c) {
      this.stop();
      if (reducedMotion()) return;
      colors = c; size(); started = performance.now(); burst(false); burst(true);
      raf = requestAnimationFrame(loop);
    },
    stop() { cancelAnimationFrame(raf); raf = null; parts = []; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  };
})();

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (!button.classList.contains('answer') && button.id !== 'startDuel' && button.id !== 'againBtn') Sound.play('click');
  if (button.dataset.go) show(button.dataset.go);
  if (button.dataset.action === 'play') show('players');
  if (button.dataset.tab) { boardTab = button.dataset.tab; renderBoard(); }
});
$('playersForm').addEventListener('submit', submitPlayers);
$('startDuel').addEventListener('click', startGame);
$('againBtn').addEventListener('click', startGame); // same players and choices, freshly shuffled questions
$('readyBtn').addEventListener('click', () => { if (game && !game.paused) openQuestion(game.questions[game.index]); });
$('nextBtn').addEventListener('click', advance);
$('pauseBtn').addEventListener('click', pause);
$('resumeBtn').addEventListener('click', resume);
$('quitBtn').addEventListener('click', e => confirmClick(e.currentTarget, 'Tap again to quit', () => {
  stopGame();
  $('screen-game').classList.remove('paused');
  Sound.play('lose');
  show('menu');
}));
$('clearHistory').addEventListener('click', e => confirmClick(e.currentTarget, 'Tap again to erase all', () => {
  memoryHistory = [];
  store.set(KEY_HISTORY, []);
  renderBoard();
}));
$('soundToggle').addEventListener('click', () => { settings.sound = !settings.sound; applySettings(); Sound.play('click'); });
$('setSound').addEventListener('change', e => { settings.sound = e.target.checked; applySettings(); Sound.play('click'); });
$('setVolume').addEventListener('input', e => { settings.volume = Number(e.target.value); applySettings(); });
$('setTimer').addEventListener('change', e => { settings.timer = Number(e.target.value); applySettings(); });
$('setLength').addEventListener('change', e => { settings.length = Number(e.target.value); applySettings(); });
$('testSound').addEventListener('click', () => Sound.play('correct'));

document.addEventListener('keydown', e => {
  if (currentScreen !== 'game' || !game || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') return game.paused ? resume() : pause();
  const k = e.key.toLowerCase();
  const i = ['a', 'b', 'c', 'd'].indexOf(k) >= 0 ? ['a', 'b', 'c', 'd'].indexOf(k) : ['1', '2', '3', '4'].indexOf(k);
  if (i >= 0) { e.preventDefault(); answer(i); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && game) pause(); });

/* ---------- decoration ---------- */
for (let i = 0; i < 26; i++) {
  const s = el('i');
  s.style.cssText = `left:${Math.random() * 100}%;--s:${2 + Math.random() * 5}px;animation-duration:${9 + Math.random() * 14}s;animation-delay:-${Math.random() * 20}s`;
  $('particles').append(s);
}

applySettings();
show('menu');
})();
