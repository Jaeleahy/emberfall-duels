// Emberfall Duels entry point: input, turn flow and the AI's animated turn.
// Rules live in engine.js, card data in cards.js, drawing in render.js.

import {
  newGame, shotState, startTurn, playCard, castSpell, attack,
  legalTargets, aiStep, heroPower, setDifficulty,
} from './engine.js';
import { CARDS, elementBonus } from './cards.js';
import { captureFx, playFx, turnBanner, drawIn, celebrate } from './fx.js';
import { renderTable } from './render.js';
import { sfx } from './audio.js';

const root = document.getElementById('table');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let state = shot ? shotState(shot) : newGame();
let ui = freshUi();

function freshUi() {
  return {
    selectedHand: -1, attacker: -1, targeting: false, targets: [],
    pendingSpell: -1, busy: false, hint: '', dealtUid: -1, lungeUid: -1,
  };
}

function draw() {
  renderTable(root, state, ui, handlers);
}

// Sound follows what the fx diff actually saw happen.
function impactSfx(summary, spell = '') {
  if (spell) sfx.spell(spell);
  if (summary.deaths > 0) sfx.death();
  if (summary.damage > 0) {
    sfx.hit(summary.maxHit >= 5 || summary.deaths > 0);
    if (summary.crit) sfx.crit();
  }
  if (summary.frozen > 0) sfx.freeze();
  if (summary.heals > 0 && spell !== 'renew') sfx.heal();
  if (summary.shield > 0 && spell !== 'aegis') sfx.shield();
}

function newCreatureUid(side, beforeUids) {
  const fresh = state[side].board.find((c) => !beforeUids.has(c.uid));
  return fresh ? fresh.uid : -1;
}

function setHint(html) {
  ui.hint = html;
  draw();
}

function clearSelection() {
  ui.selectedHand = -1;
  ui.attacker = -1;
  ui.targeting = false;
  ui.targets = [];
  ui.pendingSpell = -1;
}

let endCelebrated = false;
function checkEnd() {
  if (state.phase === 'ended') {
    clearSelection();
    draw();
    if (!shot && !endCelebrated) {
      endCelebrated = true;
      (state.winner === 'player' ? sfx.win : sfx.lose)();
      celebrate(state.winner === 'player');
    }
    return true;
  }
  return false;
}

function handGhost(index) {
  const node = root.querySelector(`[data-hand-index="${index}"]`);
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return {
    clone: node.cloneNode(true),
    rect: { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 },
  };
}

