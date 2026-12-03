# 🎨 Mondrian Blocks 3D

<div align="center">

![Mondrian Blocks 3D](screenshots/preview.jpg)

## 🌐 Play Online in Your Browser

You can play Mondrian Blocks directly in your browser without installing anything:  
👉 **[https://diptarkasamanta.github.io/Giiker-Super-Slide-3d/](https://diptarkasamanta.github.io/Giiker-Super-Slide-3d/)**

---

**An exquisite 3D spatial packing puzzle inspired by the geometric abstract art of Piet Mondrian and tactile award-winning brainteasers.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![Three.js](https://img.shields.io/badge/3D%20Engine-Three.js%20r128-black.svg?style=flat-square&logo=three.js)](https://threejs.org/)
[![Levels](https://img.shields.io/badge/Levels-128%20Challenges-10b981.svg?style=flat-square)](#-128-verified-challenge-levels)
[![Audio](https://img.shields.io/badge/Sound-Web%20Audio%20API-f59e0b.svg?style=flat-square)](#-procedural-ambient-jazz--tactile-sfx)
[![Platform](https://img.shields.io/badge/Platform-Web%20%7C%20Desktop%20%7C%20Mobile-8b5cf6.svg?style=flat-square)](#-running-the-game)

[**Play Now**](#-running-the-game) • [**Features**](#-features) • [**Controls**](#-controls--keyboard-shortcuts) • [**How to Play**](#-how-to-play) • [**Architecture**](#-project-structure)

</div>

---

## 🌟 Overview

**Mondrian Blocks 3D** brings the classic tactile wooden-and-plastic puzzle into a browser-based 3D experience. Combining Dutch De Stijl neoplasticism with modern WebGL physics-based rendering, players solve spatial packing challenges across 128 curated levels by arranging 8 colorful geometric tetromino/polyomino blocks around 3 fixed starter obstacles on an $8 \times 8$ grid.

Every block is rendered with organic beveled edges, tactile cylindrical pips, and glowing boundary frames. Symmetrical staging bays keep unused pieces orderly, while real-time bitmask backtracking solvers, generative jazz audio, and multiple studio lighting presets create a relaxing and intellectually stimulating puzzle environment.

---

## ✨ Features

### 🧊 1. Tactile 3D Physical Rendering (Three.js)
- **Physically Based Rendering (PBR)**: Realistic clearcoat lacquer, specular gloss, soft PCF shadows, and organic bevel extrusions.
- **Concentric Rounded Curves**: All piece boundary frames and corner accents trace the curved bevels without jagged edges or protruding spikes.
- **High-Contrast $8 \times 8$ Grid**: Playfield tiles with precision socket holes and glowing 3D white dividing beams.
- **Sleek Low-Profile Chassis**: Recessed staging bays with monotonic depth hierarchies to guarantee zero Z-fighting or shadow striping.
- **Orbital 3D & 2D Top-Down Camera**: Free-angle OrbitControls with smooth inertia damping, plus an instant one-click toggle to a flat 2D perspective.

### 🎨 2. Three Distinct Color Palettes
Easily switch color palettes at runtime (Navbar icon or press <kbd>M</kbd>):
- 🟥 **Classic Mondrian**: Authentic De Stijl primary colors—Mondrian Red, Cobalt Blue, Cadmium Yellow, Studio White, and Obsidian Black starters.
- 🌈 **Spectrum Arcade**: 11 high-contrast hues from the arcade edition (Crimson, Deep Cobalt, Electric Cyan, Sun Gold, Vivid Orange, Magenta, Lavender, Lime, Teal, Amber, White).
- ✨ **Vibrant Studio**: 11 designer colors:
  | Piece | Color Name | Hex Code |
  |---|---|---|
  | **3×4** | Cherry Red | `#FF3B5C` |
  | **3×3** | Electric Blue | `#2979FF` |
  | **2×2** | Tropical Emerald | `#00BFA6` |
  | **2×5** | Golden Yellow | `#FFD43B` |
  | **2×4** | Tangerine Orange | `#FF8A3D` |
  | **2×3** | Royal Purple | `#A855F7` |
  | **1×5** | Bubblegum Pink | `#FF78B7` |
  | **1×4** | Ice Sky Blue | `#70C1FF` |
  | **Starter 1×3** | Lime Green | `#8CCB45` |
  | **Starter 1×2** | Chocolate Brown | `#795548` |
  | **Starter 1×1** | Pearl Silver | `#E8E8E8` |

### 🏆 3. 128 Verified Challenge Levels
- **Classic 88 Editions**:
  - 🟢 **Beginner**: Cards 001 – 022
  - 🔵 **Advanced**: Cards 023 – 044
  - 🟣 **Master**: Cards 045 – 066
  - 🔴 **Grandmaster**: Cards 067 – 088
- **Bonus 40 Editions**:
  - 🟡 **Expert Bonus**: Cards 089 – 108
  - 🎨 **Piet's Gallery**: Cards 109 – 128
- **Visual Level Selector**: Card grid featuring live $8 \times 8$ SVG mini-maps showing starter positions, difficulty filters, and personal best completion times.

### 🤖 4. Real-Time Solver & Hint Engine
- **In-Browser Exact Cover Solver** (`solver.js`): Ultra-fast bitmask backtracking algorithm that checks board validity and solves the 64-cell grid in milliseconds.
- **Hint System**: Places the next logically optimal piece onto the board with golden sparkle feedback.
- **Auto-Solve Demonstration**: Smoothly animates all remaining pieces from their staging bays directly into their solved coordinates.
- **Placement Validation**: Informs you if current placements remain solvable or are creating an unsolvable dead-end.

### 🎵 5. Procedural Ambient Jazz & Tactile SFX
- **Zero Audio Files Needed**: Generative Web Audio synthesizer built right into JavaScript.
- **Piet Mondrian Jazz Chords**: Piet Mondrian was famously passionate about early American jazz and boogie-woogie. Features randomized warm Rhodes electric piano chords, walking bass, and arpeggios that play quietly in the background.
- **Tactile Sound Effects**: Marimba pick-up, snappy piece set, ratchet rotation, and victory fanfare.

### ⏱️ 6. Precision Timer & Persistence
- High-precision digital stopwatch (`MM:SS.ms`).
- Toggle timer visibility for stress-free zen play.
- Best times and completion status automatically persist to `localStorage`.

---

## 🎮 Controls & Keyboard Shortcuts

| Action | Laptop / Desktop | Mobile Device | Shortcut |
|---|---|---|:---:|
| **Pick up Piece** | Left Click on piece in bay or board | Tap on piece | — |
| **Move Piece** | Drag with mouse cursor | Drag with finger | — |
| **Rotate Piece** | Press <kbd>R</kbd> or Spacebar | Tap floating **Rotate** button | <kbd>R</kbd> / <kbd>Space</kbd> |
| **Flip Piece** | Press <kbd>F</kbd> | Tap **Flip** button | <kbd>F</kbd> |
| **Place on Board** | Drop over valid board position | Drop over valid board position | — |
| **Cancel / Return to Bay** | Click outside board or Double-Click | Tap outside or Double-Tap | <kbd>Esc</kbd> |
| **Orbit 3D Camera** | Left-Click & Drag on background | Touch & Drag on background | — |
| **Pan / Zoom** | Mouse Scroll Wheel / Right-Drag | Pinch to Zoom | — |
| **2D / 3D Mode** | Click **2D Top-Down** / **3D Angle** | Tap Mode button | — |
| **Cycle Color Theme** | Click Theme button in navbar | Tap Theme button in navbar | <kbd>M</kbd> |
| **Studio Lighting** | Click **Studio** in sidebar | Tap **Studio** button | <kbd>L</kbd> |
| **Get Hint** | Click **Hint** | Tap **Hint** | <kbd>H</kbd> |
| **Auto Solve** | Click **Auto Solve** | Tap **Auto Solve** | <kbd>S</kbd> |
| **Validate Board** | Click **Validate** | Tap **Validate** | <kbd>V</kbd> |
| **Clear Board** | Click **Clear** | Tap **Clear** | <kbd>C</kbd> |
| **Reset Level** | Click **Reset** | Tap **Reset** | — |
| **Next / Prev Level** | Click **Play Next** or Arrow buttons | Tap Arrow buttons | <kbd>N</kbd> / <kbd>P</kbd> |
| **Toggle Timer** | Click Timer in header | Tap Timer | <kbd>T</kbd> |

---

## 🧩 How to Play

1. **Starter Setup**: At the start of each level, 3 starter blocks ($1\times1$, $1\times2$, and $1\times3$) are locked in place on the $8 \times 8$ board.
2. **Pack the Grid**: Take the 8 colored movable blocks from the left and right staging bays:
   - $1 \times 4$, $1 \times 5$, $2 \times 2$, $2 \times 3$, $2 \times 4$, $2 \times 5$, $3 \times 3$, and $3 \times 4$.
3. **No Overlaps**: All 8 pieces must fit into the remaining 58 grid squares without overlapping each other or extending past the border walls.
4. **Victory**: When all 64 squares are filled, confetti erupts, your time is recorded, and the next challenge unlocks!

---

## 🚀 Running the Game

### Option 1: One-Click Launch (Windows)
Double-click `play.bat` (or `start.bat`) in the project root. It will automatically detect Python or Node.js, spin up a local server, and open the game in your default browser.

### Option 2: Local Web Server
Clone the repository and launch any local HTTP server:

```bash
# Clone the repository
git clone https://github.com/DiptarkaSamanta/Mondrian-Blocks.git
cd Mondrian-Blocks

# Run with Python
python -m http.server 8000

# Or run with Node.js
npx serve .
```

Then visit [http://localhost:8000](http://localhost:8000) in your browser.

### Option 3: Direct Browser Launch
Open `index.html` directly in any modern WebGL-supported browser (Chrome, Edge, Firefox, Safari, Brave).

---

## 📁 Project Structure

```text
Mondrian-Blocks/
├── index.html              # Main HTML5 application shell & responsive UI
├── style.css               # Neo-brutalist & glassmorphism dark-mode UI styles
├── app.js                  # Application state, level loader, event coordinator
├── game3d.js               # Three.js 3D WebGL engine, tactile mesh generators, lighting
├── solver.js               # Bitmask exact cover backtracking algorithm
├── audio.js                # Web Audio API procedural jazz chords & sound effects
├── levels.js               # 128 verified level definitions with starter & solution coords
├── levels.json             # Raw JSON level dataset
├── generate_levels.py      # Python level verification & dataset generation script
├── three.min.js            # Three.js 3D library (r128)
├── OrbitControls.js        # Three.js camera orbital controller
├── confetti.browser.min.js # Canvas confetti particle celebration effect
├── play.bat                # Windows one-click local server & launch script
├── start.bat               # Windows quick-start batch shortcut
├── screenshots/
│   └── preview.jpg         # High-resolution gameplay preview image
└── README.md               # Documentation & game guide
```

---

## 🛠️ Technology Stack

- **3D Graphics**: [Three.js](https://threejs.org/) (r128) with custom procedural geometries (`ExtrudeGeometry`, `Shape`, `TorusGeometry`, `CylinderGeometry`) and PBR materials (`MeshPhysicalMaterial`, `MeshStandardMaterial`).
- **Logic & Solver**: Vanilla JavaScript (ES6+), Bitwise integer masks, Backtracking Exact Cover.
- **Audio Synthesis**: Native HTML5 Web Audio API (oscillators, biquad filters, gain nodes).
- **UI & Animation**: Modern CSS Flexbox & CSS Grid, Glassmorphism, Canvas Confetti.

---

## 📜 License & Acknowledgments

- **License**: Released under the [MIT License](LICENSE).
- **Inspiration**: Inspired by Piet Mondrian's timeless neoplastic art and the physical *Mondrian Blocks* spatial reasoning game.
- **Author**: [Diptarka Samanta](https://github.com/DiptarkaSamanta)

---

<div align="center">
  <sub>Built with ❤️ and geometric harmony.</sub>
</div>
