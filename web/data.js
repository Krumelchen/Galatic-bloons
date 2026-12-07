// Galactic Bloons - Core Data, Configs, Maps, Waves & Geometry Helpers
window.SCRIPT_OK = "DATA_LOADING";
window._gameErrors = window._gameErrors || [];

const LOGICAL_W = 1024;
const LOGICAL_H = 576;
const GRID = { cols: 16, rows: 9, tile: 60, ox: 32, oy: 18 };

function toPx(c, r) {
  return {
    x: GRID.ox + c * GRID.tile + GRID.tile * 0.5,
    y: GRID.oy + r * GRID.tile + GRID.tile * 0.5
  };
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const full = clean.length === 3
    ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
    : clean;
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0
  };
}

function lerpColor(hex, factor) {
  const c = hexToRgb(hex);
  const f = Math.max(-1, Math.min(1, factor));
  if (f < 0) {
    const t = 1 + f;
    return `rgb(${(c.r * t) | 0},${(c.g * t) | 0},${(c.b * t) | 0})`;
  }
  return `rgb(${(c.r + (255 - c.r) * f) | 0},${(c.g + (255 - c.g) * f) | 0},${(c.b + (255 - c.b) * f) | 0})`;
}

function getPathBezier(pathPx, idx) {
  const mid = (p, q) => ({ x: (p.x + q.x) * 0.5, y: (p.y + q.y) * 0.5 });
  const safeIdx = Math.max(0, Math.min(pathPx.length - 2, idx));
  const p0 = safeIdx === 0 ? pathPx[0] : mid(pathPx[safeIdx - 1], pathPx[safeIdx]);
  const p2 = safeIdx + 2 >= pathPx.length
    ? pathPx[safeIdx + 1]
    : mid(pathPx[safeIdx], pathPx[safeIdx + 1]);
  const p1 = safeIdx === 0 ? mid(p0, p2) : pathPx[safeIdx];
  return { p0, p1, p2 };
}

function evalPathPoint(pathPx, idx, prog) {
  if (!pathPx || pathPx.length < 2) return { x: 0, y: 0, angle: 0 };
  const clampedIdx = Math.max(0, Math.min(pathPx.length - 2, idx));
  const t = Math.max(0, Math.min(1, prog));
  const mt = 1 - t;
  const { p0, p1, p2 } = getPathBezier(pathPx, clampedIdx);
  const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
  const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
  const dx = 2 * mt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const dy = 2 * mt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  const angle = (dx !== 0 || dy !== 0) ? Math.atan2(dy, dx) : 0;
  return { x, y, angle };
}

function traceSmoothPath(targetCtx, pathPx) {
  if (!pathPx || pathPx.length < 2) return;
  targetCtx.beginPath();
  for (let i = 0; i < pathPx.length - 1; i++) {
    const { p0, p1, p2 } = getPathBezier(pathPx, i);
    if (i === 0) targetCtx.moveTo(p0.x, p0.y);
    targetCtx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  }
}

const DIFFICULTIES = {
  easy: {
    key: "easy",
    name: "Leicht",
    icon: "🌱",
    startCredits: 550,
    core: 150,
    hpMult: 0.8,
    speedMult: 0.94,
    rewardMult: 1.05,
    scoreMult: 1.0,
    starMult: 0.85,
    desc: "150❤️ • 550💰 • Entspannt"
  },
  normal: {
    key: "normal",
    name: "Normal",
    icon: "⚔️",
    startCredits: 450,
    core: 100,
    hpMult: 1.0,
    speedMult: 1.0,
    rewardMult: 1.0,
    scoreMult: 1.25,
    starMult: 1.0,
    desc: "100❤️ • 450💰 • Ausgewogen"
  },
  hard: {
    key: "hard",
    name: "Hardcore",
    icon: "💀",
    startCredits: 375,
    core: 50,
    hpMult: 1.28,
    speedMult: 1.08,
    rewardMult: 1.2,
    scoreMult: 1.8,
    starMult: 1.5,
    desc: "50❤️ • 375💰 • +50% ⭐ Sterne"
  }
};

