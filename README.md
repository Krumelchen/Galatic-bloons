# 🌐 Galactic Bloons – Ultra Tower Defense

**BTD6-inspiriertes Tower Defense** – spielbar im Browser (Desktop, Mobile & `file://`)!

## 🎮 Features

- **100+ Wellen & Endlos-Modus** mit 18 Gegnertypen (Red → B.A.D.) inkl. Bloon-Dex
- **10 Tier-Charakter-Türme** (🐵🐶🐱🐰🦊🐉🦉🐼🐝🦄) mit **★1–★6 Evolution**, **verzweigten Pfaden (Pfad A / Pfad B ab ★3)**, **Synergie-Auren**, Pop-Zähler & Ziel-Modi
- **4 aktive Abilities** mit Hotkeys (`Q` Zeitfrost, `W` Abwurf, `E` Overdrive, `R` Meteor-Einschlag)
- **6 animierte Welten** (🌿 Sonnen-Wiesen, 🏜️ Canyon-Dünen, ❄️ Gletscher-Pass, 🚀 Nebel-Station, 🌋 Magma-Krater, 🌌 Neon-Zitadelle) mit eigenen Wetter-Effekten & Schwierigkeits-Medaillen
- **2-Tab Shop**: Feld-Shop (Reparatur, Energieschild, Radar-Drohne, Goldrausch) & Galaxie-Labor (8 permanente Meta-Upgrades für ⭐ Galaxie-Sterne)
- **12 Erfolge**, Pop-Combos, Boss-HP-Balken, einsammelbare Honig-Münzen, Auto-Save, Web-Audio SFX & Synth-Musik
- **BTD6-inspiriertes Desktop- & Mobile-Layout** (Hoch- und Querformat mit Safe-Area-Support)

## 📁 Dateien
- `web/index.html` – Einstiegspunkt & HUD/Modals
- `web/style.css` – Dynamisches Biom- & BTD6-inspiriertes UI-Design
- `web/data.js` – Türme, Evolutions-Pfade, Gegner, 100+ Wellen, 6 Karten, Shop & Erfolge
- `web/audio.js` – Prozedurale Web-Audio-SFX & Synth-Musik
- `web/renderer.js` – 2.5D Canvas-Engine, Map-Cache, Wetter & Turm-Thumbnails
- `web/game.js` – Simulation, Synergien, Drag & Click Placement, Auto-Save & Steuerung
- `deploy.ps1` – Auto-Deploy Skript

## 🎯 Lokal starten

1. Terminal im Repository-Root öffnen.
2. Lokalen Server starten:
   - `python -m http.server 8080`
3. Im Browser `http://localhost:8080/web/` öffnen (oder direkt `web/index.html` doppelklicken).
