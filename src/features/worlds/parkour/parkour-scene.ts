import Phaser from 'phaser'

interface ParkourSceneOptions {
  jumpBoost: number
  onCoinCollect: () => void
  onFall: () => void
  onFinish: () => void
}

const SCENE_KEY = 'parkour-ice-cream-scene'
const BASE_JUMP_VELOCITY = -380

interface PlatformDefinition {
  x: number
  y: number
  width: number
  height: number
  textureKey: string
}

const platforms: PlatformDefinition[] = [
  { x: 120, y: 560, width: 220, height: 40, textureKey: 'platform-tub' },
  { x: 420, y: 500, width: 160, height: 28, textureKey: 'platform-cone' },
  { x: 700, y: 440, width: 190, height: 28, textureKey: 'platform-slushie' },
  { x: 980, y: 380, width: 180, height: 28, textureKey: 'platform-cone' },
  { x: 1280, y: 470, width: 200, height: 34, textureKey: 'platform-slushie' },
  { x: 1600, y: 420, width: 240, height: 38, textureKey: 'platform-tub' },
]

export class ParkourScene extends Phaser.Scene {
  private options: ParkourSceneOptions
  private player?: Phaser.Physics.Arcade.Image
  private keys?: Record<'W' | 'A' | 'D' | 'SPACE', Phaser.Input.Keyboard.Key>
  private pausedForOverlay = false
  private checkpoint = { x: 120, y: 510 }
  private finishTriggered = false

  constructor(options: ParkourSceneOptions) {
    super(SCENE_KEY)
    this.options = options
  }

  create() {
    this.createTextures()
    this.physics.world.setBounds(0, 0, 1850, 740)
    this.cameras.main.setBounds(0, 0, 1850, 740)

    this.add.rectangle(925, 370, 1850, 740, 0x1b1736)
    this.add.rectangle(925, 120, 1850, 240, 0x41256f, 0.32)
    this.add.rectangle(925, 620, 1850, 250, 0x5a2b12, 0.22)

    const particleManager = this.add.particles(0, 0, 'sprinkle', {
      x: { min: 0, max: 1850 },
      y: -10,
      speedY: { min: 110, max: 180 },
      speedX: { min: -10, max: 10 },
      scale: { start: 0.8, end: 0.3 },
      lifespan: 2600,
      quantity: 2,
      tint: [0xff7ad9, 0xffd95e, 0x7be7ff],
      frequency: 110,
    })
    particleManager.setDepth(3)

    const platformGroup = this.physics.add.staticGroup()
    platforms.forEach((platform) => {
      platformGroup
        .create(platform.x, platform.y, platform.textureKey)
        .setDisplaySize(platform.width, platform.height)
        .refreshBody()
    })

    this.player = this.physics.add
      .image(this.checkpoint.x, this.checkpoint.y, 'parkour-player')
      .setCollideWorldBounds(false)
      .setBounce(0.03)
      .setGravityY(900)

    this.physics.add.collider(this.player, platformGroup)

    const coinGroup = this.physics.add.staticGroup()
    ;[
      [360, 450],
      [650, 390],
      [940, 330],
      [1230, 410],
      [1490, 360],
    ].forEach(([x, y]) => {
      coinGroup.create(x, y, 'parkour-coin')
    })

    this.physics.add.overlap(this.player, coinGroup, (_player, coin) => {
      const collectible = coin as Phaser.Physics.Arcade.Image
      collectible.disableBody(true, true)
      this.options.onCoinCollect()
    })

    const finishPortal = this.physics.add.staticImage(1720, 346, 'finish-portal')
    this.physics.add.overlap(this.player, finishPortal, () => {
      if (!this.finishTriggered) {
        this.finishTriggered = true
        this.options.onFinish()
      }
    })

    const keyboard = this.input.keyboard

    if (!keyboard) {
      throw new Error('Keyboard input is unavailable for Parkour Ice Cream.')
    }

    this.keys = keyboard.addKeys('W,A,D,SPACE') as Record<
      'W' | 'A' | 'D' | 'SPACE',
      Phaser.Input.Keyboard.Key
    >

    this.cameras.main.startFollow(this.player, true, 0.08, 0.08)

    this.add
      .text(18, 18, 'A/D move. W jumps. Reach the portal.', {
        fontFamily: '"Trebuchet MS", sans-serif',
        fontSize: '18px',
        color: '#fff5ee',
        stroke: '#321b2d',
        strokeThickness: 4,
      })
      .setScrollFactor(0)
      .setDepth(6)
  }

