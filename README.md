# Sammy’s Game · Mental Math Arcade

Open **sammygame.html** in a desktop browser. It runs offline without an account, a server or an install. **Tap or hold Space to fire in every round.** The campaign begins with Skull Shooter. Pick a round on the title screen to practice it independently. Press **P** or **Esc** to pause, resume or return to the title.

| Round | Controls | Goal |
| --- | --- | --- |
| 1 · Skull Shooter | Aim with the mouse | Fire with Space or click to hit skulls and red tarantulas on all four tunnel surfaces. Solve short problems to reload. |
| 2 · Asteroid Dodge | WASD or arrows | Dodge or blast rocks, repair shields and fly through bonus gates. |
| 3 · Neon Highway | Left/right, A/D or click | Dodge or clear red cars with Space and collect gold. When traffic clears, choose the answer lane before the countdown ends. Clear six gates. |
| 4 · Ghost Maze | WASD or arrows | Fire a pulse to briefly stun nearby ghosts. Eat the matching answer and escape the ghosts. |
| 5 · Moon Hopper | Click a pad or move with left/right and launch with Enter | Rescue six moonlings. Time the launch with the golden comet for extra coins. The landing has no time limit. After rescues two and four, steer left or right and blast incoming meteors. |
| 6 · Final Gauntlet | WASD or arrows to move, Space or click to fire | Dodge three different attack patterns. At half health, each boss stops and presents a question. Solve it to break the shield and get double power. A miss triggers a short dodge before retrying. |

## Grade 5 mental math

The skill packs cover tables through 12, exact inverse division, fraction and decimal comparisons, parts of small sets, place value, rounding, short expressions and one-step stories. The difficulty setting changes the range while keeping calculation sizes small. Ghost Maze prioritizes fast recall when table facts are enabled.

Use Grown-Ups to choose topics, speed, sound and difficulty. Progress is saved in this browser. A local file and a hosted site may have separate saves. The game uses the existing V3 storage key for compatibility.

## Development

Use Node 22.12 or newer. From the project root run:

```sh
npm ci
npm run dev
npm test
npm run build
```

Edit the TypeScript in **src/**. The production build refreshes the standalone **sammygame.html** in the project root. Commit that file alongside the source. The generated **dist/index.html** contains the same game.

- **src/main.ts** defines the campaign order.
- **src/game.ts** manages rounds, score, saves and transitions.
- **src/levels/** contains the playable rounds and their tests.
- **src/math/** contains question generators, grading and tests.
- **src/core/** and **src/ui/** handle input, sound, persistence, screens and prompts.

For static hosting, publish only **sammygame.html**. No deployment runs from the game itself. The optional local Archive folder is excluded from version control.
