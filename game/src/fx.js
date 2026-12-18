// Impact feedback for Emberfall Duels: floating numbers, particles,
// death ghosts, screen shake and hit-stop. The engine stays pure;
// main.js snapshots the table before an action, re-renders, then this
// module diffs old vs new state and plays what actually happened.
// Screenshot states (?shot=...) never trigger actions, so they stay clean.

import { CARDS, SUITS } from './cards.js';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let layer = null;
function fxLayer() {
  if (!layer || !document.body.contains(layer)) {
    layer = document.createElement('div');
    layer.className = 'fx-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);
  }
  return layer;
}

function rectOf(node) {
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
}

function heroNode(root, side) {
  return root.querySelector(`[data-hero="${side}"]`);
}
function creatureNode(root, uid) {
  return root.querySelector(`[data-uid="${uid}"]`);
}

// Snapshot heroes + board (with on-screen anchors and card clones for
// death ghosts) before the engine mutates state.
export function captureFx(root, state) {
  const snap = { heroes: {}, creatures: new Map(), hand: [], oppHandCount: state.ai.hand.length };
  root.querySelectorAll('.hand .card').forEach((node) => {
    snap.hand.push({ id: node.dataset.handId, rect: rectOf(node) });
  });
  for (const side of ['player', 'ai']) {
    snap.heroes[side] = {
      hp: state[side].hp, shield: state[side].shield,
      rect: rectOf(heroNode(root, side)),
    };
    for (const c of state[side].board) {
      const node = creatureNode(root, c.uid);
      snap.creatures.set(c.uid, {
        side, id: c.id, hp: c.hp, atk: c.atk, frozen: c.frozen,
        canAttack: c.canAttack, rect: rectOf(node),
        clone: node ? node.cloneNode(true) : null,
      });
    }
  }
  return snap;
}

