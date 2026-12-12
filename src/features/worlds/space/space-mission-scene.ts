import Phaser from 'phaser'
import { SPACE_PLANETS } from '../../../lib/config/game-config'
import type { PlanetId } from '../../../lib/types/game'

interface SpaceMissionSceneOptions {
  onCoinCollect: () => void
  onPlanetReach: (planetId: PlanetId) => void
  discoveredPlanetIds: PlanetId[]
}

interface PlanetSpriteBundle {
  sprite: Phaser.Physics.Arcade.Image
  glow: Phaser.GameObjects.Arc
}

const SCENE_KEY = 'space-mission-scene'
const WORLD_WIDTH = 1900
const WORLD_HEIGHT = 1400
const PLANET_EXIT_DISTANCE = 96
const LANDING_REENTRY_COOLDOWN_MS = 400

const planetPositions: Array<{ x: number; y: number }> = [
  { x: 420, y: 320 },
  { x: 1220, y: 280 },
  { x: 1590, y: 710 },
  { x: 980, y: 1120 },
  { x: 320, y: 1020 },
]

export class SpaceMissionScene extends Phaser.Scene {
  private options: SpaceMissionSceneOptions
  private ship?: Phaser.Physics.Arcade.Image
  private keys?: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>
  private pausedForOverlay = false
  private activeLandingPlanetId: PlanetId | null = null
  private landingCooldownUntil = 0
  private planetSprites = new Map<PlanetId, PlanetSpriteBundle>()

  constructor(options: SpaceMissionSceneOptions) {
    super(SCENE_KEY)
    this.options = options
  }

