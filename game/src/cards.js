// Card definitions for Emberfall Duels: four suits, each with its own colour,
// shape and flavour, so a card reads at a glance by more than its text.

export const SUITS = {
  ember: { name: 'Ember', shape: '▲', hue: '#ff7a3c', deep: '#7a2c10' },
  tide: { name: 'Tide', shape: '●', hue: '#3cb6ff', deep: '#0d3d63' },
  thorn: { name: 'Thorn', shape: '◆', hue: '#57d977', deep: '#14532a' },
  stone: { name: 'Stone', shape: '■', hue: '#b78cff', deep: '#3b2066' },
};

// kind: 'creature' fights on the board; 'spell' resolves at once.
// ability: swift = may attack the turn it is played; guard = enemies must
// attack it first; mend/spark/draw fire when the card is played.
export const CARDS = {
  cinder_imp:      { name: 'Cinder Imp',      suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, ability: 'swift', text: 'Swift. Strikes the turn it lands.' },
  ash_hound:       { name: 'Ash Hound',       suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, text: 'A nose for embers and ankles.' },
  pyre_knight:     { name: 'Pyre Knight',     suit: 'ember', kind: 'creature', cost: 4, atk: 5, hp: 4, ability: 'spark', text: 'On play: deal 1 damage to the enemy hero.' },
  ember_bolt:      { name: 'Ember Bolt',      suit: 'ember', kind: 'spell',    cost: 2, spell: 'bolt', text: 'Deal 3 damage to any creature or hero.' },
  tide_sprite:     { name: 'Tide Sprite',     suit: 'tide',  kind: 'creature', cost: 1, atk: 1, hp: 2, ability: 'draw', text: 'On play: draw a card.' },
  reef_guardian:   { name: 'Reef Guardian',   suit: 'tide',  kind: 'creature', cost: 3, atk: 2, hp: 6, ability: 'guard', text: 'Guard. Enemies must attack this first.' },
  wave_rider:      { name: 'Wave Rider',      suit: 'tide',  kind: 'creature', cost: 3, atk: 4, hp: 3, ability: 'swift', text: 'Swift. Rides in swinging.' },
  snare_current:   { name: 'Snare Current',   suit: 'tide',  kind: 'spell',    cost: 2, spell: 'snare', text: 'Freeze an enemy creature for a turn. Draw a card.' },
  thorn_scout:     { name: 'Thorn Scout',     suit: 'thorn', kind: 'creature', cost: 1, atk: 1, hp: 3, text: 'Quiet feet, sharp elbows.' },
  briar_beast:     { name: 'Briar Beast',     suit: 'thorn', kind: 'creature', cost: 3, atk: 3, hp: 5, ability: 'mend', text: 'On play: restore 3 health to your hero.' },
  grove_elder:     { name: 'Grove Elder',     suit: 'thorn', kind: 'creature', cost: 5, atk: 6, hp: 7, ability: 'mend', text: 'On play: restore 4 health to your hero.' },
  renew:           { name: 'Renew',           suit: 'thorn', kind: 'spell',    cost: 2, spell: 'renew', text: 'Restore 5 health. Draw a card.' },
  pebble_golem:    { name: 'Pebble Golem',    suit: 'stone', kind: 'creature', cost: 2, atk: 2, hp: 4, ability: 'guard', text: 'Guard. Small wall, big opinions.' },
  crystal_warden:  { name: 'Crystal Warden',  suit: 'stone', kind: 'creature', cost: 4, atk: 3, hp: 7, ability: 'guard', text: 'Guard. The gate holds.' },
  runesmith:       { name: 'Runesmith',       suit: 'stone', kind: 'creature', cost: 3, atk: 2, hp: 4, ability: 'draw', text: 'On play: draw a card.' },
  rally:           { name: 'Rally the Fallen', suit: 'stone', kind: 'spell',   cost: 3, spell: 'rally', text: 'Your creatures gain +2/+2.' },
  storm_drake:     { name: 'Storm Drake',     suit: 'tide',  kind: 'creature', cost: 6, atk: 7, hp: 6, ability: 'swift', text: 'Swift. The sky arrives all at once.' },
  magma_titan:     { name: 'Magma Titan',     suit: 'ember', kind: 'creature', cost: 7, atk: 8, hp: 9, ability: 'spark', text: 'On play: deal 2 damage to the enemy hero.' },
};

// One shared recipe for both duelists: 24 cards, curve 1-7.
export const DECK_RECIPE = [
  'cinder_imp', 'cinder_imp', 'tide_sprite', 'thorn_scout',
  'ash_hound', 'ash_hound', 'pebble_golem', 'ember_bolt',
  'reef_guardian', 'wave_rider', 'briar_beast', 'runesmith',
  'snare_current', 'renew', 'pyre_knight', 'crystal_warden',
  'rally', 'grove_elder', 'storm_drake', 'magma_titan',
  'tide_sprite', 'thorn_scout', 'ember_bolt', 'briar_beast',
];

export function cardDef(id) {
  return CARDS[id];
}