const TOWERS = {
  laserCannon: {
    key: "laserCannon",
    name: "Laser-Affe",
    shortName: "Laser-Affe",
    icon: "🐵",
    role: "Allrounder",
    roleTag: "⚡",
    cost: 100,
    range: 2.6,
    rate: 1.15,
    dmg: 15,
    color: "#45d4ff",
    body: "#1a7ad5",
    desc: "Schnelle Plasma-Laser!",
    upgCost: 95,
    upgMult: 1.52,
    maxLvl: 6,
    paths: {
      a: {
        id: "a",
        name: "Hyper-Zwilling",
        icon: "⚡",
        color: "#38bdf8",
        badge: "Zwilling",
        desc: "Doppelschuss, +35% Rate, 15% Krit (×1.8). ★6: Dreifach-Laser!"
      },
      b: {
        id: "b",
        name: "Klingen-Visier",
        icon: "👁️",
        color: "#22d3ee",
        badge: "Visier",
        desc: "Tarn-Sicht, schmilzt Blei, durchdringt 3 Bloons (4 ab ★5)."
      }
    }
  },
  plasmaAoE: {
    key: "plasmaAoE",
    name: "Plasma-Hund",
    shortName: "Plasma-Hund",
    icon: "🐶",
    role: "Flächenschaden",
    roleTag: "💥",
    cost: 175,
    range: 2.3,
    rate: 0.72,
    dmg: 22,
    splash: 1.35,
    color: "#c07aff",
    body: "#7a2bc4",
    desc: "Bellt Feuerbälle!",
    upgCost: 145,
    upgMult: 1.52,
    maxLvl: 6,
    paths: {
      a: {
        id: "a",
        name: "Inferno-Zerberus",
        icon: "🔥",
        color: "#fb923c",
        badge: "Inferno",
        desc: "+40% Explosionsradius, starker Brand-DoT & enttarnt Bloons!"
      },
      b: {
        id: "b",
        name: "Cluster-Bomber",
        icon: "💣",
        color: "#e879f9",
        badge: "Cluster",
        desc: "Zerplatzt in 4 Mini-Bomben (5 auf ★6). Ab ★5 gegen Schwarz!"
      }
    }
  },
  ionSlow: {
    key: "ionSlow",
    name: "Eis-Katze",
    shortName: "Eis-Katze",
    icon: "🐱",
    role: "Kontrolle",
    roleTag: "❄️",
    cost: 155,
    range: 2.6,
    rate: 0.9,
    dmg: 7,
    slow: { factor: 0.52, dur: 2.3 },
    color: "#6af0ff",
    body: "#2098b0",
    desc: "Eis-Atem ❄️",
    upgCost: 125,
    upgMult: 1.5,
    maxLvl: 6,
    paths: {
      a: {
        id: "a",
        name: "Blizzard-Aura",
        icon: "🌨️",
        color: "#7dd3fc",
        badge: "Blizzard",
        desc: "Frost-Splash (1.25) + Spröde (+28% Schaden, +42% auf ★6)!"
      },
      b: {
        id: "b",
        name: "Tiefkühl-Lanze",
        icon: "🧊",
        color: "#38bdf8",
        badge: "Lanze",
        desc: "Tieffrost (×0.34 Tempo, Mini-Freeze), ×2.6 Schaden, 4 Splitter!"
      }
    }
  },
  empPulse: {
    key: "empPulse",
    name: "EMP-Hase",
    shortName: "EMP-Hase",
    icon: "🐰",
    role: "Schock & Enttarnung",
    roleTag: "⚡",
    cost: 210,
    range: 2.55,
    rate: 0.5,
    dmg: 10,
    stun: 1.1,
    revealsCamo: true,
    color: "#ffe37a",
    body: "#b8962a",
    desc: "Schockwelle & Enttarnung!",
    upgCost: 165,
    upgMult: 1.52,
    maxLvl: 6,
    paths: {
      a: {
        id: "a",
        name: "Kettenblitz-Tesla",
        icon: "⚡",
        color: "#facc15",
        badge: "Tesla",
        desc: "Puls + springender Kettenblitz auf bis zu 5 Ziele (8 auf ★6)!"
      },
      b: {
        id: "b",
        name: "Überladungs-Feld",
        icon: "🛡️",
        color: "#38bdf8",
        badge: "Feld",
        desc: "Zerreißt Rüstung (-50% Armor für 4s), längerer Stun & Radius!"
      }
    }
  },
  missileSilo: {
    key: "missileSilo",
    name: "Fuchs-Bogen",
    shortName: "Fuchs-Bogen",
    icon: "🦊",
    role: "Scharfschütze",
    roleTag: "👁️",
    cost: 275,
    range: 3.8,
    rate: 0.72,
    dmg: 46,
    camo: true,
    color: "#ff8d66",
    body: "#c04520",
    desc: "Scharfe Pfeile & Tarn-Sicht!",
    upgCost: 220,
    upgMult: 1.52,
    maxLvl: 6,
    paths: {
      a: {
        id: "a",
        name: "Drachen-Balliste",
        icon: "🎯",
        color: "#f97316",
        badge: "Balliste",
        desc: "×2.3 Boss-Schaden (×3.0 ★6), 25% Krit (×2.0), +25% Reichweite!"
      },
      b: {
        id: "b",
        name: "Pfeilhagel-Jäger",
        icon: "🏹",
        color: "#4ade80",
        badge: "Hagel",
        desc: "3-Pfeil-Fächer (5 auf ★6) + +35% Feuerrate!"
      }
    }
  },
  dragonGuard: {
    key: "dragonGuard",
    name: "Drachen-Wächter",
    shortName: "Drache",
    icon: "🐉",
    role: "Feuer & Meteor",
    roleTag: "🔥",
    cost: 340,
    range: 2.45,
    rate: 1.8,
    dmg: 16,
    splash: 0.85,
    burn: { dpsRatio: 0.35, dur: 2.2 },
    color: "#ff6b35",
    body: "#b91c1c",
    desc: "Feueratem mit Brand-Schaden!",
    upgCost: 250,
    upgMult: 1.54,
    maxLvl: 6,
    paths: {
      a: {
        id: "a",
        name: "Sonnen-Phönix",
        icon: "☀️",
        color: "#fde047",
        badge: "Phönix",
        desc: "Solar-Strahl + AoE-Feuer + Tarn-Sicht!"
      },
      b: {
        id: "b",
        name: "Meteor-Fürst",
        icon: "☄️",
        color: "#fb7185",
        badge: "Meteor",
        desc: "Ruft regelmäßig Himmels-Meteore auf den Stärksten (×5.5 AoE)!"
      }
    }
  },
  cyberOwl: {
    key: "cyberOwl",
    name: "Cyber-Eule",
    shortName: "Cyber-Eule",
    icon: "🦉",
    role: "Taktik & Railgun",
    roleTag: "📡",
    cost: 260,
    range: 3.2,
    rate: 0.85,
    dmg: 20,
    camo: true,
    aura: { range: 2.6, camo: true, crit: 0.10 },
    color: "#2dd4bf",
    body: "#0f766e",
    desc: "Teilt Tarn-Sicht & +10% Krit!",
    upgCost: 200,
    upgMult: 1.52,
    maxLvl: 6,
    paths: {
      a: {
        id: "a",
        name: "Orbital-Railgun",
        icon: "💠",
        color: "#67e8f9",
        badge: "Railgun",
        desc: "Durchbohrender Hitscan-Strahl über die Karte, ignoriert 50% Armor!"
      },
      b: {
        id: "b",
        name: "Taktik-Kommando",
        icon: "📡",
        color: "#34d399",
        badge: "Kommando",
        desc: "Riesen-Aura (3.6): Tarn, +25% Rate (+40% ★6), +20% Krit, -12% Kosten!"
      }
    }
  },
  nanobotRepair: {
    key: "nanobotRepair",
    name: "Panda-Doc",
    shortName: "Panda-Doc",
    icon: "🐼",
    role: "Heilung & Aura",
    roleTag: "💚",
    cost: 190,
    range: 2.3,
    rate: 0.28,
    heal: 3,
    aura: { range: 2.3, dmgBonus: 0.10 },
    color: "#76f0a0",
    body: "#2a9a4e",
    desc: "Heilt Kern & +10% Aura-Schaden!",
    upgCost: 150,
    upgMult: 1.5,
    maxLvl: 6,
    paths: {
      a: {
        id: "a",
        name: "Chi-Meister",
        icon: "☯️",
        color: "#4ade80",
        badge: "Chi",
        desc: "+26% Schaden-Aura (+45% ★6), +12% Reichweite & Bambus-Orbs!"
      },
      b: {
        id: "b",
        name: "Tempelschrein",
        icon: "🏯",
        color: "#38bdf8",
        badge: "Schrein",
        desc: "Starke Heilung, baut Energieschild (🛡️ bis +80) & +18% Rate-Aura!"
      }
    }
  },
  solarCollector: {
    key: "solarCollector",
    name: "Bienen-Korb",
    shortName: "Bienen-Korb",
    icon: "🐝",
    role: "Wirtschaft",
    roleTag: "💰",
    cost: 300,
    range: 2.2,
    rate: 0.18,
    income: 14,
    color: "#ffd54a",
    body: "#c89020",
    desc: "Spuckt einsammelbare Goldmünzen!",
    upgCost: 195,
    upgMult: 1.52,
    maxLvl: 6,
    paths: {
      a: {
        id: "a",
        name: "Honig-Bank",
        icon: "🏦",
        color: "#fbbf24",
        badge: "Bank",
        desc: "×1.6 Münzwert + 8% Wellen-Zinsen (max +180💰/Bank/Welle)!"
      },
      b: {
        id: "b",
        name: "Königinnen-Schwarm",
        icon: "👑",
        color: "#fde047",
        badge: "Schwarm",
        desc: "Einkommen + 3 zielsuchende Kampf-Bienen (5 auf ★6)!"
      }
    }
  },
  quantumDisruptor: {
    key: "quantumDisruptor",
    name: "Einhorn-Mag",
    shortName: "Einhorn",
    icon: "🦄",
    role: "Arkane Elite",
    roleTag: "✨",
    cost: 780,
    range: 5.0,
    rate: 0.68,
    dmg: 68,
    teleport: true,
    camo: true,
    color: "#db7dff",
    body: "#9a2abf",
    desc: "Magischer Teleport & hoher Schaden!",
    upgCost: 420,
    upgMult: 1.52,
    maxLvl: 6,
    paths: {
      a: {
        id: "a",
        name: "Zeit-Erzmagier",
        icon: "⏳",
        color: "#c084fc",
        badge: "Zeit",
        desc: "3 Sternensplitter, tieferer Boss-Rückwurf (-3 Felder) + Slow!"
      },
      b: {
        id: "b",
        name: "Sternen-Nova",
        icon: "🌌",
        color: "#f472b6",
        badge: "Nova",
        desc: "Prismatischer Strahl + Implosion (1.6 AoE). Ab ★5 gegen Lila!"
      }
    }
  }
};

