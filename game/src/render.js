// DOM renderer for Emberfall Duels: builds the table from engine state.
// It owns no rules; main.js passes callbacks for every click.

import { CARDS, SUITS, RARITIES } from './cards.js';

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function cardElement(id, opts = {}) {
  const def = CARDS[id];
  const suit = SUITS[def.suit];
  const rarity = RARITIES[def.rarity || 'common'];
  const card = el('div', `card rarity-${def.rarity || 'common'}`);
  card.style.setProperty('--hue', suit.hue);
  card.style.setProperty('--deep', suit.deep);
  card.style.setProperty('--rarity', rarity.color);
  if (opts.cls) card.classList.add(...opts.cls.split(' ').filter(Boolean));
  if (opts.tilt !== undefined) card.style.setProperty('--tilt', `${opts.tilt}deg`);
  if (opts.lift !== undefined) card.style.setProperty('--lift', `${opts.lift}px`);

  card.append(el('div', 'cost', String(def.cost)));
  card.append(el('div', 'name', def.name));
  const art = el('div', 'art');
  const img = document.createElement('img');
  img.src = `assets/${id}.jpg`;
  img.alt = def.name;
  img.draggable = false;
  art.append(img);
  card.append(art);
  const suitline = el('div', 'suitline');
  suitline.append(el('span', '', `${suit.shape} ${suit.name}`));
  const kind = el('span', 'kind');
  kind.innerHTML = `<i style="color:${rarity.color}">${rarity.gem}</i> `
    + (def.kind === 'spell' ? 'Spell' : (def.ability || 'Creature'));
  suitline.append(kind);
  card.append(suitline);
  card.append(el('div', 'text', def.text));
  const stats = el('div', 'stats');
  if (def.kind === 'creature') {
    const atk = opts.atk ?? def.atk;
    const hp = opts.hp ?? def.hp;
    stats.append(el('div', 'stat atk', String(atk)));
    stats.append(el('div', `stat hp${hp < def.hp ? ' hurt' : ''}`, String(hp)));
  } else {
    stats.append(el('div', 'spell-tag', 'Cast'));
    stats.append(el('div', 'spell-tag', suit.shape));
  }
  card.append(stats);
  if (opts.badge) card.append(el('div', 'badge', opts.badge));
  return card;
}

function heroBar(state, side, ui, handlers) {
  const s = state[side];
  const bar = el('div', `hero-bar${side === 'ai' ? ' enemy' : ''}`);
  const portrait = el('div', 'portrait');
  portrait.dataset.hero = side;
  const pimg = document.createElement('img');
  pimg.src = side === 'ai' ? 'assets/hero-enemy.jpg' : 'assets/hero-player.jpg';
  pimg.alt = side === 'ai' ? 'The Ashen Court' : 'The Ember Knight';
  portrait.append(pimg);
  if (ui.targeting && side === 'ai' && ui.targets.includes(-1)) {
    portrait.classList.add('targetable');
    portrait.title = 'Attack the hero';
    portrait.addEventListener('click', () => handlers.onTarget(-1));
  }
  bar.append(portrait);
  const who = el('div');
  who.append(el('div', 'hero-name', side === 'ai' ? 'The Ashen Court' : 'You, the Ember Knight'));
  who.append(el('div', 'hero-sub', side === 'ai'
    ? `Opponent · AI duelist · ${state.difficulty}`
    : 'Your banner · Kindle ready'));
  const hpbar = el('div', 'hp-bar');
  const fill = el('div', 'hp-fill');
  fill.style.width = `${Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100))}%`;
  hpbar.append(fill);
  who.append(hpbar);
  bar.append(who);
  if (side === 'player') {
    const power = el('button', 'power-btn');
    const ready = !s.powerUsed && s.energy >= 2 && state.phase === 'playing' && state.active === 'player';
    power.innerHTML = '✦ Kindle<small>2 energy · 1 dmg + shield</small>';
    power.disabled = !ready;
    if (ready) power.classList.add('ready');
    power.title = 'Hero power: deal 1 damage to the Court, gain 2 shield';
    power.addEventListener('click', () => handlers.onHeroPower());
    bar.append(power);
    if (s.combo > 0) bar.append(el('div', 'combo-meter', `Combo ×${s.combo}`));
  }
  const life = el('div', 'life');
  const energy = el('div', 'energy');
  for (let i = 0; i < Math.max(s.maxEnergy, 1); i++) {
    energy.append(el('div', `crystal${i < s.energy ? ' full' : ''}`));
  }
  life.append(energy);
  life.append(el('div', 'deck-count', `Deck ${s.deck.length} · Hand ${s.hand.length}`));
  if (s.shield > 0) life.append(el('div', 'shield-pill', `⛨ ${s.shield}`));
  const hp = el('div', 'hp-pill');
  hp.innerHTML = `♥ ${Math.max(s.hp, 0)} <small>/ ${s.maxHp}</small>`;
  life.append(hp);
  bar.append(life);
  return bar;
}