  create() {
    this.createTextures()
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
    this.cameras.main.setBackgroundColor('#061025')
    this.createBackdrop()

    this.ship = this.physics.add
      .image(180, WORLD_HEIGHT / 2, 'space-ship')
      .setCircle(15)
      .setDrag(720, 720)
      .setMaxVelocity(260, 260)
      .setCollideWorldBounds(true)

    this.cameras.main.startFollow(this.ship, true, 0.08, 0.08)

    const keyboard = this.input.keyboard

    if (!keyboard) {
      throw new Error('Keyboard input is unavailable for Space Mission.')
    }

    this.keys = keyboard.addKeys('W,A,S,D') as Record<
      'W' | 'A' | 'S' | 'D',
      Phaser.Input.Keyboard.Key
    >

    const planetGroup = this.physics.add.staticGroup()

    SPACE_PLANETS.forEach((planet, index) => {
      const position = planetPositions[index]
      const glow = this.add
        .circle(position.x, position.y, 42, Number(`0x${planet.color.slice(1)}`), 0.24)
        .setBlendMode(Phaser.BlendModes.ADD)
      const sprite = planetGroup
        .create(position.x, position.y, `planet-${planet.id}`)
        .setScale(1)

      glow.setVisible(this.options.discoveredPlanetIds.includes(planet.id))
      this.planetSprites.set(planet.id, { sprite, glow })
      this.add
        .text(position.x, position.y + 52, planet.name, {
          fontFamily: '"Courier New", monospace',
          fontSize: '16px',
          color: '#f5fbff',
          stroke: '#030816',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
    })

    const coinGroup = this.physics.add.group()

    Array.from({ length: 24 }).forEach((_, index) => {
      const coin = coinGroup
        .create(
          150 + (index % 6) * 280 + Phaser.Math.Between(-40, 40),
          150 + Math.floor(index / 6) * 260 + Phaser.Math.Between(-40, 40),
          'space-coin',
        )
        .setScale(1)
      this.tweens.add({
        targets: coin,
        y: coin.y - 12,
        yoyo: true,
        duration: 900 + index * 18,
        repeat: -1,
      })
    })

    this.physics.add.overlap(this.ship, coinGroup, (_ship, coin) => {
      const collectible = coin as Phaser.Physics.Arcade.Image
      collectible.disableBody(true, true)
      this.options.onCoinCollect()
    })

    this.physics.add.overlap(this.ship, planetGroup, (_ship, planetBody) => {
      if (this.pausedForOverlay || this.time.now < this.landingCooldownUntil) {
        return
      }

      const planetBundle = [...this.planetSprites.entries()].find(
        ([, bundle]) => bundle.sprite === planetBody,
      )

      if (!planetBundle) {
        return
      }

      const [planetId] = planetBundle

      if (this.activeLandingPlanetId === planetId) {
        return
      }

      this.activeLandingPlanetId = planetId
      this.options.onPlanetReach(planetId)
    })

    this.add
      .text(18, 18, 'WASD to fly. Find planets and collect coins.', {
        fontFamily: '"Trebuchet MS", sans-serif',
        fontSize: '18px',
        color: '#f4f9ff',
        stroke: '#091427',
        strokeThickness: 5,
      })
      .setScrollFactor(0)
  }

  update() {
    if (!this.ship || !this.keys) {
      return
    }

    if (this.pausedForOverlay) {
      this.ship.setVelocity(0, 0)
      return
    }

    let velocityX = 0
    let velocityY = 0
    const speed = 245

    if (this.keys.A.isDown) {
      velocityX -= speed
    }

    if (this.keys.D.isDown) {
      velocityX += speed
    }

    if (this.keys.W.isDown) {
      velocityY -= speed
    }

    if (this.keys.S.isDown) {
      velocityY += speed
    }

    const vector = new Phaser.Math.Vector2(velocityX, velocityY).normalize().scale(speed)
    this.ship.setVelocity(vector.x, vector.y)

    if (vector.lengthSq() > 0) {
      this.ship.setRotation(vector.angle() + Math.PI / 2)
    }
  }

  setInteractionPaused(value: boolean) {
    const resumingFromPlanetId = this.activeLandingPlanetId
    this.pausedForOverlay = value

    if (!value && resumingFromPlanetId) {
      this.moveShipAwayFromPlanet(resumingFromPlanetId)
      this.landingCooldownUntil = this.time.now + LANDING_REENTRY_COOLDOWN_MS
      this.activeLandingPlanetId = null
    }
  }

  updateDiscoveredPlanets(discoveredPlanetIds: PlanetId[]) {
    this.options.discoveredPlanetIds = discoveredPlanetIds

    this.planetSprites.forEach((bundle, planetId) => {
      bundle.glow.setVisible(discoveredPlanetIds.includes(planetId))
    })
  }

  private createBackdrop() {
    this.add.rectangle(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 0x08122d).setOrigin(0)
    this.add.circle(300, 240, 160, 0x19456d, 0.18)
    this.add.circle(1450, 320, 220, 0x4c1c63, 0.16)
    this.add.circle(1260, 1060, 190, 0x5b3b14, 0.14)

    Array.from({ length: 260 }).forEach(() => {
      this.add.circle(
        Phaser.Math.Between(0, WORLD_WIDTH),
        Phaser.Math.Between(0, WORLD_HEIGHT),
        Phaser.Math.FloatBetween(1, 2.6),
        0xffffff,
        Phaser.Math.FloatBetween(0.22, 0.92),
      )
    })
  }

  private moveShipAwayFromPlanet(planetId: PlanetId) {
    if (!this.ship) {
      return
    }

    const planetBundle = this.planetSprites.get(planetId)

    if (!planetBundle) {
      return
    }

    const direction = new Phaser.Math.Vector2(
      this.ship.x - planetBundle.sprite.x,
      this.ship.y - planetBundle.sprite.y,
    )

    if (direction.lengthSq() < 1) {
      direction.set(-1, 0)
    }

    direction.normalize().scale(PLANET_EXIT_DISTANCE)

    this.ship.setPosition(
      Phaser.Math.Clamp(
        planetBundle.sprite.x + direction.x,
        20,
        WORLD_WIDTH - 20,
      ),
      Phaser.Math.Clamp(
        planetBundle.sprite.y + direction.y,
        20,
        WORLD_HEIGHT - 20,
      ),
    )
    this.ship.setVelocity(0, 0)
  }

  private createTextures() {
    if (!this.textures.exists('space-ship')) {
      const graphics = this.add.graphics()
      graphics.fillStyle(0xfff0ad)
      graphics.fillTriangle(18, 2, 34, 34, 2, 34)
      graphics.fillStyle(0x4ac4ff)
      graphics.fillTriangle(18, 10, 26, 30, 10, 30)
      graphics.fillStyle(0xff8f4a)
      graphics.fillTriangle(14, 34, 18, 46, 22, 34)
      graphics.generateTexture('space-ship', 36, 46)
      graphics.destroy()
    }

    if (!this.textures.exists('space-coin')) {
      const graphics = this.add.graphics()
      graphics.fillStyle(0xffe24d)
      graphics.fillCircle(10, 10, 8)
      graphics.lineStyle(2, 0xfff8bb)
      graphics.strokeCircle(10, 10, 8)
      graphics.generateTexture('space-coin', 20, 20)
      graphics.destroy()
    }

    SPACE_PLANETS.forEach((planet) => {
      const textureKey = `planet-${planet.id}`

      if (this.textures.exists(textureKey)) {
        return
      }

      const graphics = this.add.graphics()
      graphics.fillStyle(Number(`0x${planet.color.slice(1)}`))
      graphics.fillCircle(48, 48, 32)
      graphics.lineStyle(8, Number(`0x${planet.accent.slice(1)}`), 0.95)
      graphics.strokeEllipse(48, 48, 88, 28)
      graphics.lineStyle(2, 0xffffff, 0.65)
      graphics.strokeCircle(48, 48, 32)
      graphics.generateTexture(textureKey, 96, 96)
      graphics.destroy()
    })
  }
}
