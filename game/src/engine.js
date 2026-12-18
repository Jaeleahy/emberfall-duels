// Emberfall Duels rules engine: pure state transitions, no DOM.
// The renderer and the AI both drive a match through these functions.

import { CARDS, DECK_RECIPE, elementBonus } from './cards.js';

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
    powerUsed: true, combo: 0, comboShielded: false,
    deck: shuffledDeck(rng), hand: [], board: [],
  };
}

export function newGame(seed = Date.now() % 2147483647) {
  const rng = makeRng(seed);
  const state = {
    rng, turn: 0, active: 'player', phase: 'title',
    player: newSide('You', rng),
    ai: newSide('The Ashen Court', rng),
    log: [], winner: null, difficulty: 'knight',
    stats: { playerDamage: 0, aiDamage: 0, cardsPlayed: 0, bestCombo: 0 },
  };
  for (let i = 0; i < 4; i++) drawCard(state, 'player', true);
  for (let i = 0; i < 4; i++) drawCard(state, 'ai', true);
  return state;
}

// Difficulty bends the Court, never the rules: Squire starts it at
// 24 life, Warlord gives it a shield and a head start on energy.
export function setDifficulty(state, level) {
  state.difficulty = level;
  if (level === 'squire') { state.ai.hp = 24; state.ai.maxHp = 24; }
  if (level === 'warlord') { state.ai.shield = 6; state.ai.maxEnergy = 1; }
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
  if (side === 'ai') state.stats.playerDamage += amount;
  else state.stats.aiDamage += amount;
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
  s.powerUsed = false;
  s.combo = 0;
  s.comboShielded = false;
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
  if (def.ability === 'bloom') {
    healHero(state, side, 2);
    for (const c of state[side].board) c.hp = Math.min(c.maxHp, c.hp + 2);
  }
  return creature;
}

export function healHero(state, side, amount) {
  const s = state[side];
  s.hp = Math.min(s.maxHp, s.hp + amount);
}

// Combo: every card after the first in a turn builds the chain;
// landing a 3-card combo wraps your hero in +3 shield.
function registerPlay(state, side) {
  const s = state[side];
  s.combo += 1;
  state.stats.cardsPlayed += 1;
  if (side === 'player') state.stats.bestCombo = Math.max(state.stats.bestCombo, s.combo);
  if (s.combo >= 3 && !s.comboShielded) {
    s.comboShielded = true;
    s.shield += 3;
    log(state, `${s.name} lands a ${s.combo}-card combo: +3 shield.`);
  }
}

// Hero powers, once a turn for 2 energy. The Ember Knight kindles a
// spark into the Court and banks shield; the Court drains life back.
export const POWER_COST = 2;
export function heroPower(state, side) {
  const s = state[side];
  if (s.powerUsed) return { ok: false, why: 'Hero power already used this turn.' };
  if (s.energy < POWER_COST) return { ok: false, why: 'Hero power costs 2 energy.' };
  s.energy -= POWER_COST;
  s.powerUsed = true;
  if (side === 'player') {
    s.shield += 2;
    log(state, 'Kindle: 1 damage to the Court, +2 shield.');
    damageHero(state, 'ai', 1);
  } else {
    log(state, 'The Court drains 1 life from you.');
    damageHero(state, 'player', 1);
    healHero(state, 'ai', 1);
  }
  return { ok: true };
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
  registerPlay(state, side);
  if (def.kind === 'creature') {
    summon(state, side, id);
    log(state, `${s.name} plays ${def.name}.`);
  } else if (def.spell === 'renew') {
    healHero(state, side, 5);
    drawCard(state, side);
    log(state, `${s.name} casts Renew.`);
  } else if (def.spell === 'inferno') {
    const foes = [...state[other(side)].board];
    for (const c of foes) {
      const i = state[other(side)].board.indexOf(c);
      if (i >= 0) hurtCreature(state, other(side), i, 2);
    }
    log(state, `${s.name} unleashes Inferno on the enemy board.`);
  } else if (def.spell === 'aegis') {
    s.shield += 6;
    drawCard(state, side);
    log(state, `${s.name} raises the Aegis of Dawn: +6 shield.`);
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
  registerPlay(state, side);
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
    if (CARDS[c.id].ability === 'reborn' && board.length < BOARD_LIMIT) {
      board.splice(boardIndex, 0, {
        uid: uidCounter++, id: 'cinder_imp', atk: 2, hp: 1, maxHp: 1,
        canAttack: false, frozen: 0, justPlayed: true,
      });
      log(state, 'It rises again as a Cinder Imp.');
    }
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
    const bonus = elementBonus(CARDS[attacker.id].suit, CARDS[defender.id].suit);
    const back = defender.atk
      + elementBonus(CARDS[defender.id].suit, CARDS[attacker.id].suit);
    hurtCreature(state, foeSide, targetIndex, attacker.atk + bonus);
    if (bonus) log(state, `Element edge: +1 damage (${CARDS[attacker.id].suit} beats ${CARDS[defender.id].suit}).`);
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
  const infernoAt = ai.hand.findIndex((id) => id === 'inferno');
  if (infernoAt >= 0 && ai.energy >= 4) {
    const kills = state.player.board.filter((c) => c.hp <= 2).length;
    if (kills >= 2 || state.player.board.length >= 4) {
      playCard(state, 'ai', infernoAt);
      return 'unleashes Inferno';
    }
  }
  const aegisAt = ai.hand.findIndex((id) => id === 'aegis');
  if (aegisAt >= 0 && ai.energy >= 2 && ai.hp <= 14 && ai.shield === 0) {
    playCard(state, 'ai', aegisAt);
    return 'raises the Aegis of Dawn';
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
        + elementBonus(CARDS[attacker.id].suit, CARDS[state.player.board[t].id].suit)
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
  // Spend leftover energy on the drain hero power.
  if (!ai.powerUsed && ai.energy >= POWER_COST && !state.winner) {
    heroPower(state, 'ai');
    return 'drains your life';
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
  state.player.shield = 5; state.ai.shield = 3;
  state.player.maxEnergy = 7; state.player.energy = 5;
  state.ai.maxEnergy = 7; state.ai.energy = 0;
  state.player.powerUsed = false; state.player.combo = 2;
  state.stats = { playerDamage: 16, aiDamage: 12, cardsPlayed: 14, bestCombo: 3 };
  state.player.hand = ['ember_bolt', 'phoenix', 'inferno', 'grove_elder', 'cinder_imp'];
  state.ai.hand = ['ash_hound', 'rally', 'pebble_golem', 'leviathan'];
  put('ai', 'crystal_warden');
  put('ai', 'ash_hound', { hp: 1 });
  put('ai', 'storm_drake', { hp: 5 });
  put('ai', 'tide_sprite');
  put('player', 'briar_beast', { buff: 2 });
  put('player', 'reef_guardian', { hp: 4 });
  put('player', 'pyre_knight');
  put('player', 'cinder_imp');
  state.log = ['Turn 6. Your move — combo x2, one more card for +3 shield.',
    'Element edge: Ember burns Thorn for +1. Kindle is ready.'];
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