function boardRow(state, side, ui, handlers) {
  const row = el('div', 'board');
  const board = state[side].board;
  if (board.length === 0) {
    row.append(el('div', 'empty-board', side === 'ai' ? '— the Court holds no creatures —' : '— play a creature from your hand —'));
    return row;
  }
  board.forEach((c, i) => {
    const def = CARDS[c.id];
    const classes = [];
    let badge = '';
    if (c.frozen > 0) { classes.push('frozen'); badge = 'Frozen'; }
    else if (!c.canAttack && side === 'player') { classes.push('sleeping'); badge = c.justPlayed ? 'Just played' : 'Spent'; }
    if (def.ability === 'guard') badge = badge ? `${badge} · Guard` : 'Guard';
    if (side === 'player' && state.active === 'player' && c.canAttack && !ui.busy) classes.push('ready');
    if (ui.attacker === i && side === 'player') classes.push('attacker');
    if (side === 'ai' && ui.targeting && ui.targets.includes(i)) classes.push('targetable');
    if (ui.dealtUid === c.uid) classes.push('dealt');
    if (ui.lungeUid === c.uid) classes.push('lunging');
    const card = cardElement(c.id, { atk: c.atk, hp: c.hp, cls: classes.join(' '), badge });
    card.dataset.uid = c.uid;
    card.dataset.side = side;
    card.style.setProperty('--lunge', side === 'player' ? '-38px' : '38px');
    if (side === 'player') card.addEventListener('click', () => handlers.onBoardCard(i));
    else card.addEventListener('click', () => handlers.onTarget(i));
    row.append(card);
  });
  return row;
}

function titleOverlay(handlers) {
  const overlay = el('div', 'overlay');
  const panel = el('div', 'panel');
  const suits = el('div', 'suits');
  suits.innerHTML = '<span style="color:#c73e2e">▲</span><span style="color:#2f7f9f">●</span>'
    + '<span style="color:#4a8f5d">◆</span><span style="color:#6b7f78">■</span>';
  panel.append(suits);
  const banner = el('div', 'panel-art');
  banner.innerHTML = '<img src="assets/leviathan.jpg" alt="Tide Leviathan">'
    + '<img class="mid" src="assets/phoenix.jpg" alt="Ember Phoenix">'
    + '<img src="assets/colossus.jpg" alt="Stone Colossus">';
  panel.append(banner);
  panel.append(el('h1', '', 'EMBERFALL DUELS'));
  panel.append(el('p', 'tagline', 'One deck, four suits, and the Ashen Court across the table.'));
  const chips = el('div', 'feature-chips');
  chips.innerHTML = '<span>▲ Element wheel</span><span>✦ Hero powers</span>'
    + '<span>✧ 3-card combos</span><span>★ 24 painted cards</span>';
  panel.append(chips);
  const rules = el('div', 'rules');
  rules.innerHTML = [
    '<span><b>Goal:</b> cut the Court from 30 ♥ to 0 before it cuts you.</span>',
    '<span><b>Energy:</b> refills and grows each turn. Cards cost 1–7.</span>',
    '<span><b>Creatures</b> fight on the board; click one, then its target.</span>',
    '<span><b>Guard</b> must be attacked first. <b>Swift</b> strikes at once.</span>',
    '<span><b>Element wheel:</b> Ember burns Thorn, Thorn drinks Tide, Tide quenches Ember (+1 damage).</span>',
    '<span><b>Kindle</b> hero power + <b>combos:</b> 3 cards in a turn grant +3 shield.</span>',
  ].join('');
  panel.append(rules);
  const row = el('div', 'row');
  for (const [level, label] of [['squire', 'Squire'], ['knight', '⚔ Knight'], ['warlord', 'Warlord']]) {
    const btn = el('button', level === 'knight' ? '' : 'ghost', label);
    btn.addEventListener('click', () => handlers.onStart(level));
    row.append(btn);
  }
  panel.append(row);
  panel.append(el('p', 'diff-note', 'Pick a difficulty — Knight is the true duel. Keys 1–8, Space, Esc.'));
  overlay.append(panel);
  return overlay;
}

