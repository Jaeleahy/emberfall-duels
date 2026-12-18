// Emberfall Duels rules engine: pure state transitions, no DOM.
// The renderer and the AI both drive a match through these functions.

import { CARDS, DECK_RECIPE } from './cards.js';

export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 8;
export const START_HP = 30;

let uidCounter = 1;

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledDeck(rng) {
  const deck = [...DECK_RECIPE];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function newSide(name, rng) {
  return {
    name, hp: START_HP, maxHp: START_HP, shield: 0,
    energy: 0, maxEnergy: 0, fatigue: 0,
    deck: shuffledDeck(rng), hand: [], board: [],
  };
}

export function newGame(seed = Date.now() % 2147483647) {
  const rng = makeRng(seed);
  const state = {
    rng, turn: 0, active: 'player', phase: 'title',
    player: newSide('You', rng),
    ai: newSide('The Ashen Court', rng),
    log: [], winner: null,
  };
  for (let i = 0; i < 4; i++) drawCard(state, 'player', true);
  for (let i = 0; i < 4; i++) drawCard(state, 'ai', true);
  return state;
}

export function other(side) {
  return side === 'player' ? 'ai' : 'player';
}

function log(state, text) {
  state.log.push(text);
  if (state.log.length > 6) state.log.shift();
}

export function drawCard(state, side, silent = false) {
  const s = state[side];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    damageHero(state, side, s.fatigue);
    if (!silent) log(state, `${s.name} has no cards left and takes ${s.fatigue} fatigue.`);
    return null;
  }
  const id = s.deck.pop();
  if (s.hand.length >= HAND_LIMIT) {
    if (!silent) log(state, `${s.name}'s hand is full; a card burns away.`);
    return null;
  }
  s.hand.push(id);
  return id;
}

export function damageHero(state, side, amount) {
  const s = state[side];
  const absorbed = Math.min(s.shield, amount);
  s.shield -= absorbed;
  s.hp -= amount - absorbed;
  if (s.hp <= 0 && !state.winner) {
    state.winner = other(side);
    state.phase = 'ended';
    log(state, s.hp <= 0 && side === 'ai' ? 'The Ashen Court crumbles.' : 'Your banner falls.');
  }
}

export function startTurn(state, side) {
  const s = state[side];
  state.active = side;
  if (side === 'player') state.turn += 1;
  s.maxEnergy = Math.min(8, s.maxEnergy + 1);
  s.energy = s.maxEnergy;
  for (const c of s.board) {
    if (c.frozen > 0) { c.frozen -= 1; c.canAttack = false; }
    else c.canAttack = true;
  }
  drawCard(state, side);
  log(state, side === 'player' ? `Turn ${state.turn}. Your move.` : 'The Ashen Court moves.');
}

function summon(state, side, id) {
  const def = CARDS[id];
  const creature = {
    uid: uidCounter++, id, atk: def.atk, hp: def.hp, maxHp: def.hp,
    canAttack: def.ability === 'swift', frozen: 0, justPlayed: true,
  };
  state[side].board.push(creature);
  if (def.ability === 'spark') damageHero(state, other(side), def.cost >= 7 ? 2 : 1);
  if (def.ability === 'mend') healHero(state, side, def.cost >= 5 ? 4 : 3);
  if (def.ability === 'draw') drawCard(state, side);
  return creature;
}

export function healHero(state, side, amount) {
  const s = state[side];
  s.hp = Math.min(s.maxHp, s.hp + amount);
}

// Returns { ok } or { ok:false, why }. Spells that need a target return
// { ok:true, needsTarget:'any'|'enemyCreature' } and resolve via castSpell.
export function playCard(state, side, handIndex) {
  const s = state[side];
  const id = s.hand[handIndex];
  if (!id) return { ok: false, why: 'No such card.' };
  const def = CARDS[id];
  if (def.cost > s.energy) return { ok: false, why: 'Not enough energy.' };
  if (def.kind === 'creature' && s.board.length >= BOARD_LIMIT) {
    return { ok: false, why: 'Your board is full.' };
  }
  if (def.kind === 'spell' && (def.spell === 'bolt' || def.spell === 'snare')) {
    if (def.spell === 'snare' && state[other(side)].board.length === 0) {
      return { ok: false, why: 'No enemy creature to snare.' };
    }
    return { ok: true, needsTarget: def.spell === 'bolt' ? 'any' : 'enemyCreature', id };
  }
  s.hand.splice(handIndex, 1);
  s.energy -= def.cost;
  if (def.kind === 'creature') {
    summon(state, side, id);
    log(state, `${s.name} plays ${def.name}.`);
  } else if (def.spell === 'renew') {
    healHero(state, side, 5);
    drawCard(state, side);
    log(state, `${s.name} casts Renew.`);
  } else if (def.spell === 'rally') {
    for (const c of s.board) { c.atk += 2; c.hp += 2; c.maxHp += 2; }
    log(state, `${s.name} rallies: every creature gains +2/+2.`);
  }
  return { ok: true, id };
}