const TOWER_KEYS = Object.keys(TOWERS);

const ENEMIES = {
  xarrScout:   { name: "Red Bloon",    hp: 85,    speed: 1.3,  reward: 6,    coreDmg: 5,   color: "#e85050", bloon: true, desc: "Klassischer roter Bloon. Schnell geknackt." },
  xarrSwarm:   { name: "Blue Bloon",   hp: 60,    speed: 1.65, reward: 4,    coreDmg: 3,   color: "#5090e8", bloon: true, desc: "Flinkes Schwarm-Ziel in großen Gruppen." },
  xarrTank:    { name: "Green Bloon",  hp: 230,   speed: 0.68, reward: 16,   coreDmg: 20,  color: "#50b060", armor: 0.12, bloon: true, desc: "Zäher Bloon mit leichter 12% Panzerung." },
  xarrStealth: { name: "Pink Bloon",   hp: 110,   speed: 1.15, reward: 11,   coreDmg: 8,   color: "#e870b0", stealth: true, bloon: true, desc: "Getarnt! Braucht Tarn-Sicht oder Enttarnung." },
  xarrArmored: { name: "Ceramic",      hp: 250,   speed: 0.88, reward: 15,   coreDmg: 16,  color: "#c0a060", armor: 0.35, bloon: true, desc: "Harte Keramikschale mit 35% Rüstung." },
  xarrLead:    { name: "Lead Bloon",   hp: 320,   speed: 0.62, reward: 21,   coreDmg: 20,  color: "#808890", armor: 0.40, immune: ["laserCannon"], bloon: true, desc: "40% Rüstung. Immun gegen Standard-Laser!" },
  xarrRainbow: { name: "Rainbow",      hp: 90,    speed: 1.25, reward: 9,    coreDmg: 7,   color: "#ff6080", splits: true, bloon: true, desc: "Teilt sich beim Platzen in Red & Blue!" },
  xarrZebra:   { name: "Zebra Bloon",  hp: 70,    speed: 1.75, reward: 7,    coreDmg: 5,   color: "#2a2a2a", bloon: true, desc: "Sehr schneller gestreifter Läufer." },
  xarrDDT:     { name: "D.D.T.",       hp: 680,   speed: 2.15, reward: 34,   coreDmg: 30,  color: "#1a1a2a", stealth: true, armor: 0.35, boss: true, desc: "Tarn-Blitzluftschiff! Extrem schnell & gepanzert." },
  xarrBlack:   { name: "Black Bloon",  hp: 120,   speed: 1.5,  reward: 10,   coreDmg: 6,   color: "#1a1a1a", immune: ["plasmaAoE", "empPulse", "missileSilo"], bloon: true, desc: "Immun gegen Explosionen, EMP & Pfeile!" },
  xarrWhite:   { name: "White Bloon",  hp: 100,   speed: 1.4,  reward: 10,   coreDmg: 6,   color: "#f0f0f0", immune: ["ionSlow"], bloon: true, desc: "Immun gegen Eis-Katzen & Frost!" },
  xarrPurple:  { name: "Purple Bloon", hp: 130,   speed: 1.35, reward: 12,   coreDmg: 7,   color: "#b070d0", immune: ["quantumDisruptor"], bloon: true, desc: "Arkane Hülle: Immun gegen Basis-Einhorn!" },
  xarrGold:    { name: "Gold Bloon",   hp: 60,    speed: 2.0,  reward: 40,   coreDmg: 3,   color: "#ffd700", bloon: true, goldBurst: true, desc: "Seltener Schatzbloon – gibt Extra-Credits!" },
  xarrGhost:   { name: "Ghost Bloon",  hp: 80,    speed: 1.1,  reward: 14,   coreDmg: 10,  color: "#a0d0ff", stealth: true, bloon: true, desc: "Geisterhafter Tarn-Bloon aus dem Nebel." },
  xarrBoss:    {
    name: "M.O.A.B.", hp: 1900, speed: 0.55, reward: 160, coreDmg: 80, color: "#ff4ec5", armor: 0.25, boss: true,
    children: [{ type: "xarrArmored", count: 2, hpScale: 1.0 }],
    desc: "Erster Luftschiff-Boss. Lässt 2 Ceramic-Bloons frei."
  },
  xarrBFB:     {
    name: "B.F.B.", hp: 4000, speed: 0.42, reward: 240, coreDmg: 140, color: "#ff3030", armor: 0.28, boss: true,
    children: [{ type: "xarrBoss", count: 2, hpScale: 0.5 }],
    desc: "Schwerer roter Kreuzer. Spawnt 2 M.O.A.B.s!"
  },
  xarrZOMG:    {
    name: "Z.O.M.G.", hp: 8200, speed: 0.32, reward: 460, coreDmg: 250, color: "#30ff30", armor: 0.32,
    immune: ["ionSlow", "empPulse"], boss: true,
    children: [{ type: "xarrBFB", count: 2, hpScale: 0.45 }],
    desc: "Titan der Lüfte! Immun gegen Eis & EMP. Spawnt 2 B.F.B.s."
  },
  xarrBAD:     {
    name: "B.A.D.", hp: 15000, speed: 0.22, reward: 1500, coreDmg: 400, color: "#ff00ff", armor: 0.38,
    immune: ["ionSlow", "empPulse", "quantumDisruptor"], boss: true,
    children: [{ type: "xarrZOMG", count: 1, hpScale: 0.45 }, { type: "xarrDDT", count: 2, hpScale: 0.6 }],
    desc: "Der ultimative Boss! Spawnt Z.O.M.G. & 2 D.D.T.s."
  }
};