function endOverlay(state, handlers) {
  const won = state.winner === 'player';
  const overlay = el('div', 'overlay');
  const panel = el('div', 'panel');
  panel.append(el('div', 'suits', won ? '♜' : '♞'));
  panel.append(el('h2', '', won ? 'VICTORY — THE COURT FALLS' : 'DEFEAT — YOUR BANNER FALLS'));
  panel.append(el('p', 'tagline', won
    ? 'Embers settle over a quiet table. The duel is yours.'
    : 'The Ashen Court keeps the hall tonight. Shuffle up and return.'));
  const score = el('p', 'final-score');
  score.innerHTML = `Final life — You <b>${Math.max(state.player.hp, 0)} ♥</b>`
    + ` · Ashen Court <b>${Math.max(state.ai.hp, 0)} ♥</b><br>Decided on turn <b>${state.turn}</b>`
    + ` · damage dealt <b>${state.stats.playerDamage}</b>`
    + ` · best combo <b>×${Math.max(state.stats.bestCombo, 1)}</b>`;
  panel.append(score);
  const row = el('div', 'row');
  const again = el('button', '', '↻  Duel again');
  again.addEventListener('click', handlers.onRestart);
  row.append(again);
  panel.append(row);
  overlay.append(panel);
  return overlay;
}

export function renderTable(root, state, ui, handlers) {
  root.innerHTML = '';

  root.append(heroBar(state, 'ai', ui, handlers));

  const oppHand = el('div', 'opp-hand');
  state.ai.hand.forEach((_, i) => {
    const back = el('div', 'card-back');
    back.style.setProperty('--tilt', `${(i - (state.ai.hand.length - 1) / 2) * 4}deg`);
    oppHand.append(back);
  });
  root.append(oppHand);

  root.append(boardRow(state, 'ai', ui, handlers));

  const centre = el('div', 'centre');
  centre.append(el('div', 'turn-banner',
    state.phase === 'ended' ? 'Duel over'
      : state.active === 'player' ? `Turn ${state.turn} · Your move` : 'Court is moving…'));
  const logBox = el('div', 'log');
  const lines = state.log.slice(-2);
  lines.forEach((line, i) => {
    logBox.append(el('div', i === lines.length - 1 ? 'latest' : '', line));
  });
  centre.append(logBox);
  const endBtn = el('button', '', 'End turn ⏎');
  endBtn.disabled = state.active !== 'player' || ui.busy || state.phase !== 'playing';
  endBtn.addEventListener('click', handlers.onEndTurn);
  centre.append(endBtn);
  root.append(centre);

  root.append(boardRow(state, 'player', ui, handlers));

  const hint = el('div', 'hint');
  hint.innerHTML = ui.hint || 'Click a card to play it · click a glowing creature to attack';
  root.append(hint);

  const hand = el('div', 'hand');
  state.player.hand.forEach((id, i) => {
    const def = CARDS[id];
    const mid = (state.player.hand.length - 1) / 2;
    const card = cardElement(id, {
      tilt: (i - mid) * 2.4,
      lift: Math.abs(i - mid) * 5,
      cls: `${def.cost > state.player.energy ? 'unaffordable' : ''}${ui.selectedHand === i ? ' selected' : ''}`,
    });
    card.dataset.handId = id;
    card.dataset.handIndex = i;
    card.title = `Press ${i + 1} or click to play ${def.name}`;
    card.addEventListener('click', () => handlers.onHandCard(i));
    hand.append(card);
  });
  root.append(hand);

  root.append(heroBar(state, 'player', ui, handlers));

  if (state.phase === 'title') root.append(titleOverlay(handlers));
  if (state.phase === 'ended') root.append(endOverlay(state, handlers));
}