export function castSpell(state, side, handIndex, target) {
  // target: { side, boardIndex } with boardIndex -1 meaning that hero.
  const s = state[side];
  const id = s.hand[handIndex];
  const def = CARDS[id];
  if (!def || def.cost > s.energy) return { ok: false, why: 'Cannot cast that.' };
  s.hand.splice(handIndex, 1);
  s.energy -= def.cost;
  if (def.spell === 'bolt') {
    if (target.boardIndex < 0) damageHero(state, target.side, 3);
    else hurtCreature(state, target.side, target.boardIndex, 3);
    log(state, `${s.name} hurls an Ember Bolt.`);
  } else if (def.spell === 'snare') {
    const c = state[target.side].board[target.boardIndex];
    if (c) { c.frozen = 1; c.canAttack = false; }
    drawCard(state, side);
    log(state, `${s.name} snares a creature in cold current.`);
  }
  return { ok: true, id };
}

export function hurtCreature(state, side, boardIndex, amount) {
  const board = state[side].board;
  const c = board[boardIndex];
  if (!c) return;
  c.hp -= amount;
  if (c.hp <= 0) {
    board.splice(boardIndex, 1);
    log(state, `${CARDS[c.id].name} is destroyed.`);
  }
}

export function legalTargets(state, side) {
  const foe = state[other(side)];
  const guards = foe.board
    .map((c, i) => (CARDS[c.id].ability === 'guard' ? i : -1))
    .filter((i) => i >= 0);
  return guards.length ? guards : foe.board.map((_, i) => i).concat([-1]);
}

export function attack(state, side, boardIndex, targetIndex) {
  const s = state[side];
  const foeSide = other(side);
  const attacker = s.board[boardIndex];
  if (!attacker || !attacker.canAttack) return { ok: false, why: 'That creature cannot attack.' };
  if (!legalTargets(state, side).includes(targetIndex)) {
    return { ok: false, why: 'A Guard creature blocks the way.' };
  }
  attacker.canAttack = false;
  attacker.justPlayed = false;
  if (targetIndex < 0) {
    damageHero(state, foeSide, attacker.atk);
    log(state, `${CARDS[attacker.id].name} hits ${state[foeSide].name} for ${attacker.atk}.`);
  } else {
    const defender = state[foeSide].board[targetIndex];
    const defName = CARDS[defender.id].name;
    const back = defender.atk;
    hurtCreature(state, foeSide, targetIndex, attacker.atk);
    const stillThere = s.board.indexOf(attacker);
    if (stillThere >= 0) hurtCreature(state, side, stillThere, back);
    log(state, `${CARDS[attacker.id].name} trades blows with ${defName}.`);
  }
  return { ok: true };
}

