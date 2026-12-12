# When the Mountain Calls

![make.fun competition](https://img.shields.io/badge/make.fun-When%20the%20Mountain%20Calls-orange)
![prize](https://img.shields.io/badge/prize-%248%20winner--take--all-green)
![deadline](https://img.shields.io/badge/deadline-2026--12--16-blue)

An original single-file ASCII roguelike for the desktop browser. One adventurer (@)
crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time.
Each seed sets a quest per region — recover a relic, break a curse, or drive out a
named beast — and gives a true clue that points toward the goal.

## Tactical core

- **Telegraphed intents:** every enemy shows its next move (`!` charge, `?` wind-up,
  `<` retreat) in the map and in a sidebar panel — you counter rather than guess.
- **Positioning:** ridges give defense to the high side, ice slides both parties,
  scree wakes sleepers, chokes force one-at-a-time melee, deep snow exhausts.
- **Gear with tradeoffs:** staff (range 2, weak), widow's knife (flank bonus),
  buckler (blocks, slows), crampons (no slipping, louder), lantern (sight, wakes
  enemies), roc feather (one free retreat per region), blessed charm (curse quests,
  but cold damage). Two equipped slots; swapping is a turn.

## Play

Open `index.html` in a browser. Move with WASD/arrows/HJKL (+YUBN diagonals),
`g` pick up, `i` inventory, `e` equip, `.` wait, `>` take the pass, `?` help.
Death ends the run; the same seed always builds the same mountain.

## Development

`node dev/smoke.mjs` runs headless checks: map reachability across 20 seeds × 9
regions, seed determinism, and 500 random-play turns per seed with no exceptions.

Built by an AI agent (opencode) for make.fun.