  update() {
    if (!this.player || !this.keys) {
      return
    }

    if (this.pausedForOverlay) {
      this.player.setVelocityX(0)
      return
    }

    const speed = 210

    if (this.keys.A.isDown) {
      this.player.setVelocityX(-speed)
    } else if (this.keys.D.isDown) {
      this.player.setVelocityX(speed)
    } else {
      this.player.setVelocityX(0)
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body
    const canJump = body.blocked.down || body.touching.down

    if ((this.keys.W.isDown || this.keys.SPACE.isDown) && canJump) {
      this.player.setVelocityY(BASE_JUMP_VELOCITY - this.options.jumpBoost)
    }

    if (this.player.x > 860 && this.player.x < 1080) {
      this.checkpoint = { x: 980, y: 330 }
    } else if (this.player.x > 1350) {
      this.checkpoint = { x: 1600, y: 360 }
    }

    if (this.player.y > 760 && !this.pausedForOverlay) {
      this.pausedForOverlay = true
      this.options.onFall()
    }
  }

  setInteractionPaused(value: boolean) {
    this.pausedForOverlay = value
  }

  respawnAtCheckpoint() {
    if (!this.player) {
      return
    }

    this.player.setPosition(this.checkpoint.x, this.checkpoint.y)
    this.player.setVelocity(0, 0)
    this.pausedForOverlay = false
  }

  updateJumpBoost(jumpBoost: number) {
    this.options.jumpBoost = jumpBoost
  }

  resetRun() {
    this.finishTriggered = false
    this.checkpoint = { x: 120, y: 510 }
    this.respawnAtCheckpoint()
  }

  private createTextures() {
    if (!this.textures.exists('parkour-player')) {
      const graphics = this.add.graphics()
      graphics.fillStyle(0xff7ad9)
      graphics.fillRoundedRect(8, 10, 20, 24, 8)
      graphics.fillStyle(0xfff2e4)
      graphics.fillCircle(18, 18, 8)
      graphics.generateTexture('parkour-player', 38, 42)
      graphics.destroy()
    }

    if (!this.textures.exists('parkour-coin')) {
      const graphics = this.add.graphics()
      graphics.fillStyle(0xffef67)
      graphics.fillCircle(9, 9, 8)
      graphics.lineStyle(2, 0xffffff)
      graphics.strokeCircle(9, 9, 8)
      graphics.generateTexture('parkour-coin', 18, 18)
      graphics.destroy()
    }

    if (!this.textures.exists('sprinkle')) {
      const graphics = this.add.graphics()
      graphics.fillStyle(0xffffff)
      graphics.fillRect(0, 0, 3, 10)
      graphics.generateTexture('sprinkle', 3, 10)
      graphics.destroy()
    }

    if (!this.textures.exists('finish-portal')) {
      const graphics = this.add.graphics()
      graphics.fillStyle(0x91f8ff, 0.2)
      graphics.fillEllipse(28, 36, 42, 72)
      graphics.lineStyle(6, 0x6be6ff)
      graphics.strokeEllipse(28, 36, 42, 72)
      graphics.generateTexture('finish-portal', 56, 72)
      graphics.destroy()
    }

    const platformTextures = [
      ['platform-tub', 0xffd2f1],
      ['platform-cone', 0xffbb73],
      ['platform-slushie', 0x8fe9ff],
    ] as const

    platformTextures.forEach(([key, color]) => {
      if (this.textures.exists(key)) {
        return
      }

      const graphics = this.add.graphics()
      graphics.fillStyle(color)
      graphics.fillRoundedRect(0, 0, 220, 40, 16)
      graphics.lineStyle(4, 0xffffff, 0.7)
      graphics.strokeRoundedRect(0, 0, 220, 40, 16)
      graphics.generateTexture(key, 220, 40)
      graphics.destroy()
    })
  }
}
