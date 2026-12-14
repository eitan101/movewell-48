/* ==========================================================================
   MoveWell 48+ — Engine 1: Skinned 3D Male Trainer Animation Engine
   Uses a 32,000-vertex photorealistic SkinnedMesh GLB (models/coach-male.glb)
   with 1K PBR Normal maps, character-space quaternion kinematics, natural
   breathing, finger articulation, eye blinks, and soft PCF studio shadows.
   ========================================================================== */

(function () {
  'use strict';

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
      this.glbUrl = options.glbUrl || './models/coach-male.glb';
      this.currentExerciseId = options.initialExercise || 'seated-neck-stretch';
      this.cameraPreset = 'studio'; // 'studio' | 'side' | 'front' | 'orbit'
      this.speed = 1.0;
      this.isPaused = false;
      this.showMuscleHighlight = false;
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

      // 4-Light Commercial Photography Cyclorama Studio Setup
      const hemi = new THREE.HemisphereLight(0xffffff, 0xf3efe8, 1.15);
      hemi.position.set(0, 4, 0);
      this.scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfffdf9, 1.55);
      key.position.set(1.8, 3.5, 2.5);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 9;
      const d = 1.45;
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

      // Pure white floor shadow receiver
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 8),
        new THREE.ShadowMaterial({ opacity: 0.13 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.001;
      floor.receiveShadow = true;
      this.scene.add(floor);

      // Sky-Blue Studio Yoga Mat (#62D0FA) matching reference fitness app
      this.yogaMat = new THREE.Mesh(
        createRoundedMatGeometry(0.76, 1.88, 0.014, 0.05),
        new THREE.MeshStandardMaterial({
          color: 0x60cefa,
          roughness: 0.65,
          metalness: 0.02
        })
      );
      this.yogaMat.receiveShadow = true;
      this.yogaMat.castShadow = true;
      const matTrim = new THREE.Mesh(
        createRoundedMatGeometry(0.768, 1.888, 0.004, 0.052),
        new THREE.MeshStandardMaterial({ color: 0x3db5e6, roughness: 0.7 })
      );
      matTrim.position.y = -0.004;
      this.yogaMat.add(matTrim);
      this.scene.add(this.yogaMat);

      // Clean optional sky-blue target-joint ring (off by default, toggleable via ◎)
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

      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.container);
    }

    _loadCharacter() {
      const loader = new THREE.GLTFLoader();
      loader.load(
        this.glbUrl,
        (gltf) => {
          this.characterRoot = new THREE.Group();
          this.model = gltf.scene;
          this.characterRoot.add(this.model);
          this.scene.add(this.characterRoot);

          this.model.updateMatrixWorld(true);

          this.model.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              obj.frustumCulled = false;
              if (obj.material) {
                obj.material.roughness = Math.max(0.45, obj.material.roughness ?? 0.65);
                obj.material.metalness = Math.min(0.06, obj.material.metalness ?? 0.02);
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
          this.tabActive = true;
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

    // Rotate any bone using universal Character-Space axes (+X=Left, +Y=Up, +Z=Forward)!
    // Eliminates all local Blender bone-roll differences across arms, shoulders, legs, and fingers.
    rotateChar(boneName, rxDeg, ryDeg, rzDeg, order = 'XYZ') {
      const b = this.bones[boneName];
      if (!b) return;
      this._tmpEuler.set(deg(rxDeg), deg(ryDeg), deg(rzDeg), order);
      this._tmpQ.setFromEuler(this._tmpEuler);
      // L = L0 * (W0^-1 * R_char * W0)
      this._tmpQ2
        .copy(this.restCharQuatInv[boneName])
        .multiply(this._tmpQ)
        .multiply(this.restCharQuat[boneName]);
      b.quaternion.copy(this.restLocalQuat[boneName]).multiply(this._tmpQ2);
    }

    // Sequential multi-step character-space rotations (e.g., Y -> X -> Y for cross-legged hip external rotation)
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
      this._tmpQ2
        .copy(this.restCharQuatInv[boneName])
        .multiply(qTotal)
        .multiply(this.restCharQuat[boneName]);
      b.quaternion.copy(this.restLocalQuat[boneName]).multiply(this._tmpQ2);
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

      // Natural relaxed human finger curl (not stiff T-pose flat paddles!)
      this.setFingerCurl('Left', 16);
      this.setFingerCurl('Right', 16);
    }

    setFingerCurl(side, curlDeg) {
      const fingers = ['Index', 'Middle', 'Ring', 'Pinky'];
      const sign = side === 'Left' ? -1 : 1;
      fingers.forEach((f, idx) => {
        const spread = (idx - 1.5) * 1.5;
        for (let j = 1; j <= 3; j++) {
          this.rotateChar(`${side}Hand${f}${j}`, 0, spread, sign * curlDeg);
        }
      });
      this.rotateChar(`${side}HandThumb1`, 8, sign * -12, sign * curlDeg * 0.4);
      this.rotateChar(`${side}HandThumb2`, 6, 0, sign * curlDeg * 0.5);
    }

    // Natural Cross-Legged Tailor Sit on the Sky-Blue Yoga Mat (matching reference screenshot!)
    applyCrossLeggedSit() {
      this.bones.Hips.position.set(0, 0.175, -0.04);
      this.rotateChar('Hips', -3, 0, 0);

      // Left thigh abducted & externally rotated so shin & sneaker tuck cleanly in front on mat
      this.rotateCharSeq('LeftUpLeg', [
        ['y', 36],
        ['x', -81],
        ['y', 82]
      ]);
      this.rotateChar('LeftLeg', 122, 0, 0);
      this.rotateChar('LeftFoot', 8, 0, 0);

      this.rotateCharSeq('RightUpLeg', [
        ['y', -36],
        ['x', -79],
        ['y', -82]
      ]);
      this.rotateChar('RightLeg', 125, 0, 0);
      this.rotateChar('RightFoot', 8, 0, 0);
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
      // Subtle organic ribcage respiration (0.23 Hz calm nasal breath)
      const breath = Math.sin(t * 1.45) * 1.6;

      let cam = [0.95, 0.92, 2.25];
      let target = [0.02, 0.46, 0];
      let matRotY = deg(-26);
      let focusBone = 'Neck1';
      let cue = '';

      switch (this.currentExerciseId) {
        case 'seated-neck-stretch': {
          // Reference App Signature Exercise: Seated Side Neck Stretch on Angled Blue Yoga Mat
          const s = this._sample(t, 5.4, [
            { at: 0.0, p: { tilt: 2, reachZ: -32, rArmZ: 48, rElZ: -18 }, cue: 'Sit tall · Extend left arm out' },
            { at: 0.30, p: { tilt: -21, reachZ: -6, rArmZ: -26, rElZ: -138 }, cue: 'Place hand gently over head · Tilt ear to shoulder' },
            { at: 0.78, p: { tilt: -23, reachZ: -4, rArmZ: -28, rElZ: -140 }, cue: 'Exhale slowly · Lengthen upper trap & neck' },
            { at: 1.0, p: { tilt: 2, reachZ: -32, rArmZ: 48, rElZ: -18 }, cue: 'Release smoothly back to center' }
          ]);
          this.applyCrossLeggedSit();
          this.characterRoot.position.set(-0.08, 0, 0.20);
          this.characterRoot.rotation.y = deg(-12);
          this.rotateChar('Spine1', breath * 0.5, 0, -s.p.tilt * 0.08);
          this.rotateChar('Spine2', breath * 0.7, 0, -s.p.tilt * 0.10);

          // Left arm (+X in T-pose) reaching horizontally outward with relaxed open fingers
          this.rotateChar('LeftShoulder', 0, 0, -3);
          this.rotateChar('LeftArm', 0, 4, s.p.reachZ);
          this.rotateChar('LeftForeArm', 0, -4, -2);
          this.setFingerCurl('Left', 5);

          // Right arm (-X in T-pose): lift elbow (-Z) and rest palm cleanly on crown/temple of head!
          this.rotateChar('RightShoulder', 0, 0, -5);
          this.rotateChar('RightArm', 0, 12, s.p.rArmZ);
          this.rotateChar('RightForeArm', 0, 16, s.p.rElZ);
          this.rotateChar('RightHand', 0, 0, -14);
          this.setFingerCurl('Right', 22);

          // Neck & Head tilting smoothly toward right shoulder (-X -> +Z roll tilts +Y toward -X!)
          this.rotateChar('Neck', 2, 3, -s.p.tilt * 0.34);
          this.rotateChar('Neck1', 0, 2, -s.p.tilt * 0.34);
          this.rotateChar('Head', 2, 3, -s.p.tilt * 0.42);

          cam = [0.44, 0.80, 2.74];
          target = [0.06, 0.50, 0.06];
          matRotY = deg(-28);
          focusBone = 'Neck1';
          cue = s.cue;
          break;
        }

        case 'cat-cow-wave': {
          const s = this._sample(t, 5.0, [
            { at: 0.0, p: { sp: -13, ch: -15, hd: -22, hy: 0.55 }, cue: 'Inhale (Cow): Tip pelvis & lift chest' },
            { at: 0.5, p: { sp: 18, ch: 20, hd: 24, hy: 0.585 }, cue: 'Exhale (Cat): Tuck tailbone & round mid-back' },
            { at: 1.0, p: { sp: -13, ch: -15, hd: -22, hy: 0.55 }, cue: 'Inhale (Cow): Ripple spine open segment by segment' }
          ]);
          // Quadruped on hands and knees
          const sp0 = s.p.sp * 0.65;
          const sp1 = s.p.sp * 0.75;
          const sp2 = s.p.ch;
          this.bones.Hips.position.set(0, s.p.hy, -0.26);
          this.rotateChar('Hips', 86, 0, 0);
          this.rotateChar('Spine', sp0, 0, 0);
          this.rotateChar('Spine1', sp1, 0, 0);
          this.rotateChar('Spine2', sp2, 0, 0);
          this.rotateChar('Neck', s.p.hd * 0.45, 0, 0);
          this.rotateChar('Head', s.p.hd * 0.55, 0, 0);

          // Knees under hips, shins flat on mat
          this.rotateChar('LeftUpLeg', -85, 0, 2);
          this.rotateChar('LeftLeg', 93, 0, 0);
          this.rotateChar('LeftFoot', 35, 0, 0);
          this.rotateChar('RightUpLeg', -85, 0, -2);
          this.rotateChar('RightLeg', 93, 0, 0);
          this.rotateChar('RightFoot', 35, 0, 0);

          // Keep arms strictly vertical under shoulders with palms flat on mat across both Cat and Cow!
          const chestPitch = 86 + sp0 + sp1 + sp2;
          const alpha = 90 - chestPitch;
          this.rotateCharSeq('LeftArm', [
            ['x', alpha],
            ['y', -88]
          ]);
          this.rotateChar('LeftForeArm', 0, -3, 0);
          this.rotateChar('LeftHand', 0, 0, -82);
          this.setFingerCurl('Left', 2);

          this.rotateCharSeq('RightArm', [
            ['x', alpha],
            ['y', 88]
          ]);
          this.rotateChar('RightForeArm', 0, 3, 0);
          this.rotateChar('RightHand', 0, 0, 82);
          this.setFingerCurl('Right', 2);

          cam = [1.96, 0.96, 1.56];
          target = [0, 0.44, 0.04];
          matRotY = 0;
          focusBone = 'Spine1';
          cue = s.cue;
          break;
        }

        case 'open-book-rotation': {
          const s = this._sample(t, 5.4, [
            { at: 0.0, p: { twist: 0, armSweep: -86 }, cue: 'Side-lying · Knees stacked at 90° · Palms together' },
            { at: 0.44, p: { twist: 64, armSweep: 52 }, cue: 'Sweep top arm open in a wide arc · Follow with gaze' },
            { at: 0.78, p: { twist: 66, armSweep: 56 }, cue: 'Exhale · Let upper ribcage melt toward floor' },
            { at: 1.0, p: { twist: 0, armSweep: -86 }, cue: 'Close the book smoothly with control' }
          ]);
          // Side-lying on right hip along mat
          this.characterRoot.rotation.y = deg(90);
          this.bones.Hips.position.set(0, 0.16, -0.10);
          this.rotateChar('Hips', 0, 0, 88);

          // Stacked 90-degree bent knees
          this.rotateChar('LeftUpLeg', -82, 0, 0);
          this.rotateChar('LeftLeg', 86, 0, 0);
          this.rotateChar('RightUpLeg', -82, 0, 0);
          this.rotateChar('RightLeg', 86, 0, 0);

          // Bottom right arm resting straight forward on mat
          this.rotateChar('RightArm', 0, 86, 0);
          this.setFingerCurl('Right', 8);

          // Thoracic spine rotating open + Left arm sweeping from forward (-86° Y) to open (+56° Y)
          this.rotateChar('Spine', 0, s.p.twist * 0.3, 0);
          this.rotateChar('Spine1', 0, s.p.twist * 0.35, 0);
          this.rotateChar('Spine2', 0, s.p.twist * 0.35, 0);
          this.rotateChar('Neck', 0, s.p.twist * 0.25, 0);
          this.rotateChar('Head', 0, s.p.twist * 0.3, 0);
          this.rotateChar('LeftArm', 0, s.p.armSweep, 8);
          this.setFingerCurl('Left', 8);

          cam = [1.65, 1.46, 2.18];
          target = [0, 0.24, 0.04];
          matRotY = 0;
          focusBone = 'Spine2';
          cue = s.cue;
          break;
        }

        case 'hip-flexor-lunge': {
          const s = this._sample(t, 5.0, [
            { at: 0.0, p: { pz: -0.08, armUp: -68, fKnee: 88, bHip: 6, arch: 0 }, cue: '1. Half-kneeling · Tuck tailbone (posterior tilt)' },
            { at: 0.38, p: { pz: 0.09, armUp: 72, fKnee: 104, bHip: 24, arch: -8 }, cue: '2. Glide hips forward · Reach back-leg arm tall' },
            { at: 0.78, p: { pz: 0.10, armUp: 74, fKnee: 105, bHip: 25, arch: -10 }, cue: '3. Hold & breathe · Deep psoas & hip flexor opening' },
            { at: 1.0, p: { pz: -0.08, armUp: -68, fKnee: 88, bHip: 6, arch: 0 }, cue: '4. Ease back smoothly' }
          ]);
          this.bones.Hips.position.set(0, 0.54, s.p.pz);
          this.rotateChar('Spine1', s.p.arch * 0.5 + breath * 0.5, 0, 2);
          this.rotateChar('Spine2', s.p.arch * 0.5 + breath * 0.5, 0, 3);

          // Front right leg planted, back left knee on padded blue mat
          this.rotateChar('RightUpLeg', -92, 0, -3);
          this.rotateChar('RightLeg', s.p.fKnee, 0, 0);
          this.rotateChar('RightFoot', -8, 0, 0);

          this.rotateChar('LeftUpLeg', s.p.bHip, 0, 2);
          this.rotateChar('LeftLeg', 92 - s.p.bHip * 0.7, 0, 0);
          this.rotateChar('LeftFoot', 42, 0, 0);

          // Left arm rising overhead (+72° around Z raises +X arm tall with soft elbow!)
          this.rotateChar('LeftArm', -6, -10, s.p.armUp);
          this.rotateChar('LeftForeArm', 0, -8, 12);
          this.setFingerCurl('Left', 10);

          // Right hand resting on front right thigh
          this.rotateChar('RightArm', 0, 35, 58);
          this.rotateChar('RightForeArm', 0, 42, 0);

          cam = [2.56, 1.12, 2.46];
          target = [0, 0.75, 0.02];
          matRotY = 0;
          focusBone = 'LeftUpLeg';
          cue = s.cue;
          break;
        }

        case 'hip-90-90-switches': {
          const s = this._sample(t, 5.2, [
            { at: 0.0, p: { roll: -46 }, cue: '90/90 Right · Sit tall through crown' },
            { at: 0.25, p: { roll: 0 }, cue: 'Open trail knee wide through center' },
            { at: 0.5, p: { roll: 46 }, cue: 'Rotate smoothly into 90/90 Left' },
            { at: 0.72, p: { roll: 46 }, cue: 'Pause 2s · Pure hip capsule rotation' },
            { at: 1.0, p: { roll: -46 }, cue: 'Windshield-switch back to right' }
          ]);
          this.bones.Hips.position.set(0, 0.21, -0.08);
          this.rotateChar('Hips', -8, s.p.roll * 0.12, 0);
          this.rotateChar('Spine1', 6 + breath * 0.5, -s.p.roll * 0.08, 0);

          // Arms propped lightly behind hips on mat
          this.rotateChar('LeftArm', 22, 16, -64);
          this.rotateChar('RightArm', 22, -16, 64);

          this.rotateCharSeq('LeftUpLeg', [
            ['y', 24 + s.p.roll * 0.3],
            ['x', -78],
            ['y', s.p.roll * 1.10]
          ]);
          this.rotateChar('LeftLeg', 92, 0, 0);

          this.rotateCharSeq('RightUpLeg', [
            ['y', -24 + s.p.roll * 0.3],
            ['x', -78],
            ['y', s.p.roll * 1.10]
          ]);
          this.rotateChar('RightLeg', 92, 0, 0);

          cam = [0.92, 1.12, 2.42];
          target = [0, 0.44, 0.02];
          matRotY = deg(-18);
          focusBone = 'Hips';
          cue = s.cue;
          break;
        }

        case 'forward-fold-reach':
        default: {
          const s = this._sample(t, 5.6, [
            { at: 0.0, p: { hipP: 0, spP: 0, knee: 4, py: 0.95 }, cue: 'Stand tall · Soften knees slightly' },
            { at: 0.38, p: { hipP: 98, spP: 34, knee: 10, py: 0.93 }, cue: 'Hinge from hips · Let arms hang toward mat' },
            { at: 0.70, p: { hipP: 104, spP: 36, knee: 8, py: 0.93 }, cue: 'Exhale · Feel hamstrings & lower back lengthen' },
            { at: 1.0, p: { hipP: 0, spP: 0, knee: 4, py: 0.95 }, cue: 'Drive through heels · Roll smoothly upright' }
          ]);
          this.bones.Hips.position.set(0, s.p.py, -0.04);
          this.rotateChar('Hips', s.p.hipP, 0, 0);
          this.rotateChar('Spine', s.p.spP * 0.40, 0, 0);
          this.rotateChar('Spine1', s.p.spP * 0.35, 0, 0);
          this.rotateChar('Spine2', s.p.spP * 0.25, 0, 0);
          this.rotateChar('Neck', 10, 0, 0);

          const thighBack = -s.p.hipP - s.p.knee * 0.5;
          this.rotateChar('LeftUpLeg', thighBack, 0, 3);
          this.rotateChar('LeftLeg', s.p.knee, 0, 0);
          this.rotateChar('RightUpLeg', thighBack, 0, -3);
          this.rotateChar('RightLeg', s.p.knee, 0, 0);

          const totalPitch = s.p.hipP + s.p.spP;
          const blend = Math.min(1, totalPitch / 45);
          if (blend < 0.05) {
            this.rotateChar('LeftArm', 0, 0, -76);
            this.rotateChar('RightArm', 0, 0, 76);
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
          this.setFingerCurl('Left', 8);
          this.setFingerCurl('Right', 8);

          cam = [1.88, 0.98, 1.65];
          target = [0, 0.62, 0.04];
          matRotY = deg(-12);
          focusBone = 'Hips';
          cue = s.cue;
          break;
        }
      }

      this.yogaMat.rotation.y = matRotY;

      // Camera angle preset override + portrait aspect auto-framing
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

      // Position glowing target-joint focus aura
      this.model.updateMatrixWorld(true);
      if (this.showMuscleHighlight && this.bones[focusBone]) {
        const wp = new THREE.Vector3();
        this.bones[focusBone].getWorldPosition(wp);
        this.focusAura.visible = true;
        this.focusAura.position.copy(wp);
        this.focusAura.lookAt(this.camera.position);
        const pulse = 1 + Math.sin(t * 4.2) * 0.14;
        this.focusAura.scale.set(pulse, pulse, 1);
      } else {
        this.focusAura.visible = false;
      }

      if (cue && cue !== this._lastCue) {
        this._lastCue = cue;
        if (this.onCueChange) this.onCueChange(cue);
      }
    }

    _preRenderAllTestMilestones() {
      const testIds = ['forward-fold', 'squat-depth', 'shoulder-reach', 'ankle-wall'];
      for (let ti = 0; ti < testIds.length; ti++) {
        const tid = testIds[ti];
        for (let lv = 1; lv <= 5; lv++) {
          const offCanvas = document.createElement('canvas');
          offCanvas.width = 320;
          offCanvas.height = 284;
          this._renderMilestoneDirect(tid, lv, offCanvas);
          this.milestoneCache.set(`${tid}:${lv}`, offCanvas);
        }
      }
      this.resize();
    }

    renderObjectiveTestMilestone(testId, level, targetCanvas) {
      if (!this.isReady || !targetCanvas) return false;
      const key = `${testId}:${level}`;
      let cached = this.milestoneCache.get(key);
      if (!cached) {
        cached = document.createElement('canvas');
        cached.width = 320;
        cached.height = 284;
        this._renderMilestoneDirect(testId, level, cached);
        this.milestoneCache.set(key, cached);
      }
      const cw = targetCanvas.width || 320;
      const ch = targetCanvas.height || 284;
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

      // Lazy-create translucent studio measurement wall for ankle-wall test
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
          1: { hipP: 64, spP: 34, knee: 3, py: 0.95, wristZ: 0, curl: 6 },
          2: { hipP: 90, spP: 34, knee: 56, py: 0.84, wristZ: 0, curl: 4 },
          3: { hipP: 103, spP: 36, knee: 3, py: 0.94, wristZ: 0, curl: 3 },
          4: { hipP: 115, spP: 36, knee: 2, py: 0.94, wristZ: 0, curl: 80 },
          5: { hipP: 124, spP: 38, knee: 2, py: 0.94, wristZ: -84, curl: 2 }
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
        this.rotateChar('LeftHand', 0, 0, cfg.wristZ);
        this.rotateChar('RightHand', 0, 0, -cfg.wristZ);
        this.setFingerCurl('Left', cfg.curl);
        this.setFingerCurl('Right', cfg.curl);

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
        cam = [2.98, 1.05, 1.44];
        target = [0, 0.73, -0.02];
      } else if (testId === 'shoulder-reach') {
        this.yogaMat.visible = false;
        this.characterRoot.rotation.y = Math.PI;
        this.bones.Hips.position.set(0, 0.94, 0);

        // Exact behind-the-back Apley scratch progression (both hands outside z=-0.165 back surface!)
        const cfg = {
          1: { topArmZ: -84, topElZ: -112, botArmZ: -74, botElZ: -118 },
          2: { topArmZ: -90, topElZ: -126, botArmZ: -71, botElZ: -134 },
          3: { topArmZ: -95, topElZ: -138, botArmZ: -68, botElZ: -146 },
          4: { topArmZ: -99, topElZ: -147, botArmZ: -65, botElZ: -156 },
          5: { topArmZ: -102, topElZ: -154, botArmZ: -63, botElZ: -163 }
        }[level];

        // Top right arm over right shoulder & down mid-back
        this.rotateCharSeq('RightArm', [
          ['x', -20],
          ['z', cfg.topArmZ]
        ]);
        this.rotateCharSeq('RightForeArm', [
          ['y', 38],
          ['z', cfg.topElZ]
        ]);
        this.setFingerCurl('Right', level === 5 ? 32 : 5);

        // Bottom left arm behind left hip (+X swing moves downward arm BACKWARD -Z!) & folding up mid-back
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

        this._testWall.position.set(0, 0.017, cfg.wallZ);
        this.bones.Hips.position.set(0, cfg.py, cfg.pz);
        this.rotateChar('Spine1', 6, 0, 0);

        this.rotateChar('RightUpLeg', cfg.fHip, 0, -2);
        this.rotateChar('RightLeg', cfg.fKnee, 0, 0);
        this.rotateChar('RightFoot', -(cfg.fKnee + cfg.fHip) * 0.45, 0, 0);

        this.rotateChar('LeftUpLeg', 14, 0, 2);
        this.rotateChar('LeftLeg', 92, 0, 0);
        this.rotateChar('LeftFoot', 40, 0, 0);

        this.rotateChar('LeftArm', 0, -18, -52);
        this.rotateChar('LeftForeArm', 0, -68, -32);
        this.rotateChar('RightArm', 0, 18, 52);
        this.rotateChar('RightForeArm', 0, 68, 32);

        cam = [2.36, 0.68, 0.24];
        target = [0, 0.48, 0.16];
      }

      const cw = targetCanvas.width || 320;
      const ch = targetCanvas.height || 284;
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

      // Relaxed arms down at sides, warm subtle head turn toward camera
      this.rotateChar('LeftArm', 0, 0, -76);
      this.rotateChar('RightArm', 0, 0, 76);
      this.rotateChar('Head', -2, 5, 0);

      const size = 160;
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
