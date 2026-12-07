// Galactic Bloons - Core Simulation, Synergies, Branching Paths & UI Controller
(function () {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  let renderScale = 1;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    renderScale = Math.min(2.5, Math.max(1, dpr, ((rect.width || LOGICAL_W) / LOGICAL_W) * dpr));
    const w = Math.round(LOGICAL_W * renderScale);
    const h = Math.round(LOGICAL_H * renderScale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      GameRenderer.invalidateMapCache();
    }
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  // ── DOM References ────────────────────────────────────────────
  const el = id => document.getElementById(id);
  const coreEl = el("core"), shieldBadge = el("shieldBadge"), creditsEl = el("credits"),
        starsHud = el("starsHud"), scoreEl = el("score"), waveEl = el("wave"),
        waveProgressFill = el("waveProgressFill"), bossBar = el("bossBar"),
        bossBarName = el("bossBarName"), bossBarHp = el("bossBarHp"), bossBarFill = el("bossBarFill"),
        bossBanner = el("bossBanner"), comboBadge = el("comboBadge"),
        wavePreview = el("wavePreview"), activeBuffs = el("activeBuffs"),
        hintEl = el("hint"), towerButtonsEl = el("towerButtons"),
        speedBtn = el("speedBtn"), startWaveBtn = el("startWave"),
        autoWaveBtn = el("autoWaveBtn"), clearSelectionBtn = el("clearSelection"),
        pauseBtn = el("pauseBtn"), soundBtn = el("soundBtn"), musicBtn = el("musicBtn"),
        homeBtn = el("homeBtn"), shopBtn = el("shopBtn"), mapBtn = el("mapBtn"),
        statsBtn = el("statsBtn"), dexBtn = el("dexBtn"), achBtn = el("achBtn");

  // Inspector
  const inspectorEl = el("towerInspector"), inspThumb = el("inspThumb"),
        inspName = el("inspName"), inspPathBadge = el("inspPathBadge"),
        inspStars = el("inspStars"), inspPops = el("inspPops"), inspBuffs = el("inspBuffs"),
        inspCloseBtn = el("inspCloseBtn"), inspStats = el("inspStats"),
        inspTargets = el("inspTargets"), inspUpgradeBtn = el("inspUpgradeBtn"),
        inspBranchPicker = el("inspBranchPicker"), inspBranchA = el("inspBranchA"),
        inspBranchB = el("inspBranchB"), inspSellBtn = el("inspSellBtn");

  // Overlays
  const titleScreen = el("titleScreen"), titleMapGrid = el("titleMapGrid"),
        titleDiffRow = el("titleDiffRow"), playBtn = el("playBtn"), resumeBtn = el("resumeBtn"),
        titleShopBtn = el("titleShopBtn"), titleStarsCount = el("titleStarsCount"),
        titleAchBtn = el("titleAchBtn"), titleDexBtn = el("titleDexBtn"),
        shopPopup = el("shopPopup"), shopBalance = el("shopBalance"),
        tabMatchShop = el("tabMatchShop"), tabPermShop = el("tabPermShop"),
        shopItemsEl = el("shopItems"), closeShopBtn = el("closeShopBtn"),
        mapPopup = el("mapPopup"), mapDiffRow = el("mapDiffRow"),
        mapListEl = el("mapList"), closeMapBtn = el("closeMapBtn"),
        dexPopup = el("dexPopup"), dexList = el("dexList"), closeDexBtn = el("closeDexBtn"),
        achPopup = el("achPopup"), achMedalSummary = el("achMedalSummary"),
        achList = el("achList"), closeAchBtn = el("closeAchBtn"),
        statsOverlay = el("statsOverlay"), statsContent = el("statsContent"),
        statsMvp = el("statsMvp"), dmgNumsToggle = el("dmgNumsToggle"), closeStatsBtn = el("closeStatsBtn"),
        pausePopup = el("pausePopup"), resumeGameBtn = el("resumeGameBtn"),
        restartGameBtn = el("restartGameBtn"), pauseMapBtn = el("pauseMapBtn"), pauseHomeBtn = el("pauseHomeBtn"),
        endOverlay = el("endOverlay"), endBanner = el("endBanner"),
        endMedalBadge = el("endMedalBadge"), endStats = el("endStats"), endMvp = el("endMvp"),
        endlessBtn = el("endlessBtn"), playAgainBtn = el("playAgainBtn"), endHomeBtn = el("endHomeBtn"),
        toastContainer = el("toastContainer");

  const abilBtns = {
    slow: el("abilSlow"),
    supply: el("abilSupply"),
    boost: el("abilBoost"),
    orbital: el("abilOrbital")
  };

  // ── Safe Persistence ──────────────────────────────────────────
  const memStore = Object.create(null);
  function lsGet(k) {
    try { return window.localStorage.getItem(k); } catch (e) { return memStore[k] ?? null; }
  }
  function lsSet(k, v) {
    memStore[k] = String(v);
    try { window.localStorage.setItem(k, String(v)); } catch (e) {}
  }
  function lsRemove(k) {
    delete memStore[k];
    try { window.localStorage.removeItem(k); } catch (e) {}
  }

  const meta = {
    highScore: 0,
    stars: 50,
    totalKills: 0,
    coinsCollected: 0,
    permUpgrades: {
      startingCredits: 0, towerDamage: 0, towerRange: 0, fireRate: 0,
      coreBoost: 0, critChance: 0, waveBonus: 0, sellValue: 0
    },
    medals: {},
    unlockedAch: {},
    settings: { sfx: true, music: true, dmgNums: true }
  };

  function loadMeta() {
    try {
      const hs = parseInt(lsGet("galacticBloons_highScore"), 10);
      if (!Number.isNaN(hs)) meta.highScore = hs;

      const rawMeta = JSON.parse(lsGet("galacticBloons_meta_v2") || "null");
      if (rawMeta && typeof rawMeta === "object") {
        if (typeof rawMeta.stars === "number") meta.stars = rawMeta.stars;
        if (typeof rawMeta.totalKills === "number") meta.totalKills = rawMeta.totalKills;
        if (typeof rawMeta.coinsCollected === "number") meta.coinsCollected = rawMeta.coinsCollected;
        if (rawMeta.medals && typeof rawMeta.medals === "object") meta.medals = rawMeta.medals;
        if (rawMeta.unlockedAch && typeof rawMeta.unlockedAch === "object") meta.unlockedAch = rawMeta.unlockedAch;
        if (rawMeta.settings && typeof rawMeta.settings === "object") {
          Object.assign(meta.settings, rawMeta.settings);
        }
        if (rawMeta.permUpgrades && typeof rawMeta.permUpgrades === "object") {
          for (const k of Object.keys(meta.permUpgrades)) {
            if (typeof rawMeta.permUpgrades[k] === "number") meta.permUpgrades[k] = rawMeta.permUpgrades[k];
          }
        }
      } else {
        // Migrate legacy upgrades if present
        const legacyUpg = JSON.parse(lsGet("galacticBloons_upgrades") || "null");
        if (legacyUpg && typeof legacyUpg === "object") {
          for (const k of Object.keys(legacyUpg)) {
            if (k in meta.permUpgrades && typeof legacyUpg[k] === "number") {
              meta.permUpgrades[k] = Math.min(SHOP_PERMANENT[k].maxLvl, legacyUpg[k]);
            }
          }
        }
      }
    } catch (e) {}
    SoundFX.setSfxEnabled(meta.settings.sfx);
    SoundFX.setMusicEnabled(meta.settings.music);
    if (dmgNumsToggle) dmgNumsToggle.checked = !!meta.settings.dmgNums;
  }

  function saveMeta() {
    lsSet("galacticBloons_highScore", Math.max(meta.highScore, state.score || 0));
    lsSet("galacticBloons_meta_v2", JSON.stringify(meta));
    if (titleStarsCount) titleStarsCount.textContent = meta.stars;
  }

  function saveRun() {
    if (state.inMenu || state.gameOver) return;
    const payload = {
      mapKey: state.mapKey,
      difficulty: state.difficulty,
      credits: state.credits,
      core: state.core,
      maxCore: state.maxCore,
      shield: state.shield,
      wave: state.wave,
      endless: state.endless,
      score: state.score,
      starsEarnedRun: state.starsEarnedRun,
      tookDamageThisRun: state.tookDamageThisRun,
      radarWaves: state.radarWaves,
      goldRushWaves: state.goldRushWaves,
      stats: state.stats,
      towers: state.towers.map(t => ({
        id: t.id, c: t.c, r: t.r, type: t.type, lvl: t.lvl,
        path: t.path, targetMode: t.targetMode, pops: t.pops,
        dmgDealt: t.dmgDealt, totalSpent: t.totalSpent
      }))
    };
    lsSet("galacticBloons_savedRun", JSON.stringify(payload));
  }

  function hasSavedRun() {
    return !!lsGet("galacticBloons_savedRun");
  }

  function loadSavedRun() {
    try {
      const d = JSON.parse(lsGet("galacticBloons_savedRun") || "null");
      if (!d || !MAPS[d.mapKey] || !DIFFICULTIES[d.difficulty] || !Array.isArray(d.towers)) return false;
      startNewRun(d.mapKey, d.difficulty, false);
      state.credits = d.credits;
      state.core = d.core;
      state.maxCore = d.maxCore;
      state.shield = d.shield || 0;
      state.wave = d.wave || 0;
      state.endless = !!d.endless;
      state.score = d.score || 0;
      state.starsEarnedRun = d.starsEarnedRun || 0;
      state.tookDamageThisRun = !!d.tookDamageThisRun;
      state.radarWaves = d.radarWaves || 0;
      state.goldRushWaves = d.goldRushWaves || 0;
      if (d.stats) Object.assign(state.stats, d.stats);
      state.towers = [];
      let maxId = 1;
      for (const tw of d.towers) {
        if (!TOWERS[tw.type]) continue;
        maxId = Math.max(maxId, (tw.id || 0) + 1);
        state.towers.push({
          id: tw.id || maxId++, c: tw.c, r: tw.r, type: tw.type,
          lvl: tw.lvl || 1, path: tw.path || null, targetMode: tw.targetMode || "first",
          cd: 0, angle: 0, recoil: 0, spawnAnim: 0, upgAnim: 0,
          pops: tw.pops || 0, dmgDealt: tw.dmgDealt || 0,
          totalSpent: tw.totalSpent || TOWERS[tw.type].cost,
          shotCount: 0, _buffs: {}
        });
      }
      state._nextTowerId = maxId;
      computeTowerBuffs();
      updateWavePreview();
      state.hudDirty = true;
      return true;
    } catch (e) {
      return false;
    }
  }

  // ── Game State ────────────────────────────────────────────────
  let PATH = MAPS.grass.path;
  let BUILD_SPOTS = new Set(MAPS.grass.spots);

  const state = {
    inMenu: true,
    mapKey: "grass",
    difficulty: "normal",
    permUpgrades: meta.permUpgrades,
    credits: 450,
    core: 100,
    maxCore: 100,
    shield: 0,
    maxShield: 120,
    wave: 0,
    endless: false,
    score: 0,
    starsEarnedRun: 0,
    speed: 1,
    paused: false,
    autoWave: false,
    tookDamageThisRun: false,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,
    overdriveTimer: 0,
    frostTimer: 0,
    coreHitFlash: 0,
    radarWaves: 0,
    goldRushWaves: 0,
    targetingAbility: null,
    previewUpgradeRange: 0,
    selectedTowerType: null,
    selectedTowerId: null,
    hoverTile: null,
    pointerPos: null,
    towers: [],
    enemies: [],
    projectiles: [],
    beams: [],
    lightnings: [],
    meteors: [],
    drones: [],
    coins: [],
    particles: [],
    popRings: [],
    shockwaves: [],
    floatingTexts: [],
    confetti: [],
    waveQueue: [],
    waveTotalCount: 0,
    waveSpawnedCount: 0,
    waveSpawning: false,
    spawnTimer: 0,
    _waveBonusGiven: false,
    _autoWaveTimer: 0,
    _nextTowerId: 1,
    _nextEnemyId: 1,
    gameOver: false,
    victory: false,
    shakeTimer: 0,
    shakeIntensity: 0,
    bossBannerTimer: 0,
    hitStopTimer: 0,
    abilityCD: { slow: 0, supply: 0, boost: 0, orbital: 0 },
    stats: { kills: 0, moneyEarned: 0, moneySpent: 0, towersPlaced: 0, wavesCompleted: 0 },
    hudDirty: true
  };

  function setActiveMap(mapKey) {
    const map = MAPS[mapKey] ? mapKey : "grass";
    state.mapKey = map;
    PATH = MAPS[map].path;
    BUILD_SPOTS = new Set(MAPS[map].spots);
    document.body.dataset.map = map;
    GameRenderer.invalidateMapCache();
  }

  function startNewRun(mapKey = state.mapKey, diffKey = state.difficulty, enterGame = true) {
    setActiveMap(mapKey);
    state.difficulty = DIFFICULTIES[diffKey] ? diffKey : "normal";
    const diff = DIFFICULTIES[state.difficulty];
    const extraCred = (meta.permUpgrades.startingCredits || 0) * SHOP_PERMANENT.startingCredits.perLvl;
    const extraCore = (meta.permUpgrades.coreBoost || 0) * SHOP_PERMANENT.coreBoost.perLvl;

    state.inMenu = !enterGame;
    state.credits = diff.startCredits + extraCred;
    state.core = diff.core + extraCore;
    state.maxCore = state.core;
    state.shield = 0;
    state.wave = 0;
    state.endless = false;
    state.score = 0;
    state.starsEarnedRun = 0;
    state.speed = 1;
    state.paused = false;
    state.autoWave = false;
    state.tookDamageThisRun = false;
    state.combo = 0;
    state.comboTimer = 0;
    state.maxCombo = 0;
    state.overdriveTimer = 0;
    state.frostTimer = 0;
    state.coreHitFlash = 0;
    state.radarWaves = 0;
    state.goldRushWaves = 0;
    state.targetingAbility = null;
    state.previewUpgradeRange = 0;
    state.selectedTowerType = null;
    state.selectedTowerId = null;
    state.towers = [];
    state.enemies = [];
    state.projectiles = [];
    state.beams = [];
    state.lightnings = [];
    state.meteors = [];
    state.drones = [];
    state.coins = [];
    state.particles = [];
    state.popRings = [];
    state.shockwaves = [];
    state.floatingTexts = [];
    state.confetti = [];
    state.waveQueue = [];
    state.waveTotalCount = 0;
    state.waveSpawnedCount = 0;
    state.waveSpawning = false;
    state.spawnTimer = 0;
    state._waveBonusGiven = false;
    state._autoWaveTimer = 0;
    state._nextTowerId = 1;
    state._nextEnemyId = 1;
    state.gameOver = false;
    state.victory = false;
    state.bossBannerTimer = 0;
    state.hitStopTimer = 0;
    state.abilityCD = { slow: 0, supply: 0, boost: 0, orbital: 0 };
    state.stats = { kills: 0, moneyEarned: 0, moneySpent: 0, towersPlaced: 0, wavesCompleted: 0 };

    if (enterGame) titleScreen.classList.add("hidden");
    endOverlay.classList.add("hidden");
    pausePopup.classList.add("hidden");
    closeInspector();
    clearTowerSelection();
    updateWavePreview();
    state.hudDirty = true;
    flushHud();
  }

  // ── Tower Stats & Synergy Buffs ───────────────────────────────
  function getPermShopCost(key) {
    const u = SHOP_PERMANENT[key];
    return Math.floor(u.baseCost * Math.pow(u.costMult, meta.permUpgrades[key] || 0));
  }

  function getTowerUpgradeCost(tower) {
    const def = TOWERS[tower.type];
    const base = Math.floor(def.upgCost * Math.pow(def.upgMult, tower.lvl - 1));
    const disc = (tower._buffs && tower._buffs.discount) ? (1 - tower._buffs.discount) : 1;
    return Math.round(base * disc);
  }

  function getEffectiveTowerStats(tower, overrideLvl = tower.lvl, overridePath = tower.path) {
    const def = TOWERS[tower.type];
    const lvl = overrideLvl;
    const path = overridePath;
    const dmgMult = 1 + (meta.permUpgrades.towerDamage || 0) * 0.10;
    const rangeMult = 1 + (meta.permUpgrades.towerRange || 0) * 0.08;
    const rateMult = 1 + (meta.permUpgrades.fireRate || 0) * 0.08;
    const lvlBonus = 1 + (lvl - 1) * 0.20;
    const buffs = tower._buffs || {};

    let damage = def.dmg ? Math.round(def.dmg * dmgMult * lvlBonus) : 0;
    let range = def.range * rangeMult * (1 + (lvl - 1) * 0.08);
    let rate = def.rate * rateMult * (1 + (lvl - 1) * 0.10);
    let splash = def.splash || 0;
    let income = def.income ? Math.round(def.income * lvlBonus) : 0;
    let heal = def.heal ? Math.max(def.heal + (lvl - 1), Math.round(def.heal * lvlBonus)) : 0;
    let crit = (meta.permUpgrades.critChance || 0) * 0.04 + (buffs.crit || 0);
    let auraRange = def.aura ? def.aura.range : 0;
    let camo = !!def.camo || !!buffs.camo || state.radarWaves > 0;

    // Apply Path A / Path B Evolutions (unlocked at lvl >= 3)
    if (lvl >= 3 && path) {
      if (tower.type === "laserCannon") {
        if (path === "a") { rate *= 1.35; crit += 0.15; }
        else { camo = true; damage = Math.round(damage * 1.15); }
      } else if (tower.type === "plasmaAoE") {
        if (path === "a") { splash *= 1.4; }
        else { damage = Math.round(damage * 1.12); }
      } else if (tower.type === "ionSlow") {
        if (path === "a") { splash = Math.max(splash, 1.25); }
        else { damage = Math.round(damage * 2.6); }
      } else if (tower.type === "empPulse") {
        if (path === "b") { range *= 1.2; }
      } else if (tower.type === "missileSilo") {
        if (path === "a") { range *= 1.25; crit += 0.25; }
        else { rate *= 1.35; }
      } else if (tower.type === "dragonGuard") {
        if (path === "a") { camo = true; range *= 1.15; }
        else { damage = Math.round(damage * 1.15); }
      } else if (tower.type === "cyberOwl") {
        if (path === "a") { damage = Math.round(damage * 2.2); range *= 1.15; }
        else { auraRange = 3.6; }
      } else if (tower.type === "nanobotRepair") {
        if (path === "a") { damage = Math.max(18, Math.round(22 * dmgMult * lvlBonus)); auraRange = 2.8; }
        else { heal = Math.round(heal * 1.6); auraRange = 2.7; }
      } else if (tower.type === "solarCollector") {
        if (path === "a") { income = Math.round(income * 1.6); }
        else { damage = Math.round(14 * dmgMult * lvlBonus); }
      } else if (tower.type === "quantumDisruptor") {
        if (path === "a") { damage = Math.round(damage * 0.72); }
        else { splash = 1.6; damage = Math.round(damage * 1.15); }
      }
    }

    // Apply Synergy Auras & Overdrive
    damage = Math.round(damage * (1 + (buffs.dmg || 0)) * (state.overdriveTimer > 0 ? 1.25 : 1));
    range = range * (1 + (buffs.range || 0));
    rate = rate * (1 + (buffs.rate || 0)) * (state.overdriveTimer > 0 ? 1.75 : 1);

    return { damage, range, rate, splash, income, heal, crit, auraRange, camo };
  }

  function computeTowerBuffs() {
    for (const t of state.towers) {
      t._buffs = { dmg: 0, rate: 0, range: 0, crit: 0, camo: false, discount: 0 };
    }
    for (const src of state.towers) {
      const def = TOWERS[src.type];
      if (!def.aura) continue;
      const srcPos = toPx(src.c, src.r);
      const srcStats = getEffectiveTowerStats(src);
      const auraPx = srcStats.auraRange * GRID.tile;

      for (const dst of state.towers) {
        if (dst.id === src.id) continue;
        if (dist(srcPos, toPx(dst.c, dst.r)) > auraPx) continue;
        if (src.type === "nanobotRepair") {
          const dmgBonus = src.lvl >= 3 && src.path === "a" ? (src.lvl >= 6 ? 0.45 : 0.26) : 0.10;
          dst._buffs.dmg = Math.max(dst._buffs.dmg, dmgBonus);
          if (src.lvl >= 3 && src.path === "a") dst._buffs.range = Math.max(dst._buffs.range, 0.12);
          if (src.lvl >= 3 && src.path === "b") dst._buffs.rate = Math.max(dst._buffs.rate, 0.18);
        } else if (src.type === "cyberOwl") {
          dst._buffs.camo = true;
          const critBonus = src.lvl >= 3 && src.path === "b" ? 0.20 : 0.10;
          dst._buffs.crit = Math.max(dst._buffs.crit, critBonus);
          if (src.lvl >= 3 && src.path === "b") {
            dst._buffs.rate = Math.max(dst._buffs.rate, src.lvl >= 6 ? 0.40 : 0.25);
            dst._buffs.discount = Math.max(dst._buffs.discount, 0.12);
          }
        }
      }
    }
  }

  // ── Achievements ──────────────────────────────────────────────
  function unlockAchievement(id) {
    if (meta.unlockedAch[id]) return;
    const ach = ACHIEVEMENTS.find(a => a.id === id);
    if (!ach) return;
    meta.unlockedAch[id] = true;
    meta.stars += ach.rewardStars;
    saveMeta();
    SoundFX.play("achievement");
    state.hudDirty = true;

    const toast = document.createElement("div");
    toast.className = "ach-toast";
    toast.innerHTML = `<span style="font-size:24px">${ach.icon}</span><div><div style="font-family:var(--font-display);font-weight:700;color:#fde047;font-size:13px">${ach.name} (+${ach.rewardStars}⭐)</div><div style="font-size:11px;color:#e0cfa9">${ach.desc}</div></div>`;
    toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  function checkAchievements() {
    if (meta.totalKills >= 1) unlockAchievement("firstPop");
    if (state.stats.towersPlaced >= 5) unlockAchievement("builder5");
    if (state.towers.length >= 15) unlockAchievement("fullHouse15");
    if (meta.totalKills >= 500) unlockAchievement("hunter500");
    if (meta.totalKills >= 2500) unlockAchievement("slayer2500");
    if (meta.coinsCollected >= 50) unlockAchievement("beeTycoon");
    if (state.combo >= 50) unlockAchievement("combo50");
    if (state.wave >= 20 && !state.tookDamageThisRun) unlockAchievement("flawless20");
    if (state.towers.some(t => t.lvl >= 6)) unlockAchievement("paragon6");
  }

  // ── Sidebar Tower Cards (w/ Drag & Click Placement) ───────────
  let dragGhost = null;
  let draggingTowerKey = null;

  function buildTowerButtons() {
    towerButtonsEl.innerHTML = "";
    TOWER_KEYS.forEach((key, idx) => {
      const t = TOWERS[key];
      const btn = document.createElement("button");
      btn.dataset.key = key;
      const hotkey = idx === 9 ? "0" : String(idx + 1);
      const thumbUrl = GameRenderer.createTowerThumbDataUrl(key, 1, null);
      btn.innerHTML = `
        <span class="tower-hotkey">${hotkey}</span>
        <span class="tower-role">${t.roleTag}</span>
        <img class="tower-thumb" src="${thumbUrl}" alt="${t.shortName}" draggable="false" />
        <span class="tower-label">${t.shortName}</span>
        <span class="tower-cost">${t.cost}⭐</span>
      `;
      btn.title = `${t.name} (${t.cost}💰) – ${t.desc}`;

      btn.addEventListener("pointerdown", ev => {
        if (btn.disabled || state.inMenu || state.gameOver) return;
        SoundFX.unlock();
        const startX = ev.clientX, startY = ev.clientY;
        let isDragging = false;

        const onMove = mv => {
          const d = Math.hypot(mv.clientX - startX, mv.clientY - startY);
          if (!isDragging && d > 10) {
            isDragging = true;
            selectTowerType(key);
            dragGhost = document.createElement("img");
            dragGhost.src = thumbUrl;
            dragGhost.style.cssText = "position:fixed;width:48px;height:48px;pointer-events:none;z-index:200;transform:translate(-50%,-50%);opacity:0.9;";
            document.body.appendChild(dragGhost);
          }
          if (isDragging && dragGhost) {
            dragGhost.style.left = mv.clientX + "px";
            dragGhost.style.top = mv.clientY + "px";
            updateHoverFromClient(mv.clientX, mv.clientY);
          }
        };

        const onUp = up => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          if (dragGhost) { dragGhost.remove(); dragGhost = null; }
          if (isDragging) {
            const tile = clientToGrid(up.clientX, up.clientY);
            if (tile) tryPlaceTower(tile.c, tile.r);
            draggingTowerKey = null;
          }
        };

        draggingTowerKey = key;
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });

      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        SoundFX.play("click");
        selectTowerType(key);
      });

      towerButtonsEl.appendChild(btn);
    });
  }

  function selectTowerType(key) {
    state.targetingAbility = null;
    state.selectedTowerType = key;
    [...towerButtonsEl.children].forEach(b => b.classList.toggle("selected", b.dataset.key === key));
    const t = TOWERS[key];
    hintEl.textContent = `${t.icon} ${t.name} gewählt – auf grünes Feld tippen.`;
  }

  function clearTowerSelection() {
    state.selectedTowerType = null;
    state.targetingAbility = null;
    [...towerButtonsEl.children].forEach(b => b.classList.remove("selected"));
    updateAbilityButtons();
  }

  // ── Coordinate Helpers ────────────────────────────────────────
  function clientToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: (clientX - rect.left) * (LOGICAL_W / rect.width),
      y: (clientY - rect.top) * (LOGICAL_H / rect.height)
    };
  }

  function clientToGrid(clientX, clientY) {
    const pt = clientToLogical(clientX, clientY);
    if (!pt) return null;
    const c = Math.floor((pt.x - GRID.ox) / GRID.tile);
    const r = Math.floor((pt.y - GRID.oy) / GRID.tile);
    if (c < 0 || r < 0 || c >= GRID.cols || r >= GRID.rows) return null;
    return { c, r, x: pt.x, y: pt.y };
  }

  function updateHoverFromClient(clientX, clientY) {
    const pt = clientToLogical(clientX, clientY);
    state.pointerPos = pt;
    if (!pt) { state.hoverTile = null; return; }
    const c = Math.floor((pt.x - GRID.ox) / GRID.tile);
    const r = Math.floor((pt.y - GRID.oy) / GRID.tile);
    state.hoverTile = (c >= 0 && r >= 0 && c < GRID.cols && r < GRID.rows) ? { c, r } : null;
  }

  // ── Tower Placement & Inspector ───────────────────────────────
  function tryPlaceTower(c, r) {
    if (!state.selectedTowerType || state.inMenu || state.gameOver) return false;
    const key = `${c},${r}`;
    if (!BUILD_SPOTS.has(key)) {
      hintEl.textContent = "Hier kann kein Turm gebaut werden.";
      return false;
    }
    if (state.towers.some(t => t.c === c && t.r === r)) return false;
    const def = TOWERS[state.selectedTowerType];
    if (state.credits < def.cost) {
      hintEl.textContent = "Nicht genug Credits!";
      return false;
    }

    state.credits -= def.cost;
    state.stats.moneySpent += def.cost;
    state.stats.towersPlaced++;
    const tower = {
      id: state._nextTowerId++,
      c, r,
      type: state.selectedTowerType,
      lvl: 1,
      path: null,
      targetMode: "first",
      cd: 0,
      angle: 0,
      recoil: 0,
      spawnAnim: 1.0,
      upgAnim: 0,
      pops: 0,
      dmgDealt: 0,
      totalSpent: def.cost,
      shotCount: 0,
      _buffs: {}
    };
    state.towers.push(tower);
    computeTowerBuffs();
    const pos = toPx(c, r);
    spawnShockwave(pos.x, pos.y, 34, def.color);
    SoundFX.play("place");
    checkAchievements();
    selectTower(tower.id);
    state.hudDirty = true;
    return true;
  }

  function selectTower(id) {
    state.selectedTowerId = id;
    renderInspector();
  }

  function closeInspector() {
    state.selectedTowerId = null;
    state.previewUpgradeRange = 0;
    inspectorEl.classList.add("hidden");
  }

  function upgradeTower(tower, chosenPath = null) {
    if (!tower) return;
    const def = TOWERS[tower.type];
    if (tower.lvl >= def.maxLvl) return;
    const cost = getTowerUpgradeCost(tower);
    if (state.credits < cost) return;
    if (tower.lvl === 2 && !chosenPath) return;

    state.credits -= cost;
    state.stats.moneySpent += cost;
    tower.totalSpent += cost;
    tower.lvl++;
    if (chosenPath) tower.path = chosenPath;
    tower.upgAnim = 1.0;

    computeTowerBuffs();
    const pos = toPx(tower.c, tower.r);
    spawnShockwave(pos.x, pos.y, 44, "#fde047");
    spawnFloatingText(pos.x, pos.y - 24, chosenPath ? `${def.paths[chosenPath].icon} ${def.paths[chosenPath].name}!` : `★${tower.lvl}!`, "#fde047", 15);
    SoundFX.play(chosenPath ? "branch" : "upgrade");
    checkAchievements();
    renderInspector();
    state.hudDirty = true;
  }

  function sellTower(tower) {
    if (!tower) return;
    const idx = state.towers.findIndex(t => t.id === tower.id);
    if (idx < 0) return;
    const refundRate = 0.60 + (meta.permUpgrades.sellValue || 0) * 0.05;
    const refund = Math.floor(tower.totalSpent * refundRate);
    state.credits += refund;
    const pos = toPx(tower.c, tower.r);
    spawnFloatingText(pos.x, pos.y - 16, `+${refund}💰`, "#fde047", 14);
    state.towers.splice(idx, 1);
    computeTowerBuffs();
    SoundFX.play("sell");
    closeInspector();
    state.hudDirty = true;
  }

  function renderInspector() {
    const t = state.towers.find(tw => tw.id === state.selectedTowerId);
    if (!t) {
      inspectorEl.classList.add("hidden");
      return;
    }
    const def = TOWERS[t.type];
    const stats = getEffectiveTowerStats(t);
    const maxed = t.lvl >= def.maxLvl;
    const pathObj = t.path && def.paths ? def.paths[t.path] : null;

    inspThumb.src = GameRenderer.createTowerThumbDataUrl(t.type, t.lvl, t.path);
    inspName.textContent = def.name;
    if (pathObj) {
      inspPathBadge.textContent = `${pathObj.icon} ${pathObj.badge}`;
      inspPathBadge.style.color = pathObj.color;
      inspPathBadge.classList.remove("hidden");
    } else {
      inspPathBadge.classList.add("hidden");
    }
    inspStars.textContent = `${"★".repeat(t.lvl)}${"☆".repeat(def.maxLvl - t.lvl)}`;
    inspPops.textContent = `💥 ${t.pops} Pops`;

    const buffTags = [];
    if (stats.camo) buffTags.push(`<span class="insp-buff-tag">👁️ Tarn</span>`);
    if (t._buffs.dmg > 0) buffTags.push(`<span class="insp-buff-tag">☯️ +${Math.round(t._buffs.dmg * 100)}% Dmg</span>`);
    if (t._buffs.rate > 0) buffTags.push(`<span class="insp-buff-tag">⚡ +${Math.round(t._buffs.rate * 100)}% Rate</span>`);
    if (t._buffs.discount > 0) buffTags.push(`<span class="insp-buff-tag">🏷️ -12%</span>`);
    inspBuffs.innerHTML = buffTags.join("");

    // Stats grid
    if (def.income) {
      inspStats.innerHTML = `
        <div class="insp-stat-box"><div class="lbl">Einkommen</div><div class="val">${stats.income}💰</div></div>
        <div class="insp-stat-box"><div class="lbl">Rate</div><div class="val">${stats.rate.toFixed(2)}/s</div></div>
        <div class="insp-stat-box"><div class="lbl">Schaden</div><div class="val">${stats.damage || "–"}</div></div>
      `;
    } else if (def.heal) {
      inspStats.innerHTML = `
        <div class="insp-stat-box"><div class="lbl">Heilung</div><div class="val">+${stats.heal}❤️</div></div>
        <div class="insp-stat-box"><div class="lbl">Aura</div><div class="val">${stats.auraRange.toFixed(1)}</div></div>
        <div class="insp-stat-box"><div class="lbl">Rate</div><div class="val">${stats.rate.toFixed(2)}/s</div></div>
      `;
    } else {
      inspStats.innerHTML = `
        <div class="insp-stat-box"><div class="lbl">Schaden</div><div class="val">${stats.damage}</div></div>
        <div class="insp-stat-box"><div class="lbl">Reichweite</div><div class="val">${stats.range.toFixed(1)}</div></div>
        <div class="insp-stat-box"><div class="lbl">Rate</div><div class="val">${stats.rate.toFixed(2)}/s</div></div>
      `;
    }

    // Target mode buttons
    const showTargets = !def.income && !def.heal || (t.lvl >= 3 && t.path);
    inspTargets.classList.toggle("hidden", !showTargets);
    if (showTargets) {
      [...inspTargets.children].forEach(btn => {
        btn.classList.toggle("active", btn.dataset.mode === (t.targetMode || "first"));
      });
    }

    const upgCost = getTowerUpgradeCost(t);
    if (!maxed && t.lvl === 2) {
      inspUpgradeBtn.classList.add("hidden");
      inspBranchPicker.classList.remove("hidden");
      const pa = def.paths.a, pb = def.paths.b;
      inspBranchA.disabled = state.credits < upgCost;
      inspBranchB.disabled = state.credits < upgCost;
      inspBranchA.innerHTML = `<span class="bc-title">${pa.icon} ${pa.name}</span><span class="bc-desc">${pa.desc}</span><span class="bc-cost">⬆ ${upgCost}💰</span>`;
      inspBranchB.innerHTML = `<span class="bc-title">${pb.icon} ${pb.name}</span><span class="bc-desc">${pb.desc}</span><span class="bc-cost">⬆ ${upgCost}💰</span>`;
    } else {
      inspBranchPicker.classList.add("hidden");
      inspUpgradeBtn.classList.remove("hidden");
      inspUpgradeBtn.textContent = maxed ? "⭐ MAX LEVEL" : `⬆ Upgraden (${upgCost}💰)`;
      inspUpgradeBtn.disabled = maxed || state.credits < upgCost;
    }

    const refundRate = 0.60 + (meta.permUpgrades.sellValue || 0) * 0.05;
    const refund = Math.floor(t.totalSpent * refundRate);
    inspSellBtn.textContent = `💰 Verkaufen (+${refund})`;
    inspectorEl.classList.remove("hidden");
  }

  // ── Wave & Enemy Spawning ─────────────────────────────────────
  function getWaveDef(waveNum) {
    if (waveNum <= WAVES.length) return WAVES[waveNum - 1];
    return generateEndlessWave(waveNum);
  }

  function updateWavePreview() {
    const nextNum = state.wave + 1;
    if (!state.endless && nextNum > WAVES.length) {
      wavePreview.classList.add("hidden");
      return;
    }
    wavePreview.classList.remove("hidden");
    const parts = getWaveDef(nextNum);
    let hasCamo = false, hasLead = false, hasBoss = false;
    const dots = parts.slice(0, 5).map(p => {
      const ed = ENEMIES[p.type];
      if (ed.stealth) hasCamo = true;
      if (p.type === "xarrLead") hasLead = true;
      if (ed.boss) hasBoss = true;
      return `<span class="wp-dot" style="background:${ed.color}" title="${ed.name}"></span><span>${p.count}</span>`;
    }).join("");
    const warns = [
      hasCamo ? `<span class="wp-warn">👁️ Tarn</span>` : "",
      hasLead ? `<span class="wp-warn">🛡️ Blei</span>` : "",
      hasBoss ? `<span class="wp-warn">💀 Boss</span>` : ""
    ].join("");
    wavePreview.innerHTML = `<span>Welle ${nextNum}:</span>${dots}${warns}`;
  }

  function startWave() {
    if (state.inMenu || state.waveSpawning || state.gameOver) return;
    if (!state.endless && state.wave >= WAVES.length) return;
    state.wave += 1;
    const parts = getWaveDef(state.wave);
    const q = [];
    for (const part of parts) {
      for (let i = 0; i < part.count; i++) q.push(part.type);
    }
    state.waveQueue = q;
    state.waveTotalCount = q.length;
    state.waveSpawnedCount = 0;
    state.waveSpawning = true;
    state.spawnTimer = 0;
    state._waveBonusGiven = false;

    const hasBoss = parts.some(p => ENEMIES[p.type].boss);
    if (hasBoss) {
      const mainBoss = parts.find(p => ENEMIES[p.type].boss);
      bossBanner.textContent = `⚠️ BOSS-ALARM: ${ENEMIES[mainBoss.type].name}!`;
      bossBanner.classList.remove("hidden");
      state.bossBannerTimer = 2.6;
      SoundFX.play("bossHorn");
    } else {
      SoundFX.play("waveStart");
    }

    updateWavePreview();
    state.hudDirty = true;
  }

  function spawnEnemy(typeKey, idx = 0, prog = 0, hpScale = 1) {
    const ed = ENEMIES[typeKey];
    if (!ed) return;
    const diff = DIFFICULTIES[state.difficulty];
    const endlessMult = state.wave > 100 ? (1 + (state.wave - 100) * 0.14) : 1;
    const pathPx = PATH.map(([c, r]) => toPx(c, r));
    const pt = evalPathPoint(pathPx, idx, prog);
    const maxHp = Math.max(1, Math.round(ed.hp * diff.hpMult * endlessMult * hpScale));

    state.enemies.push({
      id: state._nextEnemyId++,
      typeKey,
      hp: maxHp,
      maxHp,
      speedMul: 1,
      stun: 0,
      stunResist: 0,
      slow: 0,
      burn: 0,
      burnDps: 0,
      burnSrc: null,
      brittle: 0,
      brittleMult: 1,
      armorShred: 0,
      teleportCD: 0,
      hitFlash: 0,
      idx,
      prog,
      x: pt.x,
      y: pt.y,
      angle: pt.angle,
      revealed: !ed.stealth
    });
    if (ed.boss && idx === 0 && prog === 0) {
      triggerShake(6, 0.35);
    }
  }

  // ── Combat & VFX Helpers ──────────────────────────────────────
  function spawnFloatingText(x, y, text, color = "#ffffff", size = 14) {
    if (state.floatingTexts.length > 45) state.floatingTexts.shift();
    state.floatingTexts.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95 });
  }

  function spawnShockwave(x, y, maxR, color = "#ffe37a") {
    if (state.shockwaves.length > 25) state.shockwaves.shift();
    state.shockwaves.push({ x, y, r: 4, maxR, color, life: 0.35, maxLife: 0.35 });
  }

  function spawnPopRing(x, y, color) {
    if (state.popRings.length > 35) state.popRings.shift();
    state.popRings.push({ x, y, r: 16, color, life: 0.22, maxLife: 0.22 });
  }

  function spawnParticles(x, y, color, count, speed, life) {
    for (let i = 0; i < count; i++) {
      if (state.particles.length >= 260) break;
      const a = Math.random() * Math.PI * 2;
      const spd = (0.5 + Math.random()) * speed * 42;
      state.particles.push({
        x, y, color,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 24,
        life: life * (0.4 + Math.random() * 0.6),
        maxLife: life,
        size: 2 + Math.random() * 3.5
      });
    }
  }

  function spawnHoneyCoin(x, y, value) {
    if (state.coins.length >= 30) state.coins.shift();
    const a = Math.random() * Math.PI * 2;
    state.coins.push({
      x: Math.max(40, Math.min(LOGICAL_W - 40, x + Math.cos(a) * 28)),
      y: Math.max(40, Math.min(LOGICAL_H - 40, y + Math.sin(a) * 28)),
      value,
      life: 4.5
    });
  }

  function collectCoin(coin, isManual = true) {
    const bonus = isManual ? Math.round(coin.value * 1.25) : coin.value;
    state.credits += bonus;
    state.stats.moneyEarned += bonus;
    if (isManual) {
      meta.coinsCollected++;
      SoundFX.play("coin");
      spawnFloatingText(coin.x, coin.y - 12, `+${bonus}💰`, "#fde047", 14);
      checkAchievements();
    }
    state.hudDirty = true;
  }

  function triggerShake(intensity, duration) {
    state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
    state.shakeTimer = Math.max(state.shakeTimer, duration);
  }

  function canTowerSee(tower, enemy) {
    const ed = ENEMIES[enemy.typeKey];
    if (!ed.stealth || enemy.revealed) return true;
    const stats = getEffectiveTowerStats(tower);
    return stats.camo || tower.type === "empPulse";
  }

  function isTowerImmune(tower, enemy) {
    const ed = ENEMIES[enemy.typeKey];
    if (!ed.immune || !ed.immune.includes(tower.type)) return false;
    if (tower.type === "laserCannon" && tower.lvl >= 3 && tower.path === "b" && enemy.typeKey === "xarrLead") return false;
    if (tower.type === "plasmaAoE" && tower.lvl >= 5 && tower.path === "b" && enemy.typeKey === "xarrBlack") return false;
    if (tower.type === "quantumDisruptor" && tower.lvl >= 5 && tower.path === "b" && enemy.typeKey === "xarrPurple") return false;
    return true;
  }

  function damageEnemy(e, rawDmg, opts = {}) {
    if (!e || e.hp <= 0) return;
    const ed = ENEMIES[e.typeKey];
    let armor = ed.armor || 0;
    if (e.armorShred > 0) armor *= 0.5;
    if (opts.ignoreArmor) armor *= 0.5;

    let real = rawDmg * (1 - armor);
    if (e.brittle > 0) real *= (e.brittleMult || 1.28);
    if (opts.isCrit) real *= 1.75;

    e.hp -= real;
    e.hitFlash = 0.12;
    e.revealed = true;

    if (opts.sourceTower) {
      opts.sourceTower.dmgDealt += real;
    }

    if (meta.settings.dmgNums && (opts.isCrit || opts.showDmg)) {
      spawnFloatingText(
        e.x + (Math.random() - 0.5) * 12,
        e.y - 14,
        opts.isCrit ? `💥${Math.round(real)}!` : `${Math.round(real)}`,
        opts.isCrit ? "#fde047" : "#ffffff",
        opts.isCrit ? 15 : 11
      );
    }

    if (e.hp <= 0 && !e._killed) {
      e._killed = true;
      if (opts.sourceTower) opts.sourceTower.pops++;

      const diff = DIFFICULTIES[state.difficulty];
      const goldMult = state.goldRushWaves > 0 ? 1.3 : 1.0;
      const cash = Math.max(1, Math.round(ed.reward * diff.rewardMult * goldMult));
      state.credits += cash;
      state.stats.kills++;
      meta.totalKills++;
      state.stats.moneyEarned += cash;
      state.score += Math.round(ed.reward * MAPS[state.mapKey].scoreBonus * diff.scoreMult);

      // Combo
      state.combo++;
      state.comboTimer = 1.65;
      state.maxCombo = Math.max(state.maxCombo, state.combo);

      if (ed.goldBurst) {
        spawnFloatingText(e.x, e.y - 16, `+${cash}💰`, "#fde047", 15);
      }

      if (ed.boss) {
        SoundFX.play("explosion");
        spawnShockwave(e.x, e.y, 64, ed.color);
        spawnShockwave(e.x, e.y, 38, "#ffffff");
        spawnParticles(e.x, e.y, ed.color, 22, 4.5, 0.7);
        if (state.speed <= 3) state.hitStopTimer = 0.04;
        if (e.typeKey === "xarrBoss") { unlockAchievement("moabKill"); meta.stars += 12; state.starsEarnedRun += 12; }
        if (e.typeKey === "xarrBFB")  { meta.stars += 22; state.starsEarnedRun += 22; }
        if (e.typeKey === "xarrZOMG") { meta.stars += 45; state.starsEarnedRun += 45; }
        if (e.typeKey === "xarrBAD")  { unlockAchievement("badKill"); meta.stars += 150; state.starsEarnedRun += 150; }
      } else {
        SoundFX.play("pop", { combo: state.combo });
        spawnPopRing(e.x, e.y, ed.color);
        spawnParticles(e.x, e.y, ed.color, 8, 2.4, 0.42);
      }

      // Rainbow splits
      if (ed.splits && !e._splitSpawned) {
        e._splitSpawned = true;
        spawnEnemy("xarrScout", e.idx, Math.max(0, e.prog - 0.08));
        spawnEnemy("xarrSwarm", e.idx, Math.min(0.95, e.prog + 0.08));
      }
      // MOAB-class children
      if (ed.children && !e._splitSpawned) {
        e._splitSpawned = true;
        let offset = -0.15;
        for (const ch of ed.children) {
          for (let i = 0; i < ch.count; i++) {
            spawnEnemy(ch.type, e.idx, Math.max(0, Math.min(0.96, e.prog + offset)), ch.hpScale || 1);
            offset += 0.14;
          }
        }
      }

      checkAchievements();
      state.hudDirty = true;
    }
  }

  function applyTowerEffects(t, target) {
    const def = TOWERS[t.type];
    if (def.slow) {
      const factor = (t.type === "ionSlow" && t.lvl >= 3 && t.path === "b") ? 0.34 : def.slow.factor;
      target.speedMul = Math.min(target.speedMul, factor);
      target.slow = Math.max(target.slow, def.slow.dur);
      if (t.type === "ionSlow" && t.lvl >= 3 && t.path === "a") {
        target.brittle = Math.max(target.brittle, 3.0);
        target.brittleMult = t.lvl >= 6 ? 1.42 : 1.28;
      }
      if (t.type === "ionSlow" && t.lvl >= 3 && t.path === "b" && !ENEMIES[target.typeKey].boss && !(target.stunResist > 0)) {
        target.stun = Math.max(target.stun, 0.45);
        target.stunResist = 2.6;
      }
    }
    if (def.stun && !(target.stunResist > 0)) {
      const baseStun = (t.type === "empPulse" && t.lvl >= 3 && t.path === "b") ? def.stun * 1.4 : def.stun;
      const dur = ENEMIES[target.typeKey].boss ? Math.min(0.35, baseStun) : baseStun;
      target.stun = Math.max(target.stun, dur);
      target.stunResist = 2.8;
    }
    if (t.type === "empPulse" && t.lvl >= 3 && t.path === "b") {
      target.armorShred = Math.max(target.armorShred, 4.0);
    }
    if (def.burn) {
      target.burn = Math.max(target.burn, def.burn.dur);
      target.burnDps = Math.max(target.burnDps, getEffectiveTowerStats(t).damage * 0.65);
      target.burnSrc = t;
    }
    if (def.teleport && !(target.teleportCD > 0)) {
      const back = (t.lvl >= 3 && t.path === "a") ? 3 : 2;
      target.idx = ENEMIES[target.typeKey].boss ? Math.max(0, target.idx - back) : 0;
      target.prog = 0;
      const pathPx = PATH.map(([c, r]) => toPx(c, r));
      const pt = evalPathPoint(pathPx, target.idx, 0);
      target.x = pt.x; target.y = pt.y;
      target.teleportCD = 4.5;
      if (t.lvl >= 3 && t.path === "a") {
        target.speedMul = Math.min(target.speedMul, 0.55);
        target.slow = Math.max(target.slow, 2.2);
      }
    }
  }

  function selectTarget(validTargets, pos, mode) {
    if (mode === "last") return validTargets.reduce((a, b) => (a.idx + a.prog < b.idx + b.prog ? a : b));
    if (mode === "strong") return validTargets.reduce((a, b) => (a.hp !== b.hp ? (a.hp > b.hp ? a : b) : (a.idx + a.prog > b.idx + b.prog ? a : b)));
    if (mode === "near") return validTargets.reduce((a, b) => (dist(pos, a) < dist(pos, b) ? a : b));
    return validTargets.reduce((a, b) => (a.idx + a.prog > b.idx + b.prog ? a : b));
  }

  function fireMeteorAt(tx, ty, dmg, radius, sourceTower = null) {
    state.meteors.push({ tx, ty, dmg, radius, sourceTower, life: 0.42, maxLife: 0.42 });
  }

  // ── Simulation Step Updates ───────────────────────────────────
  function updateWaveSpawner(dt) {
    if (!state.waveSpawning) return;
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && state.waveQueue.length) {
      spawnEnemy(state.waveQueue.shift());
      state.waveSpawnedCount++;
      state.spawnTimer = Math.max(0.24, 0.82 - state.wave * 0.005);
      state.hudDirty = true;
    }
    if (!state.waveQueue.length) state.waveSpawning = false;
  }

  function updateEnemies(dt) {
    const pathPx = PATH.map(([c, r]) => toPx(c, r));
    const diff = DIFFICULTIES[state.difficulty];

    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.stunResist > 0) e.stunResist = Math.max(0, e.stunResist - dt);
      if (e.teleportCD > 0) e.teleportCD = Math.max(0, e.teleportCD - dt);
      if (e.brittle > 0) e.brittle = Math.max(0, e.brittle - dt);
      if (e.armorShred > 0) e.armorShred = Math.max(0, e.armorShred - dt);

      if (e.burn > 0) {
        e.burn -= dt;
        damageEnemy(e, (e.burnDps || 6) * dt, { sourceTower: e.burnSrc });
        if (e.hp <= 0) continue;
      }

      if (e.stun > 0) { e.stun -= dt; continue; }
      if (e.slow > 0) { e.slow -= dt; if (e.slow <= 0) e.speedMul = 1; }

      const ed = ENEMIES[e.typeKey];
      if (ed.boss && e.hp / e.maxHp < 0.55 && Math.random() < dt * 4) {
        spawnParticles(e.x, e.y, "#334155", 1, 0.7, 0.45);
      }

      const spd = ed.speed * GRID.tile * e.speedMul * diff.speedMult;
      let remDist = spd * dt;
      let reachedCore = !pathPx[e.idx] || !pathPx[e.idx + 1];

      while (!reachedCore && remDist > 0) {
        const { p0, p1, p2 } = getPathBezier(pathPx, e.idx);
        const segLen = Math.max(1, dist(p0, p1) + dist(p1, p2));
        const newProg = e.prog + remDist / segLen;
        if (newProg >= 1) {
          remDist = (newProg - 1) * segLen;
          e.idx += 1;
          e.prog = 0;
          if (!pathPx[e.idx + 1]) reachedCore = true;
        } else {
          e.prog = newProg;
          remDist = 0;
        }
      }

      if (reachedCore) {
        e.hp = -999;
        let dmgLeft = ed.coreDmg;
        if (state.shield > 0) {
          const absorbed = Math.min(state.shield, dmgLeft);
          state.shield -= absorbed;
          dmgLeft -= absorbed;
        }
        if (dmgLeft > 0) {
          state.core -= dmgLeft;
          state.tookDamageThisRun = true;
          state.coreHitFlash = 0.35;
          SoundFX.play("coreHit");
          triggerShake(Math.min(10, Math.max(3, dmgLeft / 8)), 0.3);
          if (state.core <= 0) {
            state.core = 0;
            triggerGameOver(false);
          }
        }
        state.hudDirty = true;
        continue;
      }

      const pt = evalPathPoint(pathPx, e.idx, e.prog);
      e.x = pt.x; e.y = pt.y; e.angle = pt.angle;
    }

    state.enemies = state.enemies.filter(e => e.hp > 0);
  }

  function updateTowers(dt) {
    for (const t of state.towers) {
      if (t.spawnAnim > 0) t.spawnAnim = Math.max(0, t.spawnAnim - dt * 3.5);
      if (t.upgAnim > 0) t.upgAnim = Math.max(0, t.upgAnim - dt * 3.2);
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 5.0);

      const def = TOWERS[t.type];
      const stats = getEffectiveTowerStats(t);
      t.cd -= dt;
      const pos = toPx(t.c, t.r);

      // Income Hive
      if (def.income && t.cd <= 0) {
        spawnHoneyCoin(pos.x, pos.y, stats.income);
        t.cd = 1 / stats.rate;
        if (t.lvl >= 3 && t.path === "b") {
          // Queen Swarm spawns homing bees if enemies exist
          const targetCount = t.lvl >= 6 ? 5 : 3;
          const activeDrones = state.drones.filter(d => d.towerId === t.id).length;
          if (activeDrones < targetCount && state.enemies.length > 0) {
            state.drones.push({ towerId: t.id, x: pos.x, y: pos.y, angle: 0, dmg: stats.damage, life: 5.5, sourceTower: t });
          }
        }
        continue;
      }

      // Panda-Doc Healing (+ optional Chi attack on Path A)
      if (def.heal && t.cd <= 0) {
        if (state.core < state.maxCore) {
          state.core = Math.min(state.maxCore, state.core + stats.heal);
          spawnFloatingText(pos.x, pos.y - 18, `+${stats.heal}❤️`, "#4ade80", 13);
          SoundFX.play("heal");
          state.hudDirty = true;
        } else if (t.lvl >= 3 && t.path === "b" && state.shield < state.maxShield) {
          const addSh = Math.min(80, state.maxShield - state.shield, stats.heal * 2);
          if (addSh > 0) {
            state.shield = Math.min(state.maxShield, state.shield + addSh);
            spawnFloatingText(pos.x, pos.y - 18, `+${addSh}🛡️`, "#38bdf8", 13);
            state.hudDirty = true;
          }
        }
        if (!(t.lvl >= 3 && t.path === "a")) {
          t.cd = 1 / stats.rate;
          continue;
        }
      }

      if (t.cd > 0) continue;

      const validTargets = state.enemies.filter(e =>
        e.hp > 0 &&
        dist(pos, e) <= stats.range * GRID.tile &&
        canTowerSee(t, e) &&
        !isTowerImmune(t, e)
      );
      if (!validTargets.length) continue;

      const target = selectTarget(validTargets, pos, t.targetMode || "first");
      const dx = target.x - pos.x, dy = target.y - pos.y;
      const d = Math.hypot(dx, dy) || 1;
      t.angle = Math.atan2(dy, dx);
      t.recoil = 1.0;
      t.shotCount = (t.shotCount || 0) + 1;

      const isCrit = Math.random() < stats.crit;

      // Special Tower Firing Modes
      if (t.type === "empPulse") {
        spawnShockwave(pos.x, pos.y, stats.range * GRID.tile, "#ffe37a");
        SoundFX.play("zap");
        for (const e of validTargets) {
          damageEnemy(e, stats.damage, { isCrit, sourceTower: t });
          if (e.hp > 0) applyTowerEffects(t, e);
        }
        if (t.lvl >= 3 && t.path === "a") {
          // Chain lightning across up to 5-8 enemies
          const maxJumps = t.lvl >= 6 ? 8 : 5;
          const pts = [{ x: pos.x, y: pos.y }];
          let cur = target;
          const hitSet = new Set();
          for (let j = 0; j < maxJumps && cur; j++) {
            hitSet.add(cur.id);
            pts.push({ x: cur.x, y: cur.y });
            damageEnemy(cur, stats.damage * 1.15, { isCrit, sourceTower: t });
            cur = state.enemies.find(ne => ne.hp > 0 && !hitSet.has(ne.id) && dist(cur, ne) < 160 && !isTowerImmune(t, ne));
          }
          if (state.lightnings.length < 18) state.lightnings.push({ pts, color: "#fde047", life: 0.2, maxLife: 0.2 });
        }
        t.cd = 1 / stats.rate;
        continue;
      }

      if (t.type === "cyberOwl" && t.lvl >= 3 && t.path === "a") {
        // Orbital Railgun hitscan beam across the whole map
        const endX = pos.x + (dx / d) * 1200;
        const endY = pos.y + (dy / d) * 1200;
        if (state.beams.length < 24) {
          state.beams.push({ x1: pos.x, y1: pos.y, x2: endX, y2: endY, color: "#2dd4bf", width: 8, life: 0.22, maxLife: 0.22 });
        }
        SoundFX.play("railgun");
        for (const e of state.enemies) {
          if (e.hp <= 0 || !canTowerSee(t, e)) continue;
          // Point-to-ray distance
          const proj = (e.x - pos.x) * (dx / d) + (e.y - pos.y) * (dy / d);
          if (proj < 0) continue;
          const perp = Math.abs((e.x - pos.x) * (-dy / d) + (e.y - pos.y) * (dx / d));
          if (perp <= 26) {
            damageEnemy(e, stats.damage, { isCrit, ignoreArmor: true, sourceTower: t });
          }
        }
        t.cd = 1 / stats.rate;
        continue;
      }

      if (t.type === "dragonGuard" && t.lvl >= 3 && t.path === "b" && t.shotCount % 3 === 0) {
        const strong = selectTarget(state.enemies.filter(e => e.hp > 0), pos, "strong");
        if (strong) {
          fireMeteorAt(strong.x, strong.y, stats.damage * 5.5, 86, t);
        }
      }

      if (t.type === "dragonGuard" && t.lvl >= 3 && t.path === "a") {
        // Solar Phoenix Beam + AoE fire
        if (state.beams.length < 24) {
          state.beams.push({ x1: pos.x, y1: pos.y, x2: target.x, y2: target.y, color: "#fde047", width: 7, life: 0.16, maxLife: 0.16 });
        }
        SoundFX.play("flame");
        for (const e of state.enemies) {
          if (e.hp > 0 && dist(e, target) <= 68) {
            damageEnemy(e, stats.damage * 1.1, { isCrit, sourceTower: t });
            if (e.hp > 0) applyTowerEffects(t, e);
          }
        }
        t.cd = 1 / stats.rate;
        continue;
      }

      // Projectile Launches (including Twin/Triple, Multi-Arrow, Piercing)
      const soundMap = {
        laserCannon: "laser", plasmaAoE: "fireball", ionSlow: "ice",
        missileSilo: "arrow", dragonGuard: "flame", cyberOwl: "laser",
        quantumDisruptor: "arcane", nanobotRepair: "arcane"
      };
      SoundFX.play(soundMap[t.type] || "laser");

      let count = 1;
      let spreadAngle = 0.16;
      if (t.type === "laserCannon" && t.lvl >= 3 && t.path === "a") count = t.lvl >= 6 ? 3 : 2;
      if (t.type === "missileSilo" && t.lvl >= 3 && t.path === "b") count = t.lvl >= 6 ? 5 : 3;
      if (t.type === "quantumDisruptor" && t.lvl >= 3 && t.path === "a") count = 3;

      const baseAng = Math.atan2(dy, dx);
      for (let i = 0; i < count; i++) {
        const off = count === 1 ? 0 : (i - (count - 1) / 2) * spreadAngle;
        const a = baseAng + off;
        const spd = t.type === "missileSilo" ? 520 : 440;
        let dmg = stats.damage;
        if (t.type === "missileSilo" && t.lvl >= 3 && t.path === "a" && ENEMIES[target.typeKey].boss) {
          dmg *= (t.lvl >= 6 ? 3.0 : 2.3);
        }
        state.projectiles.push({
          x: pos.x, y: pos.y, tx: target.x, ty: target.y,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, speed: spd,
          dmg, splash: stats.splash || 0, color: def.color,
          towerType: t.type, towerLvl: t.lvl, towerPath: t.path,
          sourceTower: t, target: count === 1 ? target : null,
          isCrit,
          pierceLeft: (t.type === "laserCannon" && t.lvl >= 3 && t.path === "b") ? (t.lvl >= 5 ? 4 : 3) : 1,
          hitIds: new Set(),
          life: 1.4
        });
      }

      if (t.type === "quantumDisruptor" && t.lvl >= 3 && t.path === "b" && state.beams.length < 24) {
        state.beams.push({ x1: pos.x, y1: pos.y, x2: target.x, y2: target.y, color: "#f472b6", width: 6, life: 0.16, maxLife: 0.16 });
      }

      t.cd = 1 / stats.rate;
    }
  }

  function updateProjectiles(dt) {
    for (const p of state.projectiles) {
      p.life -= dt;
      if (p.life <= 0) { p.done = true; continue; }

      if (p.target && p.target.hp > 0 && p.pierceLeft <= 1) {
        const dx = p.target.x - p.x, dy = p.target.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        p.vx = (dx / d) * p.speed;
        p.vy = (dy / d) * p.speed;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < -30 || p.x > LOGICAL_W + 30 || p.y < -30 || p.y > LOGICAL_H + 30) {
        p.done = true; continue;
      }

      // Check collision
      let hitEnemy = null;
      if (p.target && p.target.hp > 0 && !p.hitIds.has(p.target.id) && dist(p, p.target) <= 18) {
        hitEnemy = p.target;
      } else {
        for (const e of state.enemies) {
          if (e.hp <= 0 || p.hitIds.has(e.id)) continue;
          if (p.sourceTower && isTowerImmune(p.sourceTower, e)) continue;
          const hitR = ENEMIES[e.typeKey].boss ? 28 : 16;
          if (dist(p, e) <= hitR) { hitEnemy = e; break; }
        }
      }

      if (hitEnemy) {
        p.hitIds.add(hitEnemy.id);
        damageEnemy(hitEnemy, p.dmg, { isCrit: p.isCrit, sourceTower: p.sourceTower });
        if (hitEnemy.hp > 0 && p.sourceTower) applyTowerEffects(p.sourceTower, hitEnemy);
        spawnParticles(p.x, p.y, p.color, 4, 2, 0.25);

        if (p.splash > 0) {
          spawnShockwave(p.x, p.y, p.splash * GRID.tile * 0.8, p.color);
          for (const e of state.enemies) {
            if (e.id === hitEnemy.id || e.hp <= 0) continue;
            if (p.sourceTower && isTowerImmune(p.sourceTower, e)) continue;
            if (dist(e, p) <= p.splash * GRID.tile) {
              damageEnemy(e, p.dmg * 0.55, { sourceTower: p.sourceTower });
              if (p.towerType === "plasmaAoE" && p.towerPath === "a" && e.hp > 0) {
                e.burn = Math.max(e.burn, 2.5);
                e.burnDps = Math.max(e.burnDps, p.dmg * 0.45);
                e.burnSrc = p.sourceTower;
                e.revealed = true;
              }
            }
          }
          // Cluster Bomber Path B mini-bombs
          if (!p.mini && p.towerType === "plasmaAoE" && p.towerLvl >= 3 && p.towerPath === "b") {
            const clusters = p.towerLvl >= 6 ? 5 : 4;
            for (let c = 0; c < clusters; c++) {
              const a = (c / clusters) * Math.PI * 2;
              state.projectiles.push({
                x: p.x, y: p.y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, speed: 240,
                dmg: p.dmg * 0.45, splash: 0.75, color: "#e879f9",
                towerType: "plasmaAoE", towerLvl: p.towerLvl, towerPath: "b",
                sourceTower: p.sourceTower, mini: true, pierceLeft: 1, hitIds: new Set([hitEnemy.id]), life: 0.26
              });
            }
          }
        }

        // Ice Lance shards on kill
        if (hitEnemy.hp <= 0 && !p.mini && p.towerType === "ionSlow" && p.towerLvl >= 3 && p.towerPath === "b") {
          for (let s = 0; s < 4; s++) {
            const a = (s / 4) * Math.PI * 2 + 0.4;
            state.projectiles.push({
              x: p.x, y: p.y, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, speed: 320,
              dmg: p.dmg * 0.5, splash: 0, color: "#bae6fd",
              towerType: "ionSlow", sourceTower: p.sourceTower, mini: true, pierceLeft: 1, hitIds: new Set(), life: 0.32
            });
          }
        }

        p.pierceLeft--;
        if (p.pierceLeft <= 0) p.done = true;
      }
    }
    state.projectiles = state.projectiles.filter(p => !p.done);
  }

  function updateSpecialEntities(dt) {
    // Bee Drones
    for (const d of state.drones) {
      d.life -= dt;
      if (d.life <= 0) { d.done = true; continue; }
      const target = state.enemies.find(e => e.hp > 0);
      if (target) {
        const dx = target.x - d.x, dy = target.y - d.y;
        const distVal = Math.hypot(dx, dy) || 1;
        d.angle = Math.atan2(dy, dx);
        d.x += (dx / distVal) * 260 * dt;
        d.y += (dy / distVal) * 260 * dt;
        if (distVal < 14) {
          damageEnemy(target, d.dmg, { sourceTower: d.sourceTower });
          d.done = true;
        }
      }
    }
    state.drones = state.drones.filter(d => !d.done);

    // Collectible Coins
    for (const coin of state.coins) {
      coin.life -= dt;
      if (coin.life <= 0) {
        collectCoin(coin, false);
        coin.done = true;
      }
    }
    state.coins = state.coins.filter(c => !c.done);

    // Meteors
    for (const m of state.meteors) {
      m.life -= dt;
      if (m.life <= 0) {
        m.done = true;
        SoundFX.play("meteor");
        triggerShake(8, 0.35);
        spawnShockwave(m.tx, m.ty, m.radius, "#fb7185");
        spawnParticles(m.tx, m.ty, "#fb923c", 22, 4.5, 0.65);
        for (const e of state.enemies) {
          if (e.hp > 0 && dist(e, { x: m.tx, y: m.ty }) <= m.radius) {
            damageEnemy(e, m.dmg, { ignoreArmor: true, showDmg: true, sourceTower: m.sourceTower });
            if (e.hp > 0 && !(e.stunResist > 0)) {
              e.stun = Math.max(e.stun, ENEMIES[e.typeKey].boss ? 0.45 : 1.4);
              e.stunResist = 2.8;
              e.armorShred = Math.max(e.armorShred, 4.0);
            }
          }
        }
      }
    }
    state.meteors = state.meteors.filter(m => !m.done);
  }

  function updateVisualEffects(dt) {
    for (const ft of state.floatingTexts) { ft.y -= 28 * dt; ft.life -= dt; }
    state.floatingTexts = state.floatingTexts.filter(ft => ft.life > 0);

    for (const sw of state.shockwaves) {
      sw.life -= dt;
      sw.r = 4 + (sw.maxR - 4) * (1 - Math.max(0, sw.life / sw.maxLife));
    }
    state.shockwaves = state.shockwaves.filter(sw => sw.life > 0);

    for (const pr of state.popRings) pr.life -= dt;
    state.popRings = state.popRings.filter(pr => pr.life > 0);

    for (const b of state.beams) b.life -= dt;
    state.beams = state.beams.filter(b => b.life > 0);

    for (const l of state.lightnings) l.life -= dt;
    state.lightnings = state.lightnings.filter(l => l.life > 0);

    for (const p of state.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.life -= dt;
    }
    state.particles = state.particles.filter(p => p.life > 0);

    for (const cf of state.confetti) {
      cf.x += cf.vx * dt; cf.y += cf.vy * dt; cf.vy += 180 * dt; cf.rot += cf.vrot * dt; cf.life -= dt;
    }
    state.confetti = state.confetti.filter(cf => cf.life > 0);
  }

  function checkWaveEnd() {
    if (state.inMenu || state.gameOver) return;
    if (!state.waveSpawning && state.enemies.length === 0 && state.wave > 0 && !state._waveBonusGiven) {
      state._waveBonusGiven = true;
      const diff = DIFFICULTIES[state.difficulty];
      const map = MAPS[state.mapKey];
      const waveCashMult = 1 + (meta.permUpgrades.waveBonus || 0) * 0.12;
      const waveCash = Math.round((25 + state.wave * 4) * waveCashMult);

      // Honey-Bank Path A interest
      let bankInterest = 0;
      for (const t of state.towers) {
        if (t.type === "solarCollector" && t.lvl >= 3 && t.path === "a") {
          bankInterest += Math.min(180, Math.round(state.credits * 0.08));
        }
      }

      const bonusScore = Math.round((state.wave * 110 + (state.wave > 10 ? 400 : 0)) * map.scoreBonus * diff.scoreMult);
      const earnedStars = Math.max(3, Math.round((7 + state.wave * 1.3) * diff.starMult));

      state.credits += waveCash + bankInterest;
      state.stats.moneyEarned += waveCash + bankInterest;
      state.score += bonusScore;
      state.stats.wavesCompleted++;
      meta.stars += earnedStars;
      state.starsEarnedRun += earnedStars;

      if (state.radarWaves > 0) state.radarWaves--;
      if (state.goldRushWaves > 0) state.goldRushWaves--;

      // Auto-collect any leftover coins
      for (const c of state.coins) collectCoin(c, false);
      state.coins = [];

      SoundFX.play("waveClear");
      showScorePopup(`+${waveCash + bankInterest}💰 • +${earnedStars}⭐ Welle ${state.wave}`);
      checkAchievements();
      saveMeta();
      saveRun();
      state.hudDirty = true;

      if (!state.endless && state.wave >= WAVES.length) {
        triggerGameOver(true);
        return;
      }
      if (state.autoWave) state._autoWaveTimer = 0.85;
    }
  }

  function triggerGameOver(victory) {
    state.gameOver = true;
    state.victory = victory;
    lsRemove("galacticBloons_savedRun");
    if (victory) {
      meta.medals[state.mapKey] = meta.medals[state.mapKey] || {};
      meta.medals[state.mapKey][state.difficulty] = true;
      const clearStars = state.difficulty === "hard" ? 200 : state.difficulty === "normal" ? 120 : 75;
      meta.stars += clearStars;
      state.starsEarnedRun += clearStars;
      if (state.difficulty === "hard") unlockAchievement("hardcoreWin");
      SoundFX.play("victory");
      // Confetti burst
      const colors = ["#fde047", "#4ade80", "#38bdf8", "#f472b6", "#fb923c"];
      for (let i = 0; i < 90; i++) {
        state.confetti.push({
          x: LOGICAL_W * 0.5, y: LOGICAL_H * 0.35,
          vx: (Math.random() - 0.5) * 420, vy: -120 - Math.random() * 260,
          rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 10,
          color: colors[i % colors.length], life: 3.5
        });
      }
    } else {
      SoundFX.play("gameOver");
    }
    saveMeta();
    showEndOverlay();
  }

  // ── Abilities ─────────────────────────────────────────────────
  function useAbility(key) {
    if (state.inMenu || state.gameOver) return;
    const ab = ABILITIES[key];
    if (!ab || state.abilityCD[key] > 0 || state.credits < ab.cost) return;

    if (key === "orbital") {
      if (state.targetingAbility === "orbital") {
        // Double-tap R auto-targets strongest or densest enemy
        const target = state.enemies.reduce((a, b) => (!a || b.hp > a.hp ? b : a), null) || { x: LOGICAL_W / 2, y: LOGICAL_H / 2 };
        executeOrbitalStrike(target.x, target.y);
      } else {
        state.targetingAbility = "orbital";
        state.selectedTowerType = null;
        hintEl.textContent = "☄️ Auf die Karte klicken für Meteor-Einschlag (oder nochmal R)!";
        updateAbilityButtons();
      }
      return;
    }

    state.credits -= ab.cost;
    state.abilityCD[key] = ab.cd;
    SoundFX.play("ability");

    if (key === "slow") {
      state.frostTimer = 4.0;
      state.enemies.forEach(e => { e.speedMul = 0.25; e.slow = Math.max(e.slow, 4.0); });
      showScorePopup("❄️ Zeitfrost aktiv!");
    } else if (key === "supply") {
      const cash = 85 + state.wave * 12;
      state.credits += cash;
      state.stats.moneyEarned += cash;
      showScorePopup(`📦 +${cash}💰 Abwurf!`);
    } else if (key === "boost") {
      state.overdriveTimer = 6.0;
      showScorePopup("⚡ Overdrive (+75% Rate)!");
    }
    state.hudDirty = true;
  }

  function executeOrbitalStrike(x, y) {
    const ab = ABILITIES.orbital;
    if (state.credits < ab.cost || state.abilityCD.orbital > 0) return;
    state.credits -= ab.cost;
    state.abilityCD.orbital = ab.cd;
    state.targetingAbility = null;
    fireMeteorAt(x, y, 380 + state.wave * 48, 120, null);
    SoundFX.play("ability");
    state.hudDirty = true;
  }

  // ── HUD & Modals ──────────────────────────────────────────────
  function updateAbilityButtons() {
    for (const [key, btn] of Object.entries(abilBtns)) {
      if (!btn) continue;
      const ab = ABILITIES[key];
      const cd = state.abilityCD[key] || 0;
      const pct = cd > 0 ? Math.min(100, (cd / ab.cd) * 100) : 0;
      btn.style.setProperty("--cd-pct", `${pct.toFixed(1)}%`);
      btn.querySelector(".ab-label").textContent = cd > 0
        ? `${ab.icon} ${Math.ceil(cd)}s`
        : (ab.cost > 0 ? `${ab.icon} ${ab.name} (${ab.cost})` : `${ab.icon} ${ab.name}`);
      btn.disabled = cd > 0 || state.credits < ab.cost;
      btn.classList.toggle("targeting", state.targetingAbility === key);
    }
  }

  function flushHud() {
    coreEl.textContent = `❤️ ${state.core}/${state.maxCore}`;
    if (state.shield > 0) {
      shieldBadge.textContent = `🛡️ ${state.shield}`;
      shieldBadge.classList.remove("hidden");
    } else {
      shieldBadge.classList.add("hidden");
    }
    creditsEl.textContent = `💰 ${state.credits}`;
    starsHud.textContent = `⭐ ${meta.stars}`;
    scoreEl.textContent = `🏆 ${state.score}`;
    waveEl.textContent = state.endless ? `🌊 ${state.wave} (∞)` : `🌊 ${state.wave}/${WAVES.length}`;

    const total = state.waveTotalCount || 1;
    const remaining = state.waveQueue.length + state.enemies.length;
    const pct = state.wave === 0 ? 0 : Math.max(0, Math.min(100, ((total - Math.min(total, remaining)) / total) * 100));
    waveProgressFill.style.width = `${pct.toFixed(1)}%`;

    speedBtn.textContent = state.speed === 10 ? "🚀 10×" : state.speed === 5 ? "⚡ 5×" : `⏩ ${state.speed}×`;
    speedBtn.className = state.speed === 10 ? "active turbo turbo-max" : state.speed === 5 ? "active turbo" : state.speed > 1 ? "active" : "";
    pauseBtn.textContent = state.paused ? "▶️" : "⏸️";
    pauseBtn.classList.toggle("active", state.paused);
    soundBtn.textContent = meta.settings.sfx ? "🔊" : "🔇";
    soundBtn.classList.toggle("muted", !meta.settings.sfx);
    musicBtn.classList.toggle("muted", !meta.settings.music);
    autoWaveBtn.textContent = state.autoWave ? "🔄 Auto:ON" : "🔄 Auto";
    autoWaveBtn.classList.toggle("active", state.autoWave);
    startWaveBtn.disabled = state.waveSpawning || state.gameOver || (!state.endless && state.wave >= WAVES.length);

    // Update tower card affordability
    [...towerButtonsEl.children].forEach(btn => {
      const def = TOWERS[btn.dataset.key];
      if (def) btn.disabled = state.credits < def.cost;
    });

    // Boss HP Bar
    const bosses = state.enemies.filter(e => ENEMIES[e.typeKey].boss && e.hp > 0);
    SoundFX.setBossMode(bosses.length > 0 && !state.inMenu);
    if (bosses.length > 0 && !state.inMenu) {
      const topBoss = bosses.reduce((a, b) => (b.hp > a.hp ? b : a));
      bossBar.classList.remove("hidden");
      bossBarName.textContent = `💀 ${ENEMIES[topBoss.typeKey].name}`;
      bossBarHp.textContent = `${Math.ceil(topBoss.hp)} / ${topBoss.maxHp}`;
      bossBarFill.style.width = `${Math.max(0, (topBoss.hp / topBoss.maxHp) * 100).toFixed(1)}%`;
    } else {
      bossBar.classList.add("hidden");
    }

    // Combo Badge
    if (state.combo >= 5 && !state.inMenu) {
      comboBadge.textContent = `🔥 ${state.combo}× COMBO`;
      comboBadge.classList.remove("hidden");
    } else {
      comboBadge.classList.add("hidden");
    }

    // Active Buff Pills
    const buffsHtml = [];
    if (state.radarWaves > 0) buffsHtml.push(`<span class="buff-pill">📡 Radar (${state.radarWaves}W)</span>`);
    if (state.goldRushWaves > 0) buffsHtml.push(`<span class="buff-pill">✨ Goldrausch (${state.goldRushWaves}W)</span>`);
    if (state.overdriveTimer > 0) buffsHtml.push(`<span class="buff-pill">⚡ Overdrive (${Math.ceil(state.overdriveTimer)}s)</span>`);
    activeBuffs.innerHTML = buffsHtml.join("");

    updateAbilityButtons();
  }

  function showScorePopup(text) {
    const elPop = document.createElement("div");
    elPop.className = "score-popup";
    elPop.textContent = text;
    elPop.style.left = "50%";
    elPop.style.top = "26%";
    document.body.appendChild(elPop);
    setTimeout(() => elPop.remove(), 1250);
  }

  // ── Title Screen & Modals ─────────────────────────────────────
  function renderTitleScreen() {
    titleStarsCount.textContent = meta.stars;
    resumeBtn.classList.toggle("hidden", !hasSavedRun());
    titleMapGrid.innerHTML = "";
    for (const map of Object.values(MAPS)) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "map-card" + (state.mapKey === map.key ? " selected" : "");
      const mData = meta.medals[map.key] || {};
      const medalStr = (mData.easy ? "🥉" : "") + (mData.normal ? "🥈" : "") + (mData.hard ? "🥇" : "");
      card.innerHTML = `
        <canvas width="160" height="90"></canvas>
        <div class="mc-title">${map.icon} ${map.label}</div>
        <div class="mc-meta"><span>${map.diff}</span><span>${medalStr || "–"}</span></div>
      `;
      GameRenderer.renderMapPreview(card.querySelector("canvas"), map.key);
      card.onclick = () => {
        SoundFX.play("click");
        setActiveMap(map.key);
        renderTitleScreen();
      };
      titleMapGrid.appendChild(card);
    }

    titleDiffRow.innerHTML = "";
    for (const d of Object.values(DIFFICULTIES)) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "diff-pill" + (state.difficulty === d.key ? " selected" : "");
      pill.innerHTML = `<div class="dp-name">${d.icon} ${d.name}</div><div class="dp-desc">${d.desc}</div>`;
      pill.onclick = () => {
        SoundFX.play("click");
        state.difficulty = d.key;
        renderTitleScreen();
      };
      titleDiffRow.appendChild(pill);
    }
  }

  let activeShopTab = "match";
  function showShop(tab = activeShopTab) {
    activeShopTab = tab;
    tabMatchShop.classList.toggle("active", tab === "match");
    tabPermShop.classList.toggle("active", tab === "perm");
    shopBalance.textContent = `💰 ${state.credits} • ⭐ ${meta.stars}`;
    shopItemsEl.innerHTML = "";

    if (tab === "match") {
      for (const item of Object.values(SHOP_MATCH)) {
        const div = document.createElement("div");
        div.className = "shop-item";
        const disabled = state.inMenu || state.credits < item.cost;
        div.innerHTML = `
          <div class="shop-item-info">
            <div class="name">${item.icon} ${item.name}</div>
            <div class="desc">${item.desc}</div>
          </div>
          <button ${disabled ? "disabled" : ""}>${item.cost}💰</button>
        `;
        div.querySelector("button").onclick = () => {
          if (state.inMenu || state.credits < item.cost) return;
          state.credits -= item.cost;
          state.stats.moneySpent += item.cost;
          if (item.key === "repair") state.core = Math.min(state.maxCore, state.core + 30);
          if (item.key === "shield") state.shield = Math.min(state.maxShield, state.shield + 40);
          if (item.key === "radar") { state.radarWaves += 5; computeTowerBuffs(); }
          if (item.key === "goldRush") state.goldRushWaves += 3;
          SoundFX.play("upgrade");
          state.hudDirty = true;
          showShop("match");
        };
        shopItemsEl.appendChild(div);
      }
    } else {
      for (const u of Object.values(SHOP_PERMANENT)) {
        const lvl = meta.permUpgrades[u.key] || 0;
        const maxed = lvl >= u.maxLvl;
        const cost = getPermShopCost(u.key);
        const div = document.createElement("div");
        div.className = "shop-item";
        div.innerHTML = `
          <div class="shop-item-info">
            <div class="name">${u.icon} ${u.name}</div>
            <div class="desc">${u.desc}</div>
            <div class="lvl">★${lvl}/${u.maxLvl}</div>
          </div>
          <button ${maxed || meta.stars < cost ? "disabled" : ""}>${maxed ? "MAX" : `${cost}⭐`}</button>
        `;
        div.querySelector("button").onclick = () => {
          if (maxed || meta.stars < cost) return;
          meta.stars -= cost;
          meta.permUpgrades[u.key] = lvl + 1;
          saveMeta();
          computeTowerBuffs();
          SoundFX.play("upgrade");
          state.hudDirty = true;
          showShop("perm");
        };
        shopItemsEl.appendChild(div);
      }
    }
    shopPopup.classList.remove("hidden");
  }

  function showMapPopup() {
    mapDiffRow.innerHTML = "";
    for (const d of Object.values(DIFFICULTIES)) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "diff-pill" + (state.difficulty === d.key ? " selected" : "");
      pill.innerHTML = `<div class="dp-name">${d.icon} ${d.name}</div>`;
      pill.onclick = () => { state.difficulty = d.key; showMapPopup(); };
      mapDiffRow.appendChild(pill);
    }

    mapListEl.innerHTML = "";
    for (const map of Object.values(MAPS)) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "map-card" + (state.mapKey === map.key ? " selected" : "");
      const mData = meta.medals[map.key] || {};
      const medalStr = (mData.easy ? "🥉" : "") + (mData.normal ? "🥈" : "") + (mData.hard ? "🥇" : "");
      card.innerHTML = `
        <canvas width="160" height="90"></canvas>
        <div class="mc-title">${map.icon} ${map.label}</div>
        <div class="mc-meta"><span>${map.diff}</span><span>${medalStr || "–"}</span></div>
      `;
      GameRenderer.renderMapPreview(card.querySelector("canvas"), map.key);
      card.onclick = () => {
        mapPopup.classList.add("hidden");
        pausePopup.classList.add("hidden");
        startNewRun(map.key, state.difficulty, true);
      };
      mapListEl.appendChild(card);
    }
    mapPopup.classList.remove("hidden");
  }

  function showDexPopup() {
    dexList.innerHTML = "";
    for (const [key, ed] of Object.entries(ENEMIES)) {
      const card = document.createElement("div");
      card.className = "dex-card";
      const thumb = GameRenderer.createEnemyThumbDataUrl(key);
      const tags = [
        `❤️ ${ed.hp}`,
        `⚡ ${ed.speed.toFixed(2)}`,
        `💰 ${ed.reward}`,
        ed.armor ? `🛡️ ${Math.round(ed.armor * 100)}%` : "",
        ed.stealth ? "👁️ Tarn" : ""
      ].filter(Boolean).join(" • ");
      card.innerHTML = `
        <div class="dex-head">
          <img src="${thumb}" alt="${ed.name}" />
          <div>
            <div class="dex-name">${ed.name}</div>
            <div class="dex-tags">${tags}</div>
          </div>
        </div>
        <div class="dex-desc">${ed.desc || ""}</div>
      `;
      dexList.appendChild(card);
    }
    dexPopup.classList.remove("hidden");
  }

  function showAchPopup() {
    let totalMedals = 0;
    for (const m of Object.values(meta.medals)) {
      if (m.easy) totalMedals++;
      if (m.normal) totalMedals++;
      if (m.hard) totalMedals++;
    }
    const unlockedCount = Object.keys(meta.unlockedAch).length;
    achMedalSummary.innerHTML = `<span>🏅 Erfolge: <b>${unlockedCount}/${ACHIEVEMENTS.length}</b></span> • <span>🏆 Karten-Medaillen: <b>${totalMedals}/${Object.keys(MAPS).length * 3}</b></span> • <span>⭐ Sterne: <b>${meta.stars}</b></span>`;
    achList.innerHTML = "";
    for (const a of ACHIEVEMENTS) {
      const ok = !!meta.unlockedAch[a.id];
      const div = document.createElement("div");
      div.className = "ach-card " + (ok ? "unlocked" : "locked");
      div.innerHTML = `
        <div class="dex-name">${a.icon} ${a.name} ${ok ? "✅" : ""}</div>
        <div class="dex-desc">${a.desc}</div>
        <div style="font-size:11px;color:#fde047;font-weight:700;">+${a.rewardStars}⭐</div>
      `;
      achList.appendChild(div);
    }
    achPopup.classList.remove("hidden");
  }

  function buildMvpHtml() {
    if (!state.towers.length) return "";
    const mvp = state.towers.reduce((a, b) => (b.pops > a.pops ? b : a));
    const def = TOWERS[mvp.type];
    const url = GameRenderer.createTowerThumbDataUrl(mvp.type, mvp.lvl, mvp.path);
    return `<img src="${url}" alt="" /><div><div style="font-family:var(--font-display);font-weight:700;color:#fde047;">🏆 MVP: ${def.name} ★${mvp.lvl}</div><div style="font-size:12px;color:#e0cfa9;">💥 ${mvp.pops} Pops • ⚔️ ${Math.round(mvp.dmgDealt)} Schaden</div></div>`;
  }

  function showStatsPopup() {
    statsContent.innerHTML = `
      <p>👾 Besiegte Bloons: <b>${state.stats.kills}</b></p>
      <p>🌊 Wellen geschafft: <b>${state.stats.wavesCompleted}</b></p>
      <p>🗼 Türme gebaut: <b>${state.stats.towersPlaced}</b></p>
      <p>🔥 Max Combo: <b>${state.maxCombo}×</b></p>
      <p>💰 Verdient: <b>${state.stats.moneyEarned}</b></p>
      <p>🏆 High Score: <b>${Math.max(meta.highScore, state.score)}</b></p>
    `;
    const mvpHtml = buildMvpHtml();
    if (mvpHtml) { statsMvp.innerHTML = mvpHtml; statsMvp.classList.remove("hidden"); }
    else statsMvp.classList.add("hidden");
    statsOverlay.classList.remove("hidden");
  }

  function showEndOverlay() {
    endBanner.textContent = state.victory ? "⭐ VICTORY! ⭐" : "💀 DEFEAT";
    endBanner.style.color = state.victory ? "#4ade80" : "#fb7185";
    if (state.victory) {
      const icon = state.difficulty === "hard" ? "🥇" : state.difficulty === "normal" ? "🥈" : "🥉";
      endMedalBadge.textContent = `${icon} ${MAPS[state.mapKey].label} (${DIFFICULTIES[state.difficulty].name}) gemeistert!`;
      endMedalBadge.classList.remove("hidden");
      endlessBtn.classList.remove("hidden");
    } else {
      endMedalBadge.classList.add("hidden");
      endlessBtn.classList.add("hidden");
    }
    endStats.innerHTML = `
      <p>🌊 Welle: <b>${state.wave}</b></p>
      <p>🏆 Score: <b>${state.score}</b></p>
      <p>⭐ Sterne verdient: <b>+${state.starsEarnedRun}</b></p>
      <p>👑 High Score: <b>${Math.max(meta.highScore, state.score)}</b></p>
    `;
    const mvpHtml = buildMvpHtml();
    if (mvpHtml) { endMvp.innerHTML = mvpHtml; endMvp.classList.remove("hidden"); }
    else endMvp.classList.add("hidden");
    endOverlay.classList.remove("hidden");
  }

  // ── Event Listeners ───────────────────────────────────────────
  playBtn.onclick = () => { SoundFX.unlock(); SoundFX.play("click"); startNewRun(state.mapKey, state.difficulty, true); };
  resumeBtn.onclick = () => {
    SoundFX.unlock(); SoundFX.play("click");
    if (loadSavedRun()) { titleScreen.classList.add("hidden"); }
  };
  titleShopBtn.onclick = () => { SoundFX.unlock(); showShop("perm"); };
  titleAchBtn.onclick = () => { SoundFX.unlock(); showAchPopup(); };
  titleDexBtn.onclick = () => { SoundFX.unlock(); showDexPopup(); };

  startWaveBtn.onclick = () => { SoundFX.unlock(); startWave(); };
  wavePreview.onclick = () => { SoundFX.unlock(); startWave(); };
  speedBtn.onclick = () => {
    const speeds = [1, 2, 3, 5, 10];
    state.speed = speeds[(speeds.indexOf(state.speed) + 1) % speeds.length];
    state.hudDirty = false;
    flushHud();
  };
  autoWaveBtn.onclick = () => { state.autoWave = !state.autoWave; state.hudDirty = false; flushHud(); };
  clearSelectionBtn.onclick = () => { clearTowerSelection(); hintEl.textContent = "Auswahl aufgehoben."; };
  pauseBtn.onclick = () => {
    state.paused = !state.paused;
    pausePopup.classList.toggle("hidden", !state.paused);
    state.hudDirty = false;
    flushHud();
  };
  soundBtn.onclick = () => {
    meta.settings.sfx = !meta.settings.sfx;
    SoundFX.setSfxEnabled(meta.settings.sfx);
    saveMeta();
    state.hudDirty = false;
    flushHud();
  };
  musicBtn.onclick = () => {
    SoundFX.unlock();
    meta.settings.music = !meta.settings.music;
    SoundFX.setMusicEnabled(meta.settings.music);
    saveMeta();
    state.hudDirty = false;
    flushHud();
  };
  homeBtn.onclick = () => {
    saveRun();
    state.inMenu = true;
    closeInspector();
    renderTitleScreen();
    titleScreen.classList.remove("hidden");
    state.hudDirty = true;
  };

  shopBtn.onclick = () => showShop("match");
  tabMatchShop.onclick = () => showShop("match");
  tabPermShop.onclick = () => showShop("perm");
  closeShopBtn.onclick = () => shopPopup.classList.add("hidden");
  mapBtn.onclick = showMapPopup;
  closeMapBtn.onclick = () => mapPopup.classList.add("hidden");
  dexBtn.onclick = showDexPopup;
  closeDexBtn.onclick = () => dexPopup.classList.add("hidden");
  achBtn.onclick = showAchPopup;
  closeAchBtn.onclick = () => achPopup.classList.add("hidden");
  statsBtn.onclick = showStatsPopup;
  closeStatsBtn.onclick = () => statsOverlay.classList.add("hidden");
  dmgNumsToggle.onchange = () => { meta.settings.dmgNums = dmgNumsToggle.checked; saveMeta(); };

  resumeGameBtn.onclick = () => { state.paused = false; pausePopup.classList.add("hidden"); state.hudDirty = true; };
  restartGameBtn.onclick = () => { pausePopup.classList.add("hidden"); startNewRun(state.mapKey, state.difficulty, true); };
  pauseMapBtn.onclick = showMapPopup;
  pauseHomeBtn.onclick = () => { pausePopup.classList.add("hidden"); homeBtn.click(); };

  endlessBtn.onclick = () => {
    state.gameOver = false;
    state.victory = false;
    state.endless = true;
    endOverlay.classList.add("hidden");
    updateWavePreview();
    state.hudDirty = true;
  };
  playAgainBtn.onclick = () => startNewRun(state.mapKey, state.difficulty, true);
  endHomeBtn.onclick = () => { endOverlay.classList.add("hidden"); homeBtn.click(); };

  Object.entries(abilBtns).forEach(([k, btn]) => {
    if (btn) btn.onclick = () => { SoundFX.unlock(); useAbility(k); };
  });

  // Inspector Bindings
  inspCloseBtn.onclick = closeInspector;
  inspTargets.addEventListener("click", ev => {
    const btn = ev.target.closest("button[data-mode]");
    if (!btn) return;
    const t = state.towers.find(tw => tw.id === state.selectedTowerId);
    if (t) { t.targetMode = btn.dataset.mode; renderInspector(); }
  });
  inspUpgradeBtn.onclick = () => {
    const t = state.towers.find(tw => tw.id === state.selectedTowerId);
    upgradeTower(t, null);
  };
  inspBranchA.onclick = () => {
    const t = state.towers.find(tw => tw.id === state.selectedTowerId);
    upgradeTower(t, "a");
  };
  inspBranchB.onclick = () => {
    const t = state.towers.find(tw => tw.id === state.selectedTowerId);
    upgradeTower(t, "b");
  };
  inspSellBtn.onclick = () => {
    const t = state.towers.find(tw => tw.id === state.selectedTowerId);
    sellTower(t);
  };

  // Range preview on hover of upgrade / branch buttons
  const setPreviewRange = () => {
    const t = state.towers.find(tw => tw.id === state.selectedTowerId);
    if (t && t.lvl < TOWERS[t.type].maxLvl) {
      state.previewUpgradeRange = getEffectiveTowerStats(t, t.lvl + 1, t.path).range;
    }
  };
  const clearPreviewRange = () => { state.previewUpgradeRange = 0; };
  [inspUpgradeBtn, inspBranchA, inspBranchB].forEach(b => {
    b.addEventListener("pointerenter", setPreviewRange);
    b.addEventListener("pointerleave", clearPreviewRange);
  });

  // Canvas Interaction
  canvas.addEventListener("contextmenu", ev => {
    ev.preventDefault();
    clearTowerSelection();
    closeInspector();
  });

  canvas.addEventListener("pointerdown", ev => {
    SoundFX.unlock();
    if (state.inMenu || state.gameOver) return;
    const pt = clientToLogical(ev.clientX, ev.clientY);
    if (!pt) return;

    // 1. Check Collectible Coins first
    for (let i = state.coins.length - 1; i >= 0; i--) {
      const coin = state.coins[i];
      if (dist(pt, coin) <= 24) {
        state.coins.splice(i, 1);
        collectCoin(coin, true);
        return;
      }
    }

    // 2. Orbital Strike Targeting
    if (state.targetingAbility === "orbital") {
      executeOrbitalStrike(pt.x, pt.y);
      return;
    }

    // 3. Tower Click or Placement
    const c = Math.floor((pt.x - GRID.ox) / GRID.tile);
    const r = Math.floor((pt.y - GRID.oy) / GRID.tile);
    if (c < 0 || r < 0 || c >= GRID.cols || r >= GRID.rows) return;

    let tower = state.towers.find(t => t.c === c && t.r === r);
    if (!tower && !state.selectedTowerType) {
      let best = 0.72 * GRID.tile;
      for (const t of state.towers) {
        const d = dist(pt, toPx(t.c, t.r));
        if (d <= best) { best = d; tower = t; }
      }
    }
    if (tower) {
      selectTower(tower.id);
      return;
    }

    if (state.selectedTowerType) {
      tryPlaceTower(c, r);
    } else {
      closeInspector();
    }
  });

  canvas.addEventListener("pointermove", ev => {
    updateHoverFromClient(ev.clientX, ev.clientY);
    // Hover-to-collect honey coins
    if (state.pointerPos && !state.inMenu) {
      for (let i = state.coins.length - 1; i >= 0; i--) {
        if (dist(state.pointerPos, state.coins[i]) <= 22) {
          const coin = state.coins.splice(i, 1)[0];
          collectCoin(coin, true);
        }
      }
    }
  });
  canvas.addEventListener("pointerleave", () => { state.hoverTile = null; state.pointerPos = null; });

  // Keyboard Shortcuts
  window.addEventListener("keydown", ev => {
    SoundFX.unlock();
    if (state.inMenu) return;

    if (ev.key >= "0" && ev.key <= "9") {
      const idx = ev.key === "0" ? 9 : parseInt(ev.key, 10) - 1;
      const key = TOWER_KEYS[idx];
      if (key && state.credits >= TOWERS[key].cost) selectTowerType(key);
      return;
    }
    const k = ev.key.toLowerCase();
    if (k === "q") useAbility("slow");
    else if (k === "w") useAbility("supply");
    else if (k === "e") useAbility("boost");
    else if (k === "r") useAbility("orbital");
    else if (k === "f") speedBtn.click();
    else if (k === "a") autoWaveBtn.click();
    else if (k === "m") soundBtn.click();
    else if (k === "u") {
      const t = state.towers.find(tw => tw.id === state.selectedTowerId);
      if (t && t.lvl !== 2) upgradeTower(t, null);
    } else if (ev.key === "Tab" && state.selectedTowerId) {
      ev.preventDefault();
      const t = state.towers.find(tw => tw.id === state.selectedTowerId);
      if (t) {
        const modes = ["first", "last", "strong", "near"];
        t.targetMode = modes[(modes.indexOf(t.targetMode || "first") + 1) % modes.length];
        renderInspector();
      }
    } else if ((ev.key === "Delete" || ev.key === "Backspace") && state.selectedTowerId) {
      const t = state.towers.find(tw => tw.id === state.selectedTowerId);
      sellTower(t);
    } else if (ev.code === "Space") {
      ev.preventDefault();
      if (!state.waveSpawning && state.enemies.length === 0 && !state.gameOver) startWave();
      else if (!state.gameOver) pauseBtn.click();
    } else if (ev.key === "Escape") {
      clearTowerSelection();
      closeInspector();
      shopPopup.classList.add("hidden");
      mapPopup.classList.add("hidden");
      dexPopup.classList.add("hidden");
      achPopup.classList.add("hidden");
      statsOverlay.classList.add("hidden");
      if (state.paused) pauseBtn.click();
    }
  });

  // ── Main Frame Loop ───────────────────────────────────────────
  let last = performance.now();
  let inspRefreshTimer = 0;
  let menuDemoTimer = 0;

  function frame(now) {
    const realDt = Math.min(0.05, (now - last) / 1000);
    last = now;

    GameRenderer.updateAmbientWeather(state.mapKey, realDt);

    if (state.inMenu) {
      // Ambient live demo bloons on title background
      menuDemoTimer -= realDt;
      if (menuDemoTimer <= 0 && state.enemies.length < 14) {
        const demoTypes = ["xarrScout", "xarrSwarm", "xarrTank", "xarrRainbow", "xarrGold"];
        spawnEnemy(demoTypes[Math.floor(Math.random() * demoTypes.length)], 0, 0, 1);
        menuDemoTimer = 0.9;
      }
      updateEnemies(realDt);
      if (state.core < state.maxCore) state.core = state.maxCore;
    } else if (!state.gameOver && !state.paused) {
      if (state.hitStopTimer > 0) {
        state.hitStopTimer -= realDt;
      } else {
        const simDt = Math.min(0.033, realDt) * state.speed;
        const steps = Math.min(10, Math.max(1, state.speed));
        const stepDt = simDt / steps;

        for (let s = 0; s < steps; s++) {
          if (state.gameOver) break;
          let cdChanged = false;
          for (const key of Object.keys(state.abilityCD)) {
            if (state.abilityCD[key] > 0) {
              state.abilityCD[key] = Math.max(0, state.abilityCD[key] - stepDt);
              cdChanged = true;
            }
          }
          if (state.overdriveTimer > 0) { state.overdriveTimer = Math.max(0, state.overdriveTimer - stepDt); cdChanged = true; }
          if (state.frostTimer > 0) state.frostTimer = Math.max(0, state.frostTimer - stepDt);
          if (cdChanged) state.hudDirty = true;

          if (state._autoWaveTimer > 0) {
            state._autoWaveTimer -= stepDt;
            if (state._autoWaveTimer <= 0) { state._autoWaveTimer = 0; startWave(); }
          }

          updateWaveSpawner(stepDt);
          updateEnemies(stepDt);
          updateTowers(stepDt);
          updateProjectiles(stepDt);
          updateSpecialEntities(stepDt);
          updateVisualEffects(stepDt);
          checkWaveEnd();
        }
      }

      if (state.comboTimer > 0) {
        state.comboTimer -= realDt;
        if (state.comboTimer <= 0) { state.combo = 0; state.hudDirty = true; }
      }
      if (state.bossBannerTimer > 0) {
        state.bossBannerTimer -= realDt;
        if (state.bossBannerTimer <= 0) bossBanner.classList.add("hidden");
      }
      if (state.coreHitFlash > 0) state.coreHitFlash = Math.max(0, state.coreHitFlash - realDt);
      if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - realDt);

      // Refresh inspector live pops ~10Hz
      if (state.selectedTowerId) {
        inspRefreshTimer -= realDt;
        if (inspRefreshTimer <= 0) {
          inspRefreshTimer = 0.1;
          renderInspector();
        }
      }
    } else {
      updateVisualEffects(realDt);
    }

    if (state.hudDirty) {
      state.hudDirty = false;
      flushHud();
    }

    // Render Canvas
    ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
    ctx.save();
    if (state.shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * state.shakeIntensity * 2, (Math.random() - 0.5) * state.shakeIntensity * 2);
    }
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    GameRenderer.drawMapLayer(ctx, state, renderScale, now * 0.001);
    GameRenderer.drawDecorations(ctx, state.mapKey, now * 0.001);
    GameRenderer.drawEntities(ctx, state, { getEffectiveTowerStats, buildSpotsSet: BUILD_SPOTS });
    GameRenderer.drawAmbientWeather(ctx, state.mapKey);
    ctx.restore();

    requestAnimationFrame(frame);
  }

  // ── Init ──────────────────────────────────────────────────────
  loadMeta();
  setActiveMap("grass");
  buildTowerButtons();
  renderTitleScreen();
  updateWavePreview();
  flushHud();
  window.SCRIPT_OK = "OK";
  requestAnimationFrame(frame);
})();
