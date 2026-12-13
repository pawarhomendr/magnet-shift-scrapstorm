import {
  GAME_CONFIG,
  SCRAP_SPECS,
  computeRankGrade,
  type DailyMutator,
  type ScrapKind,
} from '../../config/gameConfig.ts';
import { clamp } from '../../utils/math.ts';
import { SeededRNG } from '../../utils/prng.ts';
import { createInitialGates, isInsideGateSensor, resolveArenaBounds } from '../arena/arenaBounds.ts';
import type {
  ArenaPhase,
  GameModeId,
  HazardPylon,
  PlayerState,
  RunSummary,
  SalvoBatch,
  ScoringGate,
  ScrapEntity,
  SimEvent,
  SimInput,
  SimulationOptions,
} from '../entities/types.ts';
import {
  applyGateFunnelPull,
  applyMagneticAttraction,
  clampVelocity,
  executeRepelPulse,
  updateOrbitingScrap,
} from '../physics/magnetPhysics.ts';

export class ScrapstormSimulation {
  readonly mode: GameModeId;
  readonly seed: number;
  readonly dateKey?: string;
  readonly mutator?: DailyMutator;
  readonly roundDurationSec: number;

  private readonly rng: SeededRNG;
  private nextScrapId = 1;
  private nextSalvoId = 1;
  private spawnTimer = 0;
  private hotGateTimer = 0;
  private hotGateIndex = 0;
  private empCycleTimer = 2.0;

  tick = 0;
  elapsedSec = 0;
  remainingSec: number;
  phase: ArenaPhase = 'ignition';
  isComplete = false;

  score = 0;
  combo = 1;
  comboTimer = 0;
  maxCombo = 1;
  scrapBanked = 0;
  scrapLaunched = 0;
  bestSalvoSize = 0;
  hazardHits = 0;
  hotGateBanks = 0;

  readonly player: PlayerState;
  readonly scraps: ScrapEntity[] = [];
  readonly gates: ScoringGate[];
  readonly pylons: HazardPylon[] = [];
  private readonly scrapById = new Map<number, ScrapEntity>();
  private readonly salvoBatches = new Map<number, SalvoBatch>();
  private readonly events: SimEvent[] = [];

  constructor(options: SimulationOptions = {}) {
    this.mode = options.mode ?? 'standard';
    this.seed = (options.seed ?? 0x51a9c0de) >>> 0;
    this.dateKey = options.dateKey;
    this.mutator = options.mutator;
    this.roundDurationSec = options.roundDurationSec ?? GAME_CONFIG.simulation.roundDurationSec;
    this.remainingSec = this.roundDurationSec;

    this.rng = new SeededRNG(this.seed);
    this.gates = createInitialGates();

    const capacityBonus = this.mutator?.capacityBonus ?? 0;
    this.player = {
      x: GAME_CONFIG.world.width * 0.5,
      y: GAME_CONFIG.world.height * 0.5,
      vx: 0,
      vy: 0,
      aimAngle: 0,
      radius: GAME_CONFIG.player.radius,
      maxCapacity: GAME_CONFIG.player.maxCapacity + capacityBonus,
      carriedIds: [],
      polarity: 'neutral',
      invulnTimer: 0,
      repelCooldown: 0,
    };

    if (this.mutator && this.mutator.hotGateCount >= 2) {
      this.applyHotGates(2);
    }

    this.initPylons();
    this.spawnInitialScrap();
  }