const WAVES = (function () {
  const w = [];
  const S = "xarrScout", B = "xarrSwarm", T = "xarrTank", P = "xarrStealth",
        C = "xarrArmored", L = "xarrLead", R = "xarrRainbow", Z = "xarrZebra",
        D = "xarrDDT", K = "xarrBlack", H = "xarrWhite", U = "xarrPurple",
        G = "xarrGold", O = "xarrGhost", M = "xarrBoss", F = "xarrBFB",
        XM = "xarrZOMG", BA = "xarrBAD";
  const n = (t, c) => ({ type: t, count: c });

  for (let i = 0; i < 100; i++) {
    const s = i + 1;
    const h = v => Math.max(1, Math.round(v * (1 + i * 0.05)));
    if (s === 100) w.push([n(BA, 2), n(XM, 3), n(F, 4), n(D, 10), n(C, 20), n(L, 15)]);
    else if (s === 90) w.push([n(XM, 3), n(F, 4), n(D, 6), n(BA, 1), n(K, 12), n(H, 12)]);
    else if (s === 80) w.push([n(XM, 3), n(F, 4), n(D, 8), n(C, 15), n(U, 12)]);
    else if (s === 70) w.push([n(F, 4), n(D, 6), n(K, 12), n(H, 12), n(U, 12)]);
    else if (s === 60) w.push([n(M, 4), n(F, 2), n(D, 5), n(C, 12), n(L, 10)]);
    else if (s === 50) w.push([n(XM, 2), n(F, 3), n(M, 3), n(D, 4)]);
    else if (s === 40) w.push([n(F, 2), n(D, 3), n(K, 8), n(H, 8), n(C, 10)]);
    else if (s === 30) w.push([n(F, 1), n(M, 2), n(D, 2), n(L, 6)]);
    else if (s === 20) w.push([n(M, 2), n(D, 1), n(C, 6), n(L, 4)]);
    else if (s === 10) w.push([n(M, 1), n(L, 2), n(C, 3)]);
    else if (s > 20 && s % 10 === 9) w.push([n(BA, s > 89 ? 1 : 0), n(XM, s > 79 ? 1 : 0), n(F, s > 49 ? 2 : 1), n(D, Math.min(12, Math.max(1, Math.floor((s - 20) / 7)))), n(C, h(5 + s / 5))]);
    else if (s % 5 === 0) w.push([n(G, h(8)), n(R, h(6)), n(Z, h(4 + s / 5)), n(O, s > 25 ? h(4) : 0)]);
    else if (s < 5) w.push([n(S, h(6 + i * 2)), n(B, i > 1 ? h(3 + i) : 0)]);
    else if (s < 10) w.push([n(S, h(5 + i)), n(B, h(3 + i)), n(T, i > 6 ? h(1) : 0)]);
    else if (s < 15) w.push([n(T, h(1 + i / 3)), n(C, h(1 + i / 4)), n(P, h(2)), n(R, h(2))]);
    else if (s < 20) w.push([n(T, h(2 + i / 4)), n(C, h(2 + i / 5)), n(P, h(3)), n(L, h(1 + i / 8))]);
    else if (s < 25) w.push([n(T, h(3 + i / 4)), n(C, h(3 + i / 4)), n(L, h(2)), n(K, h(2)), n(H, h(2))]);
    else if (s < 35) w.push([n(C, h(4 + i / 5)), n(L, h(3 + i / 6)), n(K, h(3)), n(H, h(3)), n(U, h(3)), n(D, s > 29 ? h(1) : 0)]);
    else if (s < 45) w.push([n(C, h(5 + i / 4)), n(L, h(4 + i / 5)), n(K, h(4)), n(H, h(4)), n(U, h(4)), n(D, Math.min(12, Math.max(1, Math.floor((s - 20) / 7)))), n(Z, h(5))]);
    else if (s < 55) w.push([n(C, h(6 + i / 3)), n(L, h(5 + i / 4)), n(K, h(5)), n(H, h(5)), n(U, h(5)), n(D, Math.min(12, Math.max(1, Math.floor((s - 20) / 7)))), n(Z, h(6)), n(O, h(4))]);
    else if (s < 65) w.push([n(C, h(8 + i / 3)), n(L, h(6 + i / 3)), n(K, h(6)), n(H, h(6)), n(U, h(6)), n(D, Math.min(12, Math.max(1, Math.floor((s - 20) / 7)))), n(Z, h(8)), n(O, h(5)), n(G, h(3))]);
    else if (s < 75) w.push([n(C, h(10 + i / 3)), n(L, h(8 + i / 3)), n(K, h(8)), n(H, h(8)), n(U, h(8)), n(D, Math.min(12, Math.max(1, Math.floor((s - 20) / 7)))), n(Z, h(10)), n(O, h(6)), n(G, h(4))]);
    else if (s < 85) w.push([n(C, h(12 + i / 3)), n(L, h(10 + i / 3)), n(K, h(10)), n(H, h(10)), n(U, h(10)), n(D, Math.min(12, Math.max(1, Math.floor((s - 20) / 7)))), n(Z, h(12)), n(O, h(8)), n(G, h(5))]);
    else if (s < 95) w.push([n(C, h(14 + i / 4)), n(L, h(12 + i / 4)), n(K, h(12)), n(H, h(12)), n(U, h(12)), n(D, Math.min(12, Math.max(1, Math.floor((s - 20) / 7)))), n(Z, h(14)), n(O, h(10)), n(G, h(6))]);
    else w.push([n(C, h(16 + i / 5)), n(L, h(14 + i / 5)), n(K, h(14)), n(H, h(14)), n(U, h(14)), n(D, Math.min(12, Math.max(1, Math.floor((s - 20) / 7)))), n(Z, h(16)), n(O, h(12)), n(G, h(8))]);
    w[s - 1] = w[s - 1].filter(r => r.count > 0);
  }
  return w;
})();