// One AI decision at a time so the renderer can animate between steps.
// Returns a short description, or null when the AI is done.
export function aiStep(state) {
  const ai = state.ai;
  if (state.winner) return null;

  // Cast a bolt at a threatening creature, or at the hero for lethal.
  const boltAt = ai.hand.findIndex((id) => id === 'ember_bolt');
  if (boltAt >= 0 && ai.energy >= 2) {
    if (state.player.hp <= 3) {
      castSpell(state, 'ai', boltAt, { side: 'player', boardIndex: -1 });
      return 'Ember Bolt at your hero';
    }
    const threat = state.player.board.findIndex((c) => c.hp <= 3 && c.atk >= 4);
    if (threat >= 0) {
      castSpell(state, 'ai', boltAt, { side: 'player', boardIndex: threat });
      return 'Ember Bolt at your creature';
    }
  }
  // Snare the biggest ready attacker.
  const snareAt = ai.hand.findIndex((id) => id === 'snare_current');
  if (snareAt >= 0 && ai.energy >= 2) {
    let best = -1; let bestAtk = 3;
    state.player.board.forEach((c, i) => { if (c.canAttack && c.atk > bestAtk) { best = i; bestAtk = c.atk; } });
    if (best >= 0) {
      castSpell(state, 'ai', snareAt, { side: 'player', boardIndex: best });
      return 'Snare Current';
    }
  }
  // Play the most expensive affordable creature, then cheap spells.
  let pick = -1; let pickCost = -1;
  ai.hand.forEach((id, i) => {
    const def = CARDS[id];
    if (def.kind === 'creature' && def.cost <= ai.energy && ai.board.length < BOARD_LIMIT && def.cost > pickCost) {
      pick = i; pickCost = def.cost;
    }
  });
  if (pick >= 0) {
    const name = CARDS[ai.hand[pick]].name;
    playCard(state, 'ai', pick);
    return `plays ${name}`;
  }
  const renewAt = ai.hand.findIndex((id) => id === 'renew');
  if (renewAt >= 0 && ai.energy >= 2 && ai.hp <= 18) {
    playCard(state, 'ai', renewAt);
    return 'casts Renew';
  }
  const rallyAt = ai.hand.findIndex((id) => id === 'rally');
  if (rallyAt >= 0 && ai.energy >= 3 && ai.board.length >= 2) {
    playCard(state, 'ai', rallyAt);
    return 'rallies its creatures';
  }
  if (boltAt >= 0 && ai.energy >= 2 && ai.hand.length >= 6) {
    castSpell(state, 'ai', boltAt, { side: 'player', boardIndex: -1 });
    return 'Ember Bolt at your hero';
  }

  // Attack: favourable trades first, otherwise go for the hero.
  const ready = ai.board.findIndex((c) => c.canAttack && c.atk > 0);
  if (ready >= 0) {
    const attacker = ai.board[ready];
    const targets = legalTargets(state, 'ai');
    const killable = targets.filter((t) => t >= 0
      && state.player.board[t].hp <= attacker.atk
      && state.player.board[t].atk < attacker.hp);
    const guardTarget = targets.find((t) => t >= 0 && CARDS[state.player.board[t].id].ability === 'guard');
    let target;
    if (killable.length) target = killable[0];
    else if (guardTarget !== undefined && !targets.includes(-1)) target = guardTarget;
    else if (targets.includes(-1)) target = -1;
    else target = targets[0];
    attack(state, 'ai', ready, target);
    return target < 0 ? 'attacks your hero' : 'attacks your creature';
  }
  return null;
}

// Deterministic mid-game / end-game states for screenshots (?shot=...).
export function shotState(kind) {
  const state = newGame(20261218);
  state.phase = 'playing';
  state.turn = 6;
  const put = (side, id, opts = {}) => {
    const def = CARDS[id];
    state[side].board.push({
      uid: uidCounter++, id, atk: def.atk + (opts.buff || 0),
      hp: opts.hp ?? def.hp, maxHp: def.hp + (opts.buff || 0),
      canAttack: opts.ready !== false, frozen: opts.frozen || 0, justPlayed: false,
    });
  };
  if (kind === 'title') {
    state.phase = 'title';
    return state;
  }
  state.player.hp = 21; state.ai.hp = 17;
  state.player.maxEnergy = 6; state.player.energy = 4;
  state.ai.maxEnergy = 6; state.ai.energy = 0;
  state.player.hand = ['ember_bolt', 'wave_rider', 'renew', 'grove_elder', 'cinder_imp'];
  state.ai.hand = ['ash_hound', 'rally', 'pebble_golem'];
  put('ai', 'crystal_warden');
  put('ai', 'ash_hound', { hp: 1 });
  put('ai', 'tide_sprite');
  put('player', 'briar_beast', { buff: 2 });
  put('player', 'reef_guardian', { hp: 4 });
  put('player', 'cinder_imp');
  state.log = ['Turn 6. Your move.', 'The Ashen Court rallies: every creature gains +2/+2.'];
  if (kind === 'win') {
    state.ai.hp = 0; state.winner = 'player'; state.phase = 'ended';
    state.log = ['Magma Titan hits The Ashen Court for 8.', 'The Ashen Court crumbles.'];
  }
  if (kind === 'loss') {
    state.player.hp = 0; state.winner = 'ai'; state.phase = 'ended';
    state.log = ['Storm Drake hits You for 7.', 'Your banner falls.'];
  }
  return state;
}