function floater(rect, text, cls = '', delay = 0) {
  if (!rect) return;
  const node = document.createElement('div');
  node.className = `floater ${cls}`;
  node.textContent = text;
  node.style.left = `${rect.cx}px`;
  node.style.top = `${rect.cy - rect.h * 0.28}px`;
  fxLayer().append(node);
  const drift = (Math.random() - 0.5) * 26;
  node.animate([
    { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
    { transform: 'translate(-50%, -78%) scale(1.18)', opacity: 1, offset: 0.22 },
    { transform: `translate(calc(-50% + ${drift}px), -190%) scale(1)`, opacity: 1, offset: 0.72 },
    { transform: `translate(calc(-50% + ${drift * 1.4}px), -250%) scale(0.94)`, opacity: 0 },
  ], { duration: 980, delay, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' })
    .onfinish = () => node.remove();
}

function burst(rect, color, count = 14, power = 1, shape = 'spark') {
  if (!rect || reducedMotion()) return;
  const host = fxLayer();
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = `particle ${shape}`;
    p.style.background = color;
    p.style.left = `${rect.cx}px`;
    p.style.top = `${rect.cy}px`;
    const size = (shape === 'ember' ? 5 : 4) + Math.random() * 5 * power;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    host.append(p);
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.7;
    const dist = (34 + Math.random() * 58) * power;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - (shape === 'mote' ? 34 : 8);
    p.animate([
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 26}px)) scale(0.15)`, opacity: 0 },
    ], { duration: 460 + Math.random() * 340, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)', fill: 'forwards' })
      .onfinish = () => p.remove();
  }
}

function ring(rect, color) {
  if (!rect || reducedMotion()) return;
  const node = document.createElement('div');
  node.className = 'impact-ring';
  node.style.left = `${rect.cx}px`;
  node.style.top = `${rect.cy}px`;
  node.style.borderColor = color;
  fxLayer().append(node);
  node.animate([
    { transform: 'translate(-50%, -50%) scale(0.35)', opacity: 0.95 },
    { transform: 'translate(-50%, -50%) scale(1.65)', opacity: 0 },
  ], { duration: 420, easing: 'ease-out', fill: 'forwards' })
    .onfinish = () => node.remove();
}

function deathGhost(old) {
  if (!old.clone || !old.rect || reducedMotion()) return;
  const ghost = old.clone;
  ghost.className = `${ghost.className} death-ghost`;
  ghost.style.left = `${old.rect.x}px`;
  ghost.style.top = `${old.rect.y}px`;
  ghost.style.width = `${old.rect.w}px`;
  ghost.style.height = `${old.rect.h}px`;
  fxLayer().append(ghost);
  ghost.animate([
    { transform: 'translateY(0) scale(1)', opacity: 1, filter: 'saturate(1) brightness(1.25)' },
    { transform: 'translateY(-14px) scale(1.04) rotate(-1.5deg)', opacity: 0.75, filter: 'saturate(0.25) brightness(1.5)', offset: 0.35 },
    { transform: 'translateY(-46px) scale(0.92) rotate(2deg)', opacity: 0, filter: 'saturate(0) brightness(1.9) blur(3px)' },
  ], { duration: 720, easing: 'ease-out', fill: 'forwards' })
    .onfinish = () => ghost.remove();
}

function shakeTable(root, strength) {
  if (reducedMotion() || strength <= 0) return;
  root.classList.remove('shake-sm', 'shake-lg');
  void root.offsetWidth; // restart the animation
  root.classList.add(strength >= 2 ? 'shake-lg' : 'shake-sm');
  setTimeout(() => root.classList.remove('shake-sm', 'shake-lg'), 380);
}

function hitStop(root, ms = 75) {
  if (reducedMotion()) return;
  root.classList.add('hit-stop');
  setTimeout(() => root.classList.remove('hit-stop'), ms);
}

export function turnBanner(text, foe = false) {
  const node = document.createElement('div');
  node.className = `turn-flash${foe ? ' foe' : ''}`;
  node.textContent = text;
  fxLayer().append(node);
  node.animate([
    { transform: 'translate(-50%, -50%) scale(0.82)', opacity: 0, letterSpacing: '0.42em' },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, letterSpacing: '0.22em', offset: 0.28 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.72 },
    { transform: 'translate(-50%, -72%) scale(0.97)', opacity: 0 },
  ], { duration: 1050, easing: 'ease-out', fill: 'forwards' })
    .onfinish = () => node.remove();
}

// Diff the snapshot against post-action state and play the impact.
// context: { sourceSuit, critUids:Set, critHero:side|null,
//            damageOverride:Map(uid|'hero:side', amount), spell:id,
//            landedUid } — all optional.
export function playFx(root, before, state, context = {}) {
  const summary = {
    damage: 0, maxHit: 0, deaths: 0, heals: 0, shield: 0,
    frozen: 0, buffs: 0, heroHit: false, crit: false,
  };
  let mainTargetRect = null;
  const sourceColor = context.sourceSuit ? SUITS[context.sourceSuit].hue : '#c73e2e';
  const override = context.damageOverride || new Map();
  const now = new Map();
  for (const side of ['player', 'ai']) {
    for (const c of state[side].board) now.set(c.uid, { side, ...c });
  }

  // Heroes: damage (through shield), healing, shield gained.
  for (const side of ['player', 'ai']) {
    const old = before.heroes[side];
    const cur = state[side];
    const rect = rectOf(heroNode(root, side)) || old.rect;
    const hpLoss = Math.max(0, old.hp - cur.hp);
    const shieldLoss = Math.max(0, old.shield - cur.shield);
    const dmg = override.get(`hero:${side}`) ?? (hpLoss + shieldLoss);
    const crit = context.critHero === side;
    if (dmg > 0) {
      summary.damage += dmg;
      summary.maxHit = Math.max(summary.maxHit, dmg);
      summary.heroHit = true;
      if (crit) summary.crit = true;
      if (dmg >= summary.maxHit) mainTargetRect = rect;
      floater(rect, crit ? `-${dmg} ▲` : `-${dmg}`, crit ? 'crit' : 'hurt');
      burst(rect, sourceColor, 12 + dmg * 2, dmg >= 5 ? 1.35 : 1);
      ring(rect, crit ? '#c73e2e' : sourceColor);
      const node = heroNode(root, side);
      if (node) { node.classList.add('hit-flash'); setTimeout(() => node.classList.remove('hit-flash'), 360); }
    }
    const healed = Math.max(0, cur.hp - old.hp);
    if (healed > 0) {
      summary.heals += healed;
      floater(rect, `+${healed}`, 'heal');
      burst(rect, '#4a8f5d', 12, 0.85, 'mote');
    }
    const shieldGain = Math.max(0, cur.shield - old.shield);
    if (shieldGain > 0 && dmg === 0) {
      summary.shield += shieldGain;
      floater(rect, `⛨ +${shieldGain}`, 'shield');
      burst(rect, '#2f6f5e', 10, 0.8, 'mote');
      ring(rect, '#2f6f5e');
    }
  }

  // Creatures that were on the board before the action.
  for (const [uid, old] of before.creatures) {
    const cur = now.get(uid);
    const suitColor = SUITS[CARDS[old.id].suit].hue;
    if (!cur) {
      // Destroyed (a reborn Phoenix leaves a new Imp behind).
      const dmg = override.get(uid) ?? old.hp;
      summary.damage += dmg;
      summary.maxHit = Math.max(summary.maxHit, dmg);
      summary.deaths += 1;
      const crit = context.critUids?.has(uid);
      if (crit) summary.crit = true;
      if (dmg >= summary.maxHit) mainTargetRect = old.rect;
      deathGhost(old);
      floater(old.rect, crit ? `-${dmg} ▲` : `-${dmg}`, crit ? 'crit' : 'hurt');
      burst(old.rect, sourceColor, 20, 1.25, 'ember');
      burst(old.rect, suitColor, 12, 1);
      ring(old.rect, crit ? '#c73e2e' : sourceColor);
      continue;
    }
    const rect = rectOf(creatureNode(root, uid)) || old.rect;
    const dmg = override.get(uid) ?? Math.max(0, old.hp - cur.hp);
    if (dmg > 0 && cur.hp < old.hp) {
      summary.damage += dmg;
      summary.maxHit = Math.max(summary.maxHit, dmg);
      const crit = context.critUids?.has(uid);
      if (crit) summary.crit = true;
      if (dmg >= summary.maxHit) mainTargetRect = rect;
      floater(rect, crit ? `-${dmg} ▲` : `-${dmg}`, crit ? 'crit' : 'hurt');
      burst(rect, sourceColor, 12 + dmg * 2, dmg >= 5 ? 1.3 : 1);
      ring(rect, crit ? '#c73e2e' : sourceColor);
      const node = creatureNode(root, uid);
      if (node) { node.classList.add('hit-flash'); setTimeout(() => node.classList.remove('hit-flash'), 360); }
    } else if (cur.hp > old.hp || cur.atk > old.atk) {
      const label = cur.atk > old.atk
        ? `+${cur.atk - old.atk}/+${cur.hp - old.hp}` : `+${cur.hp - old.hp}`;
      summary.buffs += 1;
      if (cur.atk === old.atk) summary.heals += cur.hp - old.hp;
      floater(rect, label, 'heal');
      burst(rect, '#4a8f5d', 9, 0.75, 'mote');
    }
    if (cur.frozen > old.frozen) {
      summary.frozen += 1;
      floater(rect, '❄ Frozen', 'frost');
      burst(rect, '#2f7f9f', 14, 0.9, 'mote');
      ring(rect, '#2f7f9f');
    }
  }

  // Freshly landed creature: landing ring + suit sparks.
  if (context.landedUid && now.has(context.landedUid)) {
    const rect = rectOf(creatureNode(root, context.landedUid));
    const landed = now.get(context.landedUid);
    ring(rect, SUITS[CARDS[landed.id].suit].hue);
    burst(rect, SUITS[CARDS[landed.id].suit].hue, 10, 0.8);
  }

  // Spell theatre on top of the numbers.
  if (context.spell === 'inferno') {
    const foeSide = context.casterSide === 'ai' ? 'player' : 'ai';
    for (const c of state[foeSide].board) {
      burst(rectOf(creatureNode(root, c.uid)), '#e06a2e', 8, 1.1, 'ember');
    }
    const wash = document.createElement('div');
    wash.className = 'inferno-wash';
    fxLayer().append(wash);
    wash.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }],
      { duration: 620, easing: 'ease-out', fill: 'forwards' })
      .onfinish = () => wash.remove();
  }

  // Layout glide for survivors and hand cards that only shifted slots.
  for (const [uid, old] of before.creatures) {
    if (uid === context.attackerUid || uid === context.landedUid) continue;
    const node = creatureNode(root, uid);
    if (node) flipGlide(node, old.rect, rectOf(node));
  }
  {
    const used = new Set();
    root.querySelectorAll('.hand .card').forEach((node) => {
      const i = before.hand.findIndex((h, j) => h.id === node.dataset.handId && !used.has(j));
      if (i >= 0) { used.add(i); flipGlide(node, before.hand[i].rect, rectOf(node)); }
    });
    // Cards drawn during the action flip in from the deck.
    if (state.player.hand.length > before.hand.length) drawIn(root, 'player');
    if (state.ai.hand.length > before.oppHandCount) drawIn(root, 'ai');
  }

  // Attack charge along the real line to the target.
  if (context.attackerUid && mainTargetRect) {
    const node = creatureNode(root, context.attackerUid);
    if (node) charge(node, rectOf(node), mainTargetRect);
  } else if (context.attackSide && mainTargetRect) {
    for (const [uid, old] of before.creatures) {
      const cur = now.get(uid);
      if (old.side === context.attackSide && old.canAttack && cur && !cur.canAttack) {
        const node = creatureNode(root, uid);
        if (node) charge(node, rectOf(node), mainTargetRect);
        break;
      }
    }
  }

  // Played card flies in; the landed card waits under the ghost.
  if (context.flyFrom) {
    const landedNode = context.landedUid ? creatureNode(root, context.landedUid) : null;
    const toRect = landedNode ? rectOf(landedNode) : (context.flyToRect || mainTargetRect);
    flyCard(context.flyFrom, toRect, Boolean(context.spell));
    if (landedNode && !reducedMotion()) {
      landedNode.animate([
        { opacity: 0 }, { opacity: 0, offset: 0.78 }, { opacity: 1 },
      ], { duration: 420, easing: 'ease-out' });
    }
  }

  // Weight: hit-stop on any real blow, shake scaled to the hit.
  if (summary.maxHit >= 3 || summary.deaths > 0) hitStop(root, summary.maxHit >= 6 ? 95 : 70);
  if (summary.maxHit >= 7 || (summary.heroHit && summary.maxHit >= 5)) shakeTable(root, 2);
  else if (summary.maxHit >= 4 || (summary.heroHit && summary.maxHit >= 3)) shakeTable(root, 1);

  return summary;
}

// A played card flies from the hand to its landing spot (or, for a
// spell, streaks to its target and dissolves into the burst).
function flyCard(flyFrom, toRect, spell = false) {
  if (!flyFrom?.clone || !flyFrom.rect || !toRect || reducedMotion()) return;
  const ghost = flyFrom.clone;
  ghost.className = `${ghost.className} fly-ghost`;
  ghost.style.left = `${flyFrom.rect.x}px`;
  ghost.style.top = `${flyFrom.rect.y}px`;
  ghost.style.width = `${flyFrom.rect.w}px`;
  ghost.style.height = `${flyFrom.rect.h}px`;
  fxLayer().append(ghost);
  const dx = toRect.cx - flyFrom.rect.cx;
  const dy = toRect.cy - flyFrom.rect.cy;
  const scale = spell ? 0.42 : toRect.w / flyFrom.rect.w;
  ghost.animate([
    { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 34}px) rotate(${dx > 0 ? 4 : -4}deg) scale(${(1 + scale) / 2})`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${scale})`, opacity: spell ? 0 : 1 },
  ], { duration: spell ? 340 : 400, easing: 'cubic-bezier(0.22, 0.9, 0.28, 1)', fill: 'forwards' })
    .onfinish = () => ghost.remove();
}

// Attacker charges along the line to its target and rebounds.
function charge(node, fromRect, toRect) {
  if (!node || !fromRect || !toRect || reducedMotion()) return;
  const dx = (toRect.cx - fromRect.cx) * 0.52;
  const dy = (toRect.cy - fromRect.cy) * 0.52;
  node.style.zIndex = '12';
  const anim = node.animate([
    { transform: 'translate(0, 0) scale(1)' },
    { transform: `translate(${dx * 0.72}px, ${dy * 0.72 - 10}px) scale(1.07) rotate(${dx > 0 ? 2.5 : -2.5}deg)`, offset: 0.42 },
    { transform: `translate(${dx}px, ${dy}px) scale(1.1)`, offset: 0.58 },
    { transform: 'translate(0, 0) scale(1)' },
  ], { duration: 500, easing: 'cubic-bezier(0.3, 0.9, 0.3, 1)' });
  anim.onfinish = () => { node.style.zIndex = ''; };
}

// Cards that merely shifted because a neighbour landed or died glide
// to their new slot instead of teleporting (FLIP).
function flipGlide(node, oldRect, newRect) {
  if (!node || !oldRect || !newRect || reducedMotion()) return;
  const dx = oldRect.cx - newRect.cx;
  const dy = oldRect.cy - newRect.cy;
  if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
  node.animate([
    { transform: `translate(${dx}px, ${dy}px)` },
    { transform: 'translate(0, 0)' },
  ], { duration: 340, easing: 'cubic-bezier(0.22, 0.9, 0.28, 1)' });
}

// A freshly drawn card slides in from the deck side with a flip.
export function drawIn(root, side) {
  if (reducedMotion()) return;
  const nodes = side === 'player'
    ? root.querySelectorAll('.hand .card') : root.querySelectorAll('.opp-hand .card-back');
  const node = nodes[nodes.length - 1];
  if (!node) return;
  node.animate([
    { transform: 'translate(150px, -26px) rotate(9deg) scale(0.82)', opacity: 0 },
    { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
  ], { duration: 460, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1.15)' });
}

// Victory confetti in the table's porcelain colours; defeat gets a
// slow fall of ash-grey motes instead.
export function celebrate(won) {
  if (reducedMotion()) return;
  const colors = won
    ? ['#2f6f5e', '#c73e2e', '#e8b34b', '#7fb5a3', '#f2ddc4']
    : ['#8a948e', '#6b7f78', '#b9c2bb'];
  const host = fxLayer();
  const count = won ? 90 : 34;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'confetti';
    p.style.background = colors[i % colors.length];
    p.style.left = `${8 + Math.random() * 84}vw`;
    p.style.top = '-16px';
    const w = 5 + Math.random() * 6;
    p.style.width = `${w}px`;
    p.style.height = `${w * (0.45 + Math.random() * 0.8)}px`;
    host.append(p);
    const sway = (Math.random() - 0.5) * 180;
    p.animate([
      { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${sway * 0.5}px, 46vh) rotate(${220 + Math.random() * 260}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${sway}px, 104vh) rotate(${480 + Math.random() * 360}deg)`, opacity: won ? 0.9 : 0.35 },
    ], { duration: 2100 + Math.random() * 1300, delay: Math.random() * 650, easing: 'cubic-bezier(0.25, 0.6, 0.45, 1)', fill: 'forwards' })
      .onfinish = () => p.remove();
  }
}
