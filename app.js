/**
 * Mondrian Blocks 3D - Application Controller
 * Manages game state, levels, solutions, interactive piece tray, and UI events.
 */

class MondrianApp {
  constructor() {
    this.levels = window.MONDRIAN_LEVELS || [];
    this.currentLevelIdx = 0;
    this.grid = Array.from({ length: 8 }, () => Array(8).fill(null));

    // Stats & Timer
    this.timerInterval = null;
    this.timerStartTime = 0;
    this.timerElapsed = 0;
    this.isTimerRunning = false;
    this.isTimerVisible = true;
    this.hintsUsed = 0;

    // Progress persistence
    this.storageKey = 'mondrian_blocks_progress_v2';
    this.progress = this.loadProgress();

    // 3D Game Engine
    this.game3d = null;
    this.solutionTimeouts = [];

    // Theme: 'classic' (Mondrian primary palette) or 'spectrum' (11 user-specified colors)
    this.currentTheme = localStorage.getItem('mondrian_color_theme') || 'spectrum';

    // 8 Movable Colored Pieces Specifications (from 11 User-Specified Colors)
    this.coloredPieceSpecs = [
      { id: 'red_3x4',    label: 'A', w: 3, h: 4, color: '#FF3B5C', title: 'Cherry Red 3×4' },
      { id: 'blue_3x3',   label: 'B', w: 3, h: 3, color: '#2979FF', title: 'Electric Blue 3×3' },
      { id: 'blue_2x2',   label: 'C', w: 2, h: 2, color: '#00BFA6', title: 'Tropical Emerald 2×2' },
      { id: 'yellow_2x5', label: 'D', w: 2, h: 5, color: '#FFD43B', title: 'Golden Yellow 2×5' },
      { id: 'yellow_2x4', label: 'E', w: 2, h: 4, color: '#FF8A3D', title: 'Tangerine Orange 2×4' },
      { id: 'yellow_2x3', label: 'F', w: 2, h: 3, color: '#A855F7', title: 'Royal Purple 2×3' },
      { id: 'white_1x5',  label: 'G', w: 1, h: 5, color: '#FF78B7', title: 'Bubblegum Pink 1×5' },
      { id: 'white_1x4',  label: 'H', w: 1, h: 4, color: '#70C1FF', title: 'Ice Sky Blue 1×4' }
    ];

    this.updateSpecsFromPalette(this.currentTheme);
    this.init();
  }

  updateSpecsFromPalette(themeKey) {
    if (!window.Mondrian3D || !window.Mondrian3D.PALETTES) return;
    const pal = window.Mondrian3D.PALETTES[themeKey];
    if (!pal) return;

    this.coloredPieceSpecs.forEach(spec => {
      const ps = pal.pieces[spec.id];
      if (ps) {
        spec.color = ps.color;
        spec.title = ps.title;
      }
    });
  }

  init() {
    this.init3D();
    this.initPieces();
    this.renderPieceTrayCards();
    this.initUI();
    this.setupKeyboard();
    this.updateThemeButtonUI();

    // Load saved or first level
    const savedLevel = parseInt(localStorage.getItem('mondrian_last_level') || '1', 10);
    const validIdx = (savedLevel >= 1 && savedLevel <= this.levels.length) ? savedLevel - 1 : 0;
    this.loadLevel(validIdx);
  }

  setTheme(themeKey) {
    if (!window.Mondrian3D || !window.Mondrian3D.PALETTES || !window.Mondrian3D.PALETTES[themeKey]) return;
    this.currentTheme = themeKey;
    localStorage.setItem('mondrian_color_theme', themeKey);
    this.updateSpecsFromPalette(themeKey);
    if (this.game3d) {
      this.game3d.setPalette(themeKey);
    }
    this.renderPieceTrayCards();
    this.updatePieceTrayStatus();
    this.updateThemeButtonUI();

    const palName = window.Mondrian3D.PALETTES[themeKey].name;
    this.showToast(`Theme: ${palName}`);
    window.mondrianAudio.playClick();
  }

  toggleTheme() {
    const order = ['classic', 'spectrum', 'vibrant'];
    let idx = order.indexOf(this.currentTheme);
    if (idx === -1) idx = 0;
    const next = order[(idx + 1) % order.length];
    this.setTheme(next);
  }

