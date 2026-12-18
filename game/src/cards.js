// Card definitions for Emberfall Duels v2: four suits with an element
// wheel (Ember burns Thorn, Thorn drinks Tide, Tide quenches Ember;
// Stone stands outside the wheel), rarity tiers, and a totem glyph per
// card so every creature reads at a glance by more than its text.

export const SUITS = {
  ember: { name: 'Ember', shape: '▲', hue: '#c73e2e', deep: '#8c2417', beats: 'thorn' },
  tide: { name: 'Tide', shape: '●', hue: '#2f7f9f', deep: '#1c4e63', beats: 'ember' },
  thorn: { name: 'Thorn', shape: '◆', hue: '#4a8f5d', deep: '#2c5c3a', beats: 'tide' },
  stone: { name: 'Stone', shape: '■', hue: '#6b7f78', deep: '#3f524b', beats: null },
};

export const RARITIES = {
  common: { name: 'Common', gem: '◆', color: '#9a8f76' },
  rare: { name: 'Rare', gem: '◆', color: '#2f7f9f' },
  epic: { name: 'Epic', gem: '◆', color: '#8c5a7a' },
  legendary: { name: 'Legendary', gem: '★', color: '#c73e2e' },
};

// kind: 'creature' fights on the board; 'spell' resolves at once.
// ability: swift = attacks the turn it lands; guard = must be attacked
// first; mend/spark/draw fire on play; reborn = rises as a Cinder Imp;
// bloom = heals your whole board on play.
export const CARDS = {
  cinder_imp:      { name: 'Cinder Imp',      suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, rarity: 'common', glyph: '♟', ability: 'swift', text: 'Swift. Strikes the turn it lands.' },
  ash_hound:       { name: 'Ash Hound',       suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, rarity: 'common', glyph: '♞', text: 'A nose for embers and ankles.' },
  pyre_knight:     { name: 'Pyre Knight',     suit: 'ember', kind: 'creature', cost: 4, atk: 5, hp: 4, rarity: 'rare', glyph: '♜', ability: 'spark', text: 'On play: deal 1 damage to the enemy hero.' },
  ember_bolt:      { name: 'Ember Bolt',      suit: 'ember', kind: 'spell',    cost: 2, rarity: 'common', glyph: '⚡', spell: 'bolt', text: 'Deal 3 damage to any creature or hero.' },
  inferno:         { name: 'Inferno',         suit: 'ember', kind: 'spell',    cost: 4, rarity: 'epic', glyph: '☄', spell: 'inferno', text: 'Deal 2 damage to every enemy creature.' },
  phoenix:         { name: 'Ember Phoenix',   suit: 'ember', kind: 'creature', cost: 5, atk: 5, hp: 4, rarity: 'epic', glyph: '♛', ability: 'reborn', text: 'Reborn: rises from its ashes as a Cinder Imp.' },
  tide_sprite:     { name: 'Tide Sprite',     suit: 'tide',  kind: 'creature', cost: 1, atk: 1, hp: 2, rarity: 'common', glyph: '✧', ability: 'draw', text: 'On play: draw a card.' },
  reef_guardian:   { name: 'Reef Guardian',   suit: 'tide',  kind: 'creature', cost: 3, atk: 2, hp: 6, rarity: 'rare', glyph: '♜', ability: 'guard', text: 'Guard. Enemies must attack this first.' },
  wave_rider:      { name: 'Wave Rider',      suit: 'tide',  kind: 'creature', cost: 3, atk: 4, hp: 3, rarity: 'common', glyph: '♞', ability: 'swift', text: 'Swift. Rides in swinging.' },
  snare_current:   { name: 'Snare Current',   suit: 'tide',  kind: 'spell',    cost: 2, rarity: 'common', glyph: '◎', spell: 'snare', text: 'Freeze an enemy creature for a turn. Draw a card.' },
  leviathan:       { name: 'Tide Leviathan',  suit: 'tide',  kind: 'creature', cost: 7, atk: 8, hp: 8, rarity: 'legendary', glyph: '♚', ability: 'draw', text: 'On play: draw a card. The deep stands up.' },
  thorn_scout:     { name: 'Thorn Scout',     suit: 'thorn', kind: 'creature', cost: 1, atk: 1, hp: 3, rarity: 'common', glyph: '♟', text: 'Quiet feet, sharp elbows.' },
  briar_beast:     { name: 'Briar Beast',     suit: 'thorn', kind: 'creature', cost: 3, atk: 3, hp: 5, rarity: 'common', glyph: '♞', ability: 'mend', text: 'On play: restore 3 health to your hero.' },
  grove_elder:     { name: 'Grove Elder',     suit: 'thorn', kind: 'creature', cost: 5, atk: 6, hp: 7, rarity: 'rare', glyph: '♝', ability: 'mend', text: 'On play: restore 4 health to your hero.' },
  dryad:           { name: 'Bloom Dryad',     suit: 'thorn', kind: 'creature', cost: 3, atk: 2, hp: 4, rarity: 'rare', glyph: '❀', ability: 'bloom', text: 'Bloom: heal your hero and creatures for 2.' },
  renew:           { name: 'Renew',           suit: 'thorn', kind: 'spell',    cost: 2, rarity: 'common', glyph: '✚', spell: 'renew', text: 'Restore 5 health. Draw a card.' },
  pebble_golem:    { name: 'Pebble Golem',    suit: 'stone', kind: 'creature', cost: 2, atk: 2, hp: 4, rarity: 'common', glyph: '♟', ability: 'guard', text: 'Guard. Small wall, big opinions.' },
  crystal_warden:  { name: 'Crystal Warden',  suit: 'stone', kind: 'creature', cost: 4, atk: 3, hp: 7, rarity: 'rare', glyph: '♜', ability: 'guard', text: 'Guard. The gate holds.' },
  runesmith:       { name: 'Runesmith',       suit: 'stone', kind: 'creature', cost: 3, atk: 2, hp: 4, rarity: 'common', glyph: '⚒', ability: 'draw', text: 'On play: draw a card.' },
  rally:           { name: 'Rally the Fallen', suit: 'stone', kind: 'spell',   cost: 3, rarity: 'rare', glyph: '⚑', spell: 'rally', text: 'Your creatures gain +2/+2.' },
  aegis:           { name: 'Aegis of Dawn',   suit: 'stone', kind: 'spell',    cost: 2, rarity: 'rare', glyph: '⛨', spell: 'aegis', text: 'Gain 6 shield. Draw a card.' },
  colossus:        { name: 'Stone Colossus',  suit: 'stone', kind: 'creature', cost: 6, atk: 5, hp: 10, rarity: 'epic', glyph: '♜', ability: 'guard', text: 'Guard. Mountains do not hurry.' },
  storm_drake:     { name: 'Storm Drake',     suit: 'tide',  kind: 'creature', cost: 6, atk: 7, hp: 6, rarity: 'epic', glyph: '♛', ability: 'swift', text: 'Swift. The sky arrives all at once.' },
  magma_titan:     { name: 'Magma Titan',     suit: 'ember', kind: 'creature', cost: 7, atk: 8, hp: 9, rarity: 'legendary', glyph: '♚', ability: 'spark', text: 'On play: deal 2 damage to the enemy hero.' },
};

// One shared recipe for both duelists: 28 cards, curve 1-7, every suit
// and rarity represented so the element wheel always matters.
export const DECK_RECIPE = [
  'cinder_imp', 'cinder_imp', 'tide_sprite', 'thorn_scout',
  'ash_hound', 'ash_hound', 'pebble_golem', 'ember_bolt',
  'reef_guardian', 'wave_rider', 'briar_beast', 'runesmith',
  'snare_current', 'renew', 'dryad', 'aegis',
  'pyre_knight', 'crystal_warden', 'rally', 'inferno',
  'phoenix', 'grove_elder', 'colossus', 'storm_drake',
  'leviathan', 'magma_titan', 'tide_sprite', 'ember_bolt',
];

export function cardDef(id) {
  return CARDS[id];
}

// +1 combat damage when the attacker's suit beats the defender's.
export function elementBonus(attackerSuit, defenderSuit) {
  return SUITS[attackerSuit].beats === defenderSuit ? 1 : 0;
}