function generateEndlessWave(waveNum) {
  const extra = Math.max(1, waveNum - 100);
  const parts = [
    { type: "xarrBAD", count: 2 + Math.floor(extra / 2) },
    { type: "xarrZOMG", count: 3 + Math.floor(extra / 2) },
    { type: "xarrBFB", count: 4 + Math.floor(extra * 0.6) },
    { type: "xarrDDT", count: 8 + Math.min(18, extra) },
    { type: "xarrArmored", count: 16 + Math.min(24, extra) },
    { type: "xarrGold", count: 4 + Math.floor(extra / 3) }
  ];
  return parts.filter(p => p.count > 0);
}

const MAPS = {
  grass: {
    key: "grass",
    icon: "🌿",
    label: "Sonnen-Wiesen",
    name: "🌿 Sonnen-Wiesen",
    diff: "Leicht",
    scoreBonus: 1.0,
    desc: "Weite Kurven & sonniger Teich",
    path: [
      [0,4],[1,4],[2,4],[2,3],[2,2],[3,2],[4,2],[5,2],
      [5,3],[5,4],[5,5],[5,6],[6,6],[7,6],[8,6],[8,5],
      [8,4],[8,3],[8,2],[9,2],[10,2],[11,2],[11,3],[11,4],
      [11,5],[11,6],[12,6],[13,6],[13,5],[13,4],[14,4],[15,4]
    ],
    spots: [
      "1,3","1,5","2,5","3,1","4,1","3,3","4,3","3,4","4,4","3,5","4,5",
      "6,2","7,2","6,3","7,3","6,4","7,4","6,5","7,5",
      "9,3","10,3","9,4","10,4","9,5","10,5",
      "12,3","12,4","12,5","14,3","14,5"
    ],
    theme: { bg1: "#64c738", bg2: "#2e7822", path1: "#e1bd85", path2: "#c89b5d", curb: "#694623" }
  },
  desert: {
    key: "desert",
    icon: "🏜️",
    label: "Canyon-Dünen",
    name: "🏜️ Canyon-Dünen",
    diff: "Leicht",
    scoreBonus: 1.05,
    desc: "Lange Serpentinen & Wüstenoase",
    path: [
      [0,2],[1,2],[2,2],[3,2],[4,2],[4,3],[4,4],[3,4],[2,4],
      [2,5],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[7,5],[7,4],
      [7,3],[7,2],[8,2],[9,2],[10,2],[10,3],[10,4],[10,5],[10,6],
      [11,6],[12,6],[13,6],[13,5],[13,4],[13,3],[13,2],[14,2],[15,2]
    ],
    spots: [
      "1,3","2,3","3,3","1,5","3,5","4,5",
      "5,2","6,2","5,3","6,3","5,4","6,4","5,5","6,5",
      "8,1","9,1","8,3","9,3","8,4","9,4","8,5","9,5",
      "11,3","12,3","11,4","12,4","11,5","12,5","14,3","14,4"
    ],
    theme: { bg1: "#df8246", bg2: "#8e3e1a", path1: "#f6e9cc", path2: "#e5cfa4", curb: "#8c5c32" }
  },
  frozen: {
    key: "frozen",
    icon: "❄️",
    label: "Gletscher-Pass",
    name: "❄️ Gletscher-Pass",
    diff: "Mittel",
    scoreBonus: 1.15,
    desc: "Eisige Stufen unter Polarlichtern",
    path: [
      [0,6],[1,6],[2,6],[2,5],[2,4],[3,4],[4,4],[4,3],[4,2],
      [5,2],[6,2],[7,2],[7,3],[7,4],[7,5],[8,5],[9,5],[9,4],
      [9,3],[10,3],[11,3],[11,4],[11,5],[11,6],[12,6],[13,6],
      [13,5],[14,5],[15,5]
    ],
    spots: [
      "1,4","1,5","2,3","3,2","3,3","3,5","3,6","4,5",
      "5,3","6,3","5,4","6,4","5,5","6,5","5,6","6,6",
      "8,2","8,3","8,4","8,6","9,2","9,6",
      "10,2","10,4","10,5","10,6","12,3","12,4","12,5","13,4","14,4"
    ],
    theme: { bg1: "#ddf3ff", bg2: "#62a3d4", path1: "#64748b", path2: "#475569", curb: "#bae6fd" }
  },
  space: {
    key: "space",
    icon: "🚀",
    label: "Nebel-Station",
    name: "🚀 Nebel-Station",
    diff: "Mittel",
    scoreBonus: 1.2,
    desc: "Orbitale Arena im Sternennebel",
    path: [
      [0,4],[1,4],[2,4],[3,4],[3,3],[3,2],[4,2],[5,2],[6,2],
      [6,3],[6,4],[6,5],[6,6],[7,6],[8,6],[9,6],[9,5],[9,4],
      [9,3],[9,2],[10,2],[11,2],[12,2],[12,3],[12,4],[13,4],
      [14,4],[15,4]
    ],
    spots: [
      "1,3","2,3","1,5","2,5","3,5","4,3","5,3","4,4","5,4","4,5","5,5",
      "7,2","8,2","7,3","8,3","7,4","8,4","7,5","8,5",
      "10,3","11,3","10,4","11,4","10,5","11,5","12,5","13,3","14,3","13,5","14,5"
    ],
    theme: { bg1: "#262a4b", bg2: "#0b0d1f", path1: "#8a98ad", path2: "#64748b", curb: "#1e293b" }
  },
  volcano: {
    key: "volcano",
    icon: "🌋",
    label: "Magma-Krater",
    name: "🌋 Magma-Krater",
    diff: "Schwer",
    scoreBonus: 1.35,
    desc: "Kurzer Pfad über glühende Lava",
    path: [
      [0,5],[1,5],[2,5],[3,5],[3,4],[3,3],[4,3],[5,3],[6,3],
      [6,4],[6,5],[7,5],[8,5],[9,5],[9,4],[9,3],[9,2],[10,2],
      [11,2],[12,2],[12,3],[12,4],[13,4],[14,4],[15,4]
    ],
    spots: [
      "1,4","2,4","1,6","2,6","3,2","3,6","4,2","5,2","4,4","5,4","4,5","5,5",
      "7,2","8,2","7,3","8,3","7,4","8,4","7,6","8,6",
      "10,3","11,3","10,4","11,4","10,5","11,5","12,5","13,3","14,3","13,5"
    ],
    theme: { bg1: "#451a14", bg2: "#1c0907", path1: "#57534e", path2: "#44403c", curb: "#ea580c" }
  },
  neon: {
    key: "neon",
    icon: "🌌",
    label: "Neon-Zitadelle",
    name: "🌌 Neon-Zitadelle",
    diff: "Extrem",
    scoreBonus: 1.5,
    desc: "Synthwave-Schaltkreis • +50% Score",
    path: [
      [0,3],[1,3],[2,3],[3,3],[4,3],[4,4],[4,5],[5,5],[6,5],
      [7,5],[7,4],[7,3],[7,2],[8,2],[9,2],[10,2],[10,3],[10,4],
      [11,4],[12,4],[12,5],[13,5],[14,5],[15,5]
    ],
    spots: [
      "1,2","2,2","3,2","1,4","2,4","3,4","3,5","4,2","5,2","6,2",
      "5,3","6,3","5,4","6,4","5,6","6,6","8,3","9,3","8,4","9,4","8,5","9,5",
      "10,5","11,2","11,3","11,5","12,3","13,4","14,4","13,6"
    ],
    theme: { bg1: "#1e103d", bg2: "#090418", path1: "#312e81", path2: "#1e1b4b", curb: "#22d3ee" }
  }
};

