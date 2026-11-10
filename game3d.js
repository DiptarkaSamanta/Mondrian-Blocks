/**
 * Mondrian Blocks 3D - High-End Tactile Console & PBR Graphics Engine
 * Features:
 * - 8 Fully Visible, Glossy, Colorful 3D Pieces with Tactile Relief (Torus rings, grip ridges, pearl domes)
 * - 3 Glossy Obsidian Black Starter Blocks with Polished Gold Metallic Studs & Inlays
 * - Built-in Flanking 3D Staging Bays holding all unplaced pieces in 100% full view
 * - Handheld Console Chassis with recessed 8x8 playfield tray, raised beveled frame, and 64 grid sockets
 * - Animated digital LED screen marquee with live dot-matrix mini-map
 * - Smooth 3D OrbitControls with responsive framing and camera presets
 */

class Mondrian3D {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.onPiecePlaced = options.onPiecePlaced || (() => {});
    this.onPiecePicked = options.onPiecePicked || (() => {});
    this.onPieceRotated = options.onPieceRotated || (() => {});
    this.onSelectionChanged = options.onSelectionChanged || (() => {});

    this.GRID_SIZE = 8;
    this.CELL_SIZE = 1.0;
    this.BOARD_OFFSET_X = -(this.GRID_SIZE * this.CELL_SIZE) / 2; // -4.0
    this.BOARD_OFFSET_Z = -(this.GRID_SIZE * this.CELL_SIZE) / 2; // -4.0
    this.pieceGap = 0.04;
    this.pieceHeight = 1.0; // 1 unit height: makes each unit of a piece a pure 1x1x1 cube!

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.boardGroup = new THREE.Group();
    this.piecesGroup = new THREE.Group();
    this.ghostGroup = new THREE.Group();