  private initPylons(): void {
    const cx = GAME_CONFIG.world.width * 0.5;
    const cy = GAME_CONFIG.world.height * 0.5;
    const basePositions: Array<[number, number, number]> = [
      [cx - 255, cy - 145, 0],
      [cx + 255, cy + 145, Math.PI],
      [cx + 255, cy - 145, Math.PI * 0.5],
      [cx - 255, cy + 145, Math.PI * 1.5],
    ];
    const count = clamp(2 + (this.mutator?.hazardCountDelta ?? 0), 2, 4);

    for (let i = 0; i < count; i++) {
      const [bx, by, phase] = basePositions[i];
      this.pylons.push({
        id: i,
        x: bx,
        y: by,
        baseX: bx,
        baseY: by,
        radius: GAME_CONFIG.hazards.pylonRadius,
        dangerRadius: GAME_CONFIG.hazards.pylonDangerRadius,
        orbitAmp: 24,
        orbitSpeed: 0.75 + i * 0.12,
        phaseOffset: phase,
        empChargeTimer: 0,
        empCooldownTimer: GAME_CONFIG.hazards.empCooldownSec * (0.6 + i * 0.25),
        empBlastFlash: 0,
      });
    }
  }

  private spawnInitialScrap(): void {
    for (let i = 0; i < GAME_CONFIG.scrap.initialSpawnCount; i++) {
      this.spawnSingleScrap(true);
    }
  }

  step(input: SimInput): readonly SimEvent[] {
    this.events.length = 0;
    if (this.isComplete) {
      return this.events;
    }

    const dt = GAME_CONFIG.simulation.fixedDt;
    this.tick++;
    this.elapsedSec += dt;
    this.remainingSec = Math.max(0, this.roundDurationSec - this.elapsedSec);

    this.updatePhaseAndEvents(dt);
    this.updatePlayer(input, dt);
    this.updateScrapAndGates(input, dt);
    this.updatePylons(dt);
    this.updateSpawner(dt);
    this.updateComboDecay(dt);
    this.cleanupSalvos(dt);

    if (this.remainingSec <= 0) {
      this.isComplete = true;
      const summary = this.buildSummary();
      this.events.push({ type: 'round_complete', summary });
    }

    return this.events;
  }

  private updatePhaseAndEvents(dt: number): void {
    const t = this.elapsedSec;
    let nextPhase: ArenaPhase = 'ignition';
    if (t >= GAME_CONFIG.hazards.finaleStartSec) {
      nextPhase = 'finale';
    } else if (t >= GAME_CONFIG.hazards.empStartSec) {
      nextPhase = 'hazard_surge';
    } else if (t >= GAME_CONFIG.hazards.stormStartSec) {
      nextPhase = 'magnetic_storm';
    } else if (t >= GAME_CONFIG.gates.hotGateStartSec) {
      nextPhase = 'hot_gate';
    }

    if (nextPhase !== this.phase) {
      this.phase = nextPhase;
      const labelMap: Record<ArenaPhase, string> = {
        ignition: 'SHIFT STARTED',
        hot_gate: '2X HOT GATE ONLINE',
        magnetic_storm: 'MAGNETIC STORM SURGE',
        hazard_surge: 'ARC PYLONS OVERCHARGED',
        finale: 'SCRAPSTORM FINALE — 1.5X',
      };
      this.events.push({
        type: 'arena_event',
        phase: nextPhase,
        label: labelMap[nextPhase],
      });

      if (nextPhase === 'hot_gate') {
        this.hotGateIndex = this.rng.int(0, this.gates.length - 1);
        this.hotGateTimer = GAME_CONFIG.gates.hotGateIntervalSec;
        this.applyHotGates(this.mutator?.hotGateCount ?? 1);
      } else if (nextPhase === 'magnetic_storm') {
        // Drop a dramatic center cluster of high-value scrap & plasma cores
        this.spawnStormCluster();
      } else if (nextPhase === 'finale') {
        this.applyHotGates(2);
      }
    }

    if (t >= GAME_CONFIG.gates.hotGateStartSec) {
      this.hotGateTimer -= dt;
      if (this.hotGateTimer <= 0) {
        this.hotGateTimer = GAME_CONFIG.gates.hotGateIntervalSec;
        this.hotGateIndex = (this.hotGateIndex + 1) % this.gates.length;
        const count = this.phase === 'finale' ? 2 : (this.mutator?.hotGateCount ?? 1);
        this.applyHotGates(count);
      }
    }

    for (let i = 0; i < this.gates.length; i++) {
      if (this.gates[i].flashTimer > 0) {
        this.gates[i].flashTimer = Math.max(0, this.gates[i].flashTimer - dt);
      }
    }
  }

