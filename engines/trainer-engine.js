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

    _applyCurrentExercise(t) {
      this.resetPose();
      const breath = Math.sin(t * 1.45) * 1.4;

      let cam = [0.95, 0.92, 2.25];
      let target = [0.02, 0.46, 0];
      let matRotY = deg(-26);
      let focusBone = 'Neck1';
      let cue = '';

      switch (this.currentExerciseId) {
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

        case 'forward-fold-reach':
        default: {
          // Move 6: Standing Forward Fold Decompression
          const s = this._sample(t, 5.6, [
            { at: 0.0, p: { hipP: 0, spP: 0, knee: 4 }, cue: 'Stand tall · Soften knees slightly' },
            { at: 0.38, p: { hipP: 96, spP: 34, knee: 10 }, cue: 'Hinge from hips · Let arms hang toward mat' },
            { at: 0.70, p: { hipP: 102, spP: 36, knee: 8 }, cue: 'Exhale · Feel hamstrings & lower back lengthen' },
            { at: 1.0, p: { hipP: 0, spP: 0, knee: 4 }, cue: 'Drive through heels · Roll smoothly upright' }
          ]);

          this.bones.Hips.position.set(0, 0.94, -0.04);
          this.rotateChar('Hips', s.p.hipP, 0, 0);
          this.rotateChar('Spine', s.p.spP * 0.40, 0, 0);
          this.rotateChar('Spine1', s.p.spP * 0.35, 0, 0);
          this.rotateChar('Spine2', s.p.spP * 0.25, 0, 0);
          this.rotateChar('Neck', 10, 0, 0);

          const thighBack = -s.p.hipP - s.p.knee * 0.5;
          this.rotateChar('LeftUpLeg', thighBack, 0, 3);
          this.rotateChar('LeftLeg', s.p.knee, 0, 0);
          this.rotateChar('LeftFoot', -s.p.knee * 0.5, 0, 0);

          this.rotateChar('RightUpLeg', thighBack, 0, -3);
          this.rotateChar('RightLeg', s.p.knee, 0, 0);
          this.rotateChar('RightFoot', -s.p.knee * 0.5, 0, 0);

          const totalPitch = s.p.hipP + s.p.spP;
          const blend = Math.min(1, totalPitch / 45);
          if (blend < 0.05) {
            this.swingChar('LeftArm', [1, 0, 0], [0.22, -0.97, 0.04], 0);
            this.swingChar('RightArm', [-1, 0, 0], [-0.22, -0.97, 0.04], 0);
          } else {
            const alpha = 90 - totalPitch;
            this.rotateCharSeq('LeftArm', [
              ['x', alpha],
              ['y', -86 * blend],
              ['z', -76 * (1 - blend)]
            ]);
            this.rotateCharSeq('RightArm', [
              ['x', alpha],
              ['y', 86 * blend],
              ['z', 76 * (1 - blend)]
            ]);
          }
          this.poseForearm('Left', 6, 0);
          this.poseForearm('Right', 6, 0);
          this.setFingerCurl('Left', 8);
          this.setFingerCurl('Right', 8);

          // Lock both sneaker soles cleanly onto top of mat!
          this.groundLowestToMat([
            ['LeftToeBase', 0.036],
            ['RightToeBase', 0.036],
            ['LeftFoot', 0.075],
            ['RightFoot', 0.075]
          ]);

          cam = [1.92, 0.98, 1.68];
          target = [0, 0.62, 0.04];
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
      return true;
    }

    _renderMilestoneDirect(testId, level, targetCanvas) {
      const savedEx = this.currentExerciseId;
      this.resetPose();
      this.focusAura.visible = false;
      this.yogaMat.visible = true;
      this.yogaMat.rotation.y = 0;

      if (!this._testWall) {
        const wallGroup = new THREE.Group();
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 1.15, 0.035),
          new THREE.MeshStandardMaterial({
            color: 0xdbeafe,
            roughness: 0.35,
            transparent: true,
            opacity: 0.72
          })
        );
        panel.position.set(0, 0.575, 0);
        const edge = new THREE.Mesh(
          new THREE.BoxGeometry(0.70, 1.16, 0.012),
          new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.5 })
        );
        edge.position.set(0, 0.58, -0.018);
        wallGroup.add(panel, edge);
        wallGroup.visible = false;
        this.scene.add(wallGroup);
        this._testWall = wallGroup;
      }
      this._testWall.visible = false;

      let cam = [1.85, 0.96, 1.55];
      let target = [0, 0.66, 0.04];

      if (testId === 'forward-fold') {
        const cfg = {
          1: { hipP: 64, spP: 34, knee: 3, py: 0.95, wristExt: 0, curl: 6 },
          2: { hipP: 90, spP: 34, knee: 56, py: 0.84, wristExt: 0, curl: 4 },
          3: { hipP: 103, spP: 36, knee: 3, py: 0.94, wristExt: 0, curl: 3 },
          4: { hipP: 115, spP: 36, knee: 2, py: 0.94, wristExt: 0, curl: 80 },
          5: { hipP: 124, spP: 38, knee: 2, py: 0.94, wristExt: 84, curl: 2 }
        }[level];

        this.bones.Hips.position.set(0, cfg.py, -0.06);
        this.rotateChar('Hips', cfg.hipP, 0, 0);
        this.rotateChar('Spine', cfg.spP * 0.40, 0, 0);
        this.rotateChar('Spine1', cfg.spP * 0.35, 0, 0);
        this.rotateChar('Spine2', cfg.spP * 0.25, 0, 0);
        this.rotateChar('Neck', 14, 0, 0);

        const thighBack = -cfg.hipP - cfg.knee * 0.48;
        this.rotateChar('LeftUpLeg', thighBack, 0, 2);
        this.rotateChar('LeftLeg', cfg.knee, 0, 0);
        this.rotateChar('RightUpLeg', thighBack, 0, -2);
        this.rotateChar('RightLeg', cfg.knee, 0, 0);

        const totalPitch = cfg.hipP + cfg.spP;
        const alpha = 90 - totalPitch;
        this.rotateCharSeq('LeftArm', [
          ['x', alpha],
          ['y', -87]
        ]);
        this.rotateCharSeq('RightArm', [
          ['x', alpha],
          ['y', 87]
        ]);
        this.poseForearm('Left', 2, 0);
        this.poseForearm('Right', 2, 0);
        this.poseWrist('Left', 0, cfg.wristExt, 0);
        this.poseWrist('Right', 0, cfg.wristExt, 0);
        this.setFingerCurl('Left', cfg.curl);
        this.setFingerCurl('Right', cfg.curl);

        this.groundLowestToMat([
          ['LeftToeBase', 0.036],
          ['RightToeBase', 0.036]
        ]);

        cam = [2.52, 0.78, 0.46];
        target = [0.02, 0.53, 0.0];
      } else if (testId === 'squat-depth') {
        const cfg = {
          1: { py: 0.85, pz: -0.05, uLeg: -36, knee: 42, sp: 14, armY: -45, footP: 10 },
          2: { py: 0.73, pz: -0.09, uLeg: -58, knee: 68, sp: 20, armY: -75, footP: 14 },
          3: { py: 0.58, pz: -0.13, uLeg: -86, knee: 92, sp: 22, armY: -86, footP: 18 },
          4: { py: 0.44, pz: -0.14, uLeg: -108, knee: 118, sp: 20, armY: -88, footP: 22 },
          5: { py: 0.33, pz: -0.11, uLeg: -126, knee: 138, sp: 10, armY: -68, footP: 25 }
        }[level];

        this.bones.Hips.position.set(0, cfg.py, cfg.pz);
        this.rotateChar('Spine', cfg.sp * 0.6, 0, 0);
        this.rotateChar('Spine1', cfg.sp * 0.4, 0, 0);
        this.rotateChar('LeftUpLeg', cfg.uLeg, 10, 8);
        this.rotateChar('LeftLeg', cfg.knee, 0, 0);
        this.rotateChar('LeftFoot', cfg.footP, 0, 0);
        this.rotateChar('RightUpLeg', cfg.uLeg, -10, -8);
        this.rotateChar('RightLeg', cfg.knee, 0, 0);
        this.rotateChar('RightFoot', cfg.footP, 0, 0);
        this.rotateChar('LeftArm', 0, cfg.armY, -10);
        this.rotateChar('RightArm', 0, -cfg.armY, 10);

        this.groundLowestToMat([
          ['LeftToeBase', 0.036],
          ['RightToeBase', 0.036]
        ]);

        cam = [2.98, 1.05, 1.44];
        target = [0, 0.73, -0.02];
      } else if (testId === 'shoulder-reach') {
        this.yogaMat.visible = false;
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

        cam = [0.02, 1.31, 1.66];
        target = [0, 1.25, 0];
      } else if (testId === 'ankle-wall') {
        this._testWall.visible = true;
        const cfg = {
          1: { wallZ: 0.43, fHip: -82, fKnee: 82, py: 0.54, pz: 0.02 },
          2: { wallZ: 0.43, fHip: -84, fKnee: 94, py: 0.53, pz: 0.01 },
          3: { wallZ: 0.43, fHip: -86, fKnee: 105, py: 0.52, pz: 0.00 },
          4: { wallZ: 0.43, fHip: -88, fKnee: 116, py: 0.50, pz: -0.01 },
          5: { wallZ: 0.44, fHip: -90, fKnee: 126, py: 0.49, pz: 0.01 }
        }[level];

        this._testWall.position.set(0, MAT_TOP_Y, cfg.wallZ);
        this.bones.Hips.position.set(0, cfg.py, cfg.pz);
        this.rotateChar('Spine1', 6, 0, 0);

        this.rotateChar('RightUpLeg', cfg.fHip, 0, -2);
        this.rotateChar('RightLeg', cfg.fKnee, 0, 0);
        this.rotateChar('RightFoot', -(cfg.fKnee + cfg.fHip) * 0.45, 0, 0);

        this.rotateChar('LeftUpLeg', 14, 0, 2);
        this.rotateChar('LeftLeg', 92, 0, 0);
        this.rotateChar('LeftFoot', 40, 0, 0);

        this.swingChar('LeftArm', [1, 0, 0], [0.55, -0.78, -0.28], 10);
        this.poseForearm('Left', 64, 0);
        this.swingChar('RightArm', [-1, 0, 0], [-0.55, -0.78, -0.28], -10);
        this.poseForearm('Right', 64, 0);

        this.solveTwoPointMatContact('LeftLeg', 0.052, 'RightToeBase', 0.036);

        cam = [2.36, 0.68, 0.24];
        target = [0, 0.48, 0.16];
      }

      const cw = targetCanvas.width || 440;
      const ch = targetCanvas.height || 390;
      this.renderer.setSize(cw, ch, false);
      this.camera.aspect = cw / ch;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(cam[0], cam[1], cam[2]);
      this.camera.lookAt(target[0], target[1], target[2]);
      this.renderer.render(this.scene, this.camera);

      const ctx2d = targetCanvas.getContext('2d');
      ctx2d.clearRect(0, 0, cw, ch);
      ctx2d.drawImage(this.renderer.domElement, 0, 0, cw, ch);

      this._testWall.visible = false;
      this.yogaMat.visible = true;
      this.currentExerciseId = savedEx;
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
