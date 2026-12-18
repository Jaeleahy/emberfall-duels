# Emberfall Duels

![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/Jaeleahy/emberfall-duels/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/Jaeleahy/emberfall-duels/reward.svg)

Entry for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

A complete one-player card duel against the Ashen Court, an AI opponent.
Four suits — Ember ▲, Tide ●, Thorn ◆, Stone ■ — each with its own colour,
shape and temper. Spend growing energy to summon creatures and cast spells,
trade blows through Guard walls, freeze the Court's biggest threat, rally
your board, and cut its 30 life to zero before it cuts yours.

Version 2 adds an element wheel (Ember burns Thorn, Thorn drinks Tide,
Tide quenches Ember, +1 combat damage), hero powers (Kindle vs the
Court's drain), 3-card combos that grant shield, rarity tiers with
totem-glyph card art, six new cards (Inferno, Ember Phoenix, Tide
Leviathan, Bloom Dryad, Aegis of Dawn, Stone Colossus — 24 unique
cards in a 28-card deck), three difficulties, and a smarter Court.

## Play

Serve `game/` with any static server and open `index.html`, or open the file
directly in a desktop browser. No network, no build step, no dependencies.

- Click a card in your hand to play it (keys 1–8 work too).
- Click a glowing creature, then click its target: an enemy creature, or
  the Court's portrait when no Guard blocks the way.
- Space or the End turn button hands over to the AI. Esc cancels a choice.
- Swift creatures attack the turn they land; Guard must be attacked first;
  spells burn, snare, heal and rally.
- Press H (or the Kindle button) for your hero power; chain 3 cards in
  one turn for +3 shield; mind the element wheel when trading.

## Layout

- `game/index.html` — the page; `game/src/` holds the game split by job:
  `cards.js` (the 18 cards and four suits), `engine.js` (rules and the AI),
  `render.js` (the table), `main.js` (input and turn flow), `fx.js`
  (impact feedback), `audio.js` (synthesized sound), `styles.css`.
- `screenshots/` — title, mid-duel table, victory and defeat, rendered by
  the game's own code (`?shot=title|table|win|loss`).
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.

## v3 — painted edition

Every one of the 24 cards now carries its own original painted
illustration (`game/assets/`), the heroes have painted portraits, and
the duel is fought over a burning arena backdrop. Card layout was
rebuilt so names, suits, keywords and rules text never collide.

## v4 — porcelain palette

The table was repainted light: rice-paper ground, celadon-green primary,
vermilion accent and ink text — an East-Asian porcelain look that stands
apart from the field's dark tables while keeping every card readable.
The painted art is lightly toned to sit on the paper ground.

## v5 — impact, animation and art pass

Every action now lands: damage/heal/shield floaters (element-edge hits
read bigger in vermilion), suit-coloured particle bursts, impact rings,
death ghosts that dissolve, hit-stop and scaled screen shake on heavy
blows, and Inferno washes the board in flame. Cards fly from hand to
board, attackers charge along the line to their target, neighbours
glide when the board reflows, drawn cards flip in from the deck, turns
announce themselves, and victory rains porcelain confetti. Sound is
layered to match — thump under hits, distinct spell/heal/shield/death
voices, all synthesized. Eight illustrations were repainted brighter
in the celadon-and-vermilion palette (both hero portraits, Inferno,
Crystal Warden, Stone Colossus, Thorn Scout, Aegis, Rally — no more
duplicated art) and the rest were re-graded to sit on the paper ground.

## License

MIT, see `LICENSE`.