    this.pieces = new Map(); // id -> piece data
    this.starterMeshes = [];
    this.activePiece = null;
    this.lastSelectedPiece = null;
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -2.1);
    this.intersectionPoint = new THREE.Vector3();

    this.isTopDown = false;
    this.isPointerDown = false;
    this.isDragging = false;
    this.dragMoved = false;
    this.dragStartPos = new THREE.Vector2();
    this.lastPointerPos = { x: 0, y: 0 };
    this.lastClickTime = 0;

    // Dedicated Flanking Staging Slots: Balanced & Separated ("not too close not too far")
    // Left Bay: Inner col X = -6.1, Outer col X = -8.9
    // Right Bay: Inner col X = 6.1, Outer col X = 9.1
    this.traySlots = {
      'red_3x4':    { x: -6.1, z: -2.8, w: 3, h: 4 },
      'yellow_2x5': { x: -6.1, z:  2.8, w: 2, h: 5 },
      'white_1x4':  { x: -8.9, z: -2.8, w: 1, h: 4 },
      'white_1x5':  { x: -8.9, z:  2.8, w: 1, h: 5 },
      'blue_3x3':   { x:  6.1, z: -2.8, w: 3, h: 3 },
      'yellow_2x4': { x:  6.1, z:  2.8, w: 2, h: 4 },
      'blue_2x2':   { x:  9.1, z: -2.8, w: 2, h: 2 },
      'yellow_2x3': { x:  9.1, z:  2.8, w: 2, h: 3 }
    };

    // Color Palettes: Theme 1 = Classic Mondrian, Theme 2 = Spectrum Arcade (11 Colors)
    this.currentTheme = options.theme || localStorage.getItem('mondrian_color_theme') || 'spectrum';
    this.lastStarterSpecs = null;

    // LED Screen Canvas & Texture
    this.ledDisplayCanvas = null;
    this.ledCtx = null;
    this.ledDisplayTexture = null;
    this.ledScreenMesh = null;

    // Lighting studio presets
    this.currentStudio = 0;
    this.lights = {};

    // Animation tweens
    this.tweens = [];

    this.initScene();
    this.initStudioLighting();
    this.initBoard();
    this.initGhost();
    this.setupEvents();
    this.animate();
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#080b12');

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.8, 60);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.LinearToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.container.appendChild(this.renderer.domElement);

    // OrbitControls with smooth damping centered on (0, 0, 0)
    if (typeof THREE.OrbitControls !== 'undefined') {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.maxPolarAngle = Math.PI / 2.15;
      this.controls.minDistance = 7.0;
      this.controls.maxDistance = 32.0;
      this.controls.target.set(0, 0, 0);
    }

    this.setCameraPreset('handheld');

    this.scene.add(this.boardGroup);
    this.scene.add(this.piecesGroup);
    this.scene.add(this.ghostGroup);
  }

  getAspectDistFactor() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / height;

    if (aspect >= 1.6) {
      return 1.0;
    } else if (aspect >= 1.25) {
      return 1.16;
    } else {
      return Math.max(1.24, 2.05 / aspect);
    }
  }

  setCameraPreset(preset) {
    if (!this.camera) return;
    const distFactor = this.getAspectDistFactor();

    if (preset === 'topdown') {
      this.isTopDown = true;
      this.camera.position.set(0, 22.0 * distFactor, 0.01);
      this.camera.lookAt(0, 0, 0);
      if (this.controls) this.controls.target.set(0, 0, 0);
    } else if (preset === 'handheld') {
      this.isTopDown = false;
      this.camera.position.set(0, 17.0 * distFactor, 12.0 * distFactor);
      this.camera.lookAt(0, 0, 0);
      if (this.controls) this.controls.target.set(0, 0, 0);
    } else if (preset === 'isometric') {
      this.isTopDown = false;
      this.camera.position.set(14.0 * distFactor, 17.0 * distFactor, 14.0 * distFactor);
      this.camera.lookAt(0, 0, 0);
      if (this.controls) this.controls.target.set(0, 0, 0);
    }
    if (this.controls) this.controls.update();
  }

  toggleCameraView() {
    this.isTopDown = !this.isTopDown;
    this.setCameraPreset(this.isTopDown ? 'topdown' : 'handheld');
    return this.isTopDown;
  }

  resetCamera() {
    this.isTopDown = false;
    this.setCameraPreset('handheld');
  }

  initStudioLighting() {
    this.lights.ambient = new THREE.AmbientLight(0xffffff, 0.65);
    this.scene.add(this.lights.ambient);

    // Key Directional Light with soft shadow mapping (Tuned bias & normalBias: 100% acne-free!)
    this.lights.key = new THREE.DirectionalLight(0xfffdf5, 1.25);
    this.lights.key.position.set(8, 18, 10);
    this.lights.key.castShadow = true;
    this.lights.key.shadow.mapSize.width = 2048;
    this.lights.key.shadow.mapSize.height = 2048;
    this.lights.key.shadow.camera.near = 5;
    this.lights.key.shadow.camera.far = 38;
    const d = 13;
    this.lights.key.shadow.camera.left = -d;
    this.lights.key.shadow.camera.right = d;
    this.lights.key.shadow.camera.top = d;
    this.lights.key.shadow.camera.bottom = -d;
    this.lights.key.shadow.bias = -0.00005;
    this.lights.key.shadow.normalBias = 0.035;
    this.lights.key.shadow.radius = 2.0;
    this.scene.add(this.lights.key);

    // Front soft fill
    this.lights.fill = new THREE.DirectionalLight(0xdbeafe, 0.55);
    this.lights.fill.position.set(-8, 14, 9);
    this.scene.add(this.lights.fill);

    // Cool rim light (Cyan specular reflections on beveled edges)
    this.lights.rimCool = new THREE.DirectionalLight(0x38bdf8, 0.7);
    this.lights.rimCool.position.set(-14, 12, -8);
    this.scene.add(this.lights.rimCool);

    // Warm rim light (Amber/Gold gloss reflections)
    this.lights.rimWarm = new THREE.DirectionalLight(0xfbbf24, 0.65);
    this.lights.rimWarm.position.set(14, 12, -8);
    this.scene.add(this.lights.rimWarm);

    // Overhead spotlight focusing on the central 8x8 playfield
    this.lights.spot = new THREE.SpotLight(0xffffff, 0.5, 36, Math.PI / 3.2, 0.45, 1.2);
    this.lights.spot.position.set(0, 17, 0);
    this.lights.spot.target = this.boardGroup;
    this.scene.add(this.lights.spot);
  }

  cycleStudioLighting() {
    this.currentStudio = (this.currentStudio + 1) % 4;
    const studios = [
      { name: 'Studio Classic', ambient: 0xffffff, key: 0xfff8ee, rimCool: 0x67e8f9, rimWarm: 0xfde047 },
      { name: 'Sunset Warmth', ambient: 0xffedd5, key: 0xfde047, rimCool: 0xf43f5e, rimWarm: 0xf59e0b },
      { name: 'Cyber Neon', ambient: 0xede9fe, key: 0x38bdf8, rimCool: 0xa855f7, rimWarm: 0x06b6d4 },
      { name: 'Pure Daylight', ambient: 0xffffff, key: 0xffffff, rimCool: 0xe2e8f0, rimWarm: 0xffedd5 }
    ];

    const s = studios[this.currentStudio];
    this.lights.ambient.color.setHex(s.ambient);
    this.lights.key.color.setHex(s.key);
    this.lights.rimCool.color.setHex(s.rimCool);
    this.lights.rimWarm.color.setHex(s.rimWarm);
    return s.name;
  }

  // Extruded rounded box geometry with organic bevels (from GiiKER Super Slide)
  createRoundedBoxGeometry(w, h, d, radius, segments = 4) {
    const shape = new THREE.Shape();
    const x = -w / 2;
    const y = -d / 2;
    const rx = radius;

    shape.moveTo(x + rx, y);
    shape.lineTo(x + w - rx, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + rx);
    shape.lineTo(x + w, y + d - rx);
    shape.quadraticCurveTo(x + w, y + d, x + w - rx, y + d);
    shape.lineTo(x + rx, y + d);
    shape.quadraticCurveTo(x, y + d, x, y + d - rx);
    shape.lineTo(x, y + rx);
    shape.quadraticCurveTo(x, y, x + rx, y);

    const extrudeSettings = {
      depth: h,
      bevelEnabled: true,
      bevelSegments: segments,
      steps: 1,
      bevelSize: rx * 0.42,
      bevelThickness: rx * 0.42
    };

    const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geo.center();
    geo.rotateX(Math.PI / 2);
    return geo;
  }

  // Smooth continuous rounded border frame (eliminates sharp overhanging corners!)
  createRoundedBorderGeometry(w, d, radius, borderThick, height) {
    const shape = new THREE.Shape();
    const rx = Math.min(radius, w / 2 - 0.01, d / 2 - 0.01);
    const x = -w / 2;
    const y = -d / 2;

    // Outer contour with smooth rounded corners
    shape.moveTo(x + rx, y);
    shape.lineTo(x + w - rx, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + rx);
    shape.lineTo(x + w, y + d - rx);
    shape.quadraticCurveTo(x + w, y + d, x + w - rx, y + d);
    shape.lineTo(x + rx, y + d);
    shape.quadraticCurveTo(x, y + d, x, y + d - rx);
    shape.lineTo(x, y + rx);
    shape.quadraticCurveTo(x, y, x + rx, y);

    // Inner hole with matching concentric rounded corners
    const hole = new THREE.Path();
    const hw = w - borderThick * 2;
    const hd = d - borderThick * 2;
    const hrx = Math.max(0.01, rx - borderThick);
    const hx = -hw / 2;
    const hy = -hd / 2;

    hole.moveTo(hx + hrx, hy);
    hole.lineTo(hx + hw - hrx, hy);
    hole.quadraticCurveTo(hx + hw, hy, hx + hw, hy + hrx);
    hole.lineTo(hx + hw, hy + hd - hrx);
    hole.quadraticCurveTo(hx + hw, hy + hd, hx + hw - hrx, hy + hd);
    hole.lineTo(hx + hrx, hy + hd);
    hole.quadraticCurveTo(hx, hy + hd, hx, hy + hd - hrx);
    hole.lineTo(hx, hy + hrx);
    hole.quadraticCurveTo(hx, hy, hx + hrx, hy);

    shape.holes.push(hole);

    const extrudeSettings = {
      depth: height,
      bevelEnabled: false,
      steps: 1
    };

    const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geo.center();
    geo.rotateX(Math.PI / 2);
    return geo;
  }

  initBoard() {
    const boardW = this.GRID_SIZE * this.CELL_SIZE; // 8.0
    const boardH = this.GRID_SIZE * this.CELL_SIZE; // 8.0

    // 1. Handheld Wide Console Chassis (Decreased base height for sleek profile as requested)
    const chassisW = 22.8;
    const chassisH = 12.6;
    const chassisDepth = 0.45; // Decreased board chassis height as requested by red arrow!

    const caseGeo = this.createRoundedBoxGeometry(chassisW, chassisDepth, chassisH, 0.42, 4);
    caseGeo.computeBoundingBox();
    const caseHalfH = (caseGeo.boundingBox.max.y - caseGeo.boundingBox.min.y) / 2;
    const caseMat = new THREE.MeshPhysicalMaterial({
      color: 0x141824,
      roughness: 0.44,
      metalness: 0.12,
      clearcoat: 0.28,
      clearcoatRoughness: 0.2
    });
    const consoleCase = new THREE.Mesh(caseGeo, caseMat);
    consoleCase.position.set(0, -caseHalfH - 0.04, 0); // Top face sits safely at Y = -0.04 (eliminates coplanar z-fighting with staging bays!)
    consoleCase.receiveShadow = false;
    this.boardGroup.add(consoleCase);

    // 2. Central Recessed 8x8 Playfield Tray
    const trayGeo = this.createRoundedBoxGeometry(boardW + 0.24, 0.22, boardH + 0.24, 0.14, 3);
    trayGeo.computeBoundingBox();
    const trayHalfH = (trayGeo.boundingBox.max.y - trayGeo.boundingBox.min.y) / 2;
    const trayMat = new THREE.MeshStandardMaterial({
      color: 0x090c13, // Deep dark recessed tray floor
      roughness: 0.88,
      metalness: 0.05
    });
    const trayMesh = new THREE.Mesh(trayGeo, trayMat);
    trayMesh.position.set(0, -trayHalfH, 0); // Top floor sits exactly at Y = 0.00!
    trayMesh.receiveShadow = true;
    this.boardGroup.add(trayMesh);

    // 3. Perimeter Bevel Frame around 8x8 Playfield (Exact same height as block height!)
    const wallThick = 0.28;
    const wallH = this.pieceHeight; // Exactly matches block height (1.0)
    const wallMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e2436,
      roughness: 0.32,
      metalness: 0.14,
      clearcoat: 0.35,
      clearcoatRoughness: 0.15
    });

    // Left border wall
    const wLeft = new THREE.Mesh(this.createRoundedBoxGeometry(wallThick, wallH, boardH + wallThick * 2, 0.10, 4), wallMat);
    wLeft.position.set(-(boardW / 2 + wallThick / 2), this.pieceHeight / 2, 0);
    wLeft.castShadow = true;
    this.boardGroup.add(wLeft);

    // Right border wall
    const wRight = new THREE.Mesh(this.createRoundedBoxGeometry(wallThick, wallH, boardH + wallThick * 2, 0.10, 4), wallMat);
    wRight.position.set(boardW / 2 + wallThick / 2, this.pieceHeight / 2, 0);
    wRight.castShadow = true;
    this.boardGroup.add(wRight);

    // Top border wall
    const wTop = new THREE.Mesh(this.createRoundedBoxGeometry(boardW + wallThick * 2, wallH, wallThick, 0.10, 4), wallMat);
    wTop.position.set(0, this.pieceHeight / 2, -(boardH / 2 + wallThick / 2));
    wTop.castShadow = true;
    this.boardGroup.add(wTop);

    // Bottom border wall
    const wBottom = new THREE.Mesh(this.createRoundedBoxGeometry(boardW + wallThick * 2, wallH, wallThick, 0.10, 4), wallMat);
    wBottom.position.set(0, this.pieceHeight / 2, boardH / 2 + wallThick / 2);
    wBottom.castShadow = true;
    this.boardGroup.add(wBottom);

    // 4. 64 High-Contrast Tactile Grid Sockets / Tiles inside Playfield (Vivid Board Grid)
    const halfW = (this.GRID_SIZE - 1) / 2; // 3.5
    const halfH = (this.GRID_SIZE - 1) / 2; // 3.5

    const tileGeo = this.createRoundedBoxGeometry(0.90, 0.035, 0.90, 0.06, 2);
    const tileMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e273b, // High visibility slate contrasting against white grid
      roughness: 0.52,
      metalness: 0.12,
      clearcoat: 0.15
    });

    const socketIndentGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.02, 24);
    const socketIndentMat = new THREE.MeshStandardMaterial({
      color: 0x111622, // Darker socket indent
      roughness: 0.65
    });

    const socketPipGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.025, 16);
    const socketPipMat = new THREE.MeshStandardMaterial({
      color: 0x475569, // Subtle contrast alignment pip
      roughness: 0.4
    });

    for (let r = 0; r < this.GRID_SIZE; r++) {
      for (let c = 0; c < this.GRID_SIZE; c++) {
        const x = (c - halfW) * this.CELL_SIZE;
        const z = (r - halfH) * this.CELL_SIZE;

        // Individual rounded square tile
        const tile = new THREE.Mesh(tileGeo, tileMat);
        tile.position.set(x, 0.018, z);
        tile.receiveShadow = true;
        this.boardGroup.add(tile);

        // Center recessed socket hole
        const indent = new THREE.Mesh(socketIndentGeo, socketIndentMat);
        indent.position.set(x, 0.036, z);
        this.boardGroup.add(indent);

        // Center alignment pip
        const pip = new THREE.Mesh(socketPipGeo, socketPipMat);
        pip.position.set(x, 0.040, z);
        this.boardGroup.add(pip);
      }
    }

    // High-Contrast Solid White 3D Grid Line Beams over Board (Unmissable, glowing, bold!)
    const boardGridMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.15,
      metalness: 0.05,
      emissive: 0xffffff,
      emissiveIntensity: 0.70
    });

    // 7 Internal Vertical Solid 3D White Grid Line Beams across 8x8 Playfield
    for (let i = 1; i < this.GRID_SIZE; i++) {
      const offset = (i - 4.0) * this.CELL_SIZE;
      const vBeam = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.035, boardH), boardGridMat);
      vBeam.position.set(offset, 0.048, 0);
      this.boardGroup.add(vBeam);
    }

    // 7 Internal Horizontal Solid 3D White Grid Line Beams across 8x8 Playfield
    for (let i = 1; i < this.GRID_SIZE; i++) {
      const offset = (i - 4.0) * this.CELL_SIZE;
      const hBeam = new THREE.Mesh(new THREE.BoxGeometry(boardW, 0.035, 0.085), boardGridMat);
      hBeam.position.set(0, 0.048, offset);
      this.boardGroup.add(hBeam);
    }

    // 4 Outer White Perimeter Frame Lines enclosing the 8x8 Board
    [-3.96, 3.96].forEach(x => {
      const pBeam = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.035, boardH), boardGridMat);
      pBeam.position.set(x, 0.048, 0);
      this.boardGroup.add(pBeam);
    });
    [-3.96, 3.96].forEach(z => {
      const pBeam = new THREE.Mesh(new THREE.BoxGeometry(boardW, 0.035, 0.085), boardGridMat);
      pBeam.position.set(0, 0.048, z);
      this.boardGroup.add(pBeam);
    });

    // 5. Left Recessed 3D Staging Bay (Spacious, balanced: not too close, not too far!)
    const leftBayGeo = this.createRoundedBoxGeometry(6.2, 0.18, 11.4, 0.16, 3);
    leftBayGeo.computeBoundingBox();
    const leftBayHalfH = (leftBayGeo.boundingBox.max.y - leftBayGeo.boundingBox.min.y) / 2;
    const bayMat = new THREE.MeshStandardMaterial({
      color: 0x090c14,
      roughness: 0.85,
      metalness: 0.05
    });
    const leftBay = new THREE.Mesh(leftBayGeo, bayMat);
    leftBay.position.set(-7.5, -leftBayHalfH, 0);
    leftBay.receiveShadow = true;
    this.boardGroup.add(leftBay);

    // 6. Right Recessed 3D Staging Bay (Spacious, balanced: not too close, not too far!)
    const rightBayGeo = this.createRoundedBoxGeometry(6.2, 0.18, 11.4, 0.16, 3);
    rightBayGeo.computeBoundingBox();
    const rightBayHalfH = (rightBayGeo.boundingBox.max.y - rightBayGeo.boundingBox.min.y) / 2;
    const rightBay = new THREE.Mesh(rightBayGeo, bayMat);
    rightBay.position.set(7.6, -rightBayHalfH, 0);
    rightBay.receiveShadow = true;
    this.boardGroup.add(rightBay);

    // Staging Bay Dividers & Pedestal Insets
    const divLeft = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.03, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x29354d, metalness: 0.3, roughness: 0.4 })
    );
    divLeft.position.set(-7.5, 0.02, 0.0);
    this.boardGroup.add(divLeft);

    const divRight = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.03, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x29354d, metalness: 0.3, roughness: 0.4 })
    );
    divRight.position.set(7.6, 0.02, 0.0);
    this.boardGroup.add(divRight);
  }

  setupLEDDisplayScreen(width, zPos) {
    // LED screen removed per user request
  }

  updateLEDDisplay(customText = null) {
    // LED screen removed per user request
  }

  initGhost() {
    this.ghostGroup.visible = false;
  }

  disposeHierarchy(node) {
    if (!node) return;
    if (node.geometry) node.geometry.dispose();
    if (node.children) {
      node.children.forEach(child => this.disposeHierarchy(child));
    }
  }

  // --- Tactile 3D Piece Generation with Relief Details (Exact Match to Reference Images) ---
  createTactilePieceMesh(w, h, colorHex, isStarter = false) {
    const group = new THREE.Group();
    const pieceW = w * this.CELL_SIZE - this.pieceGap * 2;
    const pieceD = h * this.CELL_SIZE - this.pieceGap * 2;
    const pieceH = this.pieceHeight;

    // 1. Extruded Body with organic bevels
    const bodyGeo = this.createRoundedBoxGeometry(pieceW, pieceH, pieceD, 0.1, 4);
    bodyGeo.computeBoundingBox();
    const topY = bodyGeo.boundingBox.max.y; // Top surface level of beveled body (approx 0.542)
    const bW = bodyGeo.boundingBox.max.x;   // Exterior half-width including bevel
    const bD = bodyGeo.boundingBox.max.z;   // Exterior half-depth including bevel

    // Highly vibrant glossy candy plastic material (mobile-safe, matching Kanoodle & GiiKER)
    const isClassicBlackStarter = isStarter && (colorHex === 0x14161f || colorHex === '#14161f');
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: isClassicBlackStarter ? 0.15 : 0.22,
      metalness: isClassicBlackStarter ? 0.2 : 0.02,
      emissive: isClassicBlackStarter ? 0x05060a : colorHex,
      emissiveIntensity: isClassicBlackStarter ? 0.05 : 0.18
    });

    const bodyMesh = new THREE.Mesh(bodyGeo, mat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // 2. Tactile 3D Relief Details on Piece Top (matching GiiKER & Kanoodle piece aesthetics)
    const whiteDetailMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.15,
      metalness: 0.05,
      emissive: 0xffffff,
      emissiveIntensity: 0.22
    });

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b, // Polished Gold
      roughness: 0.15,
      metalness: 0.95,
      emissive: 0xd97706,
      emissiveIntensity: 0.3
    });

    // Determine High-Contrast Grid Line Color for this piece
    let gridLineHex = 0xffffff;
    if (isStarter) {
      gridLineHex = (colorHex === 0x14161f || colorHex === '#14161f') ? 0xf59e0b : 0xffffff;
      if (colorHex === '#E8E8E8' || colorHex === 0xe8e8e8 || colorHex === '#FFFFFF' || colorHex === 0xffffff) {
        gridLineHex = 0x0f172a;
      }
    } else {
      const colObj = new THREE.Color(colorHex);
      const lum = 0.299 * colObj.r + 0.587 * colObj.g + 0.114 * colObj.b;

      // Electric Blue (#2979FF) & Cobalt Blue: Vivid Golden Yellow #FFD43B
      if (colObj.b > 0.65 && colObj.r < 0.35 && colObj.g < 0.55) {
        gridLineHex = 0xffd43b;
      } else if (lum > 0.68 || (colObj.g > 0.8 && colObj.b > 0.8)) {
        // Light pieces (Golden Yellow, Pearl Silver, Ice Sky Blue): High-contrast Dark Slate
        gridLineHex = 0x0f172a;
      } else {
        // Saturated/Dark pieces (Cherry Red, Emerald, Royal Purple, Tangerine Orange, Bubblegum Pink): Bright White
        gridLineHex = 0xffffff;
      }
    }

    const gridLineMat = new THREE.MeshStandardMaterial({
      color: gridLineHex,
      roughness: 0.18,
      metalness: (isStarter && gridLineHex === 0xf59e0b) ? 0.7 : 0.05,
      emissive: gridLineHex,
      emissiveIntensity: (gridLineHex === 0x0f172a) ? 0.06 : 0.55
    });

    // --- 1X1 GRID LINES & ROUNDED BORDER FRAME ON TOP FACE ---
    // 1. Smooth Continuous Rounded Perimeter Border Frame (Curved corners perfectly matching piece bevel!)
    const borderThick = 0.045;
    const borderGeo = this.createRoundedBorderGeometry(pieceW - 0.02, pieceD - 0.02, 0.08, borderThick, 0.016);
    const borderMesh = new THREE.Mesh(borderGeo, gridLineMat);
    borderMesh.position.set(0, topY + 0.008, 0);
    group.add(borderMesh);

    // 2. Internal vertical grid lines dividing columns (terminating smoothly inside border)
    const inD = pieceD - 0.02 - borderThick * 2 + 0.004;
    for (let c = 1; c < w; c++) {
      const lx = (c - w / 2) * this.CELL_SIZE;
      const vBeam = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.016, inD), gridLineMat);
      vBeam.position.set(lx, topY + 0.008, 0);
      group.add(vBeam);
    }

    // 3. Internal horizontal grid lines dividing rows (terminating smoothly inside border)
    const inW = pieceW - 0.02 - borderThick * 2 + 0.004;
    for (let r = 1; r < h; r++) {
      const lz = (r - h / 2) * this.CELL_SIZE;
      const hBeam = new THREE.Mesh(new THREE.BoxGeometry(inW, 0.016, 0.045), gridLineMat);
      hBeam.position.set(0, topY + 0.008, lz);
      group.add(hBeam);
    }

    // --- VERTICAL SIDE SEAMS DIVIDING 1X1 CUBES (Smooth, Flush Inset Seams) ---
    const seamH = pieceH - 0.20; // 0.80: strictly inside flat vertical faces between bevels
    for (let c = 1; c < w; c++) {
      const lx = (c - w / 2) * this.CELL_SIZE;
      const fSeam = new THREE.Mesh(new THREE.BoxGeometry(0.04, seamH, 0.008), gridLineMat);
      fSeam.position.set(lx, 0, (pieceD / 2) - 0.003);
      group.add(fSeam);

      const bSeam = new THREE.Mesh(new THREE.BoxGeometry(0.04, seamH, 0.008), gridLineMat);
      bSeam.position.set(lx, 0, -(pieceD / 2) + 0.003);
      group.add(bSeam);
    }

    // Left face (-X) & Right face (+X) vertical dividing beams
    for (let r = 1; r < h; r++) {
      const lz = (r - h / 2) * this.CELL_SIZE;
      const lSeam = new THREE.Mesh(new THREE.BoxGeometry(0.008, seamH, 0.04), gridLineMat);
      lSeam.position.set(-(pieceW / 2) + 0.003, 0, lz);
      group.add(lSeam);

      const rSeam = new THREE.Mesh(new THREE.BoxGeometry(0.008, seamH, 0.04), gridLineMat);
      rSeam.position.set((pieceW / 2) - 0.003, 0, lz);
      group.add(rSeam);
    }

    if (isStarter) {
      // Starter Obstacle Blocks: Polished Gold Metallic Studs & Outer Rings on each unit cell
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const lx = (c - (w - 1) / 2) * this.CELL_SIZE;
          const lz = (r - (h - 1) / 2) * this.CELL_SIZE;

          const studGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.035, 24);
          const stud = new THREE.Mesh(studGeo, goldMat);
          stud.position.set(lx, topY + 0.020, lz);
          stud.castShadow = true;
          group.add(stud);

          const ringGeo = new THREE.TorusGeometry(0.26, 0.032, 14, 28);
          const ring = new THREE.Mesh(ringGeo, goldMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(lx, topY + 0.015, lz);
          group.add(ring);
        }
      }

      // Smooth rounded gold perimeter accent border around the base
      const goldBorderGeo = this.createRoundedBorderGeometry(pieceW - 0.02, pieceD - 0.02, 0.08, 0.045, 0.035);
      const goldBorder = new THREE.Mesh(goldBorderGeo, goldMat);
      goldBorder.position.set(0, -pieceH / 2 + 0.02, 0);
      group.add(goldBorder);

    } else {
      // Colored Movable Pieces: Low-profile tactile center button pips on EACH unit square cell
      const pipGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.015, 24);
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const lx = (c - (w - 1) / 2) * this.CELL_SIZE;
          const lz = (r - (h - 1) / 2) * this.CELL_SIZE;

          const pip = new THREE.Mesh(pipGeo, gridLineMat);
          pip.position.set(lx, topY + 0.010, lz);
          pip.castShadow = true;
          group.add(pip);
        }
      }
    }

    return group;
  }

  // --- Starter Blocks (Fixed Obsidian / Spectrum Anchors) ---
  setupStarters(starterSpecs) {
    this.lastStarterSpecs = starterSpecs;
    this.starterMeshes.forEach(mesh => {
      this.disposeHierarchy(mesh);
      this.boardGroup.remove(mesh);
    });
    this.starterMeshes = [];

    const halfW = (this.GRID_SIZE - 1) / 2;
    const halfH = (this.GRID_SIZE - 1) / 2;
    const pal = Mondrian3D.PALETTES[this.currentTheme] || Mondrian3D.PALETTES.classic;

    starterSpecs.forEach(spec => {
      let starterColor = 0x14161f;
      if (pal.starters && pal.starters[spec.id]) {
        starterColor = pal.starters[spec.id].color;
      }
      const mesh = this.createTactilePieceMesh(spec.w, spec.h, starterColor, true);

      const posX = (spec.c + spec.w / 2 - 0.5 - halfW) * this.CELL_SIZE;
      const posZ = (spec.r + spec.h / 2 - 0.5 - halfH) * this.CELL_SIZE;
      mesh.position.set(posX, this.pieceHeight / 2, posZ);

      mesh.userData = {
        isStarter: true,
        id: spec.id,
        r: spec.r,
        c: spec.c,
        w: spec.w,
        h: spec.h
      };

      this.boardGroup.add(mesh);
      this.starterMeshes.push(mesh);
    });

    this.updateLEDDisplay();
  }

  // --- Movable Colored Pieces (FULL 3D VISIBILITY IN STAGING BAYS) ---
  createPiece(spec) {
    const pal = Mondrian3D.PALETTES[this.currentTheme];
    const palSpec = (pal && pal.pieces[spec.id]) ? pal.pieces[spec.id] : null;
    const color = palSpec ? palSpec.color : spec.color;
    const title = palSpec ? palSpec.title : spec.title;

    const mesh = this.createTactilePieceMesh(spec.w, spec.h, color, false);
    mesh.visible = true; // ALWAYS VISIBLE!

    const slot = this.traySlots[spec.id] || { x: -6.6, z: 0 };
    mesh.position.set(slot.x, this.pieceHeight / 2, slot.z);

    const piece = {
      id: spec.id,
      title: title,
      color: color,
      w: spec.w,
      h: spec.h,
      mesh,
      r: -1,
      c: -1,
      isOnBoard: false,
      isHeld: false
    };

    mesh.userData = { piece };
    this.piecesGroup.add(mesh);
    this.pieces.set(spec.id, piece);
    return piece;
  }

  gridToWorld(r, c, w, h) {
    const halfW = (this.GRID_SIZE - 1) / 2;
    const halfH = (this.GRID_SIZE - 1) / 2;
    const x = (c + w / 2 - 0.5 - halfW) * this.CELL_SIZE;
    const z = (r + h / 2 - 0.5 - halfH) * this.CELL_SIZE;
    return { x, z };
  }

  worldToGrid(worldX, worldZ, w, h) {
    const halfW = (this.GRID_SIZE - 1) / 2;
    const halfH = (this.GRID_SIZE - 1) / 2;
    const c = Math.round(worldX / this.CELL_SIZE + halfW - w / 2 + 0.5);
    const r = Math.round(worldZ / this.CELL_SIZE + halfH - h / 2 + 0.5);
    return { r, c };
  }

  // --- Ghost Preview ---
  updateGhostMesh(w, h, isValid, worldX, worldZ) {
    while (this.ghostGroup.children.length > 0) {
      const c = this.ghostGroup.children[0];
      if (c.geometry) c.geometry.dispose();
      this.ghostGroup.remove(c);
    }

    const color = isValid ? 0x10b981 : 0xef233c;
    const mat = new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity: 0.58,
      roughness: 0.2
    });

    const ghostBox = new THREE.BoxGeometry(w * this.CELL_SIZE - 0.06, this.pieceHeight, h * this.CELL_SIZE - 0.06);
    const mesh = new THREE.Mesh(ghostBox, mat);
    mesh.position.set(worldX, this.pieceHeight / 2, worldZ);
    this.ghostGroup.add(mesh);
    this.ghostGroup.visible = true;
  }

  // --- Piece Pickup, Placement & Dragging ---
  pickUpPiece(piece) {
    if (!piece) return;
    this.activePiece = piece;
    this.lastSelectedPiece = piece;
    this.isDragging = true;
    piece.isHeld = true;
    piece.mesh.visible = true;

    if (this.controls) this.controls.enabled = false;

    // Lift piece smoothly into the air above the higher walls
    this.tweenTo(piece.mesh.position, { y: 2.1 }, 140);
    this.tweenTo(piece.mesh.rotation, { x: 0.05, z: -0.04 }, 140);

    this.onPiecePicked(piece);
    this.onSelectionChanged(piece);
    this.updateHoverGhost();
    this.updateLEDDisplay();
  }

  dropActivePiece() {
    if (!this.activePiece) return;
    const piece = this.activePiece;
    this.isDragging = false;
    this.ghostGroup.visible = false;
    if (this.controls) this.controls.enabled = true;

    const { r, c } = this.worldToGrid(piece.mesh.position.x, piece.mesh.position.z, piece.w, piece.h);
    const isValid = this.onPiecePlaced(piece, r, c);

    if (isValid) {
      piece.r = r;
      piece.c = c;
      piece.isOnBoard = true;
      piece.isHeld = false;
      const target = this.gridToWorld(r, c, piece.w, piece.h);
      this.tweenTo(piece.mesh.position, { x: target.x, y: this.pieceHeight / 2, z: target.z }, 160);
      this.tweenTo(piece.mesh.rotation, { x: 0, y: 0, z: 0 }, 140);
      this.activePiece = null;
      this.onSelectionChanged(null);
    } else {
      // Return to tray slot or previous board position
      if (!piece.isOnBoard) {
        this.returnPieceToTray(piece);
      } else {
        const prevTarget = this.gridToWorld(piece.r, piece.c, piece.w, piece.h);
        this.tweenTo(piece.mesh.position, { x: prevTarget.x, y: this.pieceHeight / 2, z: prevTarget.z }, 180);
        this.tweenTo(piece.mesh.rotation, { x: 0, y: 0, z: 0 }, 140);
        piece.isHeld = false;
        this.activePiece = null;
        this.onSelectionChanged(null);
      }
    }

    this.updateLEDDisplay();
  }

  // Resets ALL 8 movable pieces to their exact upright designated staging bay slots (Zero overlap guaranteed!)
  resetAllPiecesToTray() {
    this.activePiece = null;
    this.isDragging = false;
    this.ghostGroup.visible = false;
    if (this.controls) this.controls.enabled = true;
    this.onSelectionChanged(null);

    // Cancel all running tweens on movable piece meshes
    this.tweens = this.tweens.filter(tw => {
      let isPieceTween = false;
      this.pieces.forEach(p => {
        if (p.mesh && (tw.target === p.mesh.position || tw.target === p.mesh.rotation)) {
          isPieceTween = true;
        }
      });
      return !isPieceTween;
    });

    this.pieces.forEach(piece => {
      piece.isOnBoard = false;
      piece.isHeld = false;
      piece.r = -1;
      piece.c = -1;

      const slot = this.traySlots[piece.id] || { x: -6.1, z: 0, w: piece.w, h: piece.h };
      piece.w = slot.w;
      piece.h = slot.h;

      if (piece.mesh) {
        this.disposeHierarchy(piece.mesh);
        this.piecesGroup.remove(piece.mesh);
      }

      const newMesh = this.createTactilePieceMesh(piece.w, piece.h, piece.color, false);
      newMesh.position.set(slot.x, this.pieceHeight / 2, slot.z);
      newMesh.rotation.set(0, 0, 0);
      newMesh.visible = true;
      newMesh.userData = { piece };
      piece.mesh = newMesh;
      this.piecesGroup.add(newMesh);
    });

    this.updateLEDDisplay();
  }

  returnPieceToTray(piece) {
    if (!piece) return;
    piece.isOnBoard = false;
    piece.isHeld = false;
    piece.r = -1;
    piece.c = -1;

    const slot = this.traySlots[piece.id] || { x: -6.1, z: 0, w: piece.w, h: piece.h };

    // Clear any active tweens on this piece
    if (piece.mesh) {
      this.tweens = this.tweens.filter(tw => tw.target !== piece.mesh.position && tw.target !== piece.mesh.rotation);
    }

    // Reset piece orientation to its designated tray slot dimensions if it was rotated (Prevents glitching/overlap!)
    const needsRebuild = (piece.w !== slot.w || piece.h !== slot.h || (piece.mesh && piece.mesh.rotation.y !== 0));
    piece.w = slot.w;
    piece.h = slot.h;

    if (needsRebuild) {
      if (piece.mesh) {
        this.disposeHierarchy(piece.mesh);
        this.piecesGroup.remove(piece.mesh);
      }

      const newMesh = this.createTactilePieceMesh(piece.w, piece.h, piece.color, false);
      newMesh.position.set(slot.x, this.pieceHeight / 2, slot.z);
      newMesh.rotation.set(0, 0, 0);
      newMesh.visible = true;
      newMesh.userData = { piece };
      piece.mesh = newMesh;
      this.piecesGroup.add(newMesh);
    } else if (piece.mesh) {
      piece.mesh.visible = true;
      piece.mesh.rotation.set(0, 0, 0);
      this.tweenTo(piece.mesh.position, { x: slot.x, y: this.pieceHeight / 2, z: slot.z }, 260);
    }

    if (this.activePiece === piece) {
      this.activePiece = null;
      this.ghostGroup.visible = false;
      this.onSelectionChanged(null);
      if (this.controls) this.controls.enabled = true;
    }
    this.updateLEDDisplay();
  }

  rotateActivePiece() {
    const piece = this.activePiece;
    if (!piece) return;

    const prevW = piece.w;
    const prevH = piece.h;
    piece.w = prevH;
    piece.h = prevW;

    this.disposeHierarchy(piece.mesh);
    this.piecesGroup.remove(piece.mesh);

    const newMesh = this.createTactilePieceMesh(piece.w, piece.h, piece.color, false);
    newMesh.position.copy(piece.mesh.position);
    newMesh.visible = true;
    newMesh.userData = { piece };
    piece.mesh = newMesh;
    this.piecesGroup.add(newMesh);

    this.tweenTo(piece.mesh.rotation, { y: piece.mesh.rotation.y + Math.PI / 2 }, 150, () => {
      piece.mesh.rotation.y = 0;
    });

    this.onPieceRotated(piece);
    this.updateHoverGhost();
  }

  rotatePiece(piece) {
    if (!piece) return;
    if (this.activePiece === piece) {
      this.rotateActivePiece();
      return;
    }

    if (piece.isOnBoard) {
      const prevW = piece.w;
      const prevH = piece.h;
      piece.w = prevH;
      piece.h = prevW;

      window.mondrianApp.removePieceFromBoard(piece);
      let targetR = Math.min(piece.r, this.GRID_SIZE - piece.h);
      let targetC = Math.min(piece.c, this.GRID_SIZE - piece.w);

      const isValid = window.mondrianApp.checkPlacementValid(piece, targetR, targetC);
      if (isValid) {
        this.disposeHierarchy(piece.mesh);
        this.piecesGroup.remove(piece.mesh);
        const newMesh = this.createTactilePieceMesh(piece.w, piece.h, piece.color, false);
        const targetWorld = this.gridToWorld(targetR, targetC, piece.w, piece.h);
        newMesh.position.set(targetWorld.x, this.pieceHeight / 2, targetWorld.z);
        newMesh.visible = true;
        newMesh.userData = { piece };
        piece.mesh = newMesh;
        this.piecesGroup.add(newMesh);
        window.mondrianApp.commitPieceMove(piece, targetR, targetC);
        this.onPieceRotated(piece);
        window.mondrianApp.checkCompletion();
      } else {
        piece.w = prevW;
        piece.h = prevH;
        window.mondrianApp.commitPieceMove(piece, piece.r, piece.c);
        this.pickUpPiece(piece);
      }
      this.updateLEDDisplay();
    } else {
      // In tray: rotate
      const prevW = piece.w;
      const prevH = piece.h;
      piece.w = prevH;
      piece.h = prevW;

      this.disposeHierarchy(piece.mesh);
      this.piecesGroup.remove(piece.mesh);

      const newMesh = this.createTactilePieceMesh(piece.w, piece.h, piece.color, false);
      const slot = this.traySlots[piece.id] || { x: -6.0, z: 0 };
      newMesh.position.set(slot.x, this.pieceHeight / 2, slot.z);
      newMesh.visible = true;
      newMesh.userData = { piece };
      piece.mesh = newMesh;
      this.piecesGroup.add(newMesh);

      this.onPieceRotated(piece);
    }
  }

  updateHoverGhost() {
    if (!this.activePiece) return;
    const piece = this.activePiece;
    const { r, c } = this.worldToGrid(piece.mesh.position.x, piece.mesh.position.z, piece.w, piece.h);

    if (r >= 0 && r + piece.h <= this.GRID_SIZE && c >= 0 && c + piece.w <= this.GRID_SIZE) {
      const isValid = window.mondrianApp ? window.mondrianApp.checkPlacementValid(piece, r, c) : true;
      const target = this.gridToWorld(r, c, piece.w, piece.h);
      this.updateGhostMesh(piece.w, piece.h, isValid, target.x, target.z);
    } else {
      this.ghostGroup.visible = false;
    }
  }

  // --- Interaction Event Listeners ---
  setupEvents() {
    const el = this.renderer.domElement;

    el.addEventListener('pointerdown', this.onPointerDown.bind(this));
    window.addEventListener('pointermove', this.onPointerMove.bind(this));
    window.addEventListener('pointerup', this.onPointerUp.bind(this));
    window.addEventListener('pointercancel', this.onPointerUp.bind(this));
    window.addEventListener('resize', this.onResize.bind(this));

    // Right-click to rotate active piece
    el.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (this.activePiece) {
        window.mondrianAudio.playRotate();
        this.rotateActivePiece();
      }
    });
  }

  updatePointerCoord(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  onPointerDown(e) {
    if (e.pointerType !== 'touch' && e.button !== 0 && e.button !== undefined) return;

    this.updatePointerCoord(e);
    this.isPointerDown = true;
    this.dragMoved = false;
    this.dragStartPos.set(e.clientX, e.clientY);
    this.lastPointerPos = { x: e.clientX, y: e.clientY };

    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch (err) {}

    // Double-click detection to return placed piece to tray
    const now = performance.now();
    const isDoubleClick = (now - this.lastClickTime < 280);
    this.lastClickTime = now;

    // If an active piece is already held: Check if user clicks board or cancels outside box
    if (this.activePiece && (this.activePiece.isHeld || this.isDragging)) {
      this.raycaster.setFromCamera(this.pointer, this.camera);

      // Check if player clicked another piece directly to switch to it
      const movableMeshes = Array.from(this.pieces.values()).map(p => p.mesh);
      const pieceIntersects = this.raycaster.intersectObjects(movableMeshes, true);
      let hitOtherPiece = null;
      if (pieceIntersects.length > 0) {
        let root = pieceIntersects[0].object;
        while (root.parent && !root.userData.piece && root.parent !== this.piecesGroup) {
          root = root.parent;
        }
        if (root.userData && root.userData.piece && root.userData.piece !== this.activePiece) {
          hitOtherPiece = root.userData.piece;
        }
      }

      if (hitOtherPiece) {
        const prev = this.activePiece;
        this.returnPieceToTray(prev);
        if (hitOtherPiece.isOnBoard) {
          window.mondrianApp.removePieceFromBoard(hitOtherPiece);
        }
        this.pickUpPiece(hitOtherPiece);
        return;
      }

      // Check if clicked inside the 8x8 box
      if (this.raycaster.ray.intersectPlane(this.dragPlane, this.intersectionPoint)) {
        const { r, c } = this.worldToGrid(this.intersectionPoint.x, this.intersectionPoint.z, this.activePiece.w, this.activePiece.h);
        if (r >= 0 && r + this.activePiece.h <= this.GRID_SIZE && c >= 0 && c + this.activePiece.w <= this.GRID_SIZE) {
          this.dropActivePiece();
          return;
        }
      }

      // User clicked outside the 8x8 box: CANCEL PICKUP!
      window.mondrianAudio.playSnap();
      this.returnPieceToTray(this.activePiece);
      return;
    }

    // Check hit on all movable pieces (both in staging bays and on board!)
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const movableMeshes = Array.from(this.pieces.values()).map(p => p.mesh);

    const intersects = this.raycaster.intersectObjects(movableMeshes, true);

    if (intersects.length > 0) {
      let root = intersects[0].object;
      while (root.parent && !root.userData.piece && root.parent !== this.piecesGroup) {
        root = root.parent;
      }
      if (root.userData && root.userData.piece) {
        const piece = root.userData.piece;

        if (isDoubleClick && piece.isOnBoard) {
          window.mondrianApp.removePieceFromBoard(piece);
          this.returnPieceToTray(piece);
          window.mondrianAudio.playSnap();
          return;
        }

        if (piece.isOnBoard) {
          window.mondrianApp.removePieceFromBoard(piece);
        }
        this.pickUpPiece(piece);
        return;
      }
    }
  }

  onPointerMove(e) {
    this.updatePointerCoord(e);

    if (Math.abs(e.clientX - this.dragStartPos.x) > 5 || Math.abs(e.clientY - this.dragStartPos.y) > 5) {
      this.dragMoved = true;
    }

    if (this.activePiece && this.isDragging) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      if (this.raycaster.ray.intersectPlane(this.dragPlane, this.intersectionPoint)) {
        this.activePiece.mesh.position.x = this.intersectionPoint.x;
        this.activePiece.mesh.position.z = this.intersectionPoint.z;
        this.updateHoverGhost();
      }
    }
  }

  onPointerUp(e) {
    if (!this.isPointerDown) return;
    this.isPointerDown = false;

    try {
      this.renderer.domElement.releasePointerCapture(e.pointerId);
    } catch (err) {}

    if (this.activePiece && this.isDragging) {
      if (this.dragMoved) {
        // Drag and drop completion
        this.dropActivePiece();
      } else {
        // Quick click without drag: keep held so user can move and click-to-place!
        this.isDragging = true;
      }
    }
  }

  launchConfetti() {
    if (typeof confetti === 'function') {
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#ef233c', '#2563eb', '#ffb703', '#ffffff', '#06d6a0', '#a855f7']
      });
    }
  }

  // --- Smooth Animation Tweens ---
  tweenTo(target, endValues, duration, onComplete = null) {
    const startValues = {};
    for (const key in endValues) {
      startValues[key] = target[key];
    }
    const startTime = performance.now();

    this.tweens.push({
      target,
      startValues,
      endValues,
      startTime,
      duration,
      onComplete
    });
  }

  updateTweens(now) {
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      const elapsed = now - tw.startTime;
      let progress = Math.min(elapsed / tw.duration, 1.0);

      // Smooth ease-out cubic
      const ease = 1 - Math.pow(1 - progress, 3);

      for (const key in tw.endValues) {
        tw.target[key] = tw.startValues[key] + (tw.endValues[key] - tw.startValues[key]) * ease;
      }

      if (progress >= 1.0) {
        this.tweens.splice(i, 1);
        if (tw.onComplete) tw.onComplete();
      }
    }
  }

  onResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.setCameraPreset(this.isTopDown ? 'topdown' : 'handheld');
  }

  setPalette(themeKey) {
    if (!Mondrian3D.PALETTES[themeKey]) return;
    this.currentTheme = themeKey;
    try {
      localStorage.setItem('mondrian_color_theme', themeKey);
    } catch (e) {}

    const pal = Mondrian3D.PALETTES[themeKey];
    this.pieces.forEach(piece => {
      const spec = pal.pieces[piece.id];
      if (spec) {
        piece.color = spec.color;
        piece.title = spec.title;

        // Recreate piece mesh with new theme material colors
        const oldMesh = piece.mesh;
        const pos = oldMesh.position.clone();
        const rot = oldMesh.rotation.clone();
        const isVis = oldMesh.visible;

        this.disposeHierarchy(oldMesh);
        this.piecesGroup.remove(oldMesh);

        const newMesh = this.createTactilePieceMesh(piece.w, piece.h, piece.color, false);
        newMesh.position.copy(pos);
        newMesh.rotation.copy(rot);
        newMesh.visible = isVis;
        newMesh.userData = { piece };
        piece.mesh = newMesh;
        this.piecesGroup.add(newMesh);
      }
    });

    if (this.lastStarterSpecs) {
      this.setupStarters(this.lastStarterSpecs);
    }

    this.updateLEDDisplay();
  }

  animate(now = performance.now()) {
    requestAnimationFrame(this.animate.bind(this));
    this.updateTweens(now);
    if (this.controls) {
      this.controls.update();
    }
    this.renderer.render(this.scene, this.camera);
  }
}