const SHOP_PERMANENT = {
  startingCredits: { key: "startingCredits", name: "Start-Credits +", icon: "💰", baseCost: 40, costMult: 1.65, maxLvl: 4, desc: "+50 Start-Credits je Stufe", perLvl: 50 },
  towerDamage:     { key: "towerDamage",     name: "Turm-Schaden +",  icon: "⚔️", baseCost: 55, costMult: 1.75, maxLvl: 3, desc: "+10% Turm-Schaden je Stufe", perLvl: 10 },
  towerRange:      { key: "towerRange",      name: "Reichweite +",    icon: "🎯", baseCost: 50, costMult: 1.7,  maxLvl: 3, desc: "+8% Reichweite je Stufe", perLvl: 8 },
  fireRate:        { key: "fireRate",        name: "Feuerrate +",     icon: "⚡", baseCost: 65, costMult: 1.85, maxLvl: 2, desc: "+8% Feuerrate je Stufe", perLvl: 8 },
  coreBoost:       { key: "coreBoost",       name: "Kern-Leben +",    icon: "❤️", baseCost: 40, costMult: 1.6,  maxLvl: 4, desc: "+25 Kern-Leben je Stufe", perLvl: 25 },
  critChance:      { key: "critChance",      name: "Krit-Chance +",   icon: "💥", baseCost: 60, costMult: 1.7,  maxLvl: 4, desc: "+4% Krit-Chance (×1.75 Schaden)", perLvl: 4 },
  waveBonus:       { key: "waveBonus",       name: "Wellen-Bonus +",  icon: "🌊", baseCost: 50, costMult: 1.65, maxLvl: 4, desc: "+12% Wellen-Credits je Stufe", perLvl: 12 },
  sellValue:       { key: "sellValue",       name: "Verkaufs-Wert +", icon: "♻️", baseCost: 45, costMult: 1.6,  maxLvl: 4, desc: "+5% Rückerstattung (bis 80%)", perLvl: 5 }
};