  updateThemeButtonUI() {
    const pal = (window.Mondrian3D && window.Mondrian3D.PALETTES) ? window.Mondrian3D.PALETTES[this.currentTheme] : null;
    const label = pal ? pal.name : this.currentTheme;
    const tag = pal ? pal.label : this.currentTheme;

    const navBtn = document.getElementById('btn-nav-theme');
    if (navBtn) {
      navBtn.innerHTML = `<span>🎨 <strong>${tag}</strong></span>`;
      navBtn.title = `Color Palette: ${label} (Click or Press 'M' to cycle between Classic, Spectrum, and Vibrant)`;
    }

    const sideText = document.getElementById('side-theme-name');
    if (sideText) {
      sideText.textContent = tag;
    }
  }

  init3D() {
    this.game3d = new Mondrian3D('canvas-container', {
      onPiecePlaced: (piece, r, c) => this.handlePiecePlaced(piece, r, c),
      onPiecePicked: piece => this.handlePiecePicked(piece),
      onPieceRotated: piece => this.handlePieceRotated(piece),
      onSelectionChanged: piece => this.updateTrayCardSelection(piece)
    });
  }

  initPieces() {
    this.coloredPieceSpecs.forEach(spec => {
      this.game3d.createPiece(spec);
    });
  }

  // --- Render Interactive Bottom Piece Tray (Matches Kanoodle 3D) ---
  renderPieceTrayCards() {
    const container = document.getElementById('pieces-cards-container');
    if (!container) return;
    container.innerHTML = '';

    this.coloredPieceSpecs.forEach(spec => {
      const card = document.createElement('div');
      card.className = 'piece-card';
      card.id = `card-${spec.id}`;

      // Generate segmented SVG miniature preview of the piece
      const cellSize = 7;
      const gap = 1.5;
      let rects = '';
      for (let r = 0; r < spec.h; r++) {
        for (let c = 0; c < spec.w; c++) {
          const x = c * (cellSize + gap) + 1;
          const y = r * (cellSize + gap) + 1;
          rects += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="1.5" fill="${spec.color}" stroke="rgba(255,255,255,0.4)" stroke-width="0.8"/>`;
        }
      }
      const svgW = spec.w * (cellSize + gap) + 2;
      const svgH = spec.h * (cellSize + gap) + 2;
      const svg = `<svg class="shape-svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">${rects}</svg>`;

      card.innerHTML = `
        <div class="piece-card-badge">
          <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${spec.color};"></span>
          <span>${spec.label}</span>
        </div>
        <div class="piece-card-shape-preview">${svg}</div>
        <div class="piece-card-dim">${spec.w}×${spec.h}</div>
        <div class="piece-card-status" id="status-${spec.id}">Ready</div>
      `;

      card.addEventListener('click', () => {
        window.mondrianAudio.playClick();
        const piece = this.game3d.pieces.get(spec.id);
        if (!piece) return;

        if (this.game3d.activePiece === piece) {
          this.game3d.rotateActivePiece();
        } else {
          if (piece.isOnBoard) {
            this.removePieceFromBoard(piece);
          }
          this.game3d.pickUpPiece(piece);
        }
      });

      container.appendChild(card);
    });
  }

  updateTrayCardSelection(activePiece) {
    document.querySelectorAll('.piece-card').forEach(card => card.classList.remove('active-selected'));
    if (activePiece) {
      const activeCard = document.getElementById(`card-${activePiece.id}`);
      if (activeCard) activeCard.classList.add('active-selected');
    }
  }

  updatePieceTrayStatus() {
    let placedCount = 0;
    this.game3d.pieces.forEach(piece => {
      const card = document.getElementById(`card-${piece.id}`);
      const statusEl = document.getElementById(`status-${piece.id}`);
      if (card && statusEl) {
        if (piece.isOnBoard) {
          placedCount++;
          card.classList.add('placed');
          statusEl.textContent = 'Placed ✓';
        } else {
          card.classList.remove('placed');
          statusEl.textContent = 'Ready';
        }
      }
    });

    const countEl = document.getElementById('pieces-placed-count');
    if (countEl) countEl.textContent = `${placedCount}/8`;
  }

  // --- Level Management ---
  loadLevel(levelIndex) {
    if (levelIndex < 0 || levelIndex >= this.levels.length) return;
    this.currentLevelIdx = levelIndex;
    localStorage.setItem('mondrian_last_level', (levelIndex + 1).toString());

    // Abort any ongoing auto-solve animations
    if (this.solutionTimeouts) {
      this.solutionTimeouts.forEach(t => clearTimeout(t));
      this.solutionTimeouts = [];
    }

    const level = this.levels[levelIndex];
    this.hintsUsed = 0;
    document.getElementById('hints-count').textContent = '0';

    // Reset grid
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        this.grid[r][c] = null;
      }
    }

    // Return all colored pieces to staging bays neatly in upright slots (Zero overlap guaranteed!)
    this.game3d.resetAllPiecesToTray();

    // Setup 3 Black Starter Blocks
    level.starters.forEach(s => {
      for (let dr = 0; dr < s.h; dr++) {
        for (let dc = 0; dc < s.w; dc++) {
          this.grid[s.r + dr][s.c + dc] = s.id;
        }
      }
    });
    this.game3d.setupStarters(level.starters);

    // Reset timer & update UI
    this.resetTimer();
    this.updateHeaderUI();
    this.updatePieceTrayStatus();

    this.showToast(`Level ${level.id}: ${level.difficulty} #${level.card} Loaded`);
  }

  updateHeaderUI() {
    const level = this.levels[this.currentLevelIdx];
    if (!level) return;

    document.getElementById('level-display-name').textContent = `Card #${level.card} (Level ${level.id})`;

    const tagEl = document.getElementById('level-diff-tag');
    tagEl.textContent = level.difficulty;
    tagEl.className = `level-diff-badge diff-${level.difficulty}`;

    document.getElementById('btn-nav-prev').disabled = this.currentLevelIdx === 0;
    document.getElementById('btn-nav-next').disabled = this.currentLevelIdx === this.levels.length - 1;
  }

  // --- Grid Placement & Collision Handling ---
  checkPlacementValid(piece, r, c) {
    if (r < 0 || c < 0 || r + piece.h > 8 || c + piece.w > 8) {
      return false;
    }
    for (let dr = 0; dr < piece.h; dr++) {
      for (let dc = 0; dc < piece.w; dc++) {
        const occ = this.grid[r + dr][c + dc];
        if (occ !== null && occ !== piece.id) {
          return false;
        }
      }
    }
    return true;
  }

  handlePiecePicked(piece) {
    if (!this.isTimerRunning) {
      this.startTimer();
    }
    window.mondrianAudio.playPickup();
    if (piece.isOnBoard) {
      this.removePieceFromBoard(piece);
    }
    this.updatePieceTrayStatus();
  }

  handlePiecePlaced(piece, r, c) {
    const isValid = this.checkPlacementValid(piece, r, c);
    if (isValid) {
      this.commitPieceMove(piece, r, c);
      window.mondrianAudio.playSnap();
      this.updatePieceTrayStatus();
      this.checkCompletion();
      return true;
    } else {
      window.mondrianAudio.playInvalid();
      this.updatePieceTrayStatus();
      return false;
    }
  }

  handlePieceRotated(piece) {
    window.mondrianAudio.playRotate();
  }

  commitPieceMove(piece, r, c) {
    this.removePieceFromBoard(piece);

    piece.r = r;
    piece.c = c;
    piece.isOnBoard = true;
    for (let dr = 0; dr < piece.h; dr++) {
      for (let dc = 0; dc < piece.w; dc++) {
        this.grid[r + dr][c + dc] = piece.id;
      }
    }
  }

  removePieceFromBoard(piece) {
    if (piece.r >= 0 && piece.c >= 0) {
      for (let dr = 0; dr < piece.h; dr++) {
        for (let dc = 0; dc < piece.w; dc++) {
          if (this.grid[piece.r + dr] && this.grid[piece.r + dr][piece.c + dc] === piece.id) {
            this.grid[piece.r + dr][piece.c + dc] = null;
          }
        }
      }
    }
    piece.isOnBoard = false;
  }

  checkCompletion() {
    let isFull = true;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (this.grid[r][c] === null) {
          isFull = false;
          break;
        }
      }
      if (!isFull) break;
    }

    if (isFull) {
      this.handleVictory();
    }
  }

  handleVictory() {
    this.stopTimer();
    window.mondrianAudio.playVictory();
    this.game3d.launchConfetti();

    const level = this.levels[this.currentLevelIdx];
    const record = this.progress[level.id] || {};
    const bestTime = (!record.bestTime || this.timerElapsed < record.bestTime)
      ? this.timerElapsed
      : record.bestTime;

    this.progress[level.id] = { completed: true, bestTime };
    this.saveProgress();

    setTimeout(() => {
      document.getElementById('victory-time-val').textContent = this.formatTime(this.timerElapsed);
      document.getElementById('victory-best-val').textContent = this.formatTime(bestTime);
      document.getElementById('victory-modal').classList.add('active');
    }, 600);
  }

  // --- Solution, Hint & Validation System ---
  giveHint() {
    const level = this.levels[this.currentLevelIdx];
    if (!level || !level.solution) return;

    this.hintsUsed++;
    document.getElementById('hints-count').textContent = this.hintsUsed.toString();
    window.mondrianAudio.playHint();

    let target = null;
    for (const solPiece of level.solution) {
      const piece = this.game3d.pieces.get(solPiece.id);
      if (piece) {
        if (!piece.isOnBoard || piece.r !== solPiece.r || piece.c !== solPiece.c || piece.w !== solPiece.w || piece.h !== solPiece.h) {
          target = { piece, sol: solPiece };
          break;
        }
      }
    }

    if (!target) {
      this.showToast("All pieces in position!");
      return;
    }

    const { piece, sol } = target;

    // Adjust orientation if needed
    if (piece.w !== sol.w || piece.h !== sol.h) {
      piece.w = sol.w;
      piece.h = sol.h;
      this.game3d.disposeHierarchy(piece.mesh);
      this.game3d.piecesGroup.remove(piece.mesh);
      piece.mesh = this.game3d.createTactilePieceMesh(piece.w, piece.h, piece.color, false);
      piece.mesh.userData = { piece };
      this.game3d.piecesGroup.add(piece.mesh);
    }

    piece.mesh.visible = true;
    this.commitPieceMove(piece, sol.r, sol.c);
    const targetWorld = this.game3d.gridToWorld(sol.r, sol.c, piece.w, piece.h);
    this.game3d.tweenTo(piece.mesh.position, { x: targetWorld.x, y: this.game3d.pieceHeight / 2, z: targetWorld.z }, 350);
    this.game3d.tweenTo(piece.mesh.rotation, { x: 0, y: 0, z: 0 }, 250);

    this.updatePieceTrayStatus();
    this.showToast(`Hint: Placed ${piece.title}`);
    this.checkCompletion();
  }

  showFullSolution() {
    const level = this.levels[this.currentLevelIdx];
    if (!level || !level.solution) return;

    if (this.solutionTimeouts) {
      this.solutionTimeouts.forEach(t => clearTimeout(t));
    }
    this.solutionTimeouts = [];

    window.mondrianAudio.playHint();
    this.hintsUsed += 99;
    document.getElementById('hints-count').textContent = 'Solved';

    level.solution.forEach((sol, idx) => {
      const t = setTimeout(() => {
        const piece = this.game3d.pieces.get(sol.id);
        if (!piece) return;

        if (piece.w !== sol.w || piece.h !== sol.h) {
          piece.w = sol.w;
          piece.h = sol.h;
          this.game3d.disposeHierarchy(piece.mesh);
          this.game3d.piecesGroup.remove(piece.mesh);
          piece.mesh = this.game3d.createTactilePieceMesh(piece.w, piece.h, piece.color, false);
          piece.mesh.userData = { piece };
          this.game3d.piecesGroup.add(piece.mesh);
        }

        piece.mesh.visible = true;
        this.commitPieceMove(piece, sol.r, sol.c);
        const targetWorld = this.game3d.gridToWorld(sol.r, sol.c, piece.w, piece.h);
        this.game3d.tweenTo(piece.mesh.position, { x: targetWorld.x, y: this.game3d.pieceHeight / 2, z: targetWorld.z }, 280);
        this.game3d.tweenTo(piece.mesh.rotation, { x: 0, y: 0, z: 0 }, 200);
        window.mondrianAudio.playSnap();

        if (idx === level.solution.length - 1) {
          this.updatePieceTrayStatus();
          this.checkCompletion();
        }
      }, idx * 160);
      this.solutionTimeouts.push(t);
    });

    this.showToast("Demonstrating Solution");
  }

  validatePlacement() {
    const level = this.levels[this.currentLevelIdx];
    if (!level) return;

    window.mondrianAudio.playClick();
    const placed = [];
    this.game3d.pieces.forEach(p => {
      if (p.isOnBoard) {
        placed.push({ id: p.id, r: p.r, c: p.c, w: p.w, h: p.h });
      }
    });

    const isSolvable = window.MondrianSolver.solve(level.starters, placed) !== null;
    if (isSolvable) {
      this.showToast("✓ Looking good! This configuration is solvable.");
    } else {
      this.showToast("⚠ Current placement is blocking the solution. Try removing some pieces.");
    }
  }

  clearBoard() {
    window.mondrianAudio.playClick();
    if (this.solutionTimeouts) {
      this.solutionTimeouts.forEach(t => clearTimeout(t));
      this.solutionTimeouts = [];
    }
    // Clear non-starter cells in grid
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const id = this.grid[r][c];
        if (id && !id.startsWith('black_')) {
          this.grid[r][c] = null;
        }
      }
    }
    // Reset all 8 pieces neatly back to staging bay slots upright
    this.game3d.resetAllPiecesToTray();
    this.resetTimer();
    this.updatePieceTrayStatus();
    this.showToast("Board Cleared to Staging Bays");
  }

