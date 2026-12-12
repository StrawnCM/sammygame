import './style.css'
import { Game } from './game.ts'
import { AsteroidsLevel } from './levels/asteroids.ts'
import { CanyonLevel } from './levels/canyon.ts'
import { GauntletLevel } from './levels/gauntlet.ts'
import { MazeLevel } from './levels/maze.ts'
import { NumberLineLevel } from './levels/numberline.ts'

const app = document.getElementById('app')!
new Game(app, [
  () => new CanyonLevel(),
  () => new AsteroidsLevel(),
  () => new NumberLineLevel(),
  () => new MazeLevel(),
  () => new GauntletLevel(),
])
