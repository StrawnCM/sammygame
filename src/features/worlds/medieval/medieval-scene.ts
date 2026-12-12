import Phaser from 'phaser'

interface MedievalSceneOptions {
  enemySpeed: number
  weaponDamage: number
  onPlayerHit: () => void
  onEnemyDefeated: () => void
}

const SCENE_KEY = 'medieval-end-scene'

export class MedievalScene extends Phaser.Scene {
  private options: MedievalSceneOptions
  private player?: Phaser.Physics.Arcade.Image
  private enemies: Phaser.Physics.Arcade.Image[] = []
  private keys?: Record<'W' | 'A' | 'S' | 'D' | 'SPACE', Phaser.Input.Keyboard.Key>
  private pausedForOverlay = false
  private hitCooldownUntil = 0
  private attackCooldownUntil = 0

  constructor(options: MedievalSceneOptions) {
    super(SCENE_KEY)
    this.options = options
  }

  create() {
    this.createTextures()
    this.add.rectangle(480, 310, 960, 620, 0x18311f)
    this.add.rectangle(480, 86, 960, 140, 0x2b5a32, 0.34)
    this.add.rectangle(480, 510, 960, 220, 0x635333, 0.3)

    this.player = this.physics.add
      .image(240, 320, 'medieval-player')
      .setCollideWorldBounds(true)
      .setDrag(900, 900)

    const keyboard = this.input.keyboard

    if (!keyboard) {
      throw new Error('Keyboard input is unavailable for Medieval End.')
    }

    this.keys = keyboard.addKeys('W,A,S,D,SPACE') as Record<
      'W' | 'A' | 'S' | 'D' | 'SPACE',
      Phaser.Input.Keyboard.Key
    >

    this.enemies = [
      this.createEnemy(660, 170),
      this.createEnemy(730, 470),
      this.createEnemy(520, 340),
    ]

    this.add
      .text(18, 18, 'WASD move. Space swings your sword.', {
        fontFamily: '"Trebuchet MS", sans-serif',
        fontSize: '18px',
        color: '#fff4d4',
        stroke: '#142015',
        strokeThickness: 4,
      })
      .setScrollFactor(0)
  }

  update(time: number) {
    if (!this.player || !this.keys) {
      return
    }

    if (this.pausedForOverlay) {
      this.player.setVelocity(0, 0)
      this.enemies.forEach((enemy) => enemy.setVelocity(0, 0))
      return
    }

    let velocityX = 0
    let velocityY = 0
    const speed = 180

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
    this.player.setVelocity(vector.x, vector.y)

    this.enemies.forEach((enemy) => {
      if (!enemy.active) {
        return
      }

      this.physics.moveToObject(enemy, this.player!, this.options.enemySpeed)

      if (
        Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player!.x, this.player!.y) <
          38 &&
        time > this.hitCooldownUntil
      ) {
        this.hitCooldownUntil = time + 1300
        this.options.onPlayerHit()
      }
    })

    if (this.keys.SPACE.isDown && time > this.attackCooldownUntil) {
      this.attackCooldownUntil = time + 320
      this.handleAttack()
    }
  }

  setInteractionPaused(value: boolean) {
    this.pausedForOverlay = value
  }

  updateCombatStats(enemySpeed: number, weaponDamage: number) {
    this.options.enemySpeed = enemySpeed
    this.options.weaponDamage = weaponDamage
  }

  private handleAttack() {
    if (!this.player) {
      return
    }

    this.enemies.forEach((enemy) => {
      if (!enemy.active) {
        return
      }

      const distance = Phaser.Math.Distance.Between(
        enemy.x,
        enemy.y,
        this.player!.x,
        this.player!.y,
      )

      if (distance > 70) {
        return
      }

      const currentHitPoints = Number(enemy.getData('hitPoints') ?? 10)
      const nextHitPoints = currentHitPoints - this.options.weaponDamage
      enemy.setData('hitPoints', nextHitPoints)
      enemy.setTint(nextHitPoints <= 0 ? 0xffffff : 0xffa373)

      if (nextHitPoints <= 0) {
        enemy.disableBody(true, true)
        this.options.onEnemyDefeated()
        this.time.delayedCall(1400, () => this.respawnEnemy(enemy))
      }
    })
  }

  private createEnemy(x: number, y: number) {
    const enemy = this.physics.add.image(x, y, 'medieval-enemy').setDrag(860, 860)
    enemy.setData('hitPoints', 10)
    return enemy
  }

  private respawnEnemy(enemy: Phaser.Physics.Arcade.Image) {
    enemy.enableBody(
      true,
      Phaser.Math.Between(440, 860),
      Phaser.Math.Between(120, 540),
      true,
      true,
    )
    enemy.clearTint()
    enemy.setData('hitPoints', 10)
  }

  private createTextures() {
    if (!this.textures.exists('medieval-player')) {
      const graphics = this.add.graphics()
      graphics.fillStyle(0x6ee5ff)
      graphics.fillRoundedRect(8, 6, 24, 28, 8)
      graphics.fillStyle(0xfff3d8)
      graphics.fillCircle(20, 16, 8)
      graphics.fillStyle(0xff9c52)
      graphics.fillRect(15, 32, 10, 10)
      graphics.generateTexture('medieval-player', 40, 44)
      graphics.destroy()
    }

    if (!this.textures.exists('medieval-enemy')) {
      const graphics = this.add.graphics()
      graphics.fillStyle(0xc5ff7a)
      graphics.fillRoundedRect(5, 8, 26, 22, 8)
      graphics.fillStyle(0x233610)
      graphics.fillCircle(12, 16, 2)
      graphics.fillCircle(24, 16, 2)
      graphics.generateTexture('medieval-enemy', 36, 36)
      graphics.destroy()
    }
  }
}