const SHOP_MATCH = {
  repair:   { key: "repair",   name: "Kern-Reparatur", icon: "❤️", cost: 120, desc: "Stellt sofort +30 Kern-Leben wieder her." },
  shield:   { key: "shield",   name: "Energieschild",  icon: "🛡️", cost: 160, desc: "+40 Schutzschild (fängt Treffer vor HP ab, max 120)." },
  radar:    { key: "radar",    name: "Radar-Drohne",   icon: "📡", cost: 140, desc: "Alle Türme sehen Tarn-Bloons für 5 Wellen." },
  goldRush: { key: "goldRush", name: "Goldrausch",     icon: "✨", cost: 190, desc: "+30% Credits pro Pop für 3 Wellen." }
};

const ABILITIES = {
  slow:    { key: "slow",    hotkey: "Q", icon: "❄️", name: "Zeitfrost", cost: 40,  cd: 18, desc: "Friert alle Bloons 4s stark ein." },
  supply:  { key: "supply",  hotkey: "W", icon: "📦", name: "Abwurf",    cost: 0,   cd: 26, desc: "Liefert sofort 85 + Welle×12 Credits." },
  boost:   { key: "boost",   hotkey: "E", icon: "⚡", name: "Overdrive", cost: 60,  cd: 22, desc: "+75% Feuerrate & +25% Schaden für 6s." },
  orbital: { key: "orbital", hotkey: "R", icon: "☄️", name: "Meteor",    cost: 120, cd: 32, desc: "Ziel wählen (oder 2× R): Riesiger AoE + Stun!" }
};

