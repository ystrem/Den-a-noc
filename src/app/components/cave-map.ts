import { ChangeDetectionStrategy, Component, computed, effect, inject, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { CaveStatus, DragonCaveMeta, GameState } from '../services/game-state';

type CaveFilter = 'all' | 'unexplored' | 'relic' | 'claimed' | 'sanctuary' | 'favorite';

interface MapLandmark {
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
}

@Component({
  selector: 'app-cave-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-5">
      <button
        type="button"
        aria-label="Zavřít mapu"
        class="fixed inset-0 bg-black/78 backdrop-blur-xs cursor-default border-0"
        (click)="closed.emit()"
      ></button>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mapa světa a správa dračích jeskyní"
        class="relative z-10 w-full max-w-[1160px] max-h-[92vh] flex flex-col bg-[#0d0f15]/97 border border-[#e8e5df]/18 rounded-2xl shadow-xl overflow-hidden text-[#ece9e3]"
      >
        <!-- Header -->
        <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#e8e5df]/12 bg-[#12151d]">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-xl bg-[#d96b27]/20 border border-[#d96b27]/45 flex items-center justify-center shrink-0">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#f3a65e]">map</mat-icon>
            </div>
            <div class="min-w-0">
              <h2 class="font-display text-sm md:text-base font-semibold text-[#f3eee5] leading-tight truncate">
                Mapa světa a správa dračích jeskyní
              </h2>
              <p class="text-[11px] text-[#9d988f] truncate">
                {{ state.caveRecords().length }} jeskyní · Prozkoumáno {{ state.cavesExploredCount() }}/{{ state.caveRecords().length }} · Relikvie {{ state.relicsCollectedCount() }}/{{ state.caveRecords().length }} · Úkryt před počasím ({{ state.currentWeather().shortLabel }})
              </p>
            </div>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] border cursor-pointer transition-colors"
              [class]="placingNewCave() ? 'bg-[#5ee0b0] text-[#0c0d10] border-[#5ee0b0] font-semibold' : 'border-[#5ee0b0]/45 bg-[#13221f] hover:bg-[#192f2b] text-[#9bf5d4]'"
              (click)="placingNewCave.set(!placingNewCave())"
            >
              <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">{{ placingNewCave() ? 'close' : 'add_location_alt' }}</mat-icon>
              {{ placingNewCave() ? 'Zrušit umístění' : 'Nová jeskyně' }}
            </button>
            <button
              type="button"
              class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] border border-[#e8e5df]/15 bg-[#1b1f27] hover:bg-[#242934] text-[#c8c3ba] cursor-pointer"
              (click)="resetDefaults()"
            >
              <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">restart_alt</mat-icon>
              Výchozí
            </button>
            <button
              type="button"
              class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] border border-[#e8e5df]/18 bg-[#1b1f27] hover:bg-[#292e3a] text-[#f3eee5] cursor-pointer"
              aria-label="Zavřít mapu"
              (click)="closed.emit()"
            >
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">close</mat-icon>
              Zavřít
            </button>
          </div>
        </div>

        <!-- Body: Interactive World Map + Management Panel -->
        <div class="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] overflow-y-auto lg:overflow-hidden">
          <!-- Left: Interactive SVG World Map -->
          <div class="flex flex-col border-b lg:border-b-0 lg:border-r border-[#e8e5df]/12 bg-[#090b10]">
            <!-- Map Controls Bar -->
            <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[#e8e5df]/10 bg-[#0e1118]">
              <div class="flex items-center gap-1">
                <button
                  type="button"
                  class="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono-tech cursor-pointer border transition-colors"
                  [class]="zoom() === 1 ? 'bg-[#d96b27] text-[#0c0d10] border-[#d96b27] font-semibold' : 'bg-[#171b23] text-[#c8c3ba] border-[#e8e5df]/12 hover:bg-[#202530]'"
                  (click)="setZoom(1)"
                >
                  1× Svět
                </button>
                <button
                  type="button"
                  class="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono-tech cursor-pointer border transition-colors"
                  [class]="zoom() === 2 ? 'bg-[#d96b27] text-[#0c0d10] border-[#d96b27] font-semibold' : 'bg-[#171b23] text-[#c8c3ba] border-[#e8e5df]/12 hover:bg-[#202530]'"
                  (click)="setZoom(2)"
                >
                  2×
                </button>
                <button
                  type="button"
                  class="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono-tech cursor-pointer border transition-colors"
                  [class]="zoom() === 4 ? 'bg-[#d96b27] text-[#0c0d10] border-[#d96b27] font-semibold' : 'bg-[#171b23] text-[#c8c3ba] border-[#e8e5df]/12 hover:bg-[#202530]'"
                  (click)="setZoom(4)"
                >
                  4× Údolí
                </button>
              </div>

              <div class="flex flex-wrap items-center gap-2.5 text-[10px] text-[#9d988f] font-mono-tech">
                <span class="flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-[#5ee0b0]"></span> Útočiště
                </span>
                <span class="flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-[#e8a848]"></span> Obsazená
                </span>
                <span class="flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-[#86b9cc]"></span> Volná
                </span>
                <span class="flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-[#d96b27]"></span> H1
                </span>
                <span class="flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-[#5ca4be]"></span> H2
                </span>
              </div>
            </div>

            <!-- SVG Map Viewport -->
            <div class="relative flex-1 min-h-[300px] lg:min-h-[470px] w-full overflow-hidden">
              <svg
                class="w-full h-full select-none"
                [class.cursor-crosshair]="placingNewCave()"
                [attr.viewBox]="viewBox()"
                preserveAspectRatio="xMidYMid meet"
                tabindex="0"
                role="application"
                aria-label="Interaktivní mapa světa dračích jeskyní"
                (click)="onMapSvgClick($event)"
                (keydown.enter)="onMapKeyPlace()"
              >
                <defs>
                  <radialGradient id="ashMapBg" cx="50%" cy="50%" r="70%">
                    <stop offset="0%" stop-color="#1b1817" />
                    <stop offset="60%" stop-color="#12141a" />
                    <stop offset="100%" stop-color="#090b10" />
                  </radialGradient>
                </defs>

                <!-- World Background -->
                <rect x="-1100" y="-1100" width="2200" height="2200" fill="url(#ashMapBg)" />

                <!-- Distance Rings -->
                <circle cx="0" cy="0" r="220" fill="none" stroke="#e8e5df" stroke-opacity="0.08" stroke-dasharray="10 10" stroke-width="2" />
                <circle cx="0" cy="0" r="500" fill="none" stroke="#e8e5df" stroke-opacity="0.07" stroke-dasharray="14 14" stroke-width="2" />
                <circle cx="0" cy="0" r="820" fill="none" stroke="#e8e5df" stroke-opacity="0.06" stroke-dasharray="18 18" stroke-width="2" />

                <!-- Axes -->
                <line x1="-1080" y1="0" x2="1080" y2="0" stroke="#e8e5df" stroke-opacity="0.07" stroke-width="2" />
                <line x1="0" y1="-1080" x2="0" y2="1080" stroke="#e8e5df" stroke-opacity="0.07" stroke-width="2" />

                <!-- Subtle Lava Basin Tint -->
                <circle cx="42" cy="44" r="34" fill="#d94e24" fill-opacity="0.28" stroke="#ff7a3d" stroke-opacity="0.45" stroke-width="2" />

                <!-- Compass labels -->
                <text x="0" y="-955" text-anchor="middle" fill="#a8a49c" font-size="38" font-weight="600">S</text>
                <text x="0" y="985" text-anchor="middle" fill="#a8a49c" font-size="38" font-weight="600">J</text>
                <text x="965" y="14" text-anchor="middle" fill="#a8a49c" font-size="38" font-weight="600">V</text>
                <text x="-965" y="14" text-anchor="middle" fill="#a8a49c" font-size="38" font-weight="600">Z</text>

                <!-- Key World Landmarks -->
                @for (lm of landmarks; track lm.id) {
                  <g [attr.transform]="'translate(' + lm.x + ',' + lm.z + ')'" class="pointer-events-none">
                    <rect
                      [attr.x]="-markerScale() * 0.55"
                      [attr.y]="-markerScale() * 0.55"
                      [attr.width]="markerScale() * 1.1"
                      [attr.height]="markerScale() * 1.1"
                      transform="rotate(45)"
                      [attr.fill]="lm.color"
                      fill-opacity="0.88"
                      stroke="#090b10"
                      [attr.stroke-width]="markerScale() * 0.14"
                    />
                    <text
                      [attr.y]="markerScale() * 1.6"
                      text-anchor="middle"
                      fill="#cfc9be"
                      fill-opacity="0.88"
                      [attr.font-size]="labelSize() * 0.85"
                    >{{ lm.label }}</text>
                  </g>
                }

                <!-- Active Galbatorix Quest Objective -->
                @if (state.activeGalbatorixQuest(); as q) {
                  <g [attr.transform]="'translate(' + q.x + ',' + q.z + ')'" class="pointer-events-none">
                    <circle
                      [attr.r]="markerScale() * 1.45"
                      fill="#ff3d47"
                      fill-opacity="0.18"
                      stroke="#f0b65e"
                      [attr.stroke-width]="markerScale() * 0.16"
                    />
                    <text
                      [attr.y]="-markerScale() * 1.8"
                      text-anchor="middle"
                      fill="#f0b65e"
                      [attr.font-size]="labelSize() * 0.88"
                      font-weight="700"
                    >Úkol {{ q.index }}/10</text>
                  </g>
                }

                <!-- All Interactive Dragon Caves (Built-in + Custom) -->
                @for (cave of state.caveRecords(); track cave.id) {
                  <g
                    class="cursor-pointer"
                    [attr.transform]="'translate(' + cave.x + ',' + cave.z + ')'"
                    (click)="onCaveMarkerClick($event, cave.id)"
                  >
                    @if (selectedCaveId() === cave.id) {
                      <circle
                        [attr.r]="markerScale() * 2.1"
                        fill="none"
                        [attr.stroke]="getStatusColor(cave.status)"
                        stroke-opacity="0.88"
                        [attr.stroke-width]="markerScale() * 0.22"
                        stroke-dasharray="6 4"
                      />
                    }
                    <circle
                      [attr.r]="markerScale() * 1.25"
                      [attr.fill]="getStatusColor(cave.status)"
                      fill-opacity="0.22"
                    />
                    <polygon
                      [attr.points]="cavePolyPoints()"
                      [attr.fill]="getStatusColor(cave.status)"
                      stroke="#0a0c10"
                      [attr.stroke-width]="markerScale() * 0.16"
                    />
                    @if (!cave.relicFound) {
                      <circle
                        [attr.r]="markerScale() * 1.55"
                        fill="none"
                        stroke="#6df5c8"
                        stroke-opacity="0.72"
                        [attr.stroke-width]="markerScale() * 0.14"
                      />
                    }
                    @if (cave.favorite) {
                      <circle
                        [attr.cx]="markerScale() * 0.9"
                        [attr.cy]="-markerScale() * 0.9"
                        [attr.r]="markerScale() * 0.38"
                        fill="#f0c766"
                        stroke="#0a0c10"
                        [attr.stroke-width]="markerScale() * 0.08"
                      />
                    }
                    <text
                      [attr.y]="markerScale() * 2.2"
                      text-anchor="middle"
                      [attr.fill]="selectedCaveId() === cave.id ? '#fff4e4' : '#e6dfd3'"
                      [attr.font-size]="labelSize()"
                      [attr.font-weight]="selectedCaveId() === cave.id ? 700 : 600"
                    >{{ cave.name }}</text>
                  </g>
                }

                <!-- Live Player Positions (Dragons & Riders) -->
                @for (p of playerDots(); track p.slot) {
                  <g [attr.transform]="'translate(' + p.x + ',' + p.z + ')'" class="pointer-events-none">
                    <circle
                      [attr.r]="markerScale() * 0.72"
                      [attr.fill]="p.color"
                      stroke="#ffffff"
                      [attr.stroke-width]="markerScale() * 0.14"
                    />
                    <text
                      [attr.y]="-markerScale() * 0.95"
                      text-anchor="middle"
                      fill="#ffffff"
                      [attr.font-size]="labelSize() * 0.78"
                      font-weight="700"
                    >{{ p.slot }}</text>
                  </g>
                }
              </svg>

              <!-- Hint badge bottom-left -->
              <div
                class="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg border text-[10px] font-mono-tech pointer-events-none"
                [class]="placingNewCave() ? 'bg-[#122620]/94 border-[#5ee0b0]/65 text-[#9bf5d4]' : 'bg-[#0d0f15]/88 border-[#e8e5df]/12 text-[#b4afa6]'"
              >
                @if (placingNewCave()) {
                  Klikni kamkoli na mapu — vytvoří se nová 3D hora s jeskyní pro draky i jezdce
                } @else {
                  Klikni na jeskyni pro správu · {{ state.caveRecords().length }} hor otevřených pro draky i jezdce
                }
              </div>
            </div>
          </div>

          <!-- Right: Search, Filterable Cave List & Management Form -->
          <div class="flex flex-col min-h-0 bg-[#10131a]">
            <!-- Search & Filter Chips -->
            <div class="px-3 py-2.5 border-b border-[#e8e5df]/10 space-y-2">
              <div class="relative flex items-center">
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#8d8980] absolute left-2.5 pointer-events-none">search</mat-icon>
                <input
                  type="text"
                  [formControl]="searchControl"
                  aria-label="Hledat jeskyni"
                  placeholder="Hledat jeskyni podle názvu nebo oblasti…"
                  class="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#171b24] border border-[#e8e5df]/14 text-xs text-[#f3eee5] focus:outline-none focus:border-[#d96b27]"
                />
              </div>

              <div class="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  class="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] cursor-pointer border transition-colors"
                  [class]="filter() === 'all' ? 'bg-[#d96b27] text-[#0c0d10] border-[#d96b27] font-semibold' : 'bg-[#181c24] text-[#c8c3ba] border-[#e8e5df]/12 hover:bg-[#222733]'"
                  (click)="filter.set('all')"
                >
                  <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">terrain</mat-icon>
                  Vše ({{ state.caveRecords().length }})
                </button>
                <button
                  type="button"
                  class="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] cursor-pointer border transition-colors"
                  [class]="filter() === 'sanctuary' ? 'bg-[#5ee0b0] text-[#0c0d10] border-[#5ee0b0] font-semibold' : 'bg-[#181c24] text-[#c8c3ba] border-[#e8e5df]/12 hover:bg-[#222733]'"
                  (click)="filter.set('sanctuary')"
                >
                  <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">shield</mat-icon>
                  Útočiště ({{ sanctuaryCount() }})
                </button>
                <button
                  type="button"
                  class="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] cursor-pointer border transition-colors"
                  [class]="filter() === 'claimed' ? 'bg-[#e8a848] text-[#0c0d10] border-[#e8a848] font-semibold' : 'bg-[#181c24] text-[#c8c3ba] border-[#e8e5df]/12 hover:bg-[#222733]'"
                  (click)="filter.set('claimed')"
                >
                  <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">flag</mat-icon>
                  Obsazené ({{ claimedCount() }})
                </button>
                <button
                  type="button"
                  class="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] cursor-pointer border transition-colors"
                  [class]="filter() === 'unexplored' ? 'bg-[#7aa7ff] text-[#0c0d10] border-[#7aa7ff] font-semibold' : 'bg-[#181c24] text-[#c8c3ba] border-[#e8e5df]/12 hover:bg-[#222733]'"
                  (click)="filter.set('unexplored')"
                >
                  <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">explore</mat-icon>
                  Neprozk. ({{ unexploredCount() }})
                </button>
                <button
                  type="button"
                  class="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] cursor-pointer border transition-colors"
                  [class]="filter() === 'relic' ? 'bg-[#6df5c8] text-[#0c0d10] border-[#6df5c8] font-semibold' : 'bg-[#181c24] text-[#c8c3ba] border-[#e8e5df]/12 hover:bg-[#222733]'"
                  (click)="filter.set('relic')"
                >
                  <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">diamond</mat-icon>
                  Relikvie ({{ relicAvailCount() }})
                </button>
                <button
                  type="button"
                  class="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] cursor-pointer border transition-colors"
                  [class]="filter() === 'favorite' ? 'bg-[#f0c766] text-[#0c0d10] border-[#f0c766] font-semibold' : 'bg-[#181c24] text-[#c8c3ba] border-[#e8e5df]/12 hover:bg-[#222733]'"
                  (click)="filter.set('favorite')"
                >
                  <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">star</mat-icon>
                  Oblíbené ({{ favoriteCount() }})
                </button>
              </div>
            </div>

            <!-- Scrollable Cave List -->
            <div class="flex-1 min-h-[140px] max-h-[215px] overflow-y-auto px-3 py-2 space-y-1.5 border-b border-[#e8e5df]/12">
              @for (cave of filteredCaves(); track cave.id) {
                <button
                  type="button"
                  class="w-full text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer"
                  [class]="selectedCaveId() === cave.id ? 'bg-[#1e2330] border-[#d96b27]/70' : 'bg-[#151821] border-[#e8e5df]/10 hover:bg-[#1a1f2b]'"
                  (click)="selectCave(cave.id)"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="flex items-center gap-1.5 font-display text-xs font-semibold text-[#f3eee5] truncate">
                      <span class="w-2 h-2 rounded-full shrink-0" [style.background]="getStatusColor(cave.status)"></span>
                      {{ cave.name }}
                      @if (cave.isCustom) {
                        <span class="text-[9px] font-mono-tech text-[#9bf5d4] uppercase">vlastní</span>
                      }
                      @if (cave.favorite) {
                        <mat-icon class="!text-[13px] !w-[13px] !h-[13px] text-[#f0c766] shrink-0">star</mat-icon>
                      }
                    </span>
                    <span class="font-mono-tech text-[10px] text-[#a8a49c] tabular-nums shrink-0">{{ distFromH1(cave) }} m</span>
                  </div>
                  <div class="flex items-center justify-between gap-2 mt-0.5 text-[10px] text-[#9a958d]">
                    <span>{{ cave.region }} · {{ getStatusLabel(cave.status) }} · {{ cave.explored ? 'Prozkoumáno' : 'Neprozkoumáno' }}</span>
                    <span class="flex items-center gap-1 text-[#7fd6ba] font-mono-tech shrink-0">
                      @if (!cave.relicFound) {
                        <span class="text-[#6df5c8]">◆</span>
                      }
                      Jezdec ✓
                      @if (occupantLabel(cave.id)) {
                        <span class="text-[#f3a65e]">· {{ occupantLabel(cave.id) }}</span>
                      }
                    </span>
                  </div>
                </button>
              } @empty {
                <div class="text-center text-xs text-[#8f8a82] py-6">
                  Žádná jeskyně neodpovídá hledání nebo filtru.
                </div>
              }
            </div>

            <!-- Selected Cave Management Editor -->
            @if (selectedCave(); as cave) {
              <div class="p-3.5 space-y-2.5 bg-[#0e1118]">
                <div class="flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-[10px] font-mono-tech text-[#9d988f] uppercase tracking-wider">
                      {{ cave.region }} · X {{ cave.x }} · Z {{ cave.z }}
                    </div>
                    <div class="text-[11px] text-[#7fd6ba] flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span class="flex items-center gap-1">
                        <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">directions_walk</mat-icon>
                        Drak i jezdec
                      </span>
                      @if (cave.explored) {
                        <span class="text-[#a9d3ff] font-mono-tech">· Prozkoumáno ({{ cave.exploredBy.join(',') || 'ANO' }})</span>
                      } @else {
                        <span class="text-[#9d988f]">· Neprozkoumáno</span>
                      }
                      @if (occupantLabel(cave.id)) {
                        <span class="text-[#f3a65e] font-mono-tech">· Uvnitř: {{ occupantLabel(cave.id) }}</span>
                      }
                    </div>
                    <div class="text-[10px] text-[#c7d4d0] flex flex-wrap items-center gap-2 mt-1">
                      <span class="flex items-center gap-1">
                        <mat-icon class="!text-[12px] !w-[12px] !h-[12px]" [style.color]="cave.relicFound ? '#8d8980' : '#6df5c8'">diamond</mat-icon>
                        {{ cave.relicFound ? 'Relikvie sebrána' : cave.relicName }}
                      </span>
                      <span class="text-[#e6b86a] font-mono-tech">· Zásoby: {{ cave.suppliesCount }}</span>
                    </div>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] cursor-pointer transition-colors"
                      [class]="cave.favorite ? 'border-[#f0c766]/65 bg-[#f0c766]/18 text-[#f0c766]' : 'border-[#e8e5df]/15 bg-[#181c24] text-[#b8b3aa] hover:bg-[#222733]'"
                      (click)="toggleFavorite(cave)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">{{ cave.favorite ? 'star' : 'star_border' }}</mat-icon>
                      Oblíbená
                    </button>
                    @if (cave.isCustom) {
                      <button
                        type="button"
                        aria-label="Smazat vlastní jeskyni"
                        class="flex items-center justify-center w-7 h-7 rounded-lg border border-[#ff5b5b]/45 bg-[#2a1517] hover:bg-[#3a1b1f] text-[#ff8b8b] cursor-pointer"
                        (click)="deleteCave(cave)"
                      >
                        <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">delete</mat-icon>
                      </button>
                    }
                  </div>
                </div>

                <!-- Rename Input -->
                <div class="space-y-1">
                  <label for="cave-name-input" class="block text-[10px] font-mono-tech text-[#9d988f] uppercase tracking-wider">
                    Název jeskyně
                  </label>
                  <div class="flex items-center gap-1.5">
                    <input
                      id="cave-name-input"
                      type="text"
                      [formControl]="nameControl"
                      maxlength="40"
                      class="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#171b24] border border-[#e8e5df]/15 text-xs text-[#f3eee5] focus:outline-none focus:border-[#d96b27]"
                      placeholder="Název jeskyně"
                    />
                    <button
                      type="button"
                      class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#242a37] hover:bg-[#2e3545] border border-[#e8e5df]/15 text-[11px] text-[#f3eee5] cursor-pointer shrink-0"
                      (click)="saveCaveDetails(cave)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">save</mat-icon>
                      Uložit
                    </button>
                  </div>
                </div>

                <!-- Status Selector -->
                <div class="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] border cursor-pointer transition-colors"
                    [class]="cave.status === 'free' ? 'bg-[#86b9cc]/25 border-[#86b9cc] text-[#c7e6f2] font-semibold' : 'bg-[#171b24] border-[#e8e5df]/12 text-[#b8b3aa] hover:bg-[#202633]'"
                    (click)="setStatus(cave, 'free')"
                  >
                    <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">explore</mat-icon>
                    Volná
                  </button>
                  <button
                    type="button"
                    class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] border cursor-pointer transition-colors"
                    [class]="cave.status === 'claimed' ? 'bg-[#e8a848]/25 border-[#e8a848] text-[#ffd48a] font-semibold' : 'bg-[#171b24] border-[#e8e5df]/12 text-[#b8b3aa] hover:bg-[#202633]'"
                    (click)="setStatus(cave, 'claimed')"
                  >
                    <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">flag</mat-icon>
                    Obsazená
                  </button>
                  <button
                    type="button"
                    class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] border cursor-pointer transition-colors"
                    [class]="cave.status === 'sanctuary' ? 'bg-[#5ee0b0]/22 border-[#5ee0b0] text-[#9bf5d4] font-semibold' : 'bg-[#171b24] border-[#e8e5df]/12 text-[#b8b3aa] hover:bg-[#202633]'"
                    (click)="setStatus(cave, 'sanctuary')"
                  >
                    <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">shield</mat-icon>
                    Útočiště
                  </button>
                </div>

                <!-- Notes Input -->
                <div class="space-y-1">
                  <label for="cave-note-input" class="block text-[10px] font-mono-tech text-[#9d988f] uppercase tracking-wider">
                    Poznámka k jeskyni
                  </label>
                  <textarea
                    id="cave-note-input"
                    rows="2"
                    [formControl]="notesControl"
                    maxlength="160"
                    class="w-full px-2.5 py-1.5 rounded-lg bg-[#171b24] border border-[#e8e5df]/15 text-[11px] text-[#e6e0d5] focus:outline-none focus:border-[#d96b27] resize-none"
                    placeholder="Např. Bezpečný úkryt, hnízdo vajec, bod setkání…"
                    (blur)="saveCaveDetails(cave)"
                  ></textarea>
                </div>

                <!-- Travel / Enter / Mark Actions -->
                <div class="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    class="flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-[#d96b27] hover:bg-[#e57834] text-[#0c0d10] text-xs font-semibold cursor-pointer"
                    (click)="teleport(cave, 'all')"
                  >
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">groups</mat-icon>
                    Vstoupit všichni
                  </button>
                  <button
                    type="button"
                    class="flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-[#162a2a] hover:bg-[#1e3838] border border-[#5ee0b0]/55 text-[#9bf5d4] text-xs font-semibold cursor-pointer"
                    (click)="exploreWithRider(cave)"
                  >
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">directions_walk</mat-icon>
                    Průzkum jezdcem
                  </button>
                  <button
                    type="button"
                    class="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#1b1f27] hover:bg-[#252b36] border border-[#e8e5df]/15 text-[#ece9e3] text-[11px] cursor-pointer"
                    (click)="teleport(cave, 'dragons')"
                  >
                    <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">flight</mat-icon>
                    Jen drak
                  </button>
                  <button
                    type="button"
                    class="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#1b1f27] hover:bg-[#252b36] border border-[#f0c766]/35 text-[#f0c766] text-[11px] cursor-pointer"
                    (click)="pingCave(cave)"
                  >
                    <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">radar</mat-icon>
                    Označit majákem
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class CaveMap {
  readonly state = inject(GameState);
  readonly closed = output<void>();

  readonly filter = signal<CaveFilter>('all');
  readonly searchQuery = signal<string>('');
  readonly zoom = signal<1 | 2 | 4>(1);
  readonly selectedCaveId = signal<string>('cave-0');
  readonly placingNewCave = signal<boolean>(false);

  readonly searchControl = new FormControl<string>('', { nonNullable: true });
  readonly nameControl = new FormControl<string>('', { nonNullable: true });
  readonly notesControl = new FormControl<string>('', { nonNullable: true });

  readonly landmarks: MapLandmark[] = [
    { id: 'camp', label: 'Tábor', x: -14, z: 114, color: '#e6b86a' },
    { id: 'shelter', label: 'Léčivá skála', x: -46, z: 126, color: '#5ee0b0' },
    { id: 'tower', label: 'Citadela', x: 46, z: -48, color: '#e85b3a' },
    { id: 'cathedral', label: 'Katedrála', x: -56, z: -52, color: '#6ec4dc' },
    { id: 'castle', label: 'Hrad Galbatorixe', x: -135, z: -148, color: '#ff3d47' },
  ];

  readonly selectedCave = computed<DragonCaveMeta | null>(() => {
    const id = this.selectedCaveId();
    return this.state.caveRecords().find((c) => c.id === id) ?? this.state.caveRecords()[0] ?? null;
  });

  readonly filteredCaves = computed<DragonCaveMeta[]>(() => {
    const f = this.filter();
    const q = this.searchQuery().trim().toLowerCase();
    return this.state.caveRecords().filter((c) => {
      if (f === 'favorite' && !c.favorite) return false;
      if (f === 'unexplored' && c.explored) return false;
      if (f === 'relic' && c.relicFound) return false;
      if ((f === 'claimed' || f === 'sanctuary') && c.status !== f) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q) ||
        c.relicName.toLowerCase().includes(q)
      );
    });
  });

  readonly claimedCount = computed(() => this.state.caveRecords().filter((c) => c.status === 'claimed').length);
  readonly sanctuaryCount = computed(() => this.state.caveRecords().filter((c) => c.status === 'sanctuary').length);
  readonly favoriteCount = computed(() => this.state.caveRecords().filter((c) => c.favorite).length);
  readonly unexploredCount = computed(() => this.state.caveRecords().filter((c) => !c.explored).length);
  readonly relicAvailCount = computed(() => this.state.caveRecords().filter((c) => !c.relicFound).length);

  readonly markerScale = computed(() => {
    const z = this.zoom();
    if (z === 4) return 11;
    if (z === 2) return 22;
    return 36;
  });

  readonly labelSize = computed(() => {
    const z = this.zoom();
    if (z === 4) return 14;
    if (z === 2) return 27;
    return 44;
  });

  readonly cavePolyPoints = computed(() => {
    const s = this.markerScale();
    return `0,${-s * 0.95} ${s * 0.95},${s * 0.72} ${-s * 0.95},${s * 0.72}`;
  });

  readonly viewBox = computed(() => {
    const z = this.zoom();
    if (z === 1) return '-1080 -1080 2160 2160';
    if (z === 4) return '-260 -260 520 520';
    const sel = this.selectedCave();
    const cx = sel ? sel.x * 0.45 : 0;
    const cz = sel ? sel.z * 0.45 : 0;
    return `${cx - 540} ${cz - 540} 1080 1080`;
  });

  readonly playerDots = computed(() => {
    const pos = this.state.playerPositions();
    const alive = this.state.playerAlive();
    const mounted = this.state.playerMounted();
    const dots: { slot: 'H1' | 'H2' | 'H3' | 'H4'; x: number; z: number; color: string }[] = [];
    if (alive.H1) dots.push({ slot: 'H1', x: pos.H1.x, z: pos.H1.z, color: '#d96b27' });
    if (alive.H2 && !mounted.H2) dots.push({ slot: 'H2', x: pos.H2.x, z: pos.H2.z, color: '#5ca4be' });
    if (alive.H3) dots.push({ slot: 'H3', x: pos.H3.x, z: pos.H3.z, color: '#c2423d' });
    if (alive.H4 && !mounted.H4) dots.push({ slot: 'H4', x: pos.H4.x, z: pos.H4.z, color: '#d19843' });
    return dots;
  });

  constructor() {
    this.searchControl.valueChanges.subscribe((val) => this.searchQuery.set(val));
    effect(() => {
      const cave = this.selectedCave();
      if (cave) {
        this.nameControl.setValue(cave.name, { emitEvent: false });
        this.notesControl.setValue(cave.notes, { emitEvent: false });
      }
    });
  }

  setZoom(level: 1 | 2 | 4): void {
    this.zoom.set(level);
  }

  selectCave(id: string): void {
    this.selectedCaveId.set(id);
    this.placingNewCave.set(false);
  }

  onCaveMarkerClick(event: MouseEvent, id: string): void {
    event.stopPropagation();
    this.selectCave(id);
  }

  onMapSvgClick(event: MouseEvent): void {
    if (!this.placingNewCave()) return;
    const svg = event.currentTarget as SVGSVGElement;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = svg.createSVGPoint();
    pt.x = event.clientX;
    pt.y = event.clientY;
    const worldPt = pt.matrixTransform(ctm.inverse());
    const created = this.state.addCustomCave('', worldPt.x, worldPt.y, 'Vlastní dračí jeskyně (přístupná i pro jezdce).');
    this.selectedCaveId.set(created.id);
    this.placingNewCave.set(false);
    this.state.emitAction('pingCave', {
      x: created.x,
      z: created.z,
      caveName: created.name,
      color: '#5ee0b0',
    });
  }

  onMapKeyPlace(): void {
    if (!this.placingNewCave()) return;
    const h1 = this.state.playerPositions().H1;
    const created = this.state.addCustomCave('', h1.x + 28, h1.z + 28, 'Vlastní dračí jeskyně (přístupná i pro jezdce).');
    this.selectedCaveId.set(created.id);
    this.placingNewCave.set(false);
  }

  deleteCave(cave: DragonCaveMeta): void {
    if (!cave.isCustom) return;
    this.state.removeCustomCave(cave.id);
    this.selectedCaveId.set('cave-0');
  }

  getStatusColor(status: CaveStatus): string {
    if (status === 'sanctuary') return '#5ee0b0';
    if (status === 'claimed') return '#e8a848';
    return '#86b9cc';
  }

  getStatusLabel(status: CaveStatus): string {
    if (status === 'sanctuary') return 'Útočiště';
    if (status === 'claimed') return 'Obsazená';
    return 'Volná';
  }

  distFromH1(cave: DragonCaveMeta): number {
    const h1 = this.state.playerPositions().H1;
    return Math.round(Math.hypot(cave.x - h1.x, cave.z - h1.z));
  }

  occupantLabel(caveId: string): string {
    const occ = this.state.caveOccupants()[caveId];
    return occ && occ.length > 0 ? occ.join(', ') : '';
  }

  saveCaveDetails(cave: DragonCaveMeta): void {
    const nextName = this.nameControl.value.trim() || cave.defaultName;
    const nextNotes = this.notesControl.value.trim();
    this.state.updateCave(cave.id, { name: nextName, notes: nextNotes });
  }

  setStatus(cave: DragonCaveMeta, status: CaveStatus): void {
    this.state.updateCave(cave.id, { status });
  }

  toggleFavorite(cave: DragonCaveMeta): void {
    this.state.updateCave(cave.id, { favorite: !cave.favorite });
  }

  resetDefaults(): void {
    this.state.resetCaveRecords();
    this.selectedCaveId.set('cave-0');
  }

  teleport(cave: DragonCaveMeta, who: 'all' | 'dragons' | 'riders'): void {
    this.saveCaveDetails(cave);
    this.state.emitAction('teleportCave', {
      caveId: cave.id,
      x: cave.x,
      z: cave.z,
      who,
      caveName: this.nameControl.value.trim() || cave.name,
    });
    this.closed.emit();
  }

  exploreWithRider(cave: DragonCaveMeta): void {
    this.saveCaveDetails(cave);
    this.state.markCaveExplored(cave.id, 'H2');
    this.state.emitAction('teleportCave', {
      caveId: cave.id,
      x: cave.x,
      z: cave.z,
      who: 'riders',
      caveName: this.nameControl.value.trim() || cave.name,
    });
    this.closed.emit();
  }

  pingCave(cave: DragonCaveMeta): void {
    this.state.emitAction('pingCave', {
      x: cave.x,
      z: cave.z,
      caveName: cave.name,
      color: this.getStatusColor(cave.status),
    });
  }
}
