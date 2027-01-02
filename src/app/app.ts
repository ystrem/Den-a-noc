import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Arena3D } from './components/arena-3d';
import { CharacterEditor } from './components/character-editor';
import { ControlsPanel } from './components/controls-panel';
import { DragonSkills } from './components/dragon-skills';
import { MainMenu } from './components/main-menu';
import { RadialMenu } from './components/radial-menu';
import { RelicForge } from './components/relic-forge';
import { WorldPanel } from './components/world-panel';
import { ActiveView } from './models/game.data';
import { GameState } from './services/game-state';
import { GamepadUi } from './services/gamepad-ui';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Arena3D, CharacterEditor, ControlsPanel, WorldPanel, RadialMenu, MainMenu, RelicForge, DragonSkills],
  templateUrl: './app.html',
})
export class App {
  readonly state = inject(GameState);

  constructor() {
    inject(GamepadUi);
  }

  readonly navItems: { id: ActiveView; label: string }[] = [
    { id: 'arena', label: 'Aréna' },
    { id: 'editor', label: 'Postavy' },
    { id: 'controls', label: 'Ovládání' },
    { id: 'world', label: 'Svět' },
  ];

  setView(view: ActiveView): void {
    this.state.inMainMenu.set(false);
    this.state.activeView.set(view);
  }
}
