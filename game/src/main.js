// Emberfall Duels entry point: input, turn flow and the AI's animated turn.
// Rules live in engine.js, card data in cards.js, drawing in render.js.

import {
  newGame, shotState, startTurn, playCard, castSpell, attack,
  legalTargets, aiStep, heroPower, setDifficulty,
} from './engine.js';
import { CARDS } from './cards.js';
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

function checkEnd() {
  if (state.phase === 'ended') {
    clearSelection();
    if (!shot) (state.winner === 'player' ? sfx.win : sfx.lose)();
    draw();
    return true;
  }
  return false;
}

const handlers = {
  onStart(level = 'knight') {
    setDifficulty(state, level);
    state.phase = 'playing';
    startTurn(state, 'player');
    sfx.turn();
    draw();
  },

  onHeroPower() {
    if (state.active !== 'player' || ui.busy || state.phase !== 'playing') return;
    const result = heroPower(state, 'player');
    if (!result.ok) { sfx.error(); setHint(result.why); return; }
    sfx.spell();
    ui.hint = '';
    draw();
    checkEnd();
  },

  onRestart() {
    state = newGame();
    ui = freshUi();
    state.phase = 'playing';
    startTurn(state, 'player');
    sfx.turn();
    draw();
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
    ui.dealtUid = state.player.board.length
      ? state.player.board[state.player.board.length - 1].uid : -1;
    if (def.kind === 'spell') sfx.spell(); else sfx.play();
    ui.hint = '';
    draw();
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
      const result = castSpell(state, 'player', ui.pendingSpell, { side: 'ai', boardIndex: targetIndex });
      clearSelection();
      ui.hint = '';
      if (result.ok) sfx.spell(); else sfx.error();
      draw();
      checkEnd();
      return;
    }
    if (ui.attacker >= 0) {
      const attackerUid = state.player.board[ui.attacker]?.uid;
      const result = attack(state, 'player', ui.attacker, targetIndex);
      clearSelection();
      ui.hint = '';
      ui.lungeUid = attackerUid;
      if (result.ok) sfx.hit(); else sfx.error();
      draw();
      setTimeout(() => { ui.lungeUid = -1; if (!checkEnd()) draw(); }, 440);
    }
  },

  onEndTurn() {
    if (state.active !== 'player' || ui.busy || state.phase !== 'playing') return;
    clearSelection();
    ui.busy = true;
    ui.hint = 'The Ashen Court considers its hand…';
    startTurn(state, 'ai');
    draw();
    const step = () => {
      if (checkEnd()) { ui.busy = false; return; }
      const before = state.ai.board.map((c) => c.uid);
      const action = aiStep(state);
      if (action === null) {
        ui.busy = false;
        ui.hint = '';
        startTurn(state, 'player');
        sfx.turn();
        draw();
        checkEnd();
        return;
      }
      const fresh = state.ai.board.find((c) => !before.includes(c.uid));
      ui.dealtUid = fresh ? fresh.uid : -1;
      if (action.includes('attacks') || action.includes('Bolt')) sfx.hit();
      else if (action.includes('Renew')) sfx.heal();
      else sfx.play();
      draw();
      setTimeout(step, 780);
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