// Two Themes: Theme 1 = Classic Mondrian Primary Colors, Theme 2 = Spectrum Arcade with 11 User-Specified Colors
Mondrian3D.PALETTES = {
  classic: {
    name: 'Classic Mondrian',
    label: 'Classic',
    description: 'Authentic Piet Mondrian primary palette (sharing Red, Blue, Yellow, White)',
    pieces: {
      'red_3x4':    { color: '#E6194B', title: 'Mondrian Red 3×4',    label: 'A' },
      'blue_3x3':   { color: '#0000FF', title: 'Cobalt Blue 3×3',    label: 'B' },
      'blue_2x2':   { color: '#0000FF', title: 'Cobalt Blue 2×2',    label: 'C' },
      'yellow_2x5': { color: '#FFE119', title: 'Cadmium Yellow 2×5', label: 'D' },
      'yellow_2x4': { color: '#FFE119', title: 'Cadmium Yellow 2×4', label: 'E' },
      'yellow_2x3': { color: '#FFE119', title: 'Cadmium Yellow 2×3', label: 'F' },
      'white_1x5':  { color: '#FFFFFF', title: 'Studio White 1×5',   label: 'G' },
      'white_1x4':  { color: '#FFFFFF', title: 'Studio White 1×4',   label: 'H' }
    },
    starters: {
      'black_1x3':  { color: '#14161f', title: 'Obsidian Black 1×3' },
      'black_1x2':  { color: '#14161f', title: 'Obsidian Black 1×2' },
      'black_1x1':  { color: '#14161f', title: 'Obsidian Black 1×1' }
    }
  },
  spectrum: {
    name: 'Spectrum Arcade',
    label: 'Spectrum',
    description: '11 distinct colors from reference spectrum palette',
    pieces: {
      'red_3x4':    { color: '#E6194B', title: 'Crimson Red 3×4',        label: 'A' },
      'blue_3x3':   { color: '#0000FF', title: 'Deep Cobalt Blue 3×3',   label: 'B' },
      'blue_2x2':   { color: '#42FFF6', title: 'Electric Cyan 2×2',     label: 'C' },
      'yellow_2x5': { color: '#FFE119', title: 'Sun Gold Yellow 2×5',   label: 'D' },
      'yellow_2x4': { color: '#F58231', title: 'Vivid Orange 2×4',       label: 'E' },
      'yellow_2x3': { color: '#F032E6', title: 'Royal Magenta 2×3',     label: 'F' },
      'white_1x5':  { color: '#E6BEFF', title: 'Bright Lavender 1×5',   label: 'G' },
      'white_1x4':  { color: '#3CB44B', title: 'Neon Lime Green 1×4',   label: 'H' }
    },
    starters: {
      'black_1x3':  { color: '#008080', title: 'Deep Teal 1×3' },
      'black_1x2':  { color: '#9A6324', title: 'Rich Amber Brown 1×2' },
      'black_1x1':  { color: '#FFFFFF', title: 'Bright White 1×1' }
    }
  },
  vibrant: {
    name: 'Vibrant Studio',
    label: 'Vibrant',
    description: 'New 11-color palette with Cherry Red, Electric Blue, Emerald...',
    pieces: {
      'red_3x4':    { color: '#FF3B5C', title: 'Cherry Red 3×4',        label: 'A' },
      'blue_3x3':   { color: '#2979FF', title: 'Electric Blue 3×3',     label: 'B' },
      'blue_2x2':   { color: '#00BFA6', title: 'Tropical Emerald 2×2',  label: 'C' },
      'yellow_2x5': { color: '#FFD43B', title: 'Golden Yellow 2×5',    label: 'D' },
      'yellow_2x4': { color: '#FF8A3D', title: 'Tangerine Orange 2×4',  label: 'E' },
      'yellow_2x3': { color: '#A855F7', title: 'Royal Purple 2×3',      label: 'F' },
      'white_1x5':  { color: '#FF78B7', title: 'Bubblegum Pink 1×5',    label: 'G' },
      'white_1x4':  { color: '#70C1FF', title: 'Ice Sky Blue 1×4',      label: 'H' }
    },
    starters: {
      'black_1x3':  { color: '#8CCB45', title: 'Lime Green 1×3' },
      'black_1x2':  { color: '#795548', title: 'Chocolate Brown 1×2' },
      'black_1x1':  { color: '#E8E8E8', title: 'Pearl Silver 1×1' }
    }
  }
};

window.Mondrian3D = Mondrian3D;