  // --- Timer Operations ---
  startTimer() {
    if (this.isTimerRunning) return;
    this.isTimerRunning = true;
    this.timerStartTime = performance.now() - this.timerElapsed;
    this.timerInterval = setInterval(() => {
      this.timerElapsed = performance.now() - this.timerStartTime;
      this.updateTimerDisplay();
    }, 50);
  }

  stopTimer() {
    if (!this.isTimerRunning) return;
    this.isTimerRunning = false;
    clearInterval(this.timerInterval);
    this.timerInterval = null;
  }

  resetTimer() {
    this.stopTimer();
    this.timerElapsed = 0;
    this.updateTimerDisplay();
  }

  toggleTimerVisibility() {
    this.isTimerVisible = !this.isTimerVisible;
    const pill = document.getElementById('timer-pill');
    pill.style.opacity = this.isTimerVisible ? '1' : '0.2';
    this.showToast(this.isTimerVisible ? "Timer Visible" : "Timer Hidden");
  }

  formatTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}.${tenths}`;
  }

  updateTimerDisplay() {
    const el = document.getElementById('timer-display-text');
    if (el) el.textContent = this.formatTime(this.timerElapsed);
  }

  // --- UI & Event Listeners ---
  initUI() {
    // Top Bar Level Nav
    document.getElementById('btn-nav-prev').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      if (this.currentLevelIdx > 0) this.loadLevel(this.currentLevelIdx - 1);
    });

    document.getElementById('btn-nav-next').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      if (this.currentLevelIdx < this.levels.length - 1) this.loadLevel(this.currentLevelIdx + 1);
    });

    document.getElementById('btn-open-levels').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      this.openLevelModal();
    });

    document.getElementById('btn-see-solution').addEventListener('click', () => this.showFullSolution());

    // 2D/3D Mode buttons
    const btn3D = document.getElementById('btn-mode-3d');
    const btn2D = document.getElementById('btn-mode-2d');
    btn3D.addEventListener('click', () => {
      window.mondrianAudio.playClick();
      btn3D.classList.add('active');
      btn2D.classList.remove('active');
      if (this.game3d.isTopDown) this.game3d.toggleCameraView();
    });
    btn2D.addEventListener('click', () => {
      window.mondrianAudio.playClick();
      btn2D.classList.add('active');
      btn3D.classList.remove('active');
      if (!this.game3d.isTopDown) this.game3d.toggleCameraView();
    });

    // Timer toggle
    document.getElementById('timer-pill').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      this.toggleTimerVisibility();
    });

    // Color Palette / Theme Toggles (Navbar & Left Sidebar)
    const navThemeBtn = document.getElementById('btn-nav-theme');
    if (navThemeBtn) {
      navThemeBtn.addEventListener('click', () => this.toggleTheme());
    }

    const sidePaletteBtn = document.getElementById('btn-side-palette');
    if (sidePaletteBtn) {
      sidePaletteBtn.addEventListener('click', () => this.toggleTheme());
    }

    // Left Sidebar Actions (Matching Kanoodle 3D)
    document.getElementById('btn-side-rotate').addEventListener('click', () => {
      if (this.game3d.activePiece) {
        this.game3d.rotateActivePiece();
      } else {
        this.showToast("Click a piece in tray or board to rotate");
      }
    });

    document.getElementById('btn-side-flip').addEventListener('click', () => {
      if (this.game3d.activePiece) {
        this.game3d.rotateActivePiece();
      } else {
        this.showToast("Click a piece in tray or board to rotate");
      }
    });

    document.getElementById('btn-side-studio').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      const studioName = this.game3d.cycleStudioLighting();
      this.showToast(`Studio Theme: ${studioName}`);
    });

    document.getElementById('btn-side-hint').addEventListener('click', () => this.giveHint());
    document.getElementById('btn-side-auto-solve').addEventListener('click', () => this.showFullSolution());
    document.getElementById('btn-side-validate').addEventListener('click', () => this.validatePlacement());
    document.getElementById('btn-side-clear').addEventListener('click', () => this.clearBoard());
    document.getElementById('btn-side-reset').addEventListener('click', () => this.loadLevel(this.currentLevelIdx));

    document.getElementById('btn-side-next').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      if (this.currentLevelIdx < this.levels.length - 1) {
        this.loadLevel(this.currentLevelIdx + 1);
      }
    });

    document.getElementById('btn-side-random').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      const randIdx = Math.floor(Math.random() * this.levels.length);
      this.loadLevel(randIdx);
    });

    document.getElementById('btn-side-sound').addEventListener('click', () => {
      const isMusic = window.mondrianAudio.toggleMusic();
      this.showToast(isMusic ? "Music On (Piet Mondrian Jazz)" : "Music Muted");
    });

    document.getElementById('btn-side-help').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      document.getElementById('help-modal').classList.add('active');
    });

    // Right Tools Rail
    document.getElementById('btn-tool-view').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      const isTop = this.game3d.toggleCameraView();
      btn2D.classList.toggle('active', isTop);
      btn3D.classList.toggle('active', !isTop);
    });

    document.getElementById('btn-tool-reset-cam').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      this.game3d.resetCamera();
      btn3D.classList.add('active');
      btn2D.classList.remove('active');
    });

    document.getElementById('btn-tool-timer').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      this.toggleTimerVisibility();
    });

    document.getElementById('btn-tool-levels').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      this.openLevelModal();
    });

    const toggleTrayBtn = document.getElementById('btn-toggle-tray');
    if (toggleTrayBtn) {
      toggleTrayBtn.addEventListener('click', () => {
        window.mondrianAudio.playClick();
        const trayEl = document.getElementById('bottom-piece-tray');
        if (trayEl) trayEl.classList.toggle('collapsed');
      });
    }

    // Modal Close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', () => {
        window.mondrianAudio.playClick();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
      });
    });

    document.getElementById('btn-victory-next').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      document.getElementById('victory-modal').classList.remove('active');
      if (this.currentLevelIdx < this.levels.length - 1) {
        this.loadLevel(this.currentLevelIdx + 1);
      }
    });

    document.getElementById('btn-victory-replay').addEventListener('click', () => {
      window.mondrianAudio.playClick();
      document.getElementById('victory-modal').classList.remove('active');
      this.clearBoard();
    });

    // Level selector tabs
    document.querySelectorAll('.tab-btn').forEach(tab => {
      tab.addEventListener('click', () => {
        window.mondrianAudio.playClick();
        document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.renderLevelsGrid(tab.dataset.filter);
      });
    });
  }

  // --- Keyboard Shortcuts ---
  setupKeyboard() {
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;

      switch (e.key.toLowerCase()) {
        case 'r':
        case 'f':
          if (this.game3d.activePiece) {
            this.game3d.rotateActivePiece();
          }
          break;
        case 'h':
          this.giveHint();
          break;
        case 's':
          this.showFullSolution();
          break;
        case 'v':
          this.validatePlacement();
          break;
        case 'c':
          this.clearBoard();
          break;
        case 't':
          this.toggleTimerVisibility();
          break;
        case 'm':
          this.toggleTheme();
          break;
        case 'n':
          document.getElementById('btn-nav-next').click();
          break;
        case 'p':
          document.getElementById('btn-nav-prev').click();
          break;
        case 'escape':
          document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
          if (this.game3d.activePiece) {
            this.game3d.returnPieceToTray(this.game3d.activePiece);
          }
          break;
      }
    });
  }

  // --- Level Modal Grid ---
  openLevelModal() {
    this.renderLevelsGrid('all');
    document.getElementById('levels-modal').classList.add('active');
  }

  generateMiniLevelPreviewSVG(starters) {
    const size = 58;
    const pad = 3;
    const cellSize = 6.5;
    let starterRects = '';

    const pal = (window.Mondrian3D && window.Mondrian3D.PALETTES) ? window.Mondrian3D.PALETTES[this.currentTheme] : null;

    if (starters && Array.isArray(starters)) {
      starters.forEach(s => {
        const x = pad + s.c * cellSize;
        const y = pad + s.r * cellSize;
        const w = s.w * cellSize;
        const h = s.h * cellSize;

        let fill = '#181a24';
        let stroke = '#f59e0b';
        let dot = '#f59e0b';
        if (pal && pal.starters && pal.starters[s.id]) {
          fill = pal.starters[s.id].color;
          if (fill === '#FFFFFF' || fill === '#E8E8E8') {
            stroke = '#0f172a';
            dot = '#0f172a';
          }
        }

        starterRects += `<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
        for (let r = 0; r < s.h; r++) {
          for (let c = 0; c < s.w; c++) {
            const dotX = x + (c + 0.5) * cellSize;
            const dotY = y + (r + 0.5) * cellSize;
            starterRects += `<circle cx="${dotX}" cy="${dotY}" r="1.1" fill="${dot}"/>`;
          }
        }
      });
    }

    // 7 vertical and 7 horizontal grid lines
    let gridLines = '';
    for (let i = 1; i < 8; i++) {
      const pos = pad + i * cellSize;
      gridLines += `<line x1="${pos}" y1="${pad}" x2="${pos}" y2="${pad + 52}" stroke="rgba(255,255,255,0.14)" stroke-width="0.6"/>`;
      gridLines += `<line x1="${pad}" y1="${pos}" x2="${pad + 52}" y2="${pos}" stroke="rgba(255,255,255,0.14)" stroke-width="0.6"/>`;
    }

    return `
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" class="level-mini-block" style="display:block; margin:4px auto; filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5));">
        <rect x="0" y="0" width="${size}" height="${size}" rx="4" fill="#0d111a" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
        ${gridLines}
        ${starterRects}
      </svg>
    `;
  }

  renderLevelsGrid(filter) {
    const container = document.getElementById('levels-grid-container');
    container.innerHTML = '';

    const filtered = this.levels.filter(l => {
      if (filter === 'all') return true;
      if (filter === 'classic') return l.edition === 'Classic 88';
      if (filter === 'bonus') return l.edition !== 'Classic 88';
      return l.difficulty.toLowerCase() === filter.toLowerCase();
    });

    filtered.forEach(level => {
      const btn = document.createElement('div');
      btn.className = 'level-card-btn';
      if (level.id === this.currentLevelIdx + 1) btn.classList.add('current');

      const isCompleted = this.progress[level.id] && this.progress[level.id].completed;
      if (isCompleted) btn.classList.add('completed');

      const bestTimeStr = isCompleted && this.progress[level.id].bestTime
        ? this.formatTime(this.progress[level.id].bestTime)
        : '';

      btn.innerHTML = `
        ${isCompleted ? '<span style="position:absolute; top:4px; right:6px; color:#10b981; font-weight:800; font-size:1rem;">✓</span>' : ''}
        <div class="level-card-number">#${level.id}</div>
        ${this.generateMiniLevelPreviewSVG(level.starters)}
        <div class="level-card-tag diff-${level.difficulty}">${level.difficulty}</div>
        ${bestTimeStr ? `<div class="level-card-best">${bestTimeStr}</div>` : ''}
      `;

      btn.addEventListener('click', () => {
        window.mondrianAudio.playClick();
        document.getElementById('levels-modal').classList.remove('active');
        this.loadLevel(level.id - 1);
      });

      container.appendChild(btn);
    });
  }

  showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2200);
  }

  loadProgress() {
    try {
      const d = localStorage.getItem(this.storageKey);
      return d ? JSON.parse(d) : {};
    } catch (e) {
      return {};
    }
  }

  saveProgress() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.progress));
    } catch (e) {}
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.mondrianApp = new MondrianApp();
});