  private applyHotGates(count: number): void {
    for (let i = 0; i < this.gates.length; i++) {
      this.gates[i].isHot = false;
      this.gates[i].multiplier = GAME_CONFIG.gates.standardMultiplier;
    }
    const clampedCount = clamp(count, 1, this.gates.length);
    for (let k = 0; k < clampedCount; k++) {
      const idx = (this.hotGateIndex + k * 2) % this.gates.length;
      this.gates[idx].isHot = true;
      this.gates[idx].multiplier = GAME_CONFIG.gates.hotGateMultiplier;
    }
  }

  private updatePlayer(input: SimInput, dt: number): void {
    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.repelCooldown > 0) p.repelCooldown = Math.max(0, p.repelCooldown - dt);

    const mag = Math.hypot(input.moveX, input.moveY);
    const nx = mag > 1 ? input.moveX / mag : input.moveX;
    const ny = mag > 1 ? input.moveY / mag : input.moveY;

    p.vx += nx * GAME_CONFIG.player.accel * dt;
    p.vy += ny * GAME_CONFIG.player.accel * dt;

    p.vx *= GAME_CONFIG.player.dampingPerTick;
    p.vy *= GAME_CONFIG.player.dampingPerTick;
    clampVelocity(p, GAME_CONFIG.player.maxSpeed);

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    resolveArenaBounds(p, p.radius, GAME_CONFIG.player.wallBounce);

    if (input.hasExplicitAim) {
      p.aimAngle = input.aimAngle;
    } else if (mag > 0.15) {
      p.aimAngle = Math.atan2(ny, nx);
    }

