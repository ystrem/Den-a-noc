import { Injectable, OnDestroy, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActiveView } from '../models/game.data';
import { AudioSynth } from './audio-synth';
import { GameState } from './game-state';

const NAV_TABS: ActiveView[] = ['arena', 'editor', 'controls', 'world'];

type UiMode = 'menu' | 'panel' | 'caveMap' | 'weather' | 'forge' | 'dragonSkills' | 'tab' | 'arena';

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
  private prevButtons: boolean[][] = [[], [], [], []];
  private selectHoldTimers: number[] = [0, 0, 0, 0];
  private focusedEl: HTMLElement | null = null;
  private lastMode: UiMode = 'menu';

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

  private getCurrentMode(): UiMode {
    if (this.state.dragonSkillsOpen()) return 'dragonSkills';
    if (this.state.forgeOpen()) return 'forge';
    if (this.state.radialOpen() || this.state.ancientWheelOpen()) return 'panel';
    if (this.state.caveMapOpen()) return 'caveMap';
    if (this.state.weatherPanelOpen()) return 'weather';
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

    const mode = this.getCurrentMode();
    if (mode !== this.lastMode) {
      this.lastMode = mode;
      this.actionLockTimer = 0.2;
      this.navRepeatTimer = 0.16;
      if (mode === 'arena') {
        this.clearFocusRing();
      } else {
        setTimeout(() => this.ensureValidFocus(mode), 20);
      }
    }

    if (this.navRepeatTimer > 0) this.navRepeatTimer -= dt;
    if (this.actionLockTimer > 0) this.actionLockTimer -= dt;

    const dead = (v: number) => (Math.abs(v) < 0.35 ? 0 : v);
    const maxPads = Math.min(4, connected.length);

    // Track global Start/Menu (button 9) & long-hold Select (button 8 >= 0.7s) across ALL gamepads
    for (let i = 0; i < maxPads; i++) {
      const gp = connected[i];
      const prev = this.prevButtons[i] ?? [];
      const pressed = (b: number) => Boolean(gp.buttons[b]?.pressed);
      const just = (b: number) => pressed(b) && !prev[b];

      if (just(9) && this.actionLockTimer <= 0) {
        if (this.state.inMainMenu()) {
          this.state.startGame();
          this.audio.playWingFlap();
        } else if (mode === 'panel') {
          this.state.radialOpen.set(false);
          this.state.ancientWheelOpen.set(false);
        } else if (mode === 'caveMap') {
          this.state.caveMapOpen.set(false);
        } else if (mode === 'dragonSkills') {
          this.state.dragonSkillsOpen.set(false);
        } else if (mode === 'forge') {
          this.state.forgeOpen.set(false);
        } else if (mode === 'weather') {
          this.state.weatherPanelOpen.set(false);
        } else if (this.state.activeView() !== 'arena') {
          this.state.activeView.set('arena');
          this.state.radialOpen.set(true);
        } else {
          this.state.radialOpen.set(true);
        }
        this.actionLockTimer = 0.26;
        this.snapshotAllButtons(connected);
        return;
      }

      // Short press of Select (button 8) stays FREE inside Arena so riders can use their inventory slot!
      // Holding Select >= 0.7s opens/closes Main Menu from anywhere.
      if (pressed(8)) {
        this.selectHoldTimers[i] += dt;
        if (this.selectHoldTimers[i] >= 0.7 && this.actionLockTimer <= 0) {
          this.selectHoldTimers[i] = 0;
          if (this.state.inMainMenu()) {
            this.state.startGame();
            this.audio.playWingFlap();
          } else {
            this.state.weatherPanelOpen.set(false);
            this.state.caveMapOpen.set(false);
            this.state.openMainMenu();
          }
          this.actionLockTimer = 0.35;
          this.snapshotAllButtons(connected);
          return;
        }
      } else {
        this.selectHoldTimers[i] = 0;
      }
    }

    if (mode !== 'arena') {
      // Allow ANY connected gamepad to navigate menus, tabs, messages panel, cave map, and weather popover
      let handledNav = false;
      let handledAction = false;

      for (let i = 0; i < maxPads; i++) {
        const gp = connected[i];
        const prev = this.prevButtons[i] ?? [];
        const pressed = (b: number) => Boolean(gp.buttons[b]?.pressed);
        const just = (b: number) => pressed(b) && !prev[b];

        const lx = dead(gp.axes[0] ?? 0);
        const ly = dead(gp.axes[1] ?? 0);
        const up = just(12) || (pressed(12) && this.navRepeatTimer <= 0) || (ly < -0.55 && this.navRepeatTimer <= 0);
        const down = just(13) || (pressed(13) && this.navRepeatTimer <= 0) || (ly > 0.55 && this.navRepeatTimer <= 0);
        const left = just(14) || (pressed(14) && this.navRepeatTimer <= 0) || (lx < -0.55 && this.navRepeatTimer <= 0);
        const right = just(15) || (pressed(15) && this.navRepeatTimer <= 0) || (lx > 0.55 && this.navRepeatTimer <= 0);

        if (!handledAction && this.handleOverlayOrMenuAction(mode, just)) {
          handledAction = true;
          break;
        }

        if (!handledNav && (up || down || left || right)) {
          this.handleDirectionalFocus(mode, up, down, left, right);
          handledNav = true;
        }
      }
    }

    this.snapshotAllButtons(connected);
  }

  private snapshotAllButtons(connected: Gamepad[]): void {
    for (let i = 0; i < Math.min(4, connected.length); i++) {
      this.prevButtons[i] = connected[i].buttons.map((b) => Boolean(b?.pressed));
    }
  }

  private handleOverlayOrMenuAction(mode: Exclude<UiMode, 'arena'>, just: (i: number) => boolean): boolean {
    // LB / RB cycles tabs in tab mode or player count in main menu
    if ((just(4) || just(5)) && this.actionLockTimer <= 0) {
      if (mode === 'menu') {
        const dir = just(5) ? 1 : -1;
        const next = Math.max(1, Math.min(4, this.state.playerCount() + dir)) as 1 | 2 | 3 | 4;
        this.state.setPlayerCount(next);
        this.actionLockTimer = 0.18;
        return true;
      }
      if (mode === 'tab') {
        const dir = just(5) ? 1 : -1;
        const idx = NAV_TABS.indexOf(this.state.activeView());
        const next = NAV_TABS[(idx + dir + NAV_TABS.length) % NAV_TABS.length];
        this.state.activeView.set(next);
        this.actionLockTimer = 0.2;
        setTimeout(() => this.ensureValidFocus('tab'), 40);
        return true;
      }
      if (just(4)) {
        this.closeActiveOverlay(mode);
        return true;
      }
    }

    // RT (button 7) opens/closes Dragon Skill Tree from signpost menu, main menu, tabs, or the tree itself
    if (just(7) && this.actionLockTimer <= 0) {
      if (mode === 'dragonSkills') {
        this.state.dragonSkillsOpen.set(false);
        this.actionLockTimer = 0.24;
        return true;
      }
      if (mode === 'panel' || mode === 'menu' || mode === 'tab') {
        this.state.radialOpen.set(false);
        this.state.ancientWheelOpen.set(false);
        this.state.dragonSkillsOpen.set(true);
        this.actionLockTimer = 0.24;
        return true;
      }
    }

    // B closes current overlay or returns to arena
    if (just(1) && this.actionLockTimer <= 0) {
      if (mode === 'menu') {
        this.state.startGame();
      } else if (mode === 'tab') {
        this.state.activeView.set('arena');
      } else {
        this.closeActiveOverlay(mode);
      }
      this.actionLockTimer = 0.24;
      return true;
    }

    // A activates focused control
    if (just(0) && this.actionLockTimer <= 0) {
      this.ensureValidFocus(mode);
      if (this.focusedEl) {
        this.focusedEl.click();
        this.actionLockTimer = 0.22;
        setTimeout(() => {
          const curMode = this.getCurrentMode();
          if (curMode !== 'arena') this.ensureValidFocus(curMode);
        }, 50);
        return true;
      }
    }

    return false;
  }

  private closeActiveOverlay(mode: Exclude<UiMode, 'arena'>): void {
    if (mode === 'panel') {
      this.state.radialOpen.set(false);
      this.state.ancientWheelOpen.set(false);
    } else if (mode === 'caveMap') {
      this.state.caveMapOpen.set(false);
    } else if (mode === 'weather') {
      this.state.weatherPanelOpen.set(false);
    } else if (mode === 'forge') {
      this.state.forgeOpen.set(false);
    } else if (mode === 'dragonSkills') {
      this.state.dragonSkillsOpen.set(false);
    }
  }

  private handleDirectionalFocus(
    mode: Exclude<UiMode, 'arena'>,
    up: boolean,
    down: boolean,
    left: boolean,
    right: boolean
  ): void {
    this.ensureValidFocus(mode);

    // Adjust focused range slider with Left/Right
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

    const list = this.getFocusableElements(mode);
    if (list.length === 0) return;
    const currIdx = this.focusedEl ? list.indexOf(this.focusedEl) : -1;
    const delta = right || down ? 1 : -1;
    const nextIdx = currIdx === -1 ? 0 : (currIdx + delta + list.length) % list.length;
    this.setFocusedElement(list[nextIdx]);
    this.navRepeatTimer = 0.17;
  }

  private getFocusableElements(mode: Exclude<UiMode, 'arena'>): HTMLElement[] {
    let scope: Element | null = null;
    if (mode === 'menu') scope = document.querySelector('app-main-menu');
    else if (mode === 'panel') scope = document.querySelector('app-radial-menu');
    else if (mode === 'caveMap') scope = document.querySelector('app-cave-map');
    else if (mode === 'weather') scope = document.querySelector('[data-gp-scope="weather"]');
    else if (mode === 'forge') scope = document.querySelector('app-relic-forge');
    else if (mode === 'dragonSkills') scope = document.querySelector('app-dragon-skills');
    else scope = document.querySelector('main');

    if (!scope) return [];
    const nodes = scope.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input[type="range"]:not([disabled]), select:not([disabled])'
    );
    const visible: HTMLElement[] = [];
    for (const el of Array.from(nodes)) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) visible.push(el);
    }
    return visible;
  }

  private ensureValidFocus(mode: Exclude<UiMode, 'arena'>): void {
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
}