const handlers = {
  onStart(level = 'knight') {
    endCelebrated = false;
    setDifficulty(state, level);
    state.phase = 'playing';
    startTurn(state, 'player');
    sfx.turn();
    draw();
    turnBanner(`Turn ${state.turn} · Your move`);
    drawIn(root, 'player');
  },

  onHeroPower() {
    if (state.active !== 'player' || ui.busy || state.phase !== 'playing') return;
    const before = captureFx(root, state);
    const result = heroPower(state, 'player');
    if (!result.ok) { sfx.error(); setHint(result.why); return; }
    ui.hint = '';
    draw();
    impactSfx(playFx(root, before, state, { sourceSuit: 'ember' }));
    checkEnd();
  },

  onRestart() {
    endCelebrated = false;
    state = newGame();
    ui = freshUi();
    state.phase = 'playing';
    startTurn(state, 'player');
    sfx.turn();
    draw();
    turnBanner(`Turn ${state.turn} · Your move`);
    drawIn(root, 'player');
  },

  onHandCard(index) {
    if (state.active !== 'player' || ui.busy || state.phase !== 'playing') return;
    const id = state.player.hand[index];
    const def = CARDS[id];
    if (def.cost > state.player.energy) {
      sfx.error();
      setHint(`<b>${def.name}</b> costs ${def.cost} energy — you have ${state.player.energy}.`);
      return;
    }
    const before = captureFx(root, state);
    const flyFrom = handGhost(index);
    const beforeUids = new Set(state.player.board.map((c) => c.uid));
    const comboBefore = state.player.comboShielded;
    const result = playCard(state, 'player', index);
    if (!result.ok) {
      sfx.error();
      setHint(result.why);
      return;
    }
    if (result.needsTarget) {
      ui.pendingSpell = index;
      ui.selectedHand = index;
      ui.targeting = true;
      ui.targets = result.needsTarget === 'any'
        ? state.ai.board.map((_, i) => i).concat([-1])
        : state.ai.board.map((_, i) => i);
      sfx.select();
      setHint(`<b>${def.name}</b>: choose a target${result.needsTarget === 'any' ? ' — a creature or the Court itself' : ''}. Esc cancels.`);
      return;
    }
    clearSelection();
    ui.dealtUid = newCreatureUid('player', beforeUids);
    ui.hint = '';
    draw();
    const overrides = new Map();
    if (def.spell === 'inferno') {
      for (const [uid, old] of before.creatures) {
        if (old.side === 'ai') overrides.set(uid, 2);
      }
    }
    const summary = playFx(root, before, state, {
      sourceSuit: def.suit, spell: def.spell || '', casterSide: 'player',
      landedUid: ui.dealtUid, damageOverride: overrides, flyFrom,
      flyToRect: def.spell === 'renew' || def.spell === 'aegis' || def.spell === 'rally'
        ? before.heroes.player.rect : null,
    });
    if (def.kind !== 'spell') sfx.play();
    impactSfx(summary, def.spell || '');
    if (!comboBefore && state.player.comboShielded) sfx.combo();
    checkEnd();
  },

  onBoardCard(index) {
    if (state.active !== 'player' || ui.busy || state.phase !== 'playing') return;
    const creature = state.player.board[index];
    if (!creature) return;
    if (ui.attacker === index) {
      clearSelection();
      ui.hint = '';
      draw();
      return;
    }
    if (!creature.canAttack) {
      sfx.error();
      setHint(creature.frozen > 0
        ? `<b>${CARDS[creature.id].name}</b> is frozen this turn.`
        : `<b>${CARDS[creature.id].name}</b> cannot attack yet.`);
      return;
    }
    ui.attacker = index;
    ui.targeting = true;
    ui.targets = legalTargets(state, 'player');
    sfx.select();
    const guardOnly = !ui.targets.includes(-1);
    setHint(`<b>${CARDS[creature.id].name}</b> attacks — pick a target${guardOnly ? ' (a Guard blocks the hero)' : ''}. Esc cancels.`);
  },

  onTarget(targetIndex) {
    if (!ui.targeting || ui.busy) return;
    if (ui.pendingSpell >= 0) {
      const def = CARDS[state.player.hand[ui.pendingSpell]];
      const targetUid = targetIndex >= 0 ? state.ai.board[targetIndex]?.uid : null;
      const before = captureFx(root, state);
      const flyFrom = handGhost(ui.pendingSpell);
      const comboBefore = state.player.comboShielded;
      const result = castSpell(state, 'player', ui.pendingSpell, { side: 'ai', boardIndex: targetIndex });
      clearSelection();
      ui.hint = '';
      draw();
      if (result.ok) {
        const overrides = new Map();
        if (def.spell === 'bolt') {
          overrides.set(targetIndex < 0 ? 'hero:ai' : targetUid, 3);
        }
        impactSfx(playFx(root, before, state, {
          sourceSuit: def.suit, spell: def.spell, casterSide: 'player',
          damageOverride: overrides, flyFrom,
        }), def.spell);
        if (!comboBefore && state.player.comboShielded) sfx.combo();
      } else sfx.error();
      checkEnd();
      return;
    }
    if (ui.attacker >= 0) {
      const attacker = state.player.board[ui.attacker];
      const defender = targetIndex >= 0 ? state.ai.board[targetIndex] : null;
      const bonus = defender
        ? elementBonus(CARDS[attacker.id].suit, CARDS[defender.id].suit) : 0;
      const overrides = new Map();
      if (defender) {
        overrides.set(defender.uid, attacker.atk + bonus);
        overrides.set(attacker.uid, defender.atk
          + elementBonus(CARDS[defender.id].suit, CARDS[attacker.id].suit));
      } else {
        overrides.set('hero:ai', attacker.atk);
      }
      const before = captureFx(root, state);
      const result = attack(state, 'player', ui.attacker, targetIndex);
      clearSelection();
      ui.hint = '';
      ui.lungeUid = attacker.uid;
      draw();
      if (result.ok) {
        impactSfx(playFx(root, before, state, {
          attackerUid: attacker.uid,
          sourceSuit: CARDS[attacker.id].suit,
          critUids: bonus && defender ? new Set([defender.uid]) : new Set(),
          damageOverride: overrides,
        }));
      } else sfx.error();
      setTimeout(() => { ui.lungeUid = -1; if (!checkEnd()) draw(); }, 520);
    }
  },

  onEndTurn() {
    if (state.active !== 'player' || ui.busy || state.phase !== 'playing') return;
    clearSelection();
    ui.busy = true;
    ui.hint = 'The Ashen Court considers its hand…';
    startTurn(state, 'ai');
    sfx.turn(true);
    draw();
    turnBanner('The Ashen Court moves', true);
    drawIn(root, 'ai');
    const step = () => {
      if (checkEnd()) { ui.busy = false; return; }
      const before = state.ai.board.map((c) => c.uid);
      const fxBefore = captureFx(root, state);
      const action = aiStep(state);
      if (action === null) {
        ui.busy = false;
        ui.hint = '';
        startTurn(state, 'player');
        sfx.turn();
        draw();
        turnBanner(`Turn ${state.turn} · Your move`);
        drawIn(root, 'player');
    drawIn(root, 'player');
        checkEnd();
        return;
      }
      const fresh = state.ai.board.find((c) => !before.includes(c.uid));
      ui.dealtUid = fresh ? fresh.uid : -1;
      draw();
      const spell = action.includes('Inferno') ? 'inferno'
        : action.includes('Bolt') ? 'bolt'
        : action.includes('Snare') ? 'snare'
        : action.includes('Renew') ? 'renew'
        : action.includes('Aegis') ? 'aegis'
        : action.includes('rallies') ? 'rally' : '';
      const summary = playFx(root, fxBefore, state, {
        spell, casterSide: 'ai', landedUid: ui.dealtUid,
        attackSide: action.includes('attacks') ? 'ai' : null,
        sourceSuit: spell === 'inferno' || spell === 'bolt' ? 'ember'
          : spell === 'snare' ? 'tide' : undefined,
      });
      if (action.startsWith('plays')) sfx.play();
      impactSfx(summary, spell);
      setTimeout(step, 880);
    };
    setTimeout(step, 650);
  },
};

document.addEventListener('keydown', (event) => {
  if (state.phase === 'title' && (event.key === 'Enter' || event.key === ' ')) {
    handlers.onStart();
    return;
  }
  if (state.phase === 'ended' && event.key === 'Enter') {
    handlers.onRestart();
    return;
  }
  if (event.key === 'Escape') {
    clearSelection();
    ui.hint = '';
    draw();
  } else if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    handlers.onEndTurn();
  } else if (event.key === 'h' || event.key === 'H') {
    handlers.onHeroPower();
  } else if (/^[1-8]$/.test(event.key)) {
    const index = Number(event.key) - 1;
    if (index < state.player.hand.length) handlers.onHandCard(index);
  }
});

draw();