    // Repel takes priority on rising press or held cooldown reset
    if (input.repelPressed && p.repelCooldown <= 0) {
      p.polarity = 'repel';
      p.repelCooldown = GAME_CONFIG.magnet.repelCooldownSec;
      const salvoId = this.nextSalvoId++;
      const repelSpeedMult = this.mutator?.repelSpeedMult ?? 1.0;
      const { launchedCount } = executeRepelPulse(
        p,
        this.scraps,
        this.scrapById,
        salvoId,
        repelSpeedMult,
      );
      this.scrapLaunched += launchedCount;
      this.salvoBatches.set(salvoId, {
        salvoId,
        launchedCount,
        bankedCount: 0,
        totalPoints: 0,
        ageSec: 0,
      });
      this.events.push({
        type: 'repel',
        x: p.x,
        y: p.y,
        aimAngle: p.aimAngle,
        launchedCount,
        salvoId,
      });
    } else if (input.attract) {
      p.polarity = 'attract';
    } else if (input.repelHeld && p.repelCooldown > 0) {
      p.polarity = 'repel';
    } else {
      p.polarity = 'neutral';
    }
  }

  private updateScrapAndGates(input: SimInput, dt: number): void {
    const p = this.player;
    const attractForceMult = this.mutator?.attractForceMult ?? 1.0;
    const isStorm = this.phase === 'magnetic_storm';
    const cx = GAME_CONFIG.world.width * 0.5;
    const cy = GAME_CONFIG.world.height * 0.5;
    const maxComboCap =
      this.phase === 'finale' ? GAME_CONFIG.scoring.overdriveMaxCombo : GAME_CONFIG.scoring.maxCombo;

    // First update free & launched scrap physics
    for (let i = 0; i < this.scraps.length; i++) {
      const s = this.scraps[i];
      if (!s.active) continue;
      s.spawnAge += dt;

      if (s.state === 'free') {
        if (input.attract && p.polarity !== 'repel') {
          applyMagneticAttraction(p, s, dt, attractForceMult);
        }

        if (isStorm) {
          const dx = s.x - cx;
          const dy = s.y - cy;
          const d = Math.max(Math.hypot(dx, dy), 40);
          const swirl = GAME_CONFIG.hazards.stormSwirlForce / s.mass;
          s.vx += (-dy / d) * swirl * dt;
          s.vy += (dx / d) * swirl * dt;
        }

        s.vx *= GAME_CONFIG.scrap.freeDampingPerTick;
        s.vy *= GAME_CONFIG.scrap.freeDampingPerTick;
        clampVelocity(s, GAME_CONFIG.scrap.maxFreeSpeed);

        s.x += s.vx * dt;
        s.y += s.vy * dt;
        resolveArenaBounds(s, s.radius, GAME_CONFIG.scrap.wallRestitution);

        // Check collection into orbit
        if (input.attract && p.carriedIds.length < p.maxCapacity) {
          const dx = p.x - s.x;
          const dy = p.y - s.y;
          const collectR = GAME_CONFIG.magnet.collectRadius + s.radius * 0.35;
          if (dx * dx + dy * dy <= collectR * collectR) {
            s.state = 'orbit';
            p.carriedIds.push(s.id);
            this.combo = Math.min(maxComboCap, this.combo + s.comboGain);
            this.comboTimer = GAME_CONFIG.scoring.comboWindowSec;
            if (this.combo > this.maxCombo) this.maxCombo = this.combo;

            this.events.push({
              type: 'collect',
              scrapId: s.id,
              kind: s.kind,
              x: s.x,
              y: s.y,
              combo: this.combo,
              carriedCount: p.carriedIds.length,
            });
          }
        }
      } else if (s.state === 'launched') {
        applyGateFunnelPull(s, this.gates, dt);

        s.vx *= GAME_CONFIG.scrap.launchedDampingPerTick;
        s.vy *= GAME_CONFIG.scrap.launchedDampingPerTick;
        clampVelocity(s, GAME_CONFIG.scrap.maxLaunchedSpeed);

        s.x += s.vx * dt;
        s.y += s.vy * dt;

        // Scoring gate intersection (strictly once per scrap)
        let scoredThisTick = false;
        if (!s.scored) {
          for (let g = 0; g < this.gates.length; g++) {
            const gate = this.gates[g];
            if (isInsideGateSensor(s.x, s.y, s.radius, gate)) {
              s.scored = true;
              s.state = 'consumed';
              s.active = false;
              scoredThisTick = true;

              const batch = this.salvoBatches.get(s.salvoId);
              let salvoCount = 1;
              if (batch) {
                batch.bankedCount++;
                salvoCount = batch.bankedCount;
              }
              if (salvoCount > this.bestSalvoSize) {
                this.bestSalvoSize = salvoCount;
              }

              const salvoMult =
                salvoCount >= GAME_CONFIG.scoring.salvoMinCount
                  ? 1 + (salvoCount - (GAME_CONFIG.scoring.salvoMinCount - 1)) * GAME_CONFIG.scoring.salvoBonusPerExtra
                  : 1;
              const finaleMult =
                this.phase === 'finale' ? GAME_CONFIG.scoring.finaleScoreMultiplier : 1;

              const points = Math.round(
                s.baseValue * this.combo * gate.multiplier * salvoMult * finaleMult,
              );

              this.score += points;
              this.scrapBanked++;
              if (gate.isHot) this.hotGateBanks++;
              gate.flashTimer = 0.35;
              this.comboTimer = Math.max(this.comboTimer, GAME_CONFIG.scoring.bankGraceBonusSec);

              if (batch) batch.totalPoints += points;

              this.events.push({
                type: 'score',
                gateId: gate.id,
                x: gate.x,
                y: gate.y,
                points,
                salvoCount,
                combo: this.combo,
                isHotGate: gate.isHot,
                kind: s.kind,
              });
              break;
            }
          }
        }

        if (!scoredThisTick) {
          resolveArenaBounds(s, s.radius, GAME_CONFIG.scrap.wallRestitution);
          s.launchedTimer -= dt;
          if (s.launchedTimer <= 0) {
            s.state = 'free';
            s.salvoId = 0;
          }
        }
      }
    }

    // Update orbiting scraps smoothly
    const carriedCount = p.carriedIds.length;
    for (let i = 0; i < carriedCount; i++) {
      const scrap = this.scrapById.get(p.carriedIds[i]);
      if (scrap && scrap.active && scrap.state === 'orbit') {
        updateOrbitingScrap(p, scrap, i, carriedCount, this.elapsedSec, dt);
      }
    }
  }

  private updatePylons(dt: number): void {
    const p = this.player;
    const empEnabled = this.elapsedSec >= GAME_CONFIG.hazards.empStartSec;
    if (empEnabled) {
      this.empCycleTimer -= dt;
    }

    for (let i = 0; i < this.pylons.length; i++) {
      const pylon = this.pylons[i];
      const angle = this.elapsedSec * pylon.orbitSpeed + pylon.phaseOffset;
      pylon.x = pylon.baseX + Math.cos(angle) * pylon.orbitAmp;
      pylon.y = pylon.baseY + Math.sin(angle * 0.85) * pylon.orbitAmp;
      if (pylon.empBlastFlash > 0) {
        pylon.empBlastFlash = Math.max(0, pylon.empBlastFlash - dt);
      }

      // Direct hull collision check
      const dx = p.x - pylon.x;
      const dy = p.y - pylon.y;
      const hitDist = p.radius + pylon.radius;
      if (dx * dx + dy * dy <= hitDist * hitDist && p.invulnTimer <= 0) {
        this.applyHazardShock(pylon.x, pylon.y);
      }

      // Telegraphed EMP pulse logic
      if (empEnabled) {
        if (pylon.empChargeTimer > 0) {
          pylon.empChargeTimer -= dt;
          if (pylon.empChargeTimer <= 0) {
            pylon.empChargeTimer = 0;
            pylon.empBlastFlash = 0.45;
            pylon.empCooldownTimer = GAME_CONFIG.hazards.empCooldownSec;
            this.events.push({
              type: 'emp_blast',
              pylonId: pylon.id,
              x: pylon.x,
              y: pylon.y,
              radius: GAME_CONFIG.hazards.empRadius,
            });
            const empR = GAME_CONFIG.hazards.empRadius;
            if (dx * dx + dy * dy <= empR * empR && p.invulnTimer <= 0) {
              this.applyHazardShock(pylon.x, pylon.y);
            }
          }
        } else {
          pylon.empCooldownTimer -= dt;
          if (pylon.empCooldownTimer <= 0) {
            pylon.empChargeTimer = GAME_CONFIG.hazards.empChargeSec;
            this.events.push({
              type: 'emp_charge',
              pylonId: pylon.id,
              x: pylon.x,
              y: pylon.y,
            });
          }
        }
      }
    }
  }

  private applyHazardShock(sourceX: number, sourceY: number): void {
    const p = this.player;
    p.invulnTimer = GAME_CONFIG.player.hitInvulnSec;
    this.hazardHits++;

    // Knockback away from hazard
    const dx = p.x - sourceX;
    const dy = p.y - sourceY;
    const len = Math.max(Math.hypot(dx, dy), 1);
    p.vx = (dx / len) * GAME_CONFIG.player.hitKnockbackSpeed;
    p.vy = (dy / len) * GAME_CONFIG.player.hitKnockbackSpeed;

    // Scatter partial carried cargo cleanly (never delete points already banked)
    const carriedCount = p.carriedIds.length;
    const dropCount =
      carriedCount > 0 ? Math.max(1, Math.ceil(carriedCount * GAME_CONFIG.player.hitScatterRatio)) : 0;

    for (let i = 0; i < dropCount; i++) {
      const id = p.carriedIds.pop();
      if (id === undefined) break;
      const s = this.scrapById.get(id);
      if (!s) continue;
      s.state = 'free';
      const scatterAngle = this.rng.range(0, Math.PI * 2);
      const scatterSpeed = this.rng.range(220, 360);
      s.vx = Math.cos(scatterAngle) * scatterSpeed;
      s.vy = Math.sin(scatterAngle) * scatterSpeed;
    }

    this.combo = 1;
    this.comboTimer = 0;

    this.events.push({
      type: 'hazard_hit',
      x: p.x,
      y: p.y,
      droppedCount: dropCount,
    });
  }

  private updateSpawner(dt: number): void {
    const activeCount = this.countActiveScrap();
    const progress = clamp(this.elapsedSec / this.roundDurationSec, 0, 1);
    const targetCount = Math.round(16 + progress * 10);
    const rateMult = this.mutator?.scrapSpawnRateMult ?? 1.0;

    const interval =
      (GAME_CONFIG.scrap.baseSpawnIntervalSec -
        progress *
          (GAME_CONFIG.scrap.baseSpawnIntervalSec - GAME_CONFIG.scrap.minSpawnIntervalSec)) /
      rateMult;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && activeCount < GAME_CONFIG.scrap.maxActive) {
      this.spawnTimer = activeCount < targetCount * 0.65 ? interval * 0.55 : interval;
      const burst = activeCount < 10 ? 3 : this.phase === 'finale' ? 2 : 1;
      for (let i = 0; i < burst; i++) {
        if (this.countActiveScrap() < GAME_CONFIG.scrap.maxActive) {
          this.spawnSingleScrap(false);
        }
      }
    }
  }

  private spawnStormCluster(): void {
    const cx = GAME_CONFIG.world.width * 0.5;
    const cy = GAME_CONFIG.world.height * 0.5;
    for (let i = 0; i < 6; i++) {
      if (this.countActiveScrap() >= GAME_CONFIG.scrap.maxActive) break;
      const angle = (i / 6) * Math.PI * 2;
      const r = this.rng.range(45, 110);
      const kind: ScrapKind = i < 2 ? 'plasma' : i < 4 ? 'plate' : 'coil';
      this.createScrapAt(kind, cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
    }
  }

  private spawnSingleScrap(initial: boolean): void {
    const kind = this.pickScrapKind();
    const { width, height, wallPadding } = GAME_CONFIG.world;
    const margin = wallPadding + 78;

    let sx = this.rng.range(margin, width - margin);
    let sy = this.rng.range(margin, height - margin);

    // Avoid spawning directly on top of player or pylons
    for (let attempt = 0; attempt < 5; attempt++) {
      const playerDist = Math.hypot(sx - this.player.x, sy - this.player.y);
      let tooCloseToPylon = false;
      for (let p = 0; p < this.pylons.length; p++) {
        if (Math.hypot(sx - this.pylons[p].x, sy - this.pylons[p].y) < 75) {
          tooCloseToPylon = true;
          break;
        }
      }
      if ((!initial || playerDist > 90) && !tooCloseToPylon) break;
      sx = this.rng.range(margin, width - margin);
      sy = this.rng.range(margin, height - margin);
    }

    this.createScrapAt(kind, sx, sy);
  }

  private createScrapAt(kind: ScrapKind, x: number, y: number): ScrapEntity {
    const spec = SCRAP_SPECS[kind];
    const driftAngle = this.rng.range(0, Math.PI * 2);
    const driftSpeed = this.rng.range(18, GAME_CONFIG.scrap.clusterSpeed);

    // Reuse inactive pooled entity slot if available
    let recycled: ScrapEntity | undefined;
    for (let i = 0; i < this.scraps.length; i++) {
      if (!this.scraps[i].active) {
        recycled = this.scraps[i];
        break;
      }
    }

    const id = this.nextScrapId++;
    if (recycled) {
      this.scrapById.delete(recycled.id);
      recycled.id = id;
      recycled.kind = kind;
      recycled.x = x;
      recycled.y = y;
      recycled.vx = Math.cos(driftAngle) * driftSpeed;
      recycled.vy = Math.sin(driftAngle) * driftSpeed;
      recycled.radius = spec.radius;
      recycled.mass = spec.mass;
      recycled.baseValue = spec.baseValue;
      recycled.comboGain = spec.comboGain;
      recycled.state = 'free';
      recycled.active = true;
      recycled.scored = false;
      recycled.salvoId = 0;
      recycled.launchedTimer = 0;
      recycled.spawnAge = 0;
      this.scrapById.set(id, recycled);
      return recycled;
    }

    const entity: ScrapEntity = {
      id,
      kind,
      x,
      y,
      vx: Math.cos(driftAngle) * driftSpeed,
      vy: Math.sin(driftAngle) * driftSpeed,
      radius: spec.radius,
      mass: spec.mass,
      baseValue: spec.baseValue,
      comboGain: spec.comboGain,
      state: 'free',
      active: true,
      scored: false,
      salvoId: 0,
      launchedTimer: 0,
      spawnAge: 0,
    };
    this.scraps.push(entity);
    this.scrapById.set(id, entity);
    return entity;
  }

  private pickScrapKind(): ScrapKind {
    const t = this.elapsedSec;
    const candidates: Array<{ kind: ScrapKind; weight: number }> = [];
    const kinds: ScrapKind[] = ['bolt', 'coil', 'plate', 'plasma'];

    for (let i = 0; i < kinds.length; i++) {
      const k = kinds[i];
      const spec = SCRAP_SPECS[k];
      if (t < spec.unlockTimeSec) continue;
      let w = spec.spawnWeight;
      if (k === 'plasma') {
        w *= this.mutator?.plasmaWeightMult ?? 1.0;
        if (this.phase === 'magnetic_storm' || this.phase === 'finale') w *= 1.8;
      } else if (k === 'plate') {
        w *= this.mutator?.heavyWeightMult ?? 1.0;
      }
      candidates.push({ kind: k, weight: w });
    }

    let total = 0;
    for (let i = 0; i < candidates.length; i++) total += candidates[i].weight;
    let roll = this.rng.next() * total;
    for (let i = 0; i < candidates.length; i++) {
      roll -= candidates[i].weight;
      if (roll <= 0) return candidates[i].kind;
    }
    return 'bolt';
  }

  private countActiveScrap(): number {
    let count = 0;
    for (let i = 0; i < this.scraps.length; i++) {
      if (this.scraps[i].active) count++;
    }
    return count;
  }

  private updateComboDecay(dt: number): void {
    if (this.combo <= 1) return;
    // Drain slower while actively carrying scrap so players can position for a shot
    const drainRate = this.player.carriedIds.length > 0 ? 0.42 : 1.0;
    this.comboTimer -= dt * drainRate;
    if (this.comboTimer <= 0) {
      this.combo = 1;
      this.comboTimer = 0;
    }
  }

  private cleanupSalvos(dt: number): void {
    for (const [id, batch] of this.salvoBatches.entries()) {
      batch.ageSec += dt;
      if (batch.ageSec > 5.0) {
        this.salvoBatches.delete(id);
      }
    }
  }

  buildSummary(): RunSummary {
    return {
      mode: this.mode,
      seed: this.seed,
      dateKey: this.dateKey,
      mutatorId: this.mutator?.id,
      score: this.score,
      grade: computeRankGrade(this.score),
      maxCombo: this.maxCombo,
      scrapBanked: this.scrapBanked,
      scrapLaunched: this.scrapLaunched,
      bestSalvoSize: this.bestSalvoSize,
      hazardHits: this.hazardHits,
      hotGateBanks: this.hotGateBanks,
      durationSec: Math.round(this.elapsedSec),
      timestamp: Date.now(),
    };
  }
}
