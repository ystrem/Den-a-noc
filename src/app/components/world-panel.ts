import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { STORY_ENDINGS, WORLD_BIOMES } from '../models/game.data';
import { GameState } from '../services/game-state';

@Component({
  selector: 'app-world-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div class="max-w-[1200px] mx-auto px-6 py-10 space-y-12">
      <div class="flex flex-wrap items-end justify-between gap-4 border-b border-[#e8e5df]/10 pb-6">
        <div>
          <p class="text-xs text-[#d96b27]">8 biomů · 5 konců · kliknutím přepneš atmosféru ve 3D</p>
          <h2 class="font-display text-3xl font-semibold text-[#ece9e3] mt-1">Svět Popela a Železa</h2>
        </div>
        <button
          type="button"
          class="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#d96b27] text-[#0c0d10] hover:bg-[#e57c3b] transition-colors cursor-pointer whitespace-nowrap"
          (click)="state.activeView.set('arena')"
        >
          <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">flight_takeoff</mat-icon>
          Zpět do 3D světa
        </button>
      </div>

      <!-- Interactive Dragon Cave Map & Management launcher -->
      <section class="bg-[#151820] border border-[#5ee0b0]/25 rounded-2xl p-6 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="flex items-center gap-2 text-xs text-[#5ee0b0]">
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">landscape</mat-icon>
              <span>{{ state.caveRecords().length }} dračích jeskyní · Prozkoumáno {{ state.cavesExploredCount() }} · Relikvie {{ state.relicsCollectedCount() }} · {{ state.currentWeather().shortLabel }}</span>
            </div>
            <h3 class="font-display text-2xl font-semibold text-[#ece9e3]">Mapa a správa dračích jeskyní</h3>
            <p class="text-xs text-[#9c978e]">
              Otevři interaktivní mapu světa (klávesa G) a spravuj jeskyně, zakládej vlastní 3D jeskyně kliknutím na mapu nebo teleportuj draky i jezdce dovnitř.
            </p>
          </div>
          <button
            type="button"
            class="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#5ee0b0] text-[#0c0d10] hover:bg-[#7ae8bf] transition-colors cursor-pointer whitespace-nowrap"
            (click)="openCaveMap()"
          >
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">map</mat-icon>
            Otevřít mapu jeskyní
          </button>
        </div>

        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          @for (cave of state.caveRecords(); track cave.id) {
            <button
              type="button"
              class="text-left px-3.5 py-2.5 rounded-xl bg-[#0f1218] border border-[#e8e5df]/10 hover:border-[#5ee0b0]/50 transition-colors cursor-pointer flex items-start justify-between gap-2"
              (click)="jumpToCave(cave.id, cave.x, cave.z, cave.name)"
            >
              <div class="min-w-0">
                <p class="text-xs font-semibold text-[#ece9e3] truncate">{{ cave.name }}</p>
                <p class="text-[11px] text-[#8d8980] truncate mt-0.5">{{ cave.region }}</p>
              </div>
              <span class="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-[#5ee0b0]/12 text-[#5ee0b0]">
                Jezdec ✓
              </span>
            </button>
          }
        </div>
      </section>

      <!-- 8 Biomes selector synced with live 3D sky, fog, ground and key light -->
      <section class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        @for (biome of biomes; track biome.index; let idx = $index) {
          <button
            type="button"
            class="text-left p-5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between min-h-[155px]"
            [class.bg-[#1e212a]]="state.biomeIndex() === idx"
            [class.border-[#d96b27]]="state.biomeIndex() === idx"
            [class.bg-[#151820]]="state.biomeIndex() !== idx"
            [class.border-[#e8e5df]/10]="state.biomeIndex() !== idx"
            (click)="selectBiome(idx)"
          >
            <div>
              <div class="flex items-center justify-between text-xs text-[#8d8980]">
                <span class="font-mono-tech">0{{ biome.index }}</span>
                <span class="w-4 h-4 rounded-sm border border-white/15" [style.background]="biome.keyLightHex"></span>
              </div>
              <p class="font-display text-base font-semibold text-[#ece9e3] mt-2 leading-snug">{{ biome.name }}</p>
              <p class="text-xs text-[#a8a49c] mt-1.5">{{ biome.landmark }}</p>
            </div>
            <p class="text-[11px] text-[#7e7a72] mt-3 pt-2 border-t border-[#e8e5df]/8">{{ biome.atmosphere }}</p>
          </button>
        }
      </section>

      <!-- 5 Endings -->
      <section class="border-t border-[#e8e5df]/10 pt-8 space-y-4">
        <h3 class="font-display text-2xl font-semibold text-[#ece9e3]">Pět možných konců příběhu</h3>
        <div class="grid md:grid-cols-5 gap-3">
          @for (end of endings; track end.index) {
            <div class="bg-[#151820] border border-[#e8e5df]/10 rounded-xl p-4 space-y-1.5">
              <p class="text-xs text-[#d96b27]">{{ end.actors }}</p>
              <p class="font-display text-sm font-semibold text-[#ece9e3]">{{ end.index }}. {{ end.title }}</p>
              <p class="text-xs text-[#9c978e] leading-relaxed">{{ end.condition }}</p>
            </div>
          }
        </div>
      </section>

      <!-- Interactive Phase 1-4 Checklist -->
      <section class="border-t border-[#e8e5df]/10 pt-8 space-y-4">
        <div>
          <h3 class="font-display text-2xl font-semibold text-[#ece9e3]">Plán vývoje (webová 3D hra)</h3>
          <p class="text-xs text-[#9c978e] mt-1">Postup se ukládá lokálně v prohlížeči.</p>
        </div>
        <div class="bg-[#151820] border border-[#e8e5df]/10 rounded-xl divide-y divide-[#e8e5df]/8">
          @for (step of state.roadmap(); track step.id) {
            <button
              type="button"
              class="w-full text-left px-4 py-3.5 flex items-start gap-3 hover:bg-[#1a1e28] transition-colors cursor-pointer"
              (click)="state.toggleRoadmapStep(step.id)"
            >
              <mat-icon
                class="!text-[18px] !w-[18px] !h-[18px] mt-0.5 shrink-0"
                [style.color]="step.done ? '#d96b27' : '#6f6c66'"
              >
                {{ step.done ? 'check_box' : 'check_box_outline_blank' }}
              </mat-icon>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <span class="text-sm font-medium" [class.text-[#ece9e3]]="!step.done" [class.text-[#a8a49c]]="step.done">
                    {{ step.title }}
                  </span>
                  <span class="text-xs text-[#8d8980]">{{ step.phase }}</span>
                </div>
                <p class="text-xs text-[#8e8a81] mt-0.5">{{ step.detail }}</p>
              </div>
            </button>
          }
        </div>
      </section>
    </div>
  `,
})
export class WorldPanel {
  readonly state = inject(GameState);
  readonly biomes = WORLD_BIOMES;
  readonly endings = STORY_ENDINGS;

  readonly claimedCount = computed(
    () => this.state.caveRecords().filter((c) => c.status === 'claimed').length
  );
  readonly sanctuaryCount = computed(
    () => this.state.caveRecords().filter((c) => c.status === 'sanctuary').length
  );

  selectBiome(index: number): void {
    this.state.biomeIndex.set(index);
    this.state.activeView.set('arena');
  }

  openCaveMap(): void {
    this.state.activeView.set('arena');
    this.state.caveMapOpen.set(true);
  }

  jumpToCave(caveId: string, x: number, z: number, caveName: string): void {
    this.state.activeView.set('arena');
    this.state.emitAction('teleportCave', { caveId, x, z, who: 'all', caveName });
  }
}