const ACHIEVEMENTS = [
  { id: "firstPop",   icon: "🎈", name: "Erster Knall",      desc: "Zerstöre deinen ersten Bloon.",               rewardStars: 15 },
  { id: "builder5",   icon: "🗼", name: "Architekt",         desc: "Platziere 5 Türme in einer Partie.",           rewardStars: 20 },
  { id: "fullHouse15",icon: "🏰", name: "Festungsbau",       desc: "Habe 15 Türme gleichzeitig auf dem Feld.",     rewardStars: 35 },
  { id: "hunter500",  icon: "🎯", name: "Bloon-Jäger",       desc: "Besiege 500 Bloons insgesamt.",                rewardStars: 25 },
  { id: "slayer2500", icon: "🔥", name: "Galaxie-Verteidiger",desc:"Besiege 2.500 Bloons insgesamt.",             rewardStars: 60 },
  { id: "moabKill",   icon: "💥", name: "Luftschiff-Knacker",desc: "Zerstöre einen M.O.A.B.-Boss.",                rewardStars: 30 },
  { id: "badKill",    icon: "👑", name: "B.A.D.-Bezwinger",  desc: "Besiege einen gefürchteten B.A.D.",             rewardStars: 100 },
  { id: "paragon6",   icon: "🌟", name: "Apex-Evolution",    desc: "Bringe einen Turm auf Stufe ★6.",              rewardStars: 40 },
  { id: "beeTycoon",  icon: "🐝", name: "Honig-Tycoon",      desc: "Sammle 50 Honig-Münzen im Spiel ein.",         rewardStars: 30 },
  { id: "combo50",    icon: "⚡", name: "Combo-Meister",     desc: "Erreiche eine 50× Pop-Combo.",                 rewardStars: 35 },
  { id: "flawless20", icon: "🛡️", name: "Unantastbar",       desc: "Schaffe Welle 20 ohne Kern-Schaden.",          rewardStars: 45 },
  { id: "hardcoreWin",icon: "💀", name: "Hardcore-Legende",  desc: "Gewinne Welle 100 im Hardcore-Modus.",         rewardStars: 180 }
];

window.SCRIPT_OK = "DATA_OK";
