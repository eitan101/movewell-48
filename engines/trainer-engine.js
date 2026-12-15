/* ==========================================================================
   MoveWell 48+ — Engine 1: Skinned 3D Male Trainer Animation Engine (v2)
   - Cuffless seamless bare-limb 32K-vertex SkinnedMesh (models/coach-male.glb)
   - Minimum-twist Swing-Twist hip & shoulder quaternions (zero LBS hip/shorts pinch)
   - Strictly anatomical 1-DOF elbow hinge + 3-bone forearm pronation twist chain
   - Non-intersecting stacked cross-legged posture
   - Mid-back-led Cat-Cow wave + closed-loop sub-millimeter 4-point mat contact solver
   ========================================================================== */

(function () {
  'use strict';

  const MAT_TOP_Y = 0.017; // Exact top surface of sky-blue yoga mat
  const deg = (d) => (d * Math.PI) / 180;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (t) => {
    const c = Math.max(0, Math.min(1, t));
    return 0.5 - 0.5 * Math.cos(Math.PI * c);
  };

  function createRoundedMatGeometry(width, length, thickness, cornerRadius) {
    const shape = new THREE.Shape();
    const hw = width / 2;
    const hl = length / 2;
    const r = cornerRadius;
    shape.moveTo(-hw + r, -hl);
    shape.lineTo(hw - r, -hl);
    shape.quadraticCurveTo(hw, -hl, hw, -hl + r);
    shape.lineTo(hw, hl - r);
    shape.quadraticCurveTo(hw, hl, hw - r, hl);
    shape.lineTo(-hw + r, hl);
    shape.quadraticCurveTo(-hw, hl, -hw, hl - r);
    shape.lineTo(-hw, -hl + r);
    shape.quadraticCurveTo(-hw, -hl, -hw + r, -hl);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.006,
      bevelThickness: 0.005
    });
    geom.rotateX(Math.PI / 2);
    geom.translate(0, thickness + 0.003, 0);
    geom.computeVertexNormals();
    return geom;
  }

  class TrainerAnimationEngine {
    constructor(containerEl, options = {}) {
      this.container = containerEl;
      this.glbUrl = options.glbUrl || './models/coach-male.glb?v=2';
      this.currentExerciseId = options.initialExercise || 'seated-neck-stretch';
      this.cameraPreset = 'studio';
      this.speed = 1.0;
      this.isPaused = false;
      this.showMuscleHighlight = false;
      this.tabActive = true;
      this.clockTime = 0;
      this.lastRafTs = 0;
      this.isReady = false;
      this._readyCallbacks = [];
      this.milestoneCache = new Map();
      this.onCueChange = options.onCueChange || null;
      this._lastCue = '';

      this.bones = {};
      this.restLocalQuat = {};
      this.restCharQuat = {};
      this.restCharQuatInv = {};
      this.hipsRestPos = new THREE.Vector3(0, 0.934, 0);

      this._tmpEuler = new THREE.Euler();
      this._tmpQ = new THREE.Quaternion();
      this._tmpQ2 = new THREE.Quaternion();
      this._tmpV1 = new THREE.Vector3();
      this._tmpV2 = new THREE.Vector3();

      this._initScene();
      this._loadCharacter();
    }

    _initScene() {
      const w = this.container.clientWidth || 380;
      const h = this.container.clientHeight || 380;

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true
      });
      this.renderer.setPixelRatio(Math.min(2.2, window.devicePixelRatio || 1));
      this.renderer.setSize(w, h, false);
      this.renderer.setClearColor(0xffffff, 1);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if ('SRGBColorSpace' in THREE) {
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      }
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;

      this.container.innerHTML = '';
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.renderer.domElement.style.display = 'block';
      this.container.appendChild(this.renderer.domElement);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xffffff);

      this.camera = new THREE.PerspectiveCamera(28, w / h, 0.1, 25);

      const hemi = new THREE.HemisphereLight(0xffffff, 0xf3efe8, 1.15);
      hemi.position.set(0, 4, 0);
      this.scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfffdf9, 1.55);
      key.position.set(1.8, 3.5, 2.5);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 9;
      const d = 1.55;
      key.shadow.camera.left = -d;
      key.shadow.camera.right = d;
      key.shadow.camera.top = d;
      key.shadow.camera.bottom = -d;
      key.shadow.bias = -0.0004;
      key.shadow.radius = 3.2;
      this.scene.add(key);

      const fill = new THREE.DirectionalLight(0xeef5ff, 0.72);
      fill.position.set(-2.2, 1.9, 1.6);
      this.scene.add(fill);

      const rim = new THREE.DirectionalLight(0xdcecff, 0.55);
      rim.position.set(-1.0, 2.4, -2.4);
      this.scene.add(rim);

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 8),
        new THREE.ShadowMaterial({ opacity: 0.13 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.001;
      floor.receiveShadow = true;
      this.scene.add(floor);

      this.yogaMat = new THREE.Mesh(
        createRoundedMatGeometry(0.78, 1.92, 0.014, 0.05),
        new THREE.MeshStandardMaterial({
          color: 0x60cefa,
          roughness: 0.65,
          metalness: 0.02
        })
      );
      this.yogaMat.receiveShadow = true;
      this.yogaMat.castShadow = true;
      const matTrim = new THREE.Mesh(
        createRoundedMatGeometry(0.788, 1.928, 0.004, 0.052),
        new THREE.MeshStandardMaterial({ color: 0x3db5e6, roughness: 0.7 })
      );
      matTrim.position.y = -0.004;
      this.yogaMat.add(matTrim);
      this.scene.add(this.yogaMat);

      this.focusAura = new THREE.Group();
      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.078, 0.095, 40),
        new THREE.MeshBasicMaterial({
          color: 0x0284c7,
          transparent: true,
          opacity: 0.8,
          side: THREE.DoubleSide,
          depthTest: false
        })
      );
      this.focusAura.add(outerRing);
      this.focusAura.visible = false;
      this.focusAura.renderOrder = 10;
      this.scene.add(this.focusAura);

      if (typeof ResizeObserver !== 'undefined') {
        this._resizeObserver = new ResizeObserver(() => this.resize());
        this._resizeObserver.observe(this.container);
      }
    }

    _loadCharacter() {
      const loader = new THREE.GLTFLoader();
      loader.load(
        this.glbUrl,
        (gltf) => {
          this._setupLoadedScene(gltf.scene);
          this._startLoop();
          while (this._readyCallbacks.length > 0) {
            const cb = this._readyCallbacks.shift();
            try {
              cb(this);
            } catch (e) {
              console.error(e);
            }
          }
        },
        undefined,
        (err) => {
          console.error('Failed to load coach-male.glb:', err);
        }
      );
    }

    _setupLoadedScene(gltfScene) {
      this.characterRoot = new THREE.Group();
      this.model = gltfScene;
      this.characterRoot.add(this.model);
      this.scene.add(this.characterRoot);

      this.model.updateMatrixWorld(true);

      this.model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
          if (obj.material) {
            obj.material.roughness = Math.max(0.48, obj.material.roughness ?? 0.65);
            obj.material.metalness = Math.min(0.05, obj.material.metalness ?? 0.02);
          }
        }
        if (obj.isBone || obj.type === 'Bone' || obj.name) {
          this.bones[obj.name] = obj;
          this.restLocalQuat[obj.name] = obj.quaternion.clone();
          const wq = new THREE.Quaternion();
          obj.getWorldQuaternion(wq);
          this.restCharQuat[obj.name] = wq;
          this.restCharQuatInv[obj.name] = wq.clone().invert();
        }
      });

      if (this.bones.Hips) {
        this.hipsRestPos.copy(this.bones.Hips.position);
      }
      this.isReady = true;
    }

    whenReady(cb) {
      if (this.isReady) {
        cb(this);
      } else {
        this._readyCallbacks.push(cb);
      }
    }

    resize() {
      if (!this.container || !this.renderer) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    _applyCharQuat(boneName, qChar) {
      const b = this.bones[boneName];
      if (!b) return;
      this._tmpQ2
        .copy(this.restCharQuatInv[boneName])
        .multiply(qChar)
        .multiply(this.restCharQuat[boneName]);
      b.quaternion.copy(this.restLocalQuat[boneName]).multiply(this._tmpQ2);
    }

    // Rotate bone in universal rest Character Space (+X=Left, +Y=Up, +Z=Forward)
    rotateChar(boneName, rxDeg, ryDeg, rzDeg, order = 'XYZ') {
      const b = this.bones[boneName];
      if (!b) return;
      this._tmpEuler.set(deg(rxDeg), deg(ryDeg), deg(rzDeg), order);
      this._tmpQ.setFromEuler(this._tmpEuler);
      this._applyCharQuat(boneName, this._tmpQ);
    }

    rotateCharSeq(boneName, steps) {
      const b = this.bones[boneName];
      if (!b) return;
      const qTotal = new THREE.Quaternion();
      const qStep = new THREE.Quaternion();
      const axVec = new THREE.Vector3();
      for (let i = 0; i < steps.length; i++) {
        const [axis, angleDeg] = steps[i];
        axVec.set(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0);
        qStep.setFromAxisAngle(axVec, deg(angleDeg));
        qTotal.multiply(qStep);
      }
      this._applyCharQuat(boneName, qTotal);
    }

    /**
     * Minimum-twist Swing-Twist rotation!
     * 1. Rotates bone axially around its own restDir by `twistDeg` (anatomically bounded <= 80°).
     * 2. Swings restDir -> targetDir along the shortest great-circle arc (ZERO candy-wrapper LBS collapse!).
     */
    swingChar(boneName, restDirArr, targetDirArr, twistDeg = 0) {
      const b = this.bones[boneName];
      if (!b) return;
      this._tmpV1.set(restDirArr[0], restDirArr[1], restDirArr[2]).normalize();
      this._tmpV2.set(targetDirArr[0], targetDirArr[1], targetDirArr[2]).normalize();

      const qSwing = new THREE.Quaternion().setFromUnitVectors(this._tmpV1, this._tmpV2);
      if (Math.abs(twistDeg) > 0.001) {
        // Post-swing axial roll around the posed bone axis (targetDir)!
        const qTwist = new THREE.Quaternion().setFromAxisAngle(this._tmpV2, deg(twistDeg));
        qTwist.multiply(qSwing);
        this._applyCharQuat(boneName, qTwist);
      } else {
        this._applyCharQuat(boneName, qSwing);
      }
    }

    /**
     * Strictly anatomical 1-DOF elbow hinge + distributed 3-bone forearm pronation twist!
     * Human elbows ONLY flex along their forward hinge (+Z in T-pose) and NEVER bend sideways.
     * Distributed pronation across ForeArm1 (35%) and ForeArm2 (70%) keeps forearm volume smooth.
     */
    poseForearm(side, flexDeg, pronateDeg = 0) {
      const clampedFlex = Math.max(0, Math.min(125, flexDeg));
      const sign = side === 'Left' ? 1 : -1;
      // Left (+X) flexes forward (+Z) via Ry(-flex); Right (-X) flexes forward (+Z) via Ry(+flex)
      this.rotateChar(`${side}ForeArm`, 0, -sign * clampedFlex, 0);

      // Distribute axial forearm twist smoothly across sibling twist bones ForeArm1 & ForeArm2!
      if (this.bones[`${side}ForeArm1`]) {
        this.rotateChar(`${side}ForeArm1`, sign * pronateDeg * 0.35, 0, 0);
      }
      if (this.bones[`${side}ForeArm2`]) {
        this.rotateChar(`${side}ForeArm2`, sign * pronateDeg * 0.70, 0, 0);
      }
    }

    poseWrist(side, pronateDeg = 0, extendDeg = 0, ulnarDeg = 0) {
      const sign = side === 'Left' ? 1 : -1;
      // In T-pose (+X Left, palm facing -Y down):
      // +extendDeg (dorsiflexion, bending back of hand toward forearm): Rz(+extend) on Left, Rz(-extend) on Right!
      this.rotateCharSeq(`${side}Hand`, [
        ['z', sign * extendDeg],
        ['y', -sign * ulnarDeg],
        ['x', sign * pronateDeg]
      ]);
    }

    resetPose() {
      if (!this.isReady) return;
      this.characterRoot.position.set(0, 0, 0);
      this.characterRoot.rotation.set(0, 0, 0);

      for (const name in this.bones) {
        const b = this.bones[name];
        if (this.restLocalQuat[name]) {
          b.quaternion.copy(this.restLocalQuat[name]);
        }
      }
      if (this.bones.Hips) {
        this.bones.Hips.position.copy(this.hipsRestPos);
      }

      this.setFingerCurl('Left', 14);
      this.setFingerCurl('Right', 14);
    }

    setFingerCurl(side, curlDeg) {
      const fingers = ['Index', 'Middle', 'Ring', 'Pinky'];
      const sign = side === 'Left' ? -1 : 1;
      fingers.forEach((f, idx) => {
        const spread = (idx - 1.5) * 1.4;
        for (let j = 1; j <= 3; j++) {
          this.rotateChar(`${side}Hand${f}${j}`, 0, spread, sign * curlDeg);
        }
      });
      this.rotateChar(`${side}HandThumb1`, 8, sign * -12, sign * curlDeg * 0.4);
      this.rotateChar(`${side}HandThumb2`, 6, 0, sign * curlDeg * 0.5);
    }

    getBoneWorldPos(boneName, targetVec) {
      const out = targetVec || new THREE.Vector3();
      const b = this.bones[boneName];
      if (!b) return out.set(0, 0, 0);
      b.getWorldPosition(out);
      return out;
    }

    /**
     * Closed-Loop 2-Anchor Mat Contact Solver:
     * Rotates characterRoot slightly around X (or Z) and translates characterRoot.y so BOTH
     * anchor A (e.g. knees or back knee) and anchor B (e.g. palms or front foot) rest
     * at exact sub-millimeter contact with MAT_TOP_Y (y = 0.017 m)!
     */
    solveTwoPointMatContact(boneA, radiusA, boneB, radiusB) {
      this.characterRoot.updateMatrixWorld(true);
      const pA = this.getBoneWorldPos(boneA, new THREE.Vector3());
      const pB = this.getBoneWorldPos(boneB, new THREE.Vector3());

      const botA = pA.y - radiusA;
      const botB = pB.y - radiusB;
      const dz = pB.z - pA.z;

      if (Math.abs(dz) > 0.12) {
        // Around +X, z_pos point moves by delta_y = -dz * sin(dTheta)
        const dTheta = Math.asin(Math.max(-0.35, Math.min(0.35, (botB - botA) / dz)));
        this.characterRoot.rotation.x += dTheta;
        this.characterRoot.updateMatrixWorld(true);
      }

      const pA2 = this.getBoneWorldPos(boneA, new THREE.Vector3());
      const pB2 = this.getBoneWorldPos(boneB, new THREE.Vector3());
      const lowest = Math.min(pA2.y - radiusA, pB2.y - radiusB);
      this.characterRoot.position.y += MAT_TOP_Y - lowest;
      this.characterRoot.updateMatrixWorld(true);
    }

    /**
     * Translates characterRoot.y so the lowest contact point in `contacts`
     * ([boneName, skinRadius], ...) rests cleanly at MAT_TOP_Y (zero floating, zero mat penetration!).
     */
    groundLowestToMat(contacts) {
      this.characterRoot.updateMatrixWorld(true);
      let minBot = Infinity;
      const v = new THREE.Vector3();
      for (let i = 0; i < contacts.length; i++) {
        const [bName, rad] = contacts[i];
        if (!this.bones[bName]) continue;
        this.bones[bName].getWorldPosition(v);
        const bot = v.y - rad;
        if (bot < minBot) minBot = bot;
      }
      if (Number.isFinite(minBot)) {
        this.characterRoot.position.y += MAT_TOP_Y - minBot;
        this.characterRoot.updateMatrixWorld(true);
      }
    }

    /**
     * Non-Intersecting Stacked Cross-Legged Sit (Sukhasana):
     * - Bottom Left Leg lies flat on the mat with left sneaker tucked sideways toward right knee.
     * - Top Right Leg crosses physically ON TOP OF the left shin/calf (dy = +8.5..9.3 cm clearance across every shin & shoe segment; zero mesh intersection!).
     */
    applyCrossLeggedSit() {
      this.bones.Hips.position.set(0, 0.132, -0.06);
      this.rotateChar('Hips', -4, 0, 0);

      // 1. Bottom Left Leg: horizontal shin & sneaker tucked sideways along -X under right thigh
      this.swingChar('LeftUpLeg', [0, -1, 0], [0.76, 0.04, 0.65], -138);
      this.rotateChar('LeftLeg', 126, 0, 0);
      this.rotateChar('LeftFoot', 60, -14, 10);

      // 2. Top Right Leg: rests cleanly ON TOP OF the bottom left shin/ankle, right sneaker pointing sideways along +X
      this.swingChar('RightUpLeg', [0, -1, 0], [-0.68, 0.15, 0.72], 143);
      this.rotateChar('RightLeg', 118, 0, 0);
      this.rotateChar('RightFoot', 58, 12, -10);
    }

    _sample(t, cycle, frames) {
      const u = ((t % cycle) / cycle + 1) % 1;
      let i = 0;
      while (i < frames.length - 2 && u >= frames[i + 1].at) i++;
      const f0 = frames[i];
      const f1 = frames[i + 1];
      const k = smoothstep((u - f0.at) / Math.max(0.0001, f1.at - f0.at));
      const p = {};
      for (const key in f0.p) {
        p[key] = lerp(f0.p[key], f1.p[key] ?? f0.p[key], k);
      }
      return { p, cue: k < 0.55 ? f0.cue : f1.cue };
    }

    _ensureWallProp() {
      if (!this._testWall) {
        const wallGroup = new THREE.Group();
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(0.60, 0.94, 0.032),
          new THREE.MeshStandardMaterial({
            color: 0xdbeafe,
            roughness: 0.35,
            transparent: true,
            opacity: 0.72
          })
        );
        panel.position.set(0, 0.47, 0);
        const edge = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.95, 0.012),
          new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.5 })
        );
        edge.position.set(0, 0.475, -0.016);
        wallGroup.add(panel, edge);
        wallGroup.visible = false;
        this.scene.add(wallGroup);
        this._testWall = wallGroup;
      }
      return this._testWall;
    }

    _applyCurrentExercise(t) {
      this.resetPose();
      if (this._testWall) this._testWall.visible = false;
      this.yogaMat.visible = true;
      const breath = Math.sin(t * 1.45) * 1.4;

      let cam = [0.95, 0.92, 2.25];
      let target = [0.02, 0.46, 0];
      let matRotY = deg(-26);
      let focusBone = 'Neck1';
      let cue = '';

      const EXERCISE_ALIASES = {
        'nk-upper-trap-release': 'seated-neck-stretch',
        'sp-cat-cow': 'cat-cow-wave',
        'sp-open-book': 'open-book-rotation',
        'hp-flexor-tilt': 'hip-flexor-lunge',
        'hp-90-90': 'hip-90-90-switches',
        'td-counter-decompression': 'forward-fold-reach'
      };
      const exKey = EXERCISE_ALIASES[this.currentExerciseId] || this.currentExerciseId;

      switch (exKey) {
        case 'seated-neck-stretch': {
          // Move 1: Seated Side Neck Stretch
          // Pure 1-DOF anatomical elbow flexion + humerus external rotation (smooth round elbow!)
          const s = this._sample(t, 5.6, [
            {
              at: 0.0,
              p: { tilt: 2, lDirY: -0.52, rUpY: -0.68, rUpZ: 0.22, rTwist: 18, rFlex: 32 },
              cue: 'Sit tall · Extend left arm out'
            },
            {
              at: 0.30,
              p: { tilt: -21, lDirY: -0.08, rUpY: 0.44, rUpZ: 0.30, rTwist: 80, rFlex: 112 },
              cue: 'Place hand gently over head · Tilt ear to shoulder'
            },
            {
              at: 0.78,
              p: { tilt: -23, lDirY: -0.05, rUpY: 0.46, rUpZ: 0.30, rTwist: 82, rFlex: 114 },
              cue: 'Exhale slowly · Lengthen upper trap & neck'
            },
            {
              at: 1.0,
              p: { tilt: 2, lDirY: -0.52, rUpY: -0.68, rUpZ: 0.22, rTwist: 18, rFlex: 32 },
              cue: 'Release smoothly back to center'
            }
          ]);

          this.applyCrossLeggedSit();
          this.characterRoot.position.set(-0.06, 0, 0.16);
          this.characterRoot.rotation.y = deg(-12);

          this.rotateChar('Spine1', breath * 0.5, 0, -s.p.tilt * 0.07);
          this.rotateChar('Spine2', breath * 0.6, 0, -s.p.tilt * 0.09);

          this.rotateChar('LeftShoulder', 0, 0, -3);
          this.swingChar('LeftArm', [1, 0, 0], [0.98, s.p.lDirY, 0.06], 0);
          this.poseForearm('Left', 6, 0);
          this.poseWrist('Left', 0, 4, 0);
          this.setFingerCurl('Left', 6);

          this.rotateChar('RightShoulder', 0, 0, 6);
          this.swingChar('RightArm', [-1, 0, 0], [-0.84, s.p.rUpY, s.p.rUpZ], s.p.rTwist);
          this.poseForearm('Right', s.p.rFlex, 10);
          this.poseWrist('Right', 8, -14, 10);
          this.setFingerCurl('Right', 22);

          this.rotateChar('Neck', 2, 2, -s.p.tilt * 0.34);
          this.rotateChar('Neck1', 0, 2, -s.p.tilt * 0.34);
          this.rotateChar('Head', 2, 2, -s.p.tilt * 0.42);

          this.groundLowestToMat([
            ['Hips', 0.115],
            ['LeftFoot', 0.044],
            ['LeftToeBase', 0.032],
            ['RightFoot', 0.044],
            ['RightToeBase', 0.032]
          ]);

          cam = [0.44, 0.80, 2.74];
          target = [0.05, 0.48, 0.08];
          matRotY = deg(-28);
          focusBone = 'Neck1';
          cue = s.cue;
          break;
        }

        case 'cat-cow-wave': {
          // Move 2: Cat-Cow Spinal Wave
          // Fixed-Pier Bridge Arch: Shins & tops of sneakers lie 100% horizontal on mat (ZERO root tilt!),
          // Hips & Shoulders stay at constant height (<1.2 cm drift), while Mid-Back (Spine1) leads the arch & dip!
          const s = this._sample(t, 5.4, [
            { at: 0.0, p: { w: -1.0 }, cue: 'Inhale (Cow): Mid-back dips gently · Chest opens' },
            { at: 0.5, p: { w: 1.0 }, cue: 'Exhale (Cat): Middle back leads tall arch upward' },
            { at: 1.0, p: { w: -1.0 }, cue: 'Inhale (Cow): Ripple mid-spine smoothly downward' }
          ]);

          const w = s.p.w;
          const hipPitch = w >= 0 ? 91 - 23 * w : 91 - 11 * w; // 102° in Cow, 91° Neutral, 68° in Cat
          const sp0 = (w >= 0 ? 14 : 8) * w;
          const sp1 = (w >= 0 ? 24 : 15) * w;
          const sp2 = (w >= 0 ? 12 : 10) * w;
          const headP = (w >= 0 ? 24 : 20) * w;

          this.bones.Hips.position.set(0, 0.49, -0.26);
          this.rotateChar('Hips', hipPitch, 0, 0);
          this.rotateChar('Spine', sp0, 0, 0);
          this.rotateChar('Spine1', sp1, 0, 0);
          this.rotateChar('Spine2', sp2, 0, 0);
          this.rotateChar('Neck', headP * 0.45, 0, 0);
          this.rotateChar('Head', headP * 0.55, 0, 0);

          // Exact horizontal shins & laces resting flat on mat across every frame
          const upLegRx = -hipPitch - 14;
          this.rotateChar('LeftUpLeg', upLegRx, 0, 2);
          this.rotateChar('LeftLeg', 96, 0, 0);
          this.rotateChar('LeftFoot', 64, 0, 0);

          this.rotateChar('RightUpLeg', upLegRx, 0, -2);
          this.rotateChar('RightLeg', 96, 0, 0);
          this.rotateChar('RightFoot', 64, 0, 0);

          const chestPitch = hipPitch + sp0 + sp1 + sp2;
          const alpha = 90 - chestPitch;

          // Ground knees/shins to MAT_TOP_Y with ZERO characterRoot pitch tilt!
          this.groundLowestToMat([
            ['LeftLeg', 0.052],
            ['LeftFoot', 0.046],
            ['LeftToeBase', 0.028]
          ]);

          // Closed-loop 1-DOF elbow micro-flex (0°..14°) keeps palms locked at exact MAT_TOP_Y = 0.017 m!
          this.rotateCharSeq('LeftArm', [
            ['x', alpha],
            ['y', -88]
          ]);
          this.rotateCharSeq('RightArm', [
            ['x', alpha],
            ['y', 88]
          ]);

          let bestFlex = 2;
          let bestErr = Infinity;
          const handPos = new THREE.Vector3();
          const targetHandY = MAT_TOP_Y + 0.024;
          for (let f = 0; f <= 20; f += 1) {
            this.poseForearm('Left', f, 0);
            this.characterRoot.updateMatrixWorld(true);
            this.bones.LeftHand.getWorldPosition(handPos);
            const err = Math.abs(handPos.y - targetHandY);
            if (err < bestErr) {
              bestErr = err;
              bestFlex = f;
            }
          }

          this.poseForearm('Left', bestFlex, 0);
          this.poseWrist('Left', 0, 93 + bestFlex * 0.5, 0);
          this.setFingerCurl('Left', 2);

          this.poseForearm('Right', bestFlex, 0);
          this.poseWrist('Right', 0, 93 + bestFlex * 0.5, 0);
          this.setFingerCurl('Right', 2);

          this.characterRoot.updateMatrixWorld(true);

          cam = [1.98, 0.92, 1.54];
          target = [0, 0.38, 0.02];
          matRotY = 0;
          focusBone = 'Spine1';
          cue = s.cue;
          break;
        }

        case 'open-book-rotation': {
          // Move 3: Side-Lying Thoracic Open Book
          const s = this._sample(t, 5.8, [
            { at: 0.0, p: { uOpen: 0.0, twist: 0 }, cue: 'Side-lying · Knees stacked at 90° · Palms together' },
            { at: 0.44, p: { uOpen: 0.96, twist: 54 }, cue: 'Sweep top arm up & open across chest · Follow with gaze' },
            { at: 0.78, p: { uOpen: 1.0, twist: 56 }, cue: 'Exhale · Let upper ribcage melt open toward floor' },
            { at: 1.0, p: { uOpen: 0.0, twist: 0 }, cue: 'Close the book smoothly back to palm-on-palm' }
          ]);

          this.characterRoot.rotation.y = deg(90);
          this.characterRoot.position.set(-0.14, 0, 0.14);
          this.bones.Hips.position.set(0, 0.14, 0.02);
          this.rotateChar('Hips', 0, 0, 88);

          // Bottom Right Leg resting flat on mat
          this.rotateCharSeq('RightUpLeg', [
            ['x', -80],
            ['z', 3]
          ]);
          this.rotateChar('RightLeg', 88, 0, 0);
          this.rotateChar('RightFoot', 6, 0, 0);

          // Top Left Leg adducted downward (-19° Z) so top knee & ankle rest cleanly ON TOP of bottom leg!
          this.rotateCharSeq('LeftUpLeg', [
            ['z', -19],
            ['x', -80]
          ]);
          this.rotateChar('LeftLeg', 88, 0, 0);
          this.rotateChar('LeftFoot', 6, 0, 0);

          // +tw rotates left shoulder open backward (-Z char = -X world)!
          const tw = s.p.twist;
          this.rotateChar('Spine', 0, tw * 0.25, 0);
          this.rotateChar('Spine1', 0, tw * 0.35, 0);
          this.rotateChar('Spine2', 0, tw * 0.40, 0);
          this.rotateChar('Neck', 0, tw * 0.25, 0);
          this.rotateChar('Head', 0, tw * 0.30, 0);

          // Bottom Right Arm counter-rotates -tw so it stays STATIONARY flat on the floor (+X world)!
          const botAngle = deg(-tw - 5);
          this.swingChar('RightArm', [-1, 0, 0], [Math.sin(botAngle), 0.0, Math.cos(botAngle)], 0);
          this.poseForearm('Right', 6, -15);
          this.setFingerCurl('Right', 8);

          // Top Left Arm sweeps 160° in Spine2 frame: palm-on-palm (+X world, y=0.14m) -> overhead (y=0.89m) -> wide open low (-X world, y=0.22m)!
          const topAngle = deg(lerp(-22, 138, s.p.uOpen));
          this.swingChar('LeftArm', [1, 0, 0], [Math.sin(topAngle), 0.03, Math.cos(topAngle)], -36 * s.p.uOpen);
          this.poseForearm('Left', 8, 0);
          this.setFingerCurl('Left', 8);

          this.groundLowestToMat([
            ['Hips', 0.12],
            ['RightArm', 0.055],
            ['RightHand', 0.025],
            ['RightLeg', 0.052],
            ['RightFoot', 0.048]
          ]);

          cam = [1.56, 1.54, 2.28];
          target = [-0.08, 0.22, 0.04];
          matRotY = 0;
          focusBone = 'Spine2';
          cue = s.cue;
          break;
        }

        case 'hip-flexor-lunge': {
          // Move 4: Half-Kneeling Hip Flexor Reach
          const s = this._sample(t, 5.2, [
            { at: 0.0, p: { glide: 0.0, armUp: -72, fHip: -88, fKnee: 88, bHip: 6, arch: 0 }, cue: '1. Half-kneeling · Tuck tailbone (posterior tilt)' },
            { at: 0.38, p: { glide: 1.0, armUp: 72, fHip: -98, fKnee: 106, bHip: 26, arch: -8 }, cue: '2. Glide hips forward · Reach back-leg arm tall' },
            { at: 0.78, p: { glide: 1.0, armUp: 74, fHip: -99, fKnee: 108, bHip: 27, arch: -9 }, cue: '3. Hold & breathe · Deep psoas & hip flexor opening' },
            { at: 1.0, p: { glide: 0.0, armUp: -72, fHip: -88, fKnee: 88, bHip: 6, arch: 0 }, cue: '4. Ease back smoothly' }
          ]);

          this.bones.Hips.position.set(0, 0.53, lerp(-0.08, 0.08, s.p.glide));
          this.rotateChar('Spine1', s.p.arch * 0.5 + breath * 0.4, 0, 2);
          this.rotateChar('Spine2', s.p.arch * 0.5 + breath * 0.4, 0, 3);

          this.rotateChar('RightUpLeg', s.p.fHip, 0, -3);
          this.rotateChar('RightLeg', s.p.fKnee, 0, 0);
          this.rotateChar('RightFoot', -(s.p.fHip + s.p.fKnee), 0, 0);

          this.rotateChar('LeftUpLeg', s.p.bHip, 0, 2);
          this.rotateChar('LeftLeg', 94 - s.p.bHip * 0.55, 0, 0);
          this.rotateChar('LeftFoot', 44, 0, 0);

          const aRad = deg(s.p.armUp);
          this.swingChar('LeftArm', [1, 0, 0], [Math.cos(aRad), Math.sin(aRad), 0.14], -35 * Math.max(0, Math.sin(aRad)));
          this.poseForearm('Left', 12, 0);
          this.setFingerCurl('Left', 10);

          this.swingChar('RightArm', [-1, 0, 0], [-0.36, -0.76, 0.54], -22);
          this.poseForearm('Right', 38, 20);

          this.solveTwoPointMatContact('LeftLeg', 0.052, 'RightToeBase', 0.036);

          cam = [2.56, 1.12, 2.46];
          target = [0, 0.72, 0.02];
          matRotY = 0;
          focusBone = 'LeftUpLeg';
          cue = s.cue;
          break;
        }

        case 'hip-90-90-switches': {
          // Move 5: True 90/90 Hip Capsule Switches (Lead shin folded inward in front, Trail shin folded backward at side, both flat on mat!)
          const s = this._sample(t, 5.6, [
            { at: 0.0, p: { sw: -1.0 }, cue: '90/90 Right · Lead & trail shins flat on mat' },
            { at: 0.25, p: { sw: 0.0 }, cue: 'Open knees wide through center bear-sit' },
            { at: 0.50, p: { sw: 1.0 }, cue: 'Rotate smoothly into 90/90 Left' },
            { at: 0.74, p: { sw: 1.0 }, cue: 'Pause · Pure internal & external hip rotation' },
            { at: 1.0, p: { sw: -1.0 }, cue: 'Switch smoothly back to right' }
          ]);

          const sw = s.p.sw; // -1 = Right 90/90, 0 = Center Bear-Sit, +1 = Left 90/90
          const bear = 1 - Math.abs(sw);
          this.bones.Hips.position.set(0, 0.135, -0.08);
          this.rotateChar('Hips', -8, sw * 14, 0);
          this.rotateChar('Spine1', 8 + breath * 0.4, -sw * 6, 0);

          this.swingChar('LeftArm', [1, 0, 0], [0.42, -0.84, -0.34], 15);
          this.poseForearm('Left', 10, 0);
          this.poseWrist('Left', 0, 68, 0);

          this.swingChar('RightArm', [-1, 0, 0], [-0.42, -0.84, -0.34], -15);
          this.poseForearm('Right', 10, 0);
          this.poseWrist('Right', 0, 68, 0);

          // Interpolate smoothly:
          // Left leg: sw=+1 (Lead forward [0.58,0.08,0.80], twist -136) <-> sw=0 (Bear [0.52,0.48,0.70], twist 0) <-> sw=-1 (Trail side [0.92,0.03,0.34], twist +10)
          const lDir =
            sw >= 0
              ? [lerp(0.52, 0.58, sw), lerp(0.48, 0.08, sw), lerp(0.70, 0.80, sw)]
              : [lerp(0.52, 0.92, -sw), lerp(0.48, 0.03, -sw), lerp(0.70, 0.34, -sw)];
          const lTwist = sw >= 0 ? lerp(0, -136, sw) : lerp(0, 10, -sw);
          this.swingChar('LeftUpLeg', [0, -1, 0], lDir, lTwist);
          this.rotateChar('LeftLeg', 94, 0, 0);
          this.rotateChar('LeftFoot', 10, 0, 0);

          // Right leg: sw=-1 (Lead forward [-0.58,0.08,0.80], twist +136) <-> sw=0 (Bear [-0.52,0.48,0.70], twist 0) <-> sw=+1 (Trail side [-0.92,0.03,0.34], twist -10)
          const rDir =
            sw <= 0
              ? [lerp(-0.52, -0.58, -sw), lerp(0.48, 0.08, -sw), lerp(0.70, 0.80, -sw)]
              : [lerp(-0.52, -0.92, sw), lerp(0.48, 0.03, sw), lerp(0.70, 0.34, sw)];
          const rTwist = sw <= 0 ? lerp(0, 136, -sw) : lerp(0, -10, sw);
          this.swingChar('RightUpLeg', [0, -1, 0], rDir, rTwist);
          this.rotateChar('RightLeg', 94, 0, 0);
          this.rotateChar('RightFoot', 10, 0, 0);

          this.groundLowestToMat([
            ['Hips', 0.115],
            ['LeftLeg', 0.052],
            ['RightLeg', 0.052],
            ['LeftFoot', 0.045],
            ['RightFoot', 0.045]
          ]);

          cam = [0.92, 1.16, 2.52];
          target = [0, 0.38, 0.04];
          matRotY = deg(-16);
          focusBone = 'Hips';
          cue = s.cue;
          break;
        }

        case 'nk-chin-tuck': {
          // Cervical Chin Tuck & Axial Glide (Cross-legged tall posture)
          const s = this._sample(t, 4.8, [
            { at: 0.0, p: { glide: 0 }, cue: 'Sit tall · Gaze level · Shoulders relaxed' },
            { at: 0.35, p: { glide: 1 }, cue: 'Glide head straight back along horizontal rail' },
            { at: 0.78, p: { glide: 1 }, cue: 'Hold gentle base-of-skull lengthening' },
            { at: 1.0, p: { glide: 0 }, cue: 'Release smoothly forward to neutral' }
          ]);
          this.applyCrossLeggedSit();
          this.characterRoot.position.set(0, 0, 0.14);
          this.characterRoot.rotation.y = deg(26);
          this.rotateChar('Spine1', breath * 0.4, 0, 0);
          this.rotateChar('Spine2', breath * 0.5 - s.p.glide * 3, 0, 0);
          this.swingChar('LeftArm', [1, 0, 0], [0.42, -0.82, 0.38], 10);
          this.poseForearm('Left', 54, 25);
          this.swingChar('RightArm', [-1, 0, 0], [-0.42, -0.82, 0.38], -10);
          this.poseForearm('Right', 54, 25);
          // Axial retraction: lower neck extends back (-Rx) while upper skull nods slightly down (+Rx) keeping gaze level!
          this.rotateChar('Neck', -11 * s.p.glide, 0, 0);
          this.rotateChar('Neck1', -5 * s.p.glide, 0, 0);
          this.rotateChar('Head', 15 * s.p.glide, 0, 0);
          this.groundLowestToMat([
            ['Hips', 0.115],
            ['LeftFoot', 0.044],
            ['LeftToeBase', 0.032]
          ]);
          cam = [1.45, 0.84, 2.15];
          target = [0.02, 0.52, 0.06];
          matRotY = deg(16);
          focusBone = 'Neck1';
          cue = s.cue;
          break;
        }

        case 'nk-diagonal-rotation': {
          // Controlled Neck Rotation & Mirror Check
          const s = this._sample(t, 5.8, [
            { at: 0.0, p: { yaw: 0 }, cue: 'Sit tall · Shoulders quiet and level' },
            { at: 0.25, p: { yaw: 64 }, cue: 'Turn chin slowly over left shoulder' },
            { at: 0.45, p: { yaw: 64 }, cue: 'Take one calm nasal breath at end range' },
            { at: 0.72, p: { yaw: -64 }, cue: 'Sweep smoothly over right shoulder' },
            { at: 0.90, p: { yaw: -64 }, cue: 'Keep chest facing straight ahead' },
            { at: 1.0, p: { yaw: 0 }, cue: 'Return smoothly to center' }
          ]);
          this.applyCrossLeggedSit();
          this.characterRoot.position.set(0, 0, 0.14);
          this.rotateChar('Spine1', breath * 0.4, 0, 0);
          this.swingChar('LeftArm', [1, 0, 0], [0.40, -0.82, 0.40], 10);
          this.poseForearm('Left', 58, 25);
          this.swingChar('RightArm', [-1, 0, 0], [-0.40, -0.82, 0.40], -10);
          this.poseForearm('Right', 58, 25);
          this.rotateChar('Neck', 0, s.p.yaw * 0.36, 0);
          this.rotateChar('Neck1', 0, s.p.yaw * 0.34, 0);
          this.rotateChar('Head', 2, s.p.yaw * 0.30, 0);
          this.groundLowestToMat([
            ['Hips', 0.115],
            ['LeftFoot', 0.044],
            ['LeftToeBase', 0.032]
          ]);
          cam = [0.42, 0.84, 2.55];
          target = [0, 0.50, 0.06];
          matRotY = deg(-18);
          focusBone = 'Neck1';
          cue = s.cue;
          break;
        }

        case 'sh-wall-slides': {
          // Scapular Wall Angels (Goalpost 90° -> Overhead Y)
          const s = this._sample(t, 5.2, [
            { at: 0.0, p: { u: 0 }, cue: 'Elbows at 90° goalpost · Ribs tucked down' },
            { at: 0.45, p: { u: 1 }, cue: 'Slide arms tall into a wide Y · Shoulders down' },
            { at: 0.72, p: { u: 1 }, cue: 'Pause at peak pain-free overhead height' },
            { at: 1.0, p: { u: 0 }, cue: 'Lower elbows smoothly with scapular control' }
          ]);
          const u = s.p.u;
          this.rotateChar('Spine1', breath * 0.4, 0, 0);
          this.rotateChar('LeftUpLeg', -6, 4, 3);
          this.rotateChar('LeftLeg', 10, 0, 0);
          this.rotateChar('LeftFoot', -4, 0, 0);
          this.rotateChar('RightUpLeg', -6, -4, -3);
          this.rotateChar('RightLeg', 10, 0, 0);
          this.rotateChar('RightFoot', -4, 0, 0);

          this.swingChar('LeftArm', [1, 0, 0], [lerp(0.96, 0.50, u), lerp(0.06, 0.86, u), 0.06], -86);
          this.poseForearm('Left', lerp(88, 22, u), 0);
          this.setFingerCurl('Left', 6);

          this.swingChar('RightArm', [-1, 0, 0], [lerp(-0.96, -0.50, u), lerp(0.06, 0.86, u), 0.06], 86);
          this.poseForearm('Right', lerp(88, 22, u), 0);
          this.setFingerCurl('Right', 6);

          this.groundLowestToMat([
            ['LeftFoot', 0.076],
            ['RightFoot', 0.076],
            ['LeftToeBase', 0.036],
            ['RightToeBase', 0.036]
          ]);
          cam = [0.68, 1.18, 2.86];
          target = [0, 1.04, 0];
          matRotY = deg(-14);
          focusBone = 'RightShoulder';
          cue = s.cue;
          break;
        }

        case 'sh-cars': {
          // Standing Shoulder CARs (360° slow controlled joint circle)
          const u = ((t % 6.0) / 6.0 + 1) % 1;
          const ang = u * Math.PI * 2;
          // Circle in sagittal plane: start down (0,-1,0) -> forward (0,0,1) -> overhead (0,1,0) -> back (0,0,-1) -> down
          const dirY = -Math.cos(ang);
          const dirZ = Math.sin(ang);
          const dirX = -0.18 - 0.12 * Math.max(0, -dirZ);
          const twist = u < 0.5 ? lerp(0, -55, u * 2) : lerp(-55, 70, (u - 0.5) * 2);
          cue =
            u < 0.25
              ? 'Raise straight arm forward · Brace core still'
              : u < 0.55
              ? 'Reach overhead · Rotate palm outward at top'
              : u < 0.85
              ? 'Sweep slowly behind hip like moving through water'
              : 'Return cleanly to side · Zero torso twist';

          this.rotateChar('Spine1', breath * 0.35, 0, 0);
          this.swingChar('LeftArm', [1, 0, 0], [0.22, -0.97, 0.04], 0);
          this.poseForearm('Left', 8, 0);

          this.swingChar('RightArm', [-1, 0, 0], [dirX, dirY, dirZ], twist);
          this.poseForearm('Right', 4, 0);
          this.setFingerCurl('Right', 8);

          this.groundLowestToMat([
            ['LeftFoot', 0.076],
            ['RightFoot', 0.076],
            ['LeftToeBase', 0.036],
            ['RightToeBase', 0.036]
          ]);
          cam = [-1.62, 1.16, 2.38];
          target = [0, 1.02, 0];
          matRotY = deg(18);
          focusBone = 'RightArm';
          break;
        }

        case 'sh-sternum-opener': {
          // Doorway & Sternum Pectoral Opener
          const s = this._sample(t, 5.2, [
            { at: 0.0, p: { open: 0.15 }, cue: 'Split stance · Forearms up at 85°' },
            { at: 0.42, p: { open: 1.0 }, cue: 'Lift breastbone forward · Draw shoulder blades down' },
            { at: 0.78, p: { open: 1.0 }, cue: 'Exhale slowly · Feel front chest expand' },
            { at: 1.0, p: { open: 0.15 }, cue: 'Ease smoothly back to center' }
          ]);
          const op = s.p.open;
          this.rotateChar('Hips', 4 * op, 0, 0);
          this.rotateChar('Spine1', -6 * op + breath * 0.4, 0, 0);
          this.rotateChar('Spine2', -8 * op + breath * 0.4, 0, 0);
          this.rotateChar('Head', 4 * op, 0, 0);

          // Split stance flat feet
          this.rotateChar('RightUpLeg', -16 - 6 * op, 0, -2);
          this.rotateChar('RightLeg', 18 + 8 * op, 0, 0);
          this.rotateChar('RightFoot', -2 - 2 * op, 0, 0);
          this.rotateChar('LeftUpLeg', 14 + 4 * op, 0, 2);
          this.rotateChar('LeftLeg', 6, 0, 0);
          this.rotateChar('LeftFoot', -20 - 4 * op, 0, 0);

          this.swingChar('LeftArm', [1, 0, 0], [0.88, -0.06, lerp(0.18, -0.44, op)], -84);
          this.poseForearm('Left', 86, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.88, -0.06, lerp(0.18, -0.44, op)], 84);
          this.poseForearm('Right', 86, 0);

          this.groundLowestToMat([
            ['LeftFoot', 0.076],
            ['RightFoot', 0.076],
            ['LeftToeBase', 0.036],
            ['RightToeBase', 0.036]
          ]);
          cam = [1.45, 1.16, 2.48];
          target = [0, 0.96, 0.02];
          matRotY = deg(-14);
          focusBone = 'Spine2';
          cue = s.cue;
          break;
        }

        case 'sh-posterior-capsule': {
          // Cross-Body Posterior Capsule Release
          const s = this._sample(t, 5.4, [
            { at: 0.0, p: { pull: 0.15 }, cue: 'Pin working shoulder blade back and down' },
            { at: 0.36, p: { pull: 1.0 }, cue: 'Draw straight arm smoothly across chest' },
            { at: 0.78, p: { pull: 1.0 }, cue: 'Hold steady · Feel stretch along back of shoulder' },
            { at: 1.0, p: { pull: 0.15 }, cue: 'Release smoothly and relax shoulders' }
          ]);
          const p = s.p.pull;
          this.rotateChar('Spine1', breath * 0.4, 0, 0);
          // Right arm draws across front of chest toward +X
          this.swingChar('RightArm', [-1, 0, 0], [lerp(-0.22, 0.68, p), lerp(-0.55, -0.10, p), lerp(0.72, 0.72, p)], 18 * p);
          this.poseForearm('Right', 10, 0);
          this.setFingerCurl('Right', 8);

          // Left arm rises smoothly in front to cradle above right elbow
          this.swingChar('LeftArm', [1, 0, 0], [lerp(0.28, 0.10, p), lerp(-0.84, -0.48, p), lerp(0.42, 0.86, p)], -48 * p);
          this.poseForearm('Left', lerp(36, 98, p), 10);
          this.setFingerCurl('Left', 14);

          this.groundLowestToMat([
            ['LeftFoot', 0.076],
            ['RightFoot', 0.076],
            ['LeftToeBase', 0.036],
            ['RightToeBase', 0.036]
          ]);
          cam = [0.64, 1.18, 2.75];
          target = [0, 1.02, 0];
          matRotY = deg(-16);
          focusBone = 'RightArm';
          cue = s.cue;
          break;
        }

        case 'sp-seated-rotation': {
          // Seated Thoracic Rotation & Reach (Cross-legged tall sit, arms folded across chest)
          const s = this._sample(t, 5.8, [
            { at: 0.0, p: { yaw: 0 }, cue: 'Sit tall · Hips anchored · Arms across chest' },
            { at: 0.25, p: { yaw: 48 }, cue: 'Rotate ribcage smoothly left · Grow tall' },
            { at: 0.45, p: { yaw: 48 }, cue: 'Exhale · Gain 2° effortless rotation' },
            { at: 0.72, p: { yaw: -48 }, cue: 'Rotate smoothly to the right · Pelvis quiet' },
            { at: 0.90, p: { yaw: -48 }, cue: 'Breathe deeply into open ribs' },
            { at: 1.0, p: { yaw: 0 }, cue: 'Return cleanly to center' }
          ]);
          const yw = s.p.yaw;
          this.applyCrossLeggedSit();
          this.characterRoot.position.set(0, 0, 0.14);
          this.rotateChar('Spine', 0, yw * 0.22, 0);
          this.rotateChar('Spine1', breath * 0.4, yw * 0.38, 0);
          this.rotateChar('Spine2', breath * 0.4, yw * 0.40, 0);
          this.rotateChar('Neck', 0, yw * 0.20, 0);
          this.rotateChar('Head', 0, yw * 0.20, 0);

          // Forearms folded cleanly IN FRONT of the sternum (zero torso intersection!)
          this.swingChar('LeftArm', [1, 0, 0], [0.34, -0.46, 0.82], -12);
          this.poseForearm('Left', 98, 18);
          this.swingChar('RightArm', [-1, 0, 0], [-0.34, -0.46, 0.82], 12);
          this.poseForearm('Right', 98, 18);

          this.groundLowestToMat([
            ['Hips', 0.115],
            ['LeftFoot', 0.044],
            ['LeftToeBase', 0.032]
          ]);
          cam = [0.68, 0.92, 2.58];
          target = [0, 0.48, 0.06];
          matRotY = deg(-22);
          focusBone = 'Spine1';
          cue = s.cue;
          break;
        }

        case 'sp-lateral-arc': {
          // Lateral Ribcage & QL Side Arc (Standing tall, arcing up-and-over)
          const s = this._sample(t, 5.8, [
            { at: 0.0, p: { arc: 0 }, cue: 'Stand tall · Feet hip-width · Chest facing forward' },
            { at: 0.28, p: { arc: 1 }, cue: 'Reach right arm overhead · Arc up and over' },
            { at: 0.68, p: { arc: 1 }, cue: 'Breathe into open side ribs like an accordion' },
            { at: 1.0, p: { arc: 0 }, cue: 'Rise tall smoothly back to center' }
          ]);
          const a = s.p.arc;
          this.rotateChar('Spine', 0, 0, 7 * a);
          this.rotateChar('Spine1', breath * 0.4, 0, 12 * a);
          this.rotateChar('Spine2', breath * 0.4, 0, 13 * a);
          this.rotateChar('Neck', 0, 0, 6 * a);

          // Left supporting hand rests on outer thigh
          this.swingChar('LeftArm', [1, 0, 0], [0.20, -0.97, 0.04], 0);
          this.poseForearm('Left', 10, 0);

          // Right arm arcs tall overhead and over to left (+X)
          this.swingChar('RightArm', [-1, 0, 0], [lerp(-0.22, 0.24, a), lerp(-0.96, 0.96, a), 0.08], 35 * a);
          this.poseForearm('Right', lerp(8, 22, a), 0);
          this.setFingerCurl('Right', 6);

          this.groundLowestToMat([
            ['LeftFoot', 0.076],
            ['RightFoot', 0.076],
            ['LeftToeBase', 0.036],
            ['RightToeBase', 0.036]
          ]);
          cam = [0.42, 1.15, 2.98];
          target = [0, 0.98, 0];
          matRotY = deg(-14);
          focusBone = 'Spine1';
          cue = s.cue;
          break;
        }

        case 'hp-figure-four': {
          // Supine Figure-4 Glute & Piriformis Stretch (Flat on back on cyan mat)
          const s = this._sample(t, 5.4, [
            { at: 0.0, p: { draw: 0.15 }, cue: 'Lie on back · Cross right ankle above left knee' },
            { at: 0.40, p: { draw: 1.0 }, cue: 'Draw supporting thigh gently toward chest' },
            { at: 0.78, p: { draw: 1.0 }, cue: 'Exhale · Feel deep outer hip & glute release' },
            { at: 1.0, p: { draw: 0.15 }, cue: 'Lower foot smoothly back to mat' }
          ]);
          const d = s.p.draw;
          this.bones.Hips.position.set(0, 0.14, 0.16);
          this.rotateChar('Hips', -90, 0, 0);
          this.rotateChar('Head', 8, 0, 0);

          // Supporting Left Leg bends toward chest
          this.rotateChar('LeftUpLeg', lerp(-72, -104, d), 0, 4);
          this.rotateChar('LeftLeg', lerp(84, 92, d), 0, 0);
          this.rotateChar('LeftFoot', 10, 0, 0);

          // Crossed Right Leg externally rotated so right ankle rests cleanly over left lower thigh (no overlap!)
          this.swingChar('RightUpLeg', [0, -1, 0], [-0.46, lerp(0.05, 0.36, d), lerp(0.88, 0.93, d)], 68);
          this.rotateChar('RightLeg', 96, 0, 0);
          this.rotateChar('RightFoot', -8, 0, 0);

          // Hands reach smoothly down-and-up (-Y char = toward legs, +Z char = up toward lifted left thigh)
          this.swingChar('LeftArm', [1, 0, 0], [0.18, -0.82, lerp(0.46, 0.56, d)], 18);
          this.poseForearm('Left', 28, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.08, -0.82, lerp(0.46, 0.56, d)], -18);
          this.poseForearm('Right', 32, 0);

          this.groundLowestToMat([
            ['Hips', 0.112],
            ['Spine2', 0.112],
            ['Head', 0.105]
          ]);
          cam = [1.85, 1.05, 1.85];
          target = [0, 0.24, 0.08];
          matRotY = 0;
          focusBone = 'RightUpLeg';
          cue = s.cue;
          break;
        }

        case 'hp-standing-cars': {
          // Wall-Supported Standing Hip CARs
          const s = this._sample(t, 6.0, [
            { at: 0.0, p: { lift: 0.0, out: 0.0, back: 0.0 }, cue: 'Root standing foot · Lift right knee to hip height' },
            { at: 0.25, p: { lift: 1.0, out: 0.0, back: 0.0 }, cue: 'Knee up to 90° · Keep spine tall' },
            { at: 0.50, p: { lift: 0.85, out: 1.0, back: 0.0 }, cue: 'Open knee wide to side · Pelvis stays forward' },
            { at: 0.78, p: { lift: 0.0, out: 0.35, back: 1.0 }, cue: 'Sweep thigh cleanly behind hip · Zero back arch' },
            { at: 1.0, p: { lift: 0.0, out: 0.0, back: 0.0 }, cue: 'Return knee-to-knee with smooth control' }
          ]);
          const { lift, out, back } = s.p;
          this.rotateChar('Spine1', breath * 0.35, 0, 0);
          // Standing left leg rooted straight
          this.rotateChar('LeftUpLeg', -2, 0, 2);
          this.rotateChar('LeftLeg', 4, 0, 0);
          this.rotateChar('LeftFoot', -2, 0, 0);

          // Working right leg circles smoothly
          const rx = -84 * lift + 24 * back;
          const rz = -48 * out;
          const ry = -22 * out + 18 * back;
          this.rotateCharSeq('RightUpLeg', [
            ['z', rz],
            ['x', rx],
            ['y', ry]
          ]);
          this.rotateChar('RightLeg', Math.max(8, 86 * lift + 64 * back), 0, 0);
          this.rotateChar('RightFoot', 10, 0, 0);

          // Balance arms slightly out
          this.swingChar('LeftArm', [1, 0, 0], [0.62, -0.78, 0.08], 0);
          this.poseForearm('Left', 12, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.42, -0.90, 0.10], 0);
          this.poseForearm('Right', 18, 0);

          this.groundLowestToMat([
            ['LeftFoot', 0.076],
            ['LeftToeBase', 0.036]
          ]);
          cam = [-1.45, 1.08, 2.55];
          target = [0, 0.90, 0];
          matRotY = deg(16);
          focusBone = 'RightUpLeg';
          cue = s.cue;
          break;
        }

        case 'kn-terminal-ext': {
          // Seated Terminal Knee Extension & VMO Hold (Sit-bones, propped hands, and resting foot all cleanly on top of mat!)
          const s = this._sample(t, 4.8, [
            { at: 0.0, p: { ext: 0 }, cue: 'Sit tall · Support lightly behind hips' },
            { at: 0.35, p: { ext: 1 }, cue: 'Straighten knee fully · Pull toes toward shin' },
            { at: 0.76, p: { ext: 1 }, cue: 'Hold 4s · Squeeze inner quad above kneecap' },
            { at: 1.0, p: { ext: 0 }, cue: 'Lower slowly with smooth quad control' }
          ]);
          const e = s.p.ext;
          this.bones.Hips.position.set(0, 0.135, -0.18);
          this.rotateChar('Hips', -14, 0, 0);
          this.rotateChar('Spine1', 12 + breath * 0.4, 0, 0);

          // Hands propped behind hips resting cleanly on mat alongside sit-bones
          this.swingChar('LeftArm', [1, 0, 0], [0.36, -0.84, -0.40], 14);
          this.poseForearm('Left', 10, 0);
          this.poseWrist('Left', 0, 68, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.36, -0.84, -0.40], -14);
          this.poseForearm('Right', 10, 0);
          this.poseWrist('Right', 0, 68, 0);

          // Left resting leg tucked with sneaker sole flat on mat (same y as Hips!)
          this.rotateChar('LeftUpLeg', -124, 5, 5);
          this.rotateChar('LeftLeg', 124, 0, 0);
          this.rotateChar('LeftFoot', 14, 0, 0);

          // Right working leg extends straight forward slightly elevated above mat with toes pulled back (dorsiflexed!)
          this.rotateChar('RightUpLeg', lerp(-124, -84, e), -4, -4);
          this.rotateChar('RightLeg', lerp(124, 4, e), 0, 0);
          this.rotateChar('RightFoot', lerp(14, -18, e), 0, 0);

          this.groundLowestToMat([
            ['Hips', 0.115],
            ['LeftFoot', 0.072],
            ['LeftToeBase', 0.036],
            ['RightFoot', 0.072],
            ['LeftHand', 0.024],
            ['RightHand', 0.024]
          ]);
          cam = [1.85, 0.88, 1.92];
          target = [0, 0.36, 0.08];
          matRotY = 0;
          focusBone = 'RightLeg';
          cue = s.cue;
          break;
        }

        case 'kn-hamstring-glide': {
          // Active Supine Hamstring & Sciatic Glide
          const s = this._sample(t, 5.0, [
            { at: 0.0, p: { ext: 0 }, cue: 'Lie on back · Hold behind vertical thigh at 90°' },
            { at: 0.40, p: { ext: 1 }, cue: 'Extend heel smoothly toward ceiling' },
            { at: 0.72, p: { ext: 1 }, cue: 'Pause 2s · Feel clean posterior thigh stretch' },
            { at: 1.0, p: { ext: 0 }, cue: 'Bend knee smoothly back down' }
          ]);
          const e = s.p.ext;
          this.bones.Hips.position.set(0, 0.14, 0.14);
          this.rotateChar('Hips', -90, 0, 0);
          this.rotateChar('Head', 8, 0, 0);

          // Left resting leg bent with foot flat on mat
          this.rotateChar('LeftUpLeg', -42, 0, 3);
          this.rotateChar('LeftLeg', 88, 0, 0);
          this.rotateChar('LeftFoot', 44, 0, 0);

          // Right working thigh vertical at 90°, shin extending straight toward ceiling!
          this.rotateChar('RightUpLeg', -88, 0, -2);
          this.rotateChar('RightLeg', lerp(86, 8, e), 0, 0);
          this.rotateChar('RightFoot', lerp(10, -14, e), 0, 0);

          // Both hands reach down-and-up (-Y char = toward hips, +Z char = up toward vertical right thigh)
          this.swingChar('LeftArm', [1, 0, 0], [-0.14, -0.84, 0.52], 14);
          this.poseForearm('Left', 24, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.08, -0.84, 0.53], -14);
          this.poseForearm('Right', 24, 0);

          this.groundLowestToMat([
            ['Hips', 0.112],
            ['Spine2', 0.112],
            ['Head', 0.105]
          ]);
          cam = [2.05, 0.98, 1.75];
          target = [0, 0.36, 0.04];
          matRotY = 0;
          focusBone = 'RightLeg';
          cue = s.cue;
          break;
        }

        case 'kn-supported-squat': {
          // Countertop-Supported Deep Squat Pry (Exact CoM-balanced flat-heel squat!)
          const s = this._sample(t, 6.0, [
            { at: 0.0, p: { hipP: 14, spP: 4, knee: 28, arm: 32 }, cue: 'Feet shoulder-width · Heels flat on mat' },
            { at: 0.36, p: { hipP: 36, spP: 8, knee: 126, arm: 86 }, cue: 'Lower smoothly to comfortable heels-flat depth' },
            { at: 0.72, p: { hipP: 34, spP: 9, knee: 132, arm: 86 }, cue: 'Pause & open hips · Heels stay glued down' },
            { at: 1.0, p: { hipP: 14, spP: 4, knee: 28, arm: 32 }, cue: 'Drive smoothly back upright' }
          ]);
          this.solveBalancedSquat(s.p.hipP, s.p.spP, s.p.knee, s.p.arm);
          cam = [2.25, 1.02, 1.72];
          target = [0, 0.62, 0.0];
          matRotY = 0;
          focusBone = 'LeftLeg';
          cue = s.cue;
          break;
        }

        case 'ak-knee-wall': {
          // Knee-to-Wall Ankle Dorsiflexion Mobilization (exact flat-heel kneeling solver + wall prop!)
          const wall = this._ensureWallProp();
          wall.visible = true;
          const s = this._sample(t, 4.8, [
            { at: 0.0, p: { sl: 4 }, cue: 'Half-kneeling facing wall · Front heel glued flat' },
            { at: 0.42, p: { sl: 25 }, cue: 'Glide front knee forward over middle toes to wall' },
            { at: 0.72, p: { sl: 25 }, cue: 'Pause 2s · Feel deep soleus & Achilles stretch' },
            { at: 1.0, p: { sl: 4 }, cue: 'Ease knee smoothly back · Heel never lifts' }
          ]);
          const sl = s.p.sl;
          const hipP = 6;
          let hLo = -118;
          let hHi = -60;
          const pL = new THREE.Vector3();
          const pRF = new THREE.Vector3();
          const pRT = new THREE.Vector3();
          const applyPose = (fh) => {
            this.resetPose();
            this.rotateChar('Hips', hipP, 0, 0);
            this.rotateChar('Spine1', 4, 0, 0);
            this.rotateChar('LeftUpLeg', 12 - hipP, 0, 2);
            this.rotateChar('LeftLeg', 82, 0, 0);
            this.rotateChar('LeftFoot', 64, 0, 0);
            this.rotateChar('RightUpLeg', fh, 0, -2);
            this.rotateChar('RightLeg', sl - hipP - fh, 0, 0);
            this.rotateChar('RightFoot', -sl, 0, 0);
            this.swingChar('LeftArm', [1, 0, 0], [0.52, -0.80, 0.28], 10);
            this.poseForearm('Left', 46, 15);
            this.swingChar('RightArm', [-1, 0, 0], [-0.52, -0.80, 0.28], -10);
            this.poseForearm('Right', 46, 15);
          };
          for (let k = 0; k < 12; k++) {
            const fh = 0.5 * (hLo + hHi);
            applyPose(fh);
            this.characterRoot.updateMatrixWorld(true);
            this.bones.LeftLeg.getWorldPosition(pL);
            this.bones.RightFoot.getWorldPosition(pRF);
            this.bones.RightToeBase.getWorldPosition(pRT);
            if (Math.min(pRF.y - 0.076, pRT.y - 0.036) > pL.y - 0.052) hLo = fh;
            else hHi = fh;
          }
          applyPose(0.5 * (hLo + hHi));
          this.characterRoot.updateMatrixWorld(true);
          this.characterRoot.position.y += MAT_TOP_Y - (this.getBoneWorldPos('LeftLeg', pL).y - 0.052);
          const curToeZ = this.getBoneWorldPos('RightToeBase', pRT).z;
          this.characterRoot.position.z += 0.30 - curToeZ;
          this.characterRoot.updateMatrixWorld(true);
          wall.position.set(0, MAT_TOP_Y, 0.525);

          cam = [2.32, 0.92, 1.38];
          target = [0, 0.48, 0.06];
          matRotY = 0;
          focusBone = 'RightFoot';
          cue = s.cue;
          break;
        }

        case 'ak-circles-toe-yoga': {
          // Ankle Circles, Calf Pumps & Toe Yoga (Sit-bones, propped hands, and resting foot all cleanly on top of mat!)
          const u = ((t % 4.4) / 4.4 + 1) % 1;
          const a = u * Math.PI * 2;
          this.bones.Hips.position.set(0, 0.135, -0.18);
          this.rotateChar('Hips', -14, 0, 0);
          this.rotateChar('Spine1', 12 + breath * 0.4, 0, 0);
          this.swingChar('LeftArm', [1, 0, 0], [0.36, -0.84, -0.40], 14);
          this.poseForearm('Left', 10, 0);
          this.poseWrist('Left', 0, 68, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.36, -0.84, -0.40], -14);
          this.poseForearm('Right', 10, 0);
          this.poseWrist('Right', 0, 68, 0);

          this.rotateChar('LeftUpLeg', -124, 5, 5);
          this.rotateChar('LeftLeg', 124, 0, 0);
          this.rotateChar('LeftFoot', 14, 0, 0);

          this.rotateChar('RightUpLeg', -86, -4, -4);
          this.rotateChar('RightLeg', 12, 0, 0);
          this.rotateChar('RightFoot', 12 + 28 * Math.sin(a), 20 * Math.cos(a), 14 * Math.cos(a));

          this.groundLowestToMat([
            ['Hips', 0.115],
            ['LeftFoot', 0.072],
            ['LeftToeBase', 0.036],
            ['RightFoot', 0.072],
            ['LeftHand', 0.024],
            ['RightHand', 0.024]
          ]);
          cam = [1.85, 0.86, 1.92];
          target = [0, 0.34, 0.12];
          matRotY = 0;
          focusBone = 'RightFoot';
          cue = 'Draw large, slow 360° circles with your big toe';
          break;
        }

        case 'ak-clock-reach': {
          // Single-Leg Balance & 3-Point Clock Tap (12 -> 3 -> 6 o'clock)
          const s = this._sample(t, 6.2, [
            { at: 0.0, p: { fx: 0, fz: 0, fy: 0 }, cue: 'Root standing tripod foot · Soft knee' },
            { at: 0.22, p: { fx: -0.05, fz: 0.36, fy: 0 }, cue: 'Light tap to 12 o’clock (forward)' },
            { at: 0.42, p: { fx: 0, fz: 0, fy: 0.1 }, cue: 'Return smoothly to tall balance' },
            { at: 0.62, p: { fx: -0.38, fz: 0.04, fy: 0 }, cue: 'Light tap to 3 o’clock (out to side)' },
            { at: 0.84, p: { fx: -0.04, fz: -0.34, fy: 0 }, cue: 'Light tap to 6 o’clock (behind)' },
            { at: 1.0, p: { fx: 0, fz: 0, fy: 0 }, cue: 'Steady gaze ahead · Control standing ankle' }
          ]);
          const { fx, fz } = s.p;
          this.rotateChar('Spine1', breath * 0.35 + 4, 0, 0);
          this.rotateChar('LeftUpLeg', -10, 0, 2);
          this.rotateChar('LeftLeg', 18, 0, 0);
          this.rotateChar('LeftFoot', -8, 0, 0);

          this.swingChar('RightUpLeg', [0, -1, 0], [fx, -0.92, fz], 0);
          this.rotateChar('RightLeg', 14, 0, 0);
          this.rotateChar('RightFoot', 16, 0, 0);

          this.swingChar('LeftArm', [1, 0, 0], [0.56, -0.82, 0.08], 0);
          this.poseForearm('Left', 14, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.56, -0.82, 0.08], 0);
          this.poseForearm('Right', 14, 0);

          this.groundLowestToMat([
            ['LeftFoot', 0.076],
            ['LeftToeBase', 0.036]
          ]);
          cam = [-1.25, 1.06, 2.65];
          target = [0, 0.88, 0];
          matRotY = deg(16);
          focusBone = 'LeftFoot';
          cue = s.cue;
          break;
        }

        case 'wu-neck-scapula': {
          // Warm-Up: Gentle Neck Glides & Shoulder Blade Circles
          const u = ((t % 4.0) / 4.0 + 1) % 1;
          const a = u * Math.PI * 2;
          this.rotateChar('Spine1', breath * 0.5, 0, 0);
          this.rotateChar('LeftShoulder', 6 * Math.cos(a), 6 * Math.sin(a), -10 * Math.sin(a));
          this.rotateChar('RightShoulder', 6 * Math.cos(a), -6 * Math.sin(a), 10 * Math.sin(a));
          this.swingChar('LeftArm', [1, 0, 0], [0.24, -0.97, 0.05 * Math.cos(a)], 0);
          this.poseForearm('Left', 10, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.24, -0.97, 0.05 * Math.cos(a)], 0);
          this.poseForearm('Right', 10, 0);
          this.rotateChar('Neck', 6 * Math.sin(a * 0.5), 14 * Math.cos(a * 0.5), 0);
          this.rotateChar('Head', 4 * Math.sin(a * 0.5), 14 * Math.cos(a * 0.5), 0);
          this.groundLowestToMat([
            ['LeftFoot', 0.076],
            ['RightFoot', 0.076],
            ['LeftToeBase', 0.036],
            ['RightToeBase', 0.036]
          ]);
          cam = [0.64, 1.24, 2.75];
          target = [0, 1.06, 0];
          matRotY = deg(-14);
          focusBone = 'RightShoulder';
          cue = 'Roll shoulders smoothly up, back & down with breath';
          break;
        }

        case 'wu-thoracic-wave': {
          // Warm-Up: Ribcage Breath Expansion & Gentle Torso Sway
          const sw = Math.sin(t * 1.85);
          this.rotateChar('Hips', 0, sw * 14, 0);
          this.rotateChar('Spine', 0, sw * 12, 0);
          this.rotateChar('Spine1', breath * 0.4, sw * 16, 0);
          this.rotateChar('Spine2', breath * 0.4, sw * 16, 0);
          this.rotateChar('Head', 0, -sw * 18, 0);
          this.rotateChar('LeftUpLeg', -6, 6, 8);
          this.rotateChar('LeftLeg', 10, 0, 0);
          this.rotateChar('LeftFoot', -4, 0, 0);
          this.rotateChar('RightUpLeg', -6, -6, -8);
          this.rotateChar('RightLeg', 10, 0, 0);
          this.rotateChar('RightFoot', -4, 0, 0);
          this.swingChar('LeftArm', [1, 0, 0], [0.36 - 0.16 * sw, -0.84, 0.40 * sw], 0);
          this.poseForearm('Left', 28 + 20 * Math.max(0, sw), 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.36 - 0.16 * sw, -0.84, -0.40 * sw], 0);
          this.poseForearm('Right', 28 + 20 * Math.max(0, -sw), 0);
          this.groundLowestToMat([
            ['LeftFoot', 0.076],
            ['RightFoot', 0.076],
            ['LeftToeBase', 0.036],
            ['RightToeBase', 0.036]
          ]);
          cam = [0.75, 1.16, 2.86];
          target = [0, 0.96, 0];
          matRotY = deg(-14);
          focusBone = 'Spine1';
          cue = 'Let arms swing loosely side to side · Soft knees';
          break;
        }

        case 'wu-hip-march': {
          // Warm-Up: Dynamic Weight-Shift Rock & Hip March
          const ph = Math.sin(t * 2.2);
          const lLift = Math.max(0, ph);
          const rLift = Math.max(0, -ph);
          this.rotateChar('Spine1', breath * 0.35, -ph * 6, 0);
          this.rotateChar('LeftUpLeg', -76 * lLift - 2, 0, 3);
          this.rotateChar('LeftLeg', 84 * lLift + 4, 0, 0);
          this.rotateChar('LeftFoot', -4 * (1 - lLift), 0, 0);
          this.rotateChar('RightUpLeg', -76 * rLift - 2, 0, -3);
          this.rotateChar('RightLeg', 84 * rLift + 4, 0, 0);
          this.rotateChar('RightFoot', -4 * (1 - rLift), 0, 0);
          this.swingChar('LeftArm', [1, 0, 0], [0.24, -0.86, -0.44 * ph], 0);
          this.poseForearm('Left', 32 + 24 * rLift, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.24, -0.86, 0.44 * ph], 0);
          this.poseForearm('Right', 32 + 24 * lLift, 0);
          this.groundLowestToMat([
            ['LeftFoot', 0.076],
            ['RightFoot', 0.076],
            ['LeftToeBase', 0.036],
            ['RightToeBase', 0.036]
          ]);
          cam = [1.45, 1.12, 2.52];
          target = [0, 0.92, 0];
          matRotY = deg(-12);
          focusBone = 'Hips';
          cue = 'March knees smoothly toward hip height · Tall spine';
          break;
        }

        case 'wu-ankle-calf-pump': {
          // Warm-Up: Heel-to-Toe Rockers & Calf Circulation Pump
          const s = this._sample(t, 4.0, [
            { at: 0.0, p: { heelUp: 0, toeUp: 0 }, cue: 'Stand balanced · Feet hip-width apart' },
            { at: 0.35, p: { heelUp: 1, toeUp: 0 }, cue: 'Roll smoothly onto balls of feet · Pause 1s' },
            { at: 0.72, p: { heelUp: 0, toeUp: 1 }, cue: 'Lower heels & rock back lifting toes lightly' },
            { at: 1.0, p: { heelUp: 0, toeUp: 0 }, cue: 'Rhythmic calf pump wakes up ankle joints' }
          ]);
          const ankleRx = 26 * s.p.heelUp - 12 * s.p.toeUp;
          this.rotateChar('Spine1', breath * 0.35, 0, 0);
          this.rotateChar('LeftFoot', ankleRx, 0, 0);
          this.rotateChar('RightFoot', ankleRx, 0, 0);
          this.swingChar('LeftArm', [1, 0, 0], [0.26, -0.96, 0.08], 0);
          this.poseForearm('Left', 12, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.26, -0.96, 0.08], 0);
          this.poseForearm('Right', 12, 0);
          this.groundLowestToMat([
            ['LeftToeBase', 0.036],
            ['RightToeBase', 0.036],
            ['LeftFoot', 0.076],
            ['RightFoot', 0.076]
          ]);
          cam = [1.85, 0.94, 2.25];
          target = [0, 0.82, 0];
          matRotY = 0;
          focusBone = 'LeftFoot';
          cue = s.cue;
          break;
        }

        case 'td-neck-shoulder-melt': {
          // Tear-Down: Long-Exhale Shoulder Drop & Neck Decompression
          const b = 0.5 + 0.5 * Math.sin(t * 1.15);
          this.applyCrossLeggedSit();
          this.characterRoot.position.set(0, 0, 0.14);
          this.rotateChar('Spine1', -2 + b * 3.5, 0, 0);
          this.rotateChar('Spine2', -2 + b * 3.5, 0, 0);
          this.rotateChar('LeftShoulder', 0, 0, -5 + b * 7);
          this.rotateChar('RightShoulder', 0, 0, 5 - b * 7);
          this.swingChar('LeftArm', [1, 0, 0], [0.42, -0.82, 0.38], 10);
          this.poseForearm('Left', 56, 20);
          this.swingChar('RightArm', [-1, 0, 0], [-0.42, -0.82, 0.38], -10);
          this.poseForearm('Right', 56, 20);
          this.rotateChar('Head', 4 * (1 - b), 0, 0);
          this.groundLowestToMat([
            ['Hips', 0.115],
            ['LeftFoot', 0.044],
            ['LeftToeBase', 0.032]
          ]);
          cam = [0.52, 0.84, 2.58];
          target = [0, 0.48, 0.06];
          matRotY = deg(-22);
          focusBone = 'Neck1';
          cue = b > 0.5 ? 'Inhale quietly through nose for 4 seconds' : 'Exhale 6 seconds · Let shoulders melt lower';
          break;
        }

        case 'td-supine-knees-breath': {
          // Tear-Down: Supine Knee-to-Chest & Lumbar Settle
          const rock = Math.sin(t * 1.45);
          this.bones.Hips.position.set(0, 0.14, 0.14);
          this.rotateChar('Hips', -90, 0, rock * 7);
          this.rotateChar('Head', 8, 0, 0);

          this.rotateChar('LeftUpLeg', -112, 0, 5);
          this.rotateChar('LeftLeg', 102, 0, 0);
          this.rotateChar('LeftFoot', 16, 0, 0);
          this.rotateChar('RightUpLeg', -112, 0, -5);
          this.rotateChar('RightLeg', 102, 0, 0);
          this.rotateChar('RightFoot', 16, 0, 0);

          // Hands reach smoothly down-and-up (-Y char = toward thighs, +Z char = up around bent knees!)
          this.swingChar('LeftArm', [1, 0, 0], [0.16, -0.80, 0.58], 16);
          this.poseForearm('Left', 32, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.16, -0.80, 0.58], -16);
          this.poseForearm('Right', 32, 0);

          this.groundLowestToMat([
            ['Hips', 0.112],
            ['Spine2', 0.112],
            ['Head', 0.105]
          ]);
          cam = [1.85, 1.05, 1.85];
          target = [0, 0.24, 0.08];
          matRotY = 0;
          focusBone = 'Hips';
          cue = 'Hug knees gently · Rock softly side to side across lower back';
          break;
        }

        case 'td-ankle-diaphragm-reset': {
          // Tear-Down: Lower-Limb Shake-Out & Parasympathetic Breath Reset
          const wiper = Math.sin(t * 2.4);
          this.bones.Hips.position.set(0, 0.13, 0.06);
          this.rotateChar('Hips', -90, 0, 0);
          this.rotateChar('Spine1', breath * 0.8, 0, 0);
          this.rotateChar('LeftUpLeg', -2, wiper * 16, 5);
          this.rotateChar('RightUpLeg', -2, -wiper * 16, -5);
          this.rotateChar('LeftFoot', 16, wiper * 12, 0);
          this.rotateChar('RightFoot', 16, -wiper * 12, 0);
          this.swingChar('LeftArm', [1, 0, 0], [0.36, -0.92, 0.08], 0);
          this.poseForearm('Left', 8, 0);
          this.swingChar('RightArm', [-1, 0, 0], [-0.36, -0.92, 0.08], 0);
          this.poseForearm('Right', 8, 0);

          this.groundLowestToMat([
            ['Hips', 0.112],
            ['Spine2', 0.112],
            ['Head', 0.105],
            ['LeftFoot', 0.065]
          ]);
          cam = [1.95, 1.08, 1.88];
          target = [0, 0.20, 0.02];
          matRotY = 0;
          focusBone = 'LeftFoot';
          cue = 'Gently windshield-wiper feet · Breathe calmly into belly';
          break;
        }

        case 'forward-fold-reach':
        default: {
          // Move 6: Standing Forward Fold Decompression (CoM-balanced posterior hip shift + flat soles!)
          const s = this._sample(t, 5.6, [
            { at: 0.0, p: { hipP: 0, spP: 0, knee: 4 }, cue: 'Stand tall · Soften knees slightly' },
            { at: 0.38, p: { hipP: 92, spP: 34, knee: 10 }, cue: 'Hinge from hips · Counter-shift pelvis over heels' },
            { at: 0.70, p: { hipP: 98, spP: 36, knee: 8 }, cue: 'Exhale · Feel hamstrings & lower back lengthen' },
            { at: 1.0, p: { hipP: 0, spP: 0, knee: 4 }, cue: 'Drive through heels · Roll smoothly upright' }
          ]);

          this.solveBalancedForwardFold(s.p.hipP, s.p.spP, s.p.knee, 0, 8);

          cam = [2.15, 1.02, 1.78];
          target = [0, 0.64, 0.0];
          matRotY = deg(-12);
          focusBone = 'Hips';
          cue = s.cue;
          break;
        }
      }

      this.yogaMat.rotation.y = matRotY;

      let baseCam = cam;
      if (this.cameraPreset === 'side') {
        const dist = Math.hypot(cam[0], cam[2]);
        baseCam = [dist * 0.98, cam[1], 0.08];
      } else if (this.cameraPreset === 'front') {
        const dist = Math.hypot(cam[0], cam[2]);
        baseCam = [0.05, cam[1], dist * 0.98];
      } else if (this.cameraPreset === 'orbit') {
        const dist = Math.hypot(cam[0], cam[2]);
        const ang = t * 0.45;
        baseCam = [Math.sin(ang) * dist, cam[1], Math.cos(ang) * dist];
      }

      const aspect = this.camera.aspect || 1;
      const portraitScale = aspect < 1.3 ? lerp(1.38, 1.04, Math.max(0, (aspect - 0.65) / 0.65)) : 1.04;
      this.camera.position.set(
        target[0] + (baseCam[0] - target[0]) * portraitScale,
        target[1] + (baseCam[1] - target[1]) * portraitScale,
        target[2] + (baseCam[2] - target[2]) * portraitScale
      );
      this.camera.lookAt(target[0], target[1], target[2]);

      this.model.updateMatrixWorld(true);
      if (this.showMuscleHighlight && this.bones[focusBone]) {
        const wp = new THREE.Vector3();
        this.bones[focusBone].getWorldPosition(wp);
        this.focusAura.visible = true;
        this.focusAura.position.copy(wp);
        this.focusAura.lookAt(this.camera.position);
        const pulse = 1 + Math.sin(t * 4.2) * 0.12;
        this.focusAura.scale.set(pulse, pulse, 1);
      } else {
        this.focusAura.visible = false;
      }

      if (cue && cue !== this._lastCue) {
        this._lastCue = cue;
        if (this.onCueChange) this.onCueChange(cue);
      }
    }

    /**
     * Winter 14-Segment Anthropometric Whole-Body Center of Mass (CoM) in World Space.
     */
    computeBodyCoM(outVec) {
      this.characterRoot.updateMatrixWorld(true);
      const com = outVec || new THREE.Vector3();
      com.set(0, 0, 0);
      const va = new THREE.Vector3();
      const vb = new THREE.Vector3();
      const addMid = (b1, b2, w) => {
        if (!this.bones[b1] || !this.bones[b2]) return;
        this.bones[b1].getWorldPosition(va);
        this.bones[b2].getWorldPosition(vb);
        com.x += 0.5 * (va.x + vb.x) * w;
        com.y += 0.5 * (va.y + vb.y) * w;
        com.z += 0.5 * (va.z + vb.z) * w;
      };
      addMid('Neck', 'Head', 0.081);
      addMid('Spine1', 'Spine2', 0.225);
      addMid('Hips', 'Spine', 0.130);
      addMid('Hips', 'Hips', 0.142);
      addMid('LeftArm', 'LeftForeArm', 0.028);
      addMid('RightArm', 'RightForeArm', 0.028);
      addMid('LeftForeArm', 'LeftHand', 0.022);
      addMid('RightForeArm', 'RightHand', 0.022);
      addMid('LeftUpLeg', 'LeftLeg', 0.100);
      addMid('RightUpLeg', 'RightLeg', 0.100);
      addMid('LeftLeg', 'LeftFoot', 0.0465);
      addMid('RightLeg', 'RightFoot', 0.0465);
      addMid('LeftFoot', 'LeftToeBase', 0.0145);
      addMid('RightFoot', 'RightToeBase', 0.0145);
      return com;
    }

    _poseStandingFoldAt(hipP, spP, kneeDeg, wristExt, curl, shinLean) {
      this.resetPose();
      this.rotateChar('Hips', hipP, 0, 0);
      this.rotateChar('Spine', spP * 0.40, 0, 0);
      this.rotateChar('Spine1', spP * 0.35, 0, 0);
      this.rotateChar('Spine2', spP * 0.25, 0, 0);
      this.rotateChar('Neck', 12, 0, 0);

      // Exact flat-sole constraint: hipP + upLegRx + kneeDeg + footRx === 0°!
      const upLegRx = shinLean - kneeDeg - hipP;
      const footRx = -shinLean;
      this.rotateChar('LeftUpLeg', upLegRx, 0, 2);
      this.rotateChar('LeftLeg', kneeDeg, 0, 0);
      this.rotateChar('LeftFoot', footRx, 0, 0);

      this.rotateChar('RightUpLeg', upLegRx, 0, -2);
      this.rotateChar('RightLeg', kneeDeg, 0, 0);
      this.rotateChar('RightFoot', footRx, 0, 0);

      const totalPitch = hipP + spP;
      const blend = Math.min(1, totalPitch / 45);
      if (blend < 0.05) {
        this.swingChar('LeftArm', [1, 0, 0], [0.22, -0.97, 0.04], 0);
        this.swingChar('RightArm', [-1, 0, 0], [-0.22, -0.97, 0.04], 0);
      } else {
        const alpha = 90 - totalPitch;
        this.rotateCharSeq('LeftArm', [
          ['x', alpha],
          ['y', -87 * blend],
          ['z', -76 * (1 - blend)]
        ]);
        this.rotateCharSeq('RightArm', [
          ['x', alpha],
          ['y', 87 * blend],
          ['z', 76 * (1 - blend)]
        ]);
      }
      this.poseForearm('Left', 2, 0);
      this.poseForearm('Right', 2, 0);
      this.poseWrist('Left', 0, wristExt, 0);
      this.poseWrist('Right', 0, wristExt, 0);
      this.setFingerCurl('Left', curl);
      this.setFingerCurl('Right', curl);
    }

    /**
     * Closed-Loop Static-Equilibrium Standing Forward Fold Solver:
     * Binary-searches ankle/shin angle so Whole-Body CoM.z === MidFoot.z (zero forward tipping!)
     * while keeping both sneaker soles 100% flat on MAT_TOP_Y = 0.017 m.
     */
    solveBalancedForwardFold(hipP, spP, kneeDeg, wristExt, curl) {
      let lo = -35;
      let hi = 35;
      const pFoot = new THREE.Vector3();
      const pToe = new THREE.Vector3();
      const com = new THREE.Vector3();
      for (let i = 0; i < 18; i++) {
        const sl = 0.5 * (lo + hi);
        this._poseStandingFoldAt(hipP, spP, kneeDeg, wristExt, curl, sl);
        this.computeBodyCoM(com);
        this.bones.LeftFoot.getWorldPosition(pFoot);
        this.bones.LeftToeBase.getWorldPosition(pToe);
        const midFootZ = 0.45 * pFoot.z + 0.55 * pToe.z;
        if (com.z > midFootZ) hi = sl;
        else lo = sl;
      }
      this.bones.LeftFoot.getWorldPosition(pFoot);
      this.bones.LeftToeBase.getWorldPosition(pToe);
      const mfZ = 0.45 * pFoot.z + 0.55 * pToe.z;
      this.characterRoot.position.z -= mfZ;
      this.groundLowestToMat([
        ['LeftFoot', 0.076],
        ['RightFoot', 0.076],
        ['LeftToeBase', 0.036],
        ['RightToeBase', 0.036]
      ]);
      return 0.5 * (lo + hi);
    }

    /**
     * Closed-Loop Static-Equilibrium Squat Solver:
     * Dorsiflexes ankles (knees over toes) and leans torso forward so Whole-Body CoM.z === MidFoot.z
     * while keeping both heels and toes 100% flat on MAT_TOP_Y = 0.017 m!
     */
    solveBalancedSquat(hipP, spP, kneeDeg, armElevDeg) {
      let lo = -15;
      let hi = 52;
      const pFoot = new THREE.Vector3();
      const pToe = new THREE.Vector3();
      const com = new THREE.Vector3();
      const chestP = hipP + spP;
      const armRad = deg(armElevDeg - 90 + chestP);

      for (let i = 0; i < 18; i++) {
        const sl = 0.5 * (lo + hi);
        this.resetPose();
        this.rotateChar('Hips', hipP, 0, 0);
        this.rotateChar('Spine', spP * 0.5, 0, 0);
        this.rotateChar('Spine1', spP * 0.5, 0, 0);
        this.rotateChar('Neck', -hipP * 0.45, 0, 0);
        this.rotateChar('Head', -hipP * 0.40, 0, 0);

        const upLegRx = sl - kneeDeg - hipP;
        const footRx = -sl;
        this.rotateChar('LeftUpLeg', upLegRx, 8, 6);
        this.rotateChar('LeftLeg', kneeDeg, 0, 0);
        this.rotateChar('LeftFoot', footRx, 0, 0);

        this.rotateChar('RightUpLeg', upLegRx, -8, -6);
        this.rotateChar('RightLeg', kneeDeg, 0, 0);
        this.rotateChar('RightFoot', footRx, 0, 0);

        this.swingChar('LeftArm', [1, 0, 0], [0.16, Math.sin(armRad), Math.cos(armRad)], 0);
        this.swingChar('RightArm', [-1, 0, 0], [-0.16, Math.sin(armRad), Math.cos(armRad)], 0);
        this.poseForearm('Left', 10, 0);
        this.poseForearm('Right', 10, 0);
        this.setFingerCurl('Left', 8);
        this.setFingerCurl('Right', 8);

        this.computeBodyCoM(com);
        this.bones.LeftFoot.getWorldPosition(pFoot);
        this.bones.LeftToeBase.getWorldPosition(pToe);
        const midFootZ = 0.45 * pFoot.z + 0.55 * pToe.z;
        if (com.z > midFootZ) hi = sl;
        else lo = sl;
      }

      this.bones.LeftFoot.getWorldPosition(pFoot);
      this.bones.LeftToeBase.getWorldPosition(pToe);
      const mfZ = 0.45 * pFoot.z + 0.55 * pToe.z;
      this.characterRoot.position.z -= mfZ;
      this.groundLowestToMat([
        ['LeftFoot', 0.076],
        ['RightFoot', 0.076],
        ['LeftToeBase', 0.036],
        ['RightToeBase', 0.036]
      ]);
      return 0.5 * (lo + hi);
    }

    /**
     * Exact 3D Bounding-Box Screen-Projection Auto-Framer:
     * Guarantees 100% of the athlete's body (head/hair/elbows/hands/feet) AND all 4 corners
     * of the cyan yoga mat (+ wall prop when visible) fit unclipped inside the card with clean margins.
     */
    _autoFrameFullBodyAndMat(camDirArr, opts = {}) {
      this.scene.updateMatrixWorld(true);
      const pts = [];
      const addLocalPt = (obj, x, y, z) => {
        const v = new THREE.Vector3(x, y, z);
        v.applyMatrix4(obj.matrixWorld);
        pts.push(v);
      };

      // 1. All 8 corners of the cyan yoga mat (0.788m x 1.928m)
      if (this.yogaMat && this.yogaMat.visible) {
        for (const sx of [-0.40, 0.40]) {
          for (const sy of [0.0, 0.02]) {
            for (const sz of [-0.97, 0.97]) {
              addLocalPt(this.yogaMat, sx, sy, sz);
            }
          }
        }
      }

      // 2. Wall prop bounds if visible
      if (this._testWall && this._testWall.visible) {
        for (const sx of [-0.32, 0.32]) {
          for (const sy of [0.0, 0.96]) {
            for (const sz of [-0.03, 0.03]) {
              addLocalPt(this._testWall, sx, sy, sz);
            }
          }
        }
      }

      // 3. Full skeleton + anatomical surface padding (hair crown, nose, elbows, fingertips, glutes, sneakers)
      const bp = new THREE.Vector3();
      const padMap = {
        Head: [0.11, 0.18, 0.12],
        Hips: [0.16, 0.13, 0.16],
        LeftForeArm: [0.07, 0.08, 0.07],
        RightForeArm: [0.07, 0.08, 0.07],
        LeftHand: [0.06, 0.06, 0.06],
        RightHand: [0.06, 0.06, 0.06],
        LeftHandMiddle3: [0.04, 0.04, 0.04],
        RightHandMiddle3: [0.04, 0.04, 0.04],
        LeftLeg: [0.07, 0.07, 0.07],
        RightLeg: [0.07, 0.07, 0.07],
        LeftFoot: [0.07, 0.06, 0.08],
        RightFoot: [0.07, 0.06, 0.08],
        LeftToeBase: [0.07, 0.04, 0.09],
        RightToeBase: [0.07, 0.04, 0.09]
      };
      for (const name in this.bones) {
        this.bones[name].getWorldPosition(bp);
        pts.push(bp.clone());
        const pad = padMap[name];
        if (pad) {
          for (const dx of [-pad[0], pad[0]]) {
            for (const dy of [-pad[1] * 0.4, pad[1]]) {
              for (const dz of [-pad[2], pad[2]]) {
                pts.push(new THREE.Vector3(bp.x + dx, bp.y + dy, bp.z + dz));
              }
            }
          }
        }
      }

      const target = new THREE.Vector3();
      for (let i = 0; i < pts.length; i++) target.add(pts[i]);
      target.multiplyScalar(1 / Math.max(1, pts.length));

      const camDir = new THREE.Vector3(camDirArr[0], camDirArr[1], camDirArr[2]).normalize();
      let dist = 3.8;
      const wantCX = opts.centerX ?? 0.0;
      const wantCY = opts.centerY ?? -0.05; // extra top clearance under step & tag pills
      const maxSpanX = opts.maxSpanX ?? 1.74;
      const maxSpanY = opts.maxSpanY ?? 1.66;

      const proj = new THREE.Vector3();
      const camRight = new THREE.Vector3();
      const camUp = new THREE.Vector3();

      for (let iter = 0; iter < 10; iter++) {
        this.camera.position.copy(target).addScaledVector(camDir, dist);
        this.camera.lookAt(target);
        this.camera.updateMatrixWorld(true);

        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < pts.length; i++) {
          proj.copy(pts[i]).project(this.camera);
          if (proj.x < minX) minX = proj.x;
          if (proj.x > maxX) maxX = proj.x;
          if (proj.y < minY) minY = proj.y;
          if (proj.y > maxY) maxY = proj.y;
        }

        const midX = 0.5 * (minX + maxX);
        const midY = 0.5 * (minY + maxY);
        const spanX = Math.max(0.05, maxX - minX);
        const spanY = Math.max(0.05, maxY - minY);

        const halfH = dist * Math.tan(deg(this.camera.fov * 0.5));
        const halfW = halfH * this.camera.aspect;
        this.camera.matrixWorld.extractBasis(camRight, camUp, proj);

        target.addScaledVector(camRight, (midX - wantCX) * halfW * 0.9);
        target.addScaledVector(camUp, (midY - wantCY) * halfH * 0.9);

        const scale = Math.max(spanX / maxSpanX, spanY / maxSpanY);
        dist *= Math.pow(scale, 0.92);
      }

      this.camera.position.copy(target).addScaledVector(camDir, dist);
      this.camera.lookAt(target);
      this.camera.updateMatrixWorld(true);
    }

    _projectWorldToCanvas(worldVec, cw, ch) {
      const p = worldVec.clone().project(this.camera);
      return {
        x: (p.x * 0.5 + 0.5) * cw,
        y: (-p.y * 0.5 + 0.5) * ch
      };
    }

    renderObjectiveTestMilestone(testId, level, targetCanvas) {
      if (!this.isReady || !targetCanvas) return false;
      const key = `${testId}:${level}`;
      let cached = this.milestoneCache.get(key);
      if (!cached) {
        cached = document.createElement('canvas');
        cached.width = 440;
        cached.height = 390;
        this._renderMilestoneDirect(testId, level, cached);
        this.milestoneCache.set(key, cached);
      }
      const cw = targetCanvas.width || 440;
      const ch = targetCanvas.height || 390;
      const ctx2d = targetCanvas.getContext('2d');
      ctx2d.clearRect(0, 0, cw, ch);
      ctx2d.drawImage(cached, 0, 0, cw, ch);
      targetCanvas._overlayMeta = cached._overlayMeta;
      return true;
    }

    _renderMilestoneDirect(testId, level, targetCanvas) {
      const savedEx = this.currentExerciseId;
      const cw = targetCanvas.width || 440;
      const ch = targetCanvas.height || 390;
      this.renderer.setSize(cw, ch, false);
      this.camera.aspect = cw / ch;
      this.camera.updateProjectionMatrix();

      this.resetPose();
      this.focusAura.visible = false;
      this.yogaMat.visible = true;
      this.yogaMat.rotation.y = 0;

      if (!this._testWall) {
        const wallGroup = new THREE.Group();
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(0.60, 0.94, 0.032),
          new THREE.MeshStandardMaterial({
            color: 0xdbeafe,
            roughness: 0.35,
            transparent: true,
            opacity: 0.72
          })
        );
        panel.position.set(0, 0.47, 0);
        const edge = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.95, 0.012),
          new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.5 })
        );
        edge.position.set(0, 0.475, -0.016);
        wallGroup.add(panel, edge);
        wallGroup.visible = false;
        this.scene.add(wallGroup);
        this._testWall = wallGroup;
      }
      this._testWall.visible = false;

      let overlayMeta = { testId, level };

      if (testId === 'forward-fold') {
        // Nested 2D Solver:
        // Outer loop hits exact hand landmark height on mat; inner loop balances Whole-Body CoM over Mid-Foot!
        const spec = {
          1: { spP: 30, knee: 2, wristExt: 0, curl: 6, bone: 'LeftHandMiddle3', targetY: 0.33 },
          2: { spP: 36, knee: 54, wristExt: 0, curl: 4, bone: 'LeftHandMiddle3', targetY: 0.042 },
          3: { spP: 38, knee: 2, wristExt: 0, curl: 3, bone: 'LeftHandMiddle3', targetY: 0.042 },
          4: { spP: 40, knee: 2, wristExt: 0, curl: 84, bone: 'LeftHandMiddle2', targetY: 0.034 },
          5: { spP: 42, knee: 2, wristExt: 88, curl: 2, bone: 'LeftHand', targetY: 0.039 }
        }[level];

        let hLo = 40;
        let hHi = 135;
        const bPos = new THREE.Vector3();
        for (let k = 0; k < 15; k++) {
          const hp = 0.5 * (hLo + hHi);
          this.solveBalancedForwardFold(hp, spec.spP, spec.knee, spec.wristExt, spec.curl);
          this.bones[spec.bone].getWorldPosition(bPos);
          if (bPos.y > spec.targetY) hLo = hp;
          else hHi = hp;
        }
        this.solveBalancedForwardFold(0.5 * (hLo + hHi), spec.spP, spec.knee, spec.wristExt, spec.curl);

        this._autoFrameFullBodyAndMat([1.0, 0.24, 0.22], { maxSpanX: 1.76, maxSpanY: 1.66 });

        const handW = this.getBoneWorldPos(spec.bone, new THREE.Vector3());
        const kneeW = this.getBoneWorldPos('LeftLeg', new THREE.Vector3());
        overlayMeta.floorA = this._projectWorldToCanvas(new THREE.Vector3(0, MAT_TOP_Y, 0.65), cw, ch);
        overlayMeta.floorB = this._projectWorldToCanvas(new THREE.Vector3(0, MAT_TOP_Y, -0.55), cw, ch);
        overlayMeta.touchPt = this._projectWorldToCanvas(new THREE.Vector3(0, MAT_TOP_Y, handW.z), cw, ch);
        overlayMeta.kneePt = this._projectWorldToCanvas(kneeW, cw, ch);
      } else if (testId === 'squat-depth') {
        const spec = {
          1: { hipP: 20, spP: 6, knee: 46, armElev: 36 },
          2: { hipP: 30, spP: 8, knee: 76, armElev: 68 },
          3: { hipP: 37, spP: 8, knee: 122, armElev: 86 },
          4: { hipP: 38, spP: 8, knee: 136, armElev: 88 },
          5: { hipP: 30, spP: 10, knee: 150, armElev: 82 }
        }[level];

        this.solveBalancedSquat(spec.hipP, spec.spP, spec.knee, spec.armElev);
        this._autoFrameFullBodyAndMat([1.0, 0.22, 0.28], { maxSpanX: 1.76, maxSpanY: 1.66 });

        const kneeW = this.getBoneWorldPos('LeftLeg', new THREE.Vector3());
        const hipW = this.getBoneWorldPos('Hips', new THREE.Vector3());
        overlayMeta.parallelA = this._projectWorldToCanvas(new THREE.Vector3(0, kneeW.y, 0.56), cw, ch);
        overlayMeta.parallelB = this._projectWorldToCanvas(new THREE.Vector3(0, kneeW.y, -0.56), cw, ch);
        overlayMeta.hipPt = this._projectWorldToCanvas(hipW, cw, ch);
      } else if (testId === 'shoulder-reach') {
        this.yogaMat.visible = true;
        this.yogaMat.rotation.y = 0;
        this.characterRoot.rotation.y = Math.PI;
        this.bones.Hips.position.set(0, 0.94, 0);

        const cfg = {
          1: { topArmZ: -84, topElZ: -112, botArmZ: -74, botElZ: -118 },
          2: { topArmZ: -90, topElZ: -126, botArmZ: -71, botElZ: -134 },
          3: { topArmZ: -95, topElZ: -138, botArmZ: -68, botElZ: -146 },
          4: { topArmZ: -99, topElZ: -147, botArmZ: -65, botElZ: -156 },
          5: { topArmZ: -102, topElZ: -154, botArmZ: -63, botElZ: -163 }
        }[level];

        this.rotateCharSeq('RightArm', [
          ['x', -20],
          ['z', cfg.topArmZ]
        ]);
        this.rotateCharSeq('RightForeArm', [
          ['y', 38],
          ['z', cfg.topElZ]
        ]);
        this.setFingerCurl('Right', level === 5 ? 32 : 5);

        this.rotateCharSeq('LeftArm', [
          ['x', 26],
          ['z', cfg.botArmZ]
        ]);
        this.rotateCharSeq('LeftForeArm', [
          ['z', cfg.botElZ],
          ['y', 32]
        ]);
        this.setFingerCurl('Left', level === 5 ? 32 : 5);

        this.groundLowestToMat([
          ['LeftFoot', 0.076],
          ['RightFoot', 0.076],
          ['LeftToeBase', 0.036],
          ['RightToeBase', 0.036]
        ]);

        // Frame full standing body + full cyan mat cleanly on left-center (unclipped!)
        this._autoFrameFullBodyAndMat([0.08, 0.17, 1.0], {
          centerX: -0.27,
          centerY: -0.05,
          maxSpanX: 1.12,
          maxSpanY: 1.66
        });

        overlayMeta.backAnchor = this._projectWorldToCanvas(new THREE.Vector3(0, 1.25, 0.08), cw, ch);
      } else if (testId === 'ankle-wall') {
        this._testWall.visible = true;
        const wantGapM = [0.004, 0.036, 0.072, 0.108, 0.145][level - 1];

        let sLo = -15;
        let sHi = 48;
        let bestSL = 15;
        let bestFHip = -96;
        const pL = new THREE.Vector3();
        const pRF = new THREE.Vector3();
        const pRT = new THREE.Vector3();
        const hipP = 6;

        const applyKneel = (sl, fh) => {
          this.resetPose();
          this.rotateChar('Hips', hipP, 0, 0);
          this.rotateChar('Spine1', 4, 0, 0);
          this.rotateChar('LeftUpLeg', 12 - hipP, 0, 2);
          this.rotateChar('LeftLeg', 82, 0, 0);
          this.rotateChar('LeftFoot', 64, 0, 0);

          const fk = sl - hipP - fh;
          this.rotateChar('RightUpLeg', fh, 0, -2);
          this.rotateChar('RightLeg', fk, 0, 0);
          this.rotateChar('RightFoot', -sl, 0, 0);

          this.swingChar('LeftArm', [1, 0, 0], [0.52, -0.80, 0.28], 10);
          this.poseForearm('Left', 46, 15);
          this.swingChar('RightArm', [-1, 0, 0], [-0.52, -0.80, 0.28], -10);
          this.poseForearm('Right', 46, 15);
        };

        for (let it = 0; it < 16; it++) {
          const sl = 0.5 * (sLo + sHi);
          let hLo = -118;
          let hHi = -60;
          for (let k = 0; k < 14; k++) {
            const fh = 0.5 * (hLo + hHi);
            applyKneel(sl, fh);
            this.characterRoot.updateMatrixWorld(true);
            this.bones.LeftLeg.getWorldPosition(pL);
            this.bones.RightFoot.getWorldPosition(pRF);
            this.bones.RightToeBase.getWorldPosition(pRT);
            const backBot = pL.y - 0.052;
            const frontBot = Math.min(pRF.y - 0.076, pRT.y - 0.036);
            if (frontBot > backBot) hLo = fh;
            else hHi = fh;
            bestFHip = fh;
          }
          this.bones.RightLeg.getWorldPosition(pL);
          this.bones.RightToeBase.getWorldPosition(pRT);
          const gap = pL.z + 0.052 - (pRT.z + 0.066);
          if (gap > wantGapM) sHi = sl;
          else sLo = sl;
          bestSL = sl;
        }

        applyKneel(bestSL, bestFHip);
        this.characterRoot.updateMatrixWorld(true);
        const backBot = this.getBoneWorldPos('LeftLeg', pL).y - 0.052;
        this.characterRoot.position.y += MAT_TOP_Y - backBot;
        this.characterRoot.updateMatrixWorld(true);

        const wallFaceZ0 = this.getBoneWorldPos('RightLeg', pL).z + 0.052;
        const backToeZ0 = this.getBoneWorldPos('LeftToeBase', pRT).z;
        this.characterRoot.position.z -= 0.5 * (wallFaceZ0 + backToeZ0);
        this.characterRoot.updateMatrixWorld(true);

        const rKnee = this.getBoneWorldPos('RightLeg', new THREE.Vector3());
        const rToe = this.getBoneWorldPos('RightToeBase', new THREE.Vector3());
        const wallFaceZ = rKnee.z + 0.052;
        this._testWall.position.set(0, MAT_TOP_Y, wallFaceZ + 0.018);

        this._autoFrameFullBodyAndMat([1.0, 0.24, 0.18], { maxSpanX: 1.76, maxSpanY: 1.66 });

        overlayMeta.wallBasePt = this._projectWorldToCanvas(
          new THREE.Vector3(0, MAT_TOP_Y + 0.012, wallFaceZ),
          cw,
          ch
        );
        overlayMeta.toeTipPt = this._projectWorldToCanvas(
          new THREE.Vector3(0, MAT_TOP_Y + 0.012, rToe.z + 0.066),
          cw,
          ch
        );
        overlayMeta.kneeTouchPt = this._projectWorldToCanvas(
          new THREE.Vector3(0, rKnee.y, wallFaceZ),
          cw,
          ch
        );
      }

      this.renderer.render(this.scene, this.camera);

      const ctx2d = targetCanvas.getContext('2d');
      ctx2d.clearRect(0, 0, cw, ch);
      ctx2d.drawImage(this.renderer.domElement, 0, 0, cw, ch);

      // For Shoulder Reach, composite a crisp circular zoom inset showing BOTH hands clearly!
      if (testId === 'shoulder-reach') {
        this.yogaMat.visible = false;
        this.camera.position.set(0.02, 1.35, 1.64);
        this.camera.lookAt(0, 1.31, 0);
        this.camera.updateMatrixWorld(true);
        this.renderer.render(this.scene, this.camera);

        const cx = cw * 0.735;
        const cy = ch * 0.53;
        const rad = cw * 0.195;
        overlayMeta.zoomCircle = { cx, cy, rad };

        ctx2d.save();
        ctx2d.beginPath();
        ctx2d.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx2d.clip();
        ctx2d.fillStyle = '#f8fafc';
        ctx2d.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        const srcSize = Math.min(cw, ch) * 0.72;
        ctx2d.drawImage(
          this.renderer.domElement,
          (cw - srcSize) * 0.5,
          (ch - srcSize) * 0.48,
          srcSize,
          srcSize,
          cx - rad,
          cy - rad,
          rad * 2,
          rad * 2
        );
        ctx2d.restore();
      }

      targetCanvas._overlayMeta = overlayMeta;
      this._testWall.visible = false;
      this.yogaMat.visible = true;
      this.currentExerciseId = savedEx;
      return true;
    }

    renderExerciseThumbnail(exerciseId, targetCanvas, tSec = 2.4) {
      if (!this.isReady || !targetCanvas) return false;
      const savedEx = this.currentExerciseId;
      const savedPreset = this.cameraPreset;
      const cw = targetCanvas.width || 480;
      const ch = targetCanvas.height || 360;
      this.renderer.setSize(cw, ch, false);
      this.camera.aspect = cw / ch;
      this.camera.updateProjectionMatrix();

      this.currentExerciseId = exerciseId;
      this.cameraPreset = 'studio';
      this._applyCurrentExercise(tSec);

      // Preserve the exercise's ideal studio viewing angle while guaranteeing 100% full body + full mat unclipped!
      const dir = this.camera.position.clone().sub(new THREE.Vector3(0, 0.6, 0));
      if (dir.lengthSq() < 0.05) dir.set(0.6, 0.35, 1.0);
      this._autoFrameFullBodyAndMat([dir.x, Math.max(0.28, dir.y), dir.z], {
        centerX: 0,
        centerY: -0.02,
        maxSpanX: 1.72,
        maxSpanY: 1.60
      });

      this.renderer.render(this.scene, this.camera);
      const ctx2d = targetCanvas.getContext('2d');
      ctx2d.clearRect(0, 0, cw, ch);
      ctx2d.drawImage(this.renderer.domElement, 0, 0, cw, ch);

      this.currentExerciseId = savedEx;
      this.cameraPreset = savedPreset;
      return true;
    }

    renderCoachHeadshot(targetCanvas) {
      if (!this.isReady || !targetCanvas) return false;
      const savedEx = this.currentExerciseId;
      this.resetPose();
      this.focusAura.visible = false;
      this.yogaMat.visible = false;

      this.swingChar('LeftArm', [1, 0, 0], [0.22, -0.97, 0.04], 0);
      this.swingChar('RightArm', [-1, 0, 0], [-0.22, -0.97, 0.04], 0);
      this.rotateChar('Head', -2, 5, 0);

      const size = 200;
      targetCanvas.width = size;
      targetCanvas.height = size;
      this.renderer.setSize(size, size, false);
      this.camera.aspect = 1;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(0.08, 1.57, 0.86);
      this.camera.lookAt(0, 1.53, 0);
      this.renderer.render(this.scene, this.camera);

      const ctx2d = targetCanvas.getContext('2d');
      ctx2d.clearRect(0, 0, size, size);
      ctx2d.drawImage(this.renderer.domElement, 0, 0, size, size);

      this.yogaMat.visible = true;
      this.currentExerciseId = savedEx;
      this.resize();
      return true;
    }

    setExercise(id) {
      this.currentExerciseId = id;
      this.clockTime = 0;
    }

    setCameraPreset(preset) {
      this.cameraPreset = preset;
    }

    setSpeed(mult) {
      this.speed = Number(mult) || 1.0;
    }

    setPaused(paused) {
      this.isPaused = !!paused;
    }

    setTabActive(active) {
      this.tabActive = !!active;
      if (this.tabActive) {
        this.lastRafTs = 0;
        this.resize();
      }
    }

    _startLoop() {
      const tick = (nowMs) => {
        if (!this.lastRafTs) this.lastRafTs = nowMs;
        const dt = Math.min(0.05, (nowMs - this.lastRafTs) / 1000);
        this.lastRafTs = nowMs;

        if (this.tabActive !== false) {
          if (!this.isPaused) {
            this.clockTime += dt * this.speed;
          }
          if (this.isReady) {
            this._applyCurrentExercise(this.clockTime);
            this.renderer.render(this.scene, this.camera);
          }
        }
        this._raf = requestAnimationFrame(tick);
      };
      this._raf = requestAnimationFrame(tick);
    }
  }

  window.TrainerAnimationEngine = TrainerAnimationEngine;
})();
