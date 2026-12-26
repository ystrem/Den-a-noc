import { Injectable, OnDestroy, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ANCIENT_CODE_SPELLS, ActiveView, RADIAL_MESSAGES } from '../models/game.data';
import { AudioSynth } from './audio-synth';
import { GameState } from './game-state';

const NAV_TABS: ActiveView[] = ['arena', 'editor', 'controls', 'world'];

@Injectable({ providedIn: 'root' })
export class GamepadUi implements OnDestroy {
  private readonly state = inject(GameState);
  private readonly audio = inject(AudioSynth);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private rafId = 0;
  private disposed = false;
  private lastTick = 0;
  private navRepeatTimer = 0;
  private actionLockTimer = 0;
  private prevButtons: boolean[] = [];
  private focusedEl: HTMLElement | null = null;
  private lastMode: 'menu' | 'wheel' | 'tab' | 'arena' = 'menu';

  constructor() {
    if (this.isBrowser) {
      this.lastTick = performance.now();
      this.loop();
    }
  }

  ngOnDestroy(): void {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.clearFocusRing();
  }

  private loop = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTick) / 1000);
    this.lastTick = now;

    this.poll(dt);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private getCurrentMode(): 'menu' | 'wheel' | 'tab' | 'arena' {
    if (this.state.radialOpen() || this.state.ancientWheelOpen()) return 'wheel';
    if (this.state.inMainMenu()) return 'menu';
    if (this.state.activeView() !== 'arena') return 'tab';
    return 'arena';
  }

  private poll(dt: number): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    const connected = pads.filter((p): p is Gamepad => Boolean(p && p.connected));

    if (this.state.connectedGamepadCount() !== connected.length) {
      this.state.connectedGamepadCount.set(connected.length);
      this.state.connectedGamepadName.set(connected[0]?.id ?? null);
    }

    if (connected.length === 0) {
      this.clearFocusRing();
      return;
    }

    const gp = connected[0];
    const pressed = (i: number) => Boolean(gp.buttons[i]?.pressed);
    const just = (i: number) => pressed(i) && !this.prevButtons[i];
    const dead = (v: number) => (Math.abs(v) < 0.35 ? 0 : v);

    const mode = this.getCurrentMode();
    if (mode !== this.lastMode) {
      this.lastMode = mode;
      this.actionLockTimer = 0.2;
      this.navRepeatTimer = 0.16;
      if (mode === 'arena' || mode === 'wheel') {
        this.clearFocusRing();
      } else {
        this.ensureValidFocus(mode);
      }
    }

    if (this.navRepeatTimer > 0) this.navRepeatTimer -= dt;
    if (this.actionLockTimer > 0) this.actionLockTimer -= dt;

    // Global 3-lines Menu/Options button (button 9): starts game from main menu, toggles Messages wheel in-game
    if (just(9) && this.actionLockTimer <= 0) {
      if (this.state.inMainMenu()) {
        this.state.startGame();
        this.audio.playWingFlap();
      } else if (this.state.radialOpen() || this.state.ancientWheelOpen()) {
        this.state.radialOpen.set(false);
        this.state.ancientWheelOpen.set(false);
      } else if (this.state.activeView() !== 'arena') {
        this.state.activeView.set('arena');
        this.state.radialOpen.set(true);
      } else {
        this.state.radialOpen.set(true);
      }
      this.actionLockTimer = 0.28;
      this.prevButtons = gp.buttons.map((b) => Boolean(b?.pressed));
      return;
    }

    // Global Select / View button (button 8): toggle Main Menu
    if (just(8) && this.actionLockTimer <= 0) {
      if (this.state.inMainMenu()) {
        this.state.startGame();
        this.audio.playWingFlap();
      } else {
        this.state.openMainMenu();
      }
      this.actionLockTimer = 0.28;
      this.prevButtons = gp.buttons.map((b) => Boolean(b?.pressed));
      return;
    }

    const lx = dead(gp.axes[0] ?? 0);
    const ly = dead(gp.axes[1] ?? 0);
    const up = just(12) || (pressed(12) && this.navRepeatTimer <= 0) || (ly < -0.5 && this.navRepeatTimer <= 0);
    const down = just(13) || (pressed(13) && this.navRepeatTimer <= 0) || (ly > 0.5 && this.navRepeatTimer <= 0);
    const left = just(14) || (pressed(14) && this.navRepeatTimer <= 0) || (lx < -0.5 && this.navRepeatTimer <= 0);
    const right = just(15) || (pressed(15) && this.navRepeatTimer <= 0) || (lx > 0.5 && this.navRepeatTimer <= 0);

    if (mode === 'wheel') {
      this.handleWheelInput(gp, just, up, down, left, right);
    } else if (mode === 'menu' || mode === 'tab') {
      this.handleMenuAndTabInput(mode, just, up, down, left, right);
    }

    this.prevButtons = gp.buttons.map((b) => Boolean(b?.pressed));
  }

  private handleWheelInput(
    gp: Gamepad,
    just: (i: number) => boolean,
    up: boolean,
    down: boolean,
    left: boolean,
    right: boolean
  ): void {
    const isAncient = this.state.ancientWheelOpen();
    const items: { id: string; angle: number }[] = isAncient ? ANCIENT_CODE_SPELLS : RADIAL_MESSAGES;

    // Direct analog stick angle aiming
    const rawX = gp.axes[0] ?? 0;
    const rawY = gp.axes[1] ?? 0;
    const mag = Math.hypot(rawX, rawY);
    if (mag > 0.45) {
      let deg = (Math.atan2(rawY, rawX) * 180) / Math.PI + 90;
      deg = ((deg % 360) + 360) % 360;
      let best = items[0];
      let bestDiff = 999;
      for (const it of items) {
        const d = Math.abs(((deg - it.angle + 540) % 360) - 180);
        if (d < bestDiff) {
          bestDiff = d;
          best = it;
        }
      }
      this.state.radialHoveredId.set(best.id);
    } else if (up || down || left || right) {
      // D-Pad steps cleanly around wheel items
      const idx = Math.max(0, items.findIndex((i) => i.id === this.state.radialHoveredId()));
      const step = right || down ? 1 : -1;
      const next = (idx + step + items.length) % items.length;
      this.state.radialHoveredId.set(items[next].id);
      this.navRepeatTimer = 0.2;
    }

    // Y toggles Ancient Code phrasing inside Telepathy wheel
    if (!isAncient && just(3) && this.actionLockTimer <= 0) {
      this.state.radialAncientMode.update((v) => !v);
      this.actionLockTimer = 0.2;
    }

    // A confirms selection
    if (just(0) && this.actionLockTimer <= 0) {
      const id = this.state.radialHoveredId();
      if (isAncient) {
        this.castSpellById(id);
      } else {
        this.sendRadialById(id);
      }
      this.actionLockTimer = 0.26;
    }

    // B or LB closes wheel
    if ((just(1) || just(4)) && this.actionLockTimer <= 0) {
      this.state.radialOpen.set(false);
      this.state.ancientWheelOpen.set(false);
      this.actionLockTimer = 0.22;
    }
  }

  private handleMenuAndTabInput(
    mode: 'menu' | 'tab',
    just: (i: number) => boolean,
    up: boolean,
    down: boolean,
    left: boolean,
    right: boolean
  ): void {
    // LB / RB cycles top tabs in tab mode, or adjusts player count in main menu
    if (just(4) || just(5)) {
      const dir = just(5) ? 1 : -1;
      if (mode === 'menu') {
        const next = Math.max(1, Math.min(4, this.state.playerCount() + dir)) as 1 | 2 | 3 | 4;
        this.state.setPlayerCount(next);
        this.navRepeatTimer = 0.18;
      } else {
        const idx = NAV_TABS.indexOf(this.state.activeView());
        const next = NAV_TABS[(idx + dir + NAV_TABS.length) % NAV_TABS.length];
        this.state.activeView.set(next);
        this.navRepeatTimer = 0.2;
        setTimeout(() => this.ensureValidFocus('tab'), 40);
      }
      return;
    }

    // B closes menu / returns to arena
    if (just(1) && this.actionLockTimer <= 0) {
      if (mode === 'menu') {
        this.state.startGame();
      } else {
        this.state.activeView.set('arena');
      }
      this.actionLockTimer = 0.24;
      return;
    }

    this.ensureValidFocus(mode);

    // Adjust focused range slider with Left/Right D-Pad
    if (this.focusedEl instanceof HTMLInputElement && this.focusedEl.type === 'range' && (left || right)) {
      const step = Number(this.focusedEl.step) || 1;
      const min = Number(this.focusedEl.min) || 0;
      const max = Number(this.focusedEl.max) || 100;
      const curr = Number(this.focusedEl.value) || 0;
      const next = Math.max(min, Math.min(max, curr + (right ? step : -step)));
      this.focusedEl.value = String(next);
      this.focusedEl.dispatchEvent(new Event('input', { bubbles: true }));
      this.focusedEl.dispatchEvent(new Event('change', { bubbles: true }));
      this.navRepeatTimer = 0.12;
      return;
    }

    if (up || down || left || right) {
      const list = this.getFocusableElements(mode);
      if (list.length === 0) return;
      const currIdx = this.focusedEl ? list.indexOf(this.focusedEl) : -1;
      const delta = right || down ? 1 : -1;
      const nextIdx = currIdx === -1 ? 0 : (currIdx + delta + list.length) % list.length;
      this.setFocusedElement(list[nextIdx]);
      this.navRepeatTimer = 0.18;
    }

    if (just(0) && this.actionLockTimer <= 0) {
      if (this.focusedEl) {
        this.focusedEl.click();
        this.actionLockTimer = 0.22;
      }
    }
  }

  private getFocusableElements(mode: 'menu' | 'tab'): HTMLElement[] {
    const scope = mode === 'menu' ? document.querySelector('app-main-menu') : document.querySelector('main');
    if (!scope) return [];
    const nodes = scope.querySelectorAll<HTMLElement>('button:not([disabled]), input[type="range"]:not([disabled])');
    const visible: HTMLElement[] = [];
    for (const el of Array.from(nodes)) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) visible.push(el);
    }
    return visible;
  }

  private ensureValidFocus(mode: 'menu' | 'tab'): void {
    const list = this.getFocusableElements(mode);
    if (list.length === 0) {
      this.clearFocusRing();
      return;
    }
    if (!this.focusedEl || !list.includes(this.focusedEl)) {
      this.setFocusedElement(list[0]);
    }
  }

  private setFocusedElement(el: HTMLElement): void {
    if (this.focusedEl && this.focusedEl !== el) {
      this.focusedEl.removeAttribute('data-gp-focus');
    }
    this.focusedEl = el;
    el.setAttribute('data-gp-focus', 'true');
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  private clearFocusRing(): void {
    if (this.focusedEl) {
      this.focusedEl.removeAttribute('data-gp-focus');
      this.focusedEl = null;
    }
  }

  private sendRadialById(id: string): void {
    const opt = RADIAL_MESSAGES.find((m) => m.id === id) ?? RADIAL_MESSAGES[0];
    this.audio.playTelepathyPing(opt.voiceTone);
    this.state.sendQuickRadial(opt.id, this.state.radialAncientMode());
    this.state.radialOpen.set(false);
  }

  private castSpellById(id: string): void {
    const sp = ANCIENT_CODE_SPELLS.find((s) => s.id === id) ?? ANCIENT_CODE_SPELLS[0];
    this.audio.playTelepathyPing('resonant');
    const rider = this.state.currentRider();
    this.state.pushMessage(
      `${rider.name} (${this.state.activeRiderSlot()})`,
      'Veřejný kód',
      `${sp.word}! — ${sp.effect}`,
      true
    );
    if (sp.id === 'rally') {
      this.state.soldierLoyalty.update((v) => Math.min(100, v + 18));
    } else if (sp.id === 'shield') {
      this.state.emitAction('shield');
    } else if (sp.id === 'lance') {
      this.state.emitAction('flameBurst');
    }
    this.state.ancientWheelOpen.set(false);
  }
}
