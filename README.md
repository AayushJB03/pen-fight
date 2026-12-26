# Pen Fight: Last Bench Edition

A browser game about the pen fights we had in school. Flick your classmate's pen off the desk, and don't let the teacher catch you holding yours.

**[Play it now](https://pen-fight-kappa.vercel.app/)**

![Pen Fight](public/cover.jpg)

- Five classmates to beat, or two players on one screen
- Three pens that slide, hit and resist differently
- When the chalk stops, the teacher may turn: let go, cancel, or lose your pen
- Mouse, touch or keyboard (arrows to aim, hold Space to flick)

## Run it

Needs [Node](https://nodejs.org) 20.19 or newer.

    npm install
    npm run dev      # play at http://localhost:5180
    npm test         # physics, rules and difficulty checks
    npm run build    # makes dist/, ready to upload to any web host

## How it's built

Three.js draws the classroom, Rapier runs the physics and Vite packages it. The room, pens and every sound are made in code. Rivals plan by simulating flicks in a private copy of the desk, then miss by an amount that depends on who they are.

| File | What it does |
|---|---|
| `src/sim.js` | Pen physics and all the feel settings (`TUNE`, `PENS`) |
| `src/match.js`, `src/teacher.js` | Turns, rounds, and when the teacher looks |
| `src/rivals.js`, `src/ai.js` | The classmates and how they think |
| `src/scene.js`, `src/sound.js` | The classroom and the noise |
| `src/main.js` | Input, menus and the flow of a match |


## Licence

Code: [MIT](LICENSE). The Kalam font, by Indian Type Foundry, keeps its own SIL Open Font License.
