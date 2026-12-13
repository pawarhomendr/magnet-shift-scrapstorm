import type { SimInput } from '../game/entities/types.ts';

export interface TouchInputState {
  moveX: number;
  moveY: number;
  attract: boolean;
  repel: boolean;
}

/**
 * Unifies Desktop (Keyboard + Mouse) and Mobile (Virtual Joystick + Buttons) input
 * into deterministic SimInput frames.
 */
export class InputController {
  private keys = new Set<string>();
  private pointerWorldX = 0;
  private pointerWorldY = 0;
  private pointerMoved = false;
  private leftMouseDown = false;
  private rightMouseDown = false;

  private attractToggled = false;
  private prevAttractRaw = false;
  private prevRepelRaw = false;

  readonly touch: TouchInputState = {
    moveX: 0,
    moveY: 0,
    attract: false,
    repel: false,
  };

  reset(): void {
    this.keys.clear();
    this.leftMouseDown = false;
    this.rightMouseDown = false;
    this.attractToggled = false;
    this.prevAttractRaw = false;
    this.prevRepelRaw = false;
    this.touch.moveX = 0;
    this.touch.moveY = 0;
    this.touch.attract = false;
    this.touch.repel = false;
  }

  onKeyDown(code: string): void {
    this.keys.add(code);
  }

  onKeyUp(code: string): void {
    this.keys.delete(code);
  }

  onPointerMove(worldX: number, worldY: number): void {
    this.pointerWorldX = worldX;
    this.pointerWorldY = worldY;
    this.pointerMoved = true;
  }

  onPointerButton(button: number, isDown: boolean): void {
    if (button === 0) {
      this.leftMouseDown = isDown;
    } else if (button === 2) {
      this.rightMouseDown = isDown;
    }
  }

  sample(
    playerX: number,
    playerY: number,
    attractMode: 'hold' | 'toggle',
    autoAimFallback: boolean,
  ): SimInput {
    let moveX = this.touch.moveX;
    let moveY = this.touch.moveY;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    const attractRaw =
      this.keys.has('Space') || this.leftMouseDown || this.touch.attract;
    const repelRaw =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.rightMouseDown ||
      this.touch.repel;

    const attractRising = attractRaw && !this.prevAttractRaw;
    const repelPressed = repelRaw && !this.prevRepelRaw;

    this.prevAttractRaw = attractRaw;
    this.prevRepelRaw = repelRaw;

    if (attractMode === 'toggle') {
      if (attractRising) {
        this.attractToggled = !this.attractToggled;
      }
      if (repelPressed) {
        this.attractToggled = false;
      }
    }

    const attract = attractMode === 'toggle' ? this.attractToggled : attractRaw;

    let hasExplicitAim = false;
    let aimAngle = 0;

    if (this.pointerMoved && (!autoAimFallback || Math.hypot(this.touch.moveX, this.touch.moveY) < 0.05)) {
      const dx = this.pointerWorldX - playerX;
      const dy = this.pointerWorldY - playerY;
      if (dx * dx + dy * dy > 16) {
        aimAngle = Math.atan2(dy, dx);
        hasExplicitAim = true;
      }
    }

    return {
      moveX,
      moveY,
      aimAngle,
      hasExplicitAim,
      attract,
      repelPressed,
      repelHeld: repelRaw,
    };
  }
}
