/* ==========================================================================
   MoveWell 48+ — 3D Studio WebGL Male Trainer (Three.js) + Voice & Music
   Photorealistic-textured 3D athletic male trainer in black T-shirt, shorts,
   and sneakers on a 3/4-perspective sky-blue yoga mat over pure white studio
   ========================================================================== */

(function () {
  'use strict';

  const deg = (d) => (d * Math.PI) / 180;
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));

  function sampleKeyframes(nowSec, cycleSec, frames) {
    const u = ((nowSec % cycleSec) / cycleSec + 1) % 1;
    let i = 0;
    while (i < frames.length - 2 && u >= frames[i + 1].at) i += 1;
    const f0 = frames[i];
    const f1 = frames[i + 1];
    const localT = easeInOut((u - f0.at) / Math.max(0.0001, f1.at - f0.at));

    const keys = new Set([...Object.keys(f0.p), ...Object.keys(f1.p)]);
    const p = {};
    keys.forEach((k) => {
      const v0 = f0.p[k] ?? 0;
      const v1 = f1.p[k] ?? 0;
      p[k] = lerp(v0, v1, localT);
    });
    return { p, cue: localT < 0.55 ? f0.cue : f1.cue };
  }

  /* ------------------------------------------------------------------------
     1. 3D WEBGL STUDIO SCENE & ARTICULATED MALE ATHLETE BUILDER
     ------------------------------------------------------------------------ */
  let studio3D = null;

  function createTaperedLimbMesh(len, profilePts, material, scaleX = 1, scaleZ = 1) {
    // profilePts: array of [t (0..1 from top pivot to bottom end), radius]
    // Build from bottom (-len) UP to top (0) so Three.js LatheGeometry normals face OUTWARD!
    const lathePts = [];
    const steps = 18;
    for (let i = steps; i >= 0; i--) {
      const s = i / steps;
      let idx = 0;
      while (idx < profilePts.length - 2 && s > profilePts[idx + 1][0]) idx++;
      const [t0, r0] = profilePts[idx];
      const [t1, r1] = profilePts[idx + 1];
      const lt = easeInOut((s - t0) / Math.max(0.0001, t1 - t0));
      const rad = lerp(r0, r1, lt);
      lathePts.push(new THREE.Vector2(Math.max(0.001, rad), -s * len));
    }
    const geom = new THREE.LatheGeometry(lathePts, 26);
    geom.scale(scaleX, 1, scaleZ);
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function createUpwardTorsoMesh(len, profilePts, material, scaleX = 1.25, scaleZ = 0.84) {
    const lathePts = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      let idx = 0;
      while (idx < profilePts.length - 2 && s > profilePts[idx + 1][0]) idx++;
      const [t0, r0] = profilePts[idx];
      const [t1, r1] = profilePts[idx + 1];
      const lt = easeInOut((s - t0) / Math.max(0.0001, t1 - t0));
      const rad = lerp(r0, r1, lt);
      lathePts.push(new THREE.Vector2(Math.max(0.001, rad), s * len));
    }
    const geom = new THREE.LatheGeometry(lathePts, 28);
    geom.scale(scaleX, 1, scaleZ);
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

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
    geom.translate(0, thickness + 0.004, 0);
    geom.computeVertexNormals();
    return geom;
  }

  function initStudio3D() {
    if (studio3D || typeof THREE === 'undefined') return studio3D;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    renderer.setClearColor(0xffffff, 1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if ('SRGBColorSpace' in THREE) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);

    const camera = new THREE.PerspectiveCamera(30, 1.5, 0.1, 25);

    // 3-Point Photography Softbox Studio Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0xf2eee9, 1.15);
    hemi.position.set(0, 4, 0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffcf8, 1.45);
    keyLight.position.set(1.9, 3.6, 2.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    const d = 1.55;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.radius = 3.5;
    scene.add(keyLight);

    // Cool Rim & Fill Lights so black athletic shirt & shorts show realistic 3D folds/contour
    const fillLight = new THREE.DirectionalLight(0xeef5ff, 0.65);
    fillLight.position.set(-2.4, 1.8, 1.4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xdceeff, 0.58);
    rimLight.position.set(-1.2, 2.5, -2.6);
    scene.add(rimLight);

    // Seamless Pure White Floor Shadow Catcher
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      new THREE.ShadowMaterial({ opacity: 0.13 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.001;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // Signature Sky-Blue Yoga Mat (#5FD0FA) matching reference screenshot
    const matMaterial = new THREE.MeshStandardMaterial({
      color: 0x62d0fa,
      roughness: 0.68,
      metalness: 0.02
    });
    const yogaMat = new THREE.Mesh(
      createRoundedMatGeometry(0.74, 1.86, 0.014, 0.05),
      matMaterial
    );
    yogaMat.receiveShadow = true;
    yogaMat.castShadow = true;
    scene.add(yogaMat);

    // Subtle mat border trim shadow line (parented to yogaMat so it rotates together as one mat!)
    const matEdge = new THREE.Mesh(
      createRoundedMatGeometry(0.748, 1.868, 0.004, 0.052),
      new THREE.MeshStandardMaterial({ color: 0x3eb6e6, roughness: 0.7 })
    );
    matEdge.position.y = -0.004;
    yogaMat.add(matEdge);

    // Studio Props (Chair, Frosted Architectural Wall, Countertop Barre)
    const props = {};

    // 1. Minimalist Studio Bench / Chair
    const chairGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.65 });
    const legSteel = new THREE.MeshStandardMaterial({ color: 0x8d959e, roughness: 0.35, metalness: 0.5 });
    const seatMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.40), woodMat);
    seatMesh.position.set(0, 0.44, -0.06);
    seatMesh.castShadow = true;
    seatMesh.receiveShadow = true;
    chairGroup.add(seatMesh);
    [
      [-0.18, -0.23],
      [0.18, -0.23],
      [-0.18, 0.11],
      [0.18, 0.11]
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.013, 0.44, 12), legSteel);
      leg.position.set(lx, 0.22, lz);
      leg.castShadow = true;
      chairGroup.add(leg);
    });
    const backRest = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.22, 0.03), woodMat);
    backRest.position.set(0, 0.66, -0.24);
    chairGroup.add(backRest);
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.32, 10), legSteel);
    postL.position.set(-0.16, 0.60, -0.24);
    const postR = postL.clone();
    postR.position.x = 0.16;
    chairGroup.add(postL, postR);
    chairGroup.visible = false;
    scene.add(chairGroup);
    props.chair = chairGroup;

    // 2. Translucent Architectural Studio Wall
    const wallGroup = new THREE.Group();
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff0f8,
      transparent: true,
      opacity: 0.36,
      roughness: 0.15
    });
    const wallPanel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.72, 0.025), glassMat);
    wallPanel.position.set(0, 0.86, 0);
    const wallFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.97, 0.03, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x9aa6b2, roughness: 0.4 })
    );
    wallFrame.position.set(0, 0.025, 0);
    wallGroup.add(wallPanel, wallFrame);
    wallGroup.visible = false;
    scene.add(wallGroup);
    props.wall = wallGroup;

    // 3. Studio Mobility Barre / Countertop
    const barreGroup = new THREE.Group();
    const topBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.78, 16),
      new THREE.MeshStandardMaterial({ color: 0xb69574, roughness: 0.5 })
    );
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, 0.88, 0.44);
    topBar.castShadow = true;
    [-0.35, 0.35].forEach((bx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.88, 12), legSteel);
      post.position.set(bx, 0.44, 0.44);
      post.castShadow = true;
      barreGroup.add(post);
    });
    barreGroup.add(topBar);
    barreGroup.visible = false;
    scene.add(barreGroup);
    props.counter = barreGroup;

    /* ----------------------------------------------------------------------
       MATERIALS & HIGH-RESOLUTION MALE TRAINER SKELETAL RIG
       ---------------------------------------------------------------------- */
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xe2af93,
      roughness: 0.56,
      metalness: 0.02
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0x1c1f24,
      roughness: 0.85,
      metalness: 0.03
    });
    const shortsMat = new THREE.MeshStandardMaterial({
      color: 0x181b20,
      roughness: 0.82,
      metalness: 0.03
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x1f2329,
      roughness: 0.65,
      metalness: 0.06
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0x111317,
      roughness: 0.85
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x2c231e,
      roughness: 0.82
    });

    // Load photorealistic equirectangular UV head texture
    const texLoader = new THREE.TextureLoader();
    const headFaceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.58,
      metalness: 0.01
    });
    texLoader.load('./icons/coach-head-uv.jpg', (tex) => {
      if ('SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
      headFaceMat.map = tex;
      headFaceMat.needsUpdate = true;
    });

    const rig = {};
    const root = new THREE.Group();
    scene.add(root);
    rig.root = root;

    // PELVIS (Standing hip height = 0.94m)
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.94, 0);
    root.add(pelvis);
    rig.pelvis = pelvis;

    const pelvisMesh = createUpwardTorsoMesh(
      0.20,
      [
        [0.0, 0.118],
        [0.45, 0.138],
        [1.0, 0.132]
      ],
      shortsMat,
      1.19,
      0.86
    );
    pelvisMesh.position.y = -0.08;
    pelvis.add(pelvisMesh);

    // SPINE (Lumbar -> Mid-Thoracic, len 0.22m)
    const spine = new THREE.Group();
    spine.position.set(0, 0.07, 0);
    pelvis.add(spine);
    rig.spine = spine;

    const lumbarBottomCap = new THREE.Mesh(new THREE.SphereGeometry(0.126, 20, 16), shirtMat);
    lumbarBottomCap.scale.set(1.18, 0.85, 0.84);
    spine.add(lumbarBottomCap);

    const lumbarMesh = createUpwardTorsoMesh(
      0.25,
      [
        [0.0, 0.128],
        [0.5, 0.134],
        [1.0, 0.146]
      ],
      shirtMat,
      1.20,
      0.84
    );
    lumbarMesh.position.y = -0.03;
    spine.add(lumbarMesh);

    // CHEST (Upper Thoracic, Pectorals, Shoulders, len 0.25m)
    const chest = new THREE.Group();
    chest.position.set(0, 0.20, 0);
    spine.add(chest);
    rig.chest = chest;

    const chestBottomCap = new THREE.Mesh(new THREE.SphereGeometry(0.142, 20, 16), shirtMat);
    chestBottomCap.scale.set(1.22, 0.8, 0.82);
    chest.add(chestBottomCap);

    const chestMesh = createUpwardTorsoMesh(
      0.26,
      [
        [0.0, 0.144],
        [0.55, 0.162],
        [0.86, 0.154],
        [1.0, 0.078]
      ],
      shirtMat,
      1.28,
      0.80
    );
    chestMesh.position.y = -0.02;
    chest.add(chestMesh);

    // Crew-neck ribbed T-shirt collar
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.013, 12, 24),
      shirtMat
    );
    collar.rotation.x = Math.PI / 2 + 0.12;
    collar.scale.set(1.06, 0.94, 1);
    collar.position.set(0, 0.235, 0.01);
    chest.add(collar);

    // NECK & SCULPTED PHOTOREALISTIC HEAD
    const neck = new THREE.Group();
    neck.position.set(0, 0.23, 0);
    chest.add(neck);
    rig.neck = neck;

    const neckMesh = createUpwardTorsoMesh(
      0.10,
      [
        [0.0, 0.060],
        [0.5, 0.055],
        [1.0, 0.053]
      ],
      skinMat,
      1.0,
      0.96
    );
    neck.add(neckMesh);

    const head = new THREE.Group();
    head.position.set(0, 0.095, 0.008);
    neck.add(head);
    rig.head = head;

    // Sculpted Masculine Cranium + Jaw Ellipsoid with coach-head-uv.jpg
    const headGeom = new THREE.SphereGeometry(0.105, 36, 28);
    const posAttr = headGeom.attributes.position;
    for (let idx = 0; idx < posAttr.count; idx++) {
      let vx = posAttr.getX(idx);
      let vy = posAttr.getY(idx);
      let vz = posAttr.getZ(idx);
      const jawTaper = vy < 0 ? 1.0 + vy * 1.35 : 1.0;
      vz *= 0.86 * Math.max(0.78, jawTaper);
      vy *= 1.11;
      vx *= 0.96;
      if (vy < -0.04 && vx > 0.02) {
        vx += 0.008;
      }
      posAttr.setXYZ(idx, vx, vy, vz);
    }
    headGeom.computeVertexNormals();

    const headMesh = new THREE.Mesh(headGeom, headFaceMat);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.position.set(0, 0.045, 0);
    headMesh.castShadow = true;
    head.add(headMesh);

    [-0.089, 0.089].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), skinMat);
      ear.scale.set(0.42, 1.02, 0.70);
      ear.position.set(ex, 0.045, -0.006);
      head.add(ear);
    });

    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.106, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.48),
      hairMat
    );
    hairCrown.scale.set(0.88, 1.11, 0.99);
    hairCrown.rotation.x = -0.26;
    hairCrown.position.set(0, 0.052, -0.010);
    hairCrown.castShadow = true;
    head.add(hairCrown);

    // Helper to build Left (+X) & Right (-X) Arms
    function buildArm(sideSign) {
      const shoulder = new THREE.Group();
      shoulder.position.set(sideSign * 0.205, 0.205, 0);
      chest.add(shoulder);

      // Deltoid cap + Short black T-shirt sleeve
      const deltoidCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 16), shirtMat);
      deltoidCap.scale.set(0.95, 1.05, 0.95);
      deltoidCap.castShadow = true;
      shoulder.add(deltoidCap);

      const sleeveMesh = createTaperedLimbMesh(
        0.135,
        [
          [0.0, 0.061],
          [0.85, 0.055],
          [1.0, 0.054]
        ],
        shirtMat
      );
      shoulder.add(sleeveMesh);

      // Muscular Bicep/Tricep (len 0.275m)
      const upperArmSkin = createTaperedLimbMesh(
        0.275,
        [
          [0.0, 0.052],
          [0.48, 0.051],
          [0.82, 0.042],
          [1.0, 0.039]
        ],
        skinMat,
        0.96,
        1.04
      );
      shoulder.add(upperArmSkin);

      // Elbow & Forearm (len 0.255m)
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.275, 0);
      shoulder.add(elbow);

      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.039, 14, 12), skinMat);
      elbow.add(elbowCap);

      const forearmMesh = createTaperedLimbMesh(
        0.25,
        [
          [0.0, 0.040],
          [0.28, 0.044],
          [0.78, 0.031],
          [1.0, 0.027]
        ],
        skinMat,
        0.95,
        1.05
      );
      elbow.add(forearmMesh);

      // Wrist & Sculpted 3D Hand
      const wrist = new THREE.Group();
      wrist.position.set(0, -0.25, 0);
      elbow.add(wrist);

      const wristCap = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), skinMat);
      wrist.add(wristCap);

      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), skinMat);
      palm.scale.set(0.58, 1.38, 0.94);
      palm.position.set(0, -0.035, 0);
      palm.castShadow = true;
      wrist.add(palm);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.026, 6, 8), skinMat);
      thumb.position.set(0, -0.032, 0.028);
      thumb.rotation.x = deg(-28);
      wrist.add(thumb);

      return { shoulder, elbow, wrist };
    }

    const leftArmRig = buildArm(1);
    const rightArmRig = buildArm(-1);
    rig.lArm = leftArmRig.shoulder;
    rig.lForearm = leftArmRig.elbow;
    rig.lHand = leftArmRig.wrist;
    rig.rArm = rightArmRig.shoulder;
    rig.rForearm = rightArmRig.elbow;
    rig.rHand = rightArmRig.wrist;

    // Helper to build Left (+X) & Right (-X) Legs + Black Shorts + Black Sneakers
    function buildLeg(sideSign) {
      const hip = new THREE.Group();
      hip.position.set(sideSign * 0.096, -0.02, 0);
      pelvis.add(hip);

      const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 14), shortsMat);
      hip.add(hipCap);

      // Black Training Shorts Leg (top 0.22m of 0.42m thigh)
      const shortsLeg = createTaperedLimbMesh(
        0.225,
        [
          [0.0, 0.088],
          [0.85, 0.081],
          [1.0, 0.079]
        ],
        shortsMat,
        0.98,
        1.04
      );
      hip.add(shortsLeg);

      // Sculpted Muscular Quadriceps / Thigh (len 0.42m)
      const thighSkin = createTaperedLimbMesh(
        0.42,
        [
          [0.0, 0.078],
          [0.45, 0.073],
          [0.82, 0.056],
          [1.0, 0.052]
        ],
        skinMat,
        0.96,
        1.06
      );
      hip.add(thighSkin);

      // Knee & Gastrocnemius Calf (len 0.41m)
      const knee = new THREE.Group();
      knee.position.set(0, -0.42, 0);
      hip.add(knee);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 14), skinMat);
      kneeCap.scale.set(0.95, 1.0, 1.04);
      knee.add(kneeCap);

      const calfMesh = createTaperedLimbMesh(
        0.41,
        [
          [0.0, 0.051],
          [0.28, 0.058],
          [0.68, 0.041],
          [1.0, 0.034]
        ],
        skinMat,
        0.94,
        1.06
      );
      knee.add(calfMesh);

      // Ankle & Matte-Black Athletic Training Sneaker (sole sits at y = -0.09 from ankle -> total leg = 0.92m)
      const ankle = new THREE.Group();
      ankle.position.set(0, -0.41, 0);
      knee.add(ankle);

      const sockCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.037, 0.041, 0.035, 14),
        shoeMat
      );
      sockCollar.position.set(0, -0.02, 0);
      ankle.add(sockCollar);

      const shoeUpper = new THREE.Mesh(new THREE.SphereGeometry(0.054, 18, 14), shoeMat);
      shoeUpper.scale.set(0.84, 0.72, 1.85);
      shoeUpper.position.set(0, -0.052, 0.042);
      shoeUpper.castShadow = true;
      shoeUpper.receiveShadow = true;
      ankle.add(shoeUpper);

      const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.020, 0.205), soleMat);
      shoeSole.position.set(0, -0.078, 0.044);
      shoeSole.castShadow = true;
      shoeSole.receiveShadow = true;
      ankle.add(shoeSole);

      return { hip, knee, ankle };
    }

    const leftLegRig = buildLeg(1);
    const rightLegRig = buildLeg(-1);
    rig.lHip = leftLegRig.hip;
    rig.lKnee = leftLegRig.knee;
    rig.lAnkle = leftLegRig.ankle;
    rig.rHip = rightLegRig.hip;
    rig.rKnee = rightLegRig.knee;
    rig.rAnkle = rightLegRig.ankle;

    // Subtle Target-Joint Ground/Joint Focus Ring (optional soft sky-blue/gold studio aura)
    const targetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.09, 0.115, 32),
      new THREE.MeshBasicMaterial({
        color: 0xe3be32,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75
      })
    );
    targetRing.visible = false;
    scene.add(targetRing);

    studio3D = { renderer, scene, camera, rig, yogaMat, props, targetRing };
    return studio3D;
  }

  // Resets all skeleton transforms cleanly before applying an exercise pose
  function resetRig(rig) {
    rig.root.position.set(0, 0, 0);
    rig.root.rotation.set(0, 0, 0);
    rig.pelvis.position.set(0, 0.94, 0);
    rig.pelvis.rotation.set(0, 0, 0);

    [
      rig.spine,
      rig.chest,
      rig.neck,
      rig.head,
      rig.lArm,
      rig.lForearm,
      rig.lHand,
      rig.rArm,
      rig.rForearm,
      rig.rHand,
      rig.lHip,
      rig.lKnee,
      rig.lAnkle,
      rig.rHip,
      rig.rKnee,
      rig.rAnkle
    ].forEach((b) => {
      b.rotation.order = 'XYZ';
      b.rotation.set(0, 0, 0);
    });

    // Natural relaxed anatomical standing A-pose defaults
    rig.lArm.rotation.z = deg(11);
    rig.rArm.rotation.z = deg(-11);
    rig.lForearm.rotation.x = deg(-10);
    rig.rForearm.rotation.x = deg(-10);
  }

  // Reusable Cross-Legged Tailor Sit ON TOP of the Sky-Blue Yoga Mat (matching reference screenshot!)
  function applySeatedCrossLeggedBase(rig) {
    rig.pelvis.position.set(0, 0.145, -0.05);
    rig.pelvis.rotation.x = deg(-2);

    // Y-X-Y sequential quaternion rotation:
    // 1) Yaw hip outward in horizontal floor plane (+/-36°),
    // 2) Pitch thigh up to horizontal (-81° -> knee rests 6.5cm above mat),
    // 3) Roll thigh externally around its shaft (+/-83° -> bent shin & sneaker cross horizontally on top of mat!)
    rig.lHip.rotation.set(0, 0, 0);
    rig.lHip.rotateY(deg(36));
    rig.lHip.rotateX(deg(-81));
    rig.lHip.rotateY(deg(83));
    rig.lKnee.rotation.set(deg(122), 0, 0);
    rig.lAnkle.rotation.set(deg(8), 0, 0);

    rig.rHip.rotation.set(0, 0, 0);
    rig.rHip.rotateY(deg(-36));
    rig.rHip.rotateX(deg(-79));
    rig.rHip.rotateY(deg(-83));
    rig.rKnee.rotation.set(deg(126), 0, 0);
    rig.rAnkle.rotation.set(deg(8), 0, 0);

    // Hands resting naturally on knees unless overridden
    rig.lArm.rotation.set(deg(-24), 0, deg(18));
    rig.lForearm.rotation.set(deg(-36), 0, deg(-10));
    rig.rArm.rotation.set(deg(-24), 0, deg(-18));
    rig.rForearm.rotation.set(deg(-36), 0, deg(10));
  }

  // Reusable Chair-Seated Base Pose
  function applyChairSeatedBase(rig) {
    rig.pelvis.position.set(0, 0.52, -0.04);
    rig.lHip.rotation.set(deg(-86), 0, deg(5));
    rig.lKnee.rotation.x = deg(86);
    rig.rHip.rotation.set(deg(-86), 0, deg(-5));
    rig.rKnee.rotation.x = deg(86);
    rig.lArm.rotation.set(deg(-18), 0, deg(12));
    rig.lForearm.rotation.set(deg(-45), 0, deg(-12));
    rig.rArm.rotation.set(deg(-18), 0, deg(-12));
    rig.rForearm.rotation.set(deg(-45), 0, deg(12));
  }

  /* ------------------------------------------------------------------------
     29 CHOREOGRAPHED 3D EXERCISES ON THE SKY-BLUE YOGA MAT
     ------------------------------------------------------------------------ */
  const POSES_3D = {
    // 1. Upper Trap & Neck Release — EXACT pose from user's reference screenshot!
    'nk-upper-trap-release': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.8, [
        { at: 0.0, p: { tilt: 6, armReach: 72, handFold: 0.7 }, cue: 'Sit tall · Extend arm out' },
        { at: 0.35, p: { tilt: 26, armReach: 88, handFold: 1.0 }, cue: 'Gently tilt head · Reach fingertips' },
        { at: 0.8, p: { tilt: 26, armReach: 88, handFold: 1.0 }, cue: 'Hold & breathe into side of neck' },
        { at: 1.0, p: { tilt: 6, armReach: 72, handFold: 0.7 }, cue: 'Release smoothly' }
      ]);
      applySeatedCrossLeggedBase(s.rig);
      // Left arm extended straight out horizontally to the side (matching screenshot!)
      s.rig.lArm.rotation.set(deg(-4), 0, deg(p.armReach));
      s.rig.lForearm.rotation.set(deg(-4), 0, 0);
      // Right arm raised with elbow out & forearm folded UP-and-INWARD (-122 deg) so hand rests over crown of head!
      s.rig.rArm.rotation.set(deg(-10), 0, deg(-118 * p.handFold - 45 * (1 - p.handFold)));
      s.rig.rForearm.rotation.set(deg(-8), 0, deg(-122 * p.handFold - 35 * (1 - p.handFold)));
      // Head tilting toward right shoulder
      s.rig.neck.rotation.z = deg(p.tilt * 0.45);
      s.rig.head.rotation.z = deg(p.tilt * 0.65);
      s.rig.head.rotation.y = deg(6);
      return { cam: [0.95, 0.96, 2.32], target: [0.06, 0.44, 0], matRotY: deg(-26), cue };
    },

    // 2. Cervical Chin Tuck & Axial Glide (3/4 Seated Cross-Legged on Blue Mat)
    'nk-chin-tuck': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.2, [
        { at: 0.0, p: { fwd: 16, headCounter: -14 }, cue: 'Sit tall · Gaze level' },
        { at: 0.35, p: { fwd: -14, headCounter: 16 }, cue: 'Glide chin & head straight back' },
        { at: 0.78, p: { fwd: -14, headCounter: 16 }, cue: 'Hold 5s · Lengthen back of neck' },
        { at: 1.0, p: { fwd: 16, headCounter: -14 }, cue: 'Release gently' }
      ]);
      applySeatedCrossLeggedBase(s.rig);
      s.rig.neck.rotation.x = deg(p.fwd);
      s.rig.head.rotation.x = deg(p.headCounter);
      return { cam: [1.35, 0.92, 1.65], target: [0, 0.48, 0], matRotY: deg(-18), cue };
    },

    // 3. Controlled Neck Rotation & Mirror Check (Seated Cross-Legged on Blue Mat)
    'nk-diagonal-rotation': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 5.2, [
        { at: 0.0, p: { yaw: 0 }, cue: 'Sit tall · Shoulders relaxed' },
        { at: 0.25, p: { yaw: -62 }, cue: 'Turn chin smoothly over right shoulder' },
        { at: 0.42, p: { yaw: -62 }, cue: 'Breathe softly at end range' },
        { at: 0.7, p: { yaw: 62 }, cue: 'Sweep smoothly over left shoulder' },
        { at: 0.86, p: { yaw: 62 }, cue: 'Collarbones stay calm & square' },
        { at: 1.0, p: { yaw: 0 }, cue: 'Return to center' }
      ]);
      applySeatedCrossLeggedBase(s.rig);
      s.rig.neck.rotation.y = deg(p.yaw * 0.35);
      s.rig.head.rotation.y = deg(p.yaw * 0.65);
      return { cam: [0.85, 0.94, 2.05], target: [0, 0.46, 0], matRotY: deg(-24), cue };
    },

    // 4. Scapular Wall Slides (Standing Against Translucent Studio Wall)
    'sh-wall-slides': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.6, [
        { at: 0.0, p: { shZ: 82, elZ: 78 }, cue: '90° W-position · Back flat on wall' },
        { at: 0.45, p: { shZ: 138, elZ: 28 }, cue: 'Slide arms smoothly up into Y' },
        { at: 0.7, p: { shZ: 138, elZ: 28 }, cue: 'Ribs stay down · Zero shoulder shrug' },
        { at: 1.0, p: { shZ: 82, elZ: 78 }, cue: 'Draw shoulder blades down' }
      ]);
      s.props.wall.visible = true;
      s.props.wall.position.set(0, 0, -0.17);
      s.rig.lHip.rotation.z = deg(4);
      s.rig.rHip.rotation.z = deg(-4);
      // Goalpost arms rotated outward in coronal plane against wall
      s.rig.lArm.rotation.set(deg(-6), 0, deg(p.shZ));
      s.rig.lForearm.rotation.set(0, 0, deg(p.elZ));
      s.rig.rArm.rotation.set(deg(-6), 0, deg(-p.shZ));
      s.rig.rForearm.rotation.set(0, 0, deg(-p.elZ));
      return { cam: [1.15, 1.28, 2.65], target: [0, 0.96, 0], matRotY: 0, cue };
    },

    // 5. Standing Shoulder CARs (360° Controlled Joint Circle)
    'sh-cars': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 5.2, [
        { at: 0.0, p: { rx: 0, rz: 10 }, cue: 'Stand tall · Core braced' },
        { at: 0.28, p: { rx: -105, rz: 8 }, cue: 'Raise straight arm forward & up' },
        { at: 0.52, p: { rx: -180, rz: 24 }, cue: 'Rotate palm outward at overhead peak' },
        { at: 0.78, p: { rx: -265, rz: 20 }, cue: 'Sweep smoothly behind hip' },
        { at: 1.0, p: { rx: -360, rz: 10 }, cue: 'Complete full joint circle' }
      ]);
      s.rig.lArm.rotation.set(deg(p.rx), 0, deg(p.rz));
      s.rig.lForearm.rotation.set(deg(-4), 0, 0);
      return { cam: [1.75, 1.26, 2.35], target: [0, 0.94, 0], matRotY: deg(-12), cue };
    },

    // 6. Doorway & Sternum Pectoral Opener
    'sh-sternum-opener': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.6, [
        { at: 0.0, p: { stepZ: 0, arch: -4, shBack: 8 }, cue: 'Forearms up · Tall posture' },
        { at: 0.4, p: { stepZ: 0.10, arch: -14, shBack: 24 }, cue: 'Step gently through · Lift sternum' },
        { at: 0.8, p: { stepZ: 0.10, arch: -14, shBack: 24 }, cue: 'Hold & breathe · Open anterior chest' },
        { at: 1.0, p: { stepZ: 0, arch: -4, shBack: 8 }, cue: 'Ease back smoothly' }
      ]);
      s.rig.pelvis.position.z = p.stepZ;
      s.rig.lHip.rotation.x = deg(-14);
      s.rig.lKnee.rotation.x = deg(16);
      s.rig.rHip.rotation.x = deg(12);
      s.rig.chest.rotation.x = deg(p.arch);
      s.rig.lArm.rotation.set(0, deg(-p.shBack), deg(84));
      s.rig.lForearm.rotation.set(0, 0, deg(82));
      s.rig.rArm.rotation.set(0, deg(p.shBack), deg(-84));
      s.rig.rForearm.rotation.set(0, 0, deg(-82));
      return { cam: [1.35, 1.28, 2.55], target: [0, 0.96, 0], matRotY: 0, cue };
    },

    // 7. Cross-Body Posterior Capsule Release (Seated Cross-Legged on Blue Mat)
    'sh-posterior-capsule': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.6, [
        { at: 0.0, p: { crossY: 22, cradle: 38 }, cue: 'Pin working shoulder blade down' },
        { at: 0.35, p: { crossY: 58, cradle: 74 }, cue: 'Draw arm smoothly across chest' },
        { at: 0.8, p: { crossY: 58, cradle: 74 }, cue: 'Hold 30s · Feel back of shoulder' },
        { at: 1.0, p: { crossY: 22, cradle: 38 }, cue: 'Release smoothly' }
      ]);
      applySeatedCrossLeggedBase(s.rig);
      // Right arm reaching across chest toward left
      s.rig.rArm.rotation.set(deg(-78), deg(-p.crossY), deg(-8));
      s.rig.rForearm.rotation.set(deg(-14), 0, 0);
      // Left forearm cradling right elbow
      s.rig.lArm.rotation.set(deg(-55), deg(24), deg(10));
      s.rig.lForearm.rotation.set(deg(-p.cradle), 0, deg(-25));
      return { cam: [0.92, 0.94, 2.05], target: [0, 0.46, 0], matRotY: deg(-24), cue };
    },

    // 8. Side-Lying Open Book Thoracic Rotation (On Sky-Blue Yoga Mat)
    'sp-open-book': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.8, [
        { at: 0.0, p: { twist: 0, armOpen: -86 }, cue: 'Side-lying · Knees stacked at 90°' },
        { at: 0.45, p: { twist: 68, armOpen: 65 }, cue: 'Arc top arm open toward floor' },
        { at: 0.78, p: { twist: 68, armOpen: 65 }, cue: 'Exhale · Let upper ribs melt open' },
        { at: 1.0, p: { twist: 0, armOpen: -86 }, cue: 'Close book smoothly' }
      ]);
      // Lying on right side along mat
      s.rig.pelvis.position.set(-0.08, 0.14, -0.10);
      s.rig.pelvis.rotation.set(0, deg(90), deg(88));
      // Stacked 90-degree knees
      s.rig.lHip.rotation.x = deg(-82);
      s.rig.lKnee.rotation.x = deg(85);
      s.rig.rHip.rotation.x = deg(-82);
      s.rig.rKnee.rotation.x = deg(85);
      // Bottom arm forward
      s.rig.rArm.rotation.x = deg(-86);
      // Thoracic rotation + top left arm opening like a book
      s.rig.spine.rotation.y = deg(p.twist * 0.45);
      s.rig.chest.rotation.y = deg(p.twist * 0.55);
      s.rig.head.rotation.y = deg(p.twist * 0.5);
      s.rig.lArm.rotation.set(deg(p.armOpen), 0, deg(14));
      return { cam: [1.55, 1.38, 1.95], target: [0, 0.22, 0.05], matRotY: 0, cue };
    },

    // 9. Segmental Cat-Cow Spinal Wave (Quadruped Hands-and-Knees on Blue Mat)
    'sp-cat-cow': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.8, [
        { at: 0.0, p: { sp: -16, ch: -14, hd: -28, py: 0.52, armComp: -78 }, cue: 'Inhale (Cow): Tip pelvis & lift chest' },
        { at: 0.5, p: { sp: 22, ch: 22, hd: 28, py: 0.55, armComp: -104 }, cue: 'Exhale (Cat): Tuck tailbone & round back' },
        { at: 1.0, p: { sp: -16, ch: -14, hd: -28, py: 0.52, armComp: -78 }, cue: 'Inhale (Cow): Ripple spine open' }
      ]);
      s.rig.pelvis.position.set(0, p.py, -0.26);
      s.rig.pelvis.rotation.x = deg(86);
      s.rig.spine.rotation.x = deg(p.sp);
      s.rig.chest.rotation.x = deg(p.ch);
      s.rig.neck.rotation.x = deg(p.hd * 0.4);
      s.rig.head.rotation.x = deg(p.hd * 0.6);

      // Thighs vertical to knees on mat, shins flat back on mat
      s.rig.lHip.rotation.x = deg(-88);
      s.rig.lKnee.rotation.x = deg(88);
      s.rig.rHip.rotation.x = deg(-88);
      s.rig.rKnee.rotation.x = deg(88);

      // Arms vertical down to palms on mat (compensating for spine/chest pitch)
      s.rig.lArm.rotation.set(deg(p.armComp), 0, deg(5));
      s.rig.lForearm.rotation.x = deg(-4);
      s.rig.rArm.rotation.set(deg(p.armComp), 0, deg(-5));
      s.rig.rForearm.rotation.x = deg(-4);
      return { cam: [1.95, 0.96, 1.45], target: [0, 0.38, 0.02], matRotY: 0, cue };
    },

    // 10. Seated Thoracic Rotation & Reach (On Studio Bench Over Blue Mat)
    'sp-seated-rotation': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.8, [
        { at: 0.0, p: { twist: 0 }, cue: 'Sit tall · Knees locked forward' },
        { at: 0.28, p: { twist: -48 }, cue: 'Rotate ribcage right (45°+)' },
        { at: 0.45, p: { twist: -48 }, cue: 'Exhale · Keep hips glued still' },
        { at: 0.72, p: { twist: 48 }, cue: 'Rotate ribcage smoothly left' },
        { at: 0.88, p: { twist: 48 }, cue: 'Tall crown · Smooth nasal breath' },
        { at: 1.0, p: { twist: 0 }, cue: 'Return to center' }
      ]);
      s.props.chair.visible = true;
      applyChairSeatedBase(s.rig);
      // Arms crossed neatly over chest
      s.rig.lArm.rotation.set(deg(-56), deg(-28), deg(-12));
      s.rig.lForearm.rotation.set(deg(-82), 0, deg(-38));
      s.rig.rArm.rotation.set(deg(-56), deg(28), deg(12));
      s.rig.rForearm.rotation.set(deg(-82), 0, deg(38));

      s.rig.spine.rotation.y = deg(p.twist * 0.45);
      s.rig.chest.rotation.y = deg(p.twist * 0.55);
      s.rig.head.rotation.y = deg(p.twist * 0.35);
      return { cam: [1.18, 1.16, 2.25], target: [0, 0.68, 0], matRotY: 0, cue };
    },

    // 11. Lateral Ribcage & QL Side Arc (Seated Cross-Legged on Blue Mat!)
    'sp-lateral-arc': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.6, [
        { at: 0.0, p: { arc: 0, armZ: 145 }, cue: 'Sit anchored · Reach arm overhead' },
        { at: 0.4, p: { arc: 26, armZ: 168 }, cue: 'Arc up-and-over · Open side ribs' },
        { at: 0.78, p: { arc: 26, armZ: 168 }, cue: 'Breathe deep into open ribcage' },
        { at: 1.0, p: { arc: 0, armZ: 145 }, cue: 'Return tall' }
      ]);
      applySeatedCrossLeggedBase(s.rig);
      s.rig.spine.rotation.z = deg(p.arc * 0.45);
      s.rig.chest.rotation.z = deg(p.arc * 0.55);
      s.rig.head.rotation.z = deg(p.arc * 0.35);
      // Left arm arcing overhead toward right; right hand supporting on mat
      s.rig.lArm.rotation.set(deg(-10), 0, deg(p.armZ));
      s.rig.lForearm.rotation.set(0, 0, deg(22));
      s.rig.rArm.rotation.set(deg(-8), 0, deg(-32));
      s.rig.rForearm.rotation.set(deg(-12), 0, 0);
      return { cam: [0.95, 0.98, 2.18], target: [0, 0.52, 0], matRotY: deg(-22), cue };
    },

    // 12. Half-Kneeling Posterior Tilt Hip Flexor (On Sky-Blue Yoga Mat)
    'hp-flexor-tilt': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.8, [
        { at: 0.0, p: { glideZ: -0.06, armRx: -35, fKnee: 88, bHip: 6 }, cue: '1. Tuck tailbone · Squeeze back glute' },
        { at: 0.38, p: { glideZ: 0.09, armRx: -168, fKnee: 102, bHip: 22 }, cue: '2. Glide forward · Reach arm tall' },
        { at: 0.78, p: { glideZ: 0.09, armRx: -168, fKnee: 102, bHip: 22 }, cue: '3. Hold 30s · Open front of hip' },
        { at: 1.0, p: { glideZ: -0.06, armRx: -35, fKnee: 88, bHip: 6 }, cue: '4. Ease back smoothly' }
      ]);
      s.rig.pelvis.position.set(0, 0.52, p.glideZ);
      // Front right leg lunged forward
      s.rig.rHip.rotation.x = deg(-92);
      s.rig.rKnee.rotation.x = deg(p.fKnee);
      // Back left knee resting on blue mat
      s.rig.lHip.rotation.x = deg(p.bHip);
      s.rig.lKnee.rotation.x = deg(92 - p.bHip);
      // Back-side left arm reaching tall overhead
      s.rig.lArm.rotation.set(deg(p.armRx), 0, deg(8));
      s.rig.rArm.rotation.set(deg(-35), 0, deg(-14));
      s.rig.rForearm.rotation.x = deg(-45);
      return { cam: [1.95, 1.05, 1.75], target: [0, 0.56, 0.05], matRotY: 0, cue };
    },

    // 13. 90/90 Hip Internal & External Switches (Floor-Seated on Blue Mat)
    'hp-90-90': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 5.0, [
        { at: 0.0, p: { roll: -44 }, cue: '90/90 Right · Keep chest tall' },
        { at: 0.25, p: { roll: 0 }, cue: 'Open knees wide through center' },
        { at: 0.5, p: { roll: 44 }, cue: 'Lower knees smoothly to 90/90 Left' },
        { at: 0.7, p: { roll: 44 }, cue: 'Pause 2s · Rotate inside hip capsule' },
        { at: 1.0, p: { roll: -44 }, cue: 'Switch smoothly across' }
      ]);
      s.rig.pelvis.position.set(0, 0.14, -0.10);
      s.rig.pelvis.rotation.x = deg(-8);
      // Hands propped lightly behind hips on mat
      s.rig.lArm.rotation.set(deg(24), 0, deg(18));
      s.rig.lForearm.rotation.x = deg(-8);
      s.rig.rArm.rotation.set(deg(24), 0, deg(-18));
      s.rig.rForearm.rotation.x = deg(-8);
      // Bent knees windshield-wipering left and right
      s.rig.lHip.rotation.set(deg(-75), deg(p.roll * 0.7), deg(26 + p.roll * 0.5));
      s.rig.lKnee.rotation.x = deg(92);
      s.rig.rHip.rotation.set(deg(-75), deg(p.roll * 0.7), deg(-26 + p.roll * 0.5));
      s.rig.rKnee.rotation.x = deg(92);
      return { cam: [0.95, 1.05, 2.25], target: [0, 0.36, 0.04], matRotY: deg(-18), cue };
    },

    // 14. Seated Figure-4 Glute & Piriformis (On Studio Bench)
    'hp-figure-four': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.6, [
        { at: 0.0, p: { hinge: 2 }, cue: 'Cross ankle over opposite knee' },
        { at: 0.38, p: { hinge: 26 }, cue: 'Hinge flat back forward from hips' },
        { at: 0.8, p: { hinge: 26 }, cue: 'Hold 30s · Deep outer-hip release' },
        { at: 1.0, p: { hinge: 2 }, cue: 'Return upright' }
      ]);
      s.props.chair.visible = true;
      applyChairSeatedBase(s.rig);
      // Left ankle crossed horizontally over right knee (Figure-4!)
      s.rig.lHip.rotation.set(deg(-84), deg(-32), deg(46));
      s.rig.lKnee.rotation.x = deg(96);
      s.rig.spine.rotation.x = deg(p.hinge * 0.55);
      s.rig.chest.rotation.x = deg(p.hinge * 0.45);
      s.rig.head.rotation.x = deg(-p.hinge * 0.35);
      return { cam: [1.28, 1.12, 2.18], target: [0, 0.58, 0.04], matRotY: 0, cue };
    },

    // 15. Wall-Supported Standing Hip CARs
    'hp-standing-cars': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.8, [
        { at: 0.0, p: { hx: 0, hz: 2, kx: 4 }, cue: 'Hold wall lightly · Stand tall' },
        { at: 0.28, p: { hx: -84, hz: 6, kx: 88 }, cue: '1. Lift knee up to hip height' },
        { at: 0.56, p: { hx: -48, hz: 48, kx: 85 }, cue: '2. Open knee out laterally' },
        { at: 0.82, p: { hx: 22, hz: 16, kx: 68 }, cue: '3. Sweep back into hip extension' },
        { at: 1.0, p: { hx: 0, hz: 2, kx: 4 }, cue: '4. Return knee-to-knee' }
      ]);
      s.props.wall.visible = true;
      s.props.wall.rotation.y = Math.PI / 2;
      s.props.wall.position.set(-0.52, 0, 0);
      s.rig.rArm.rotation.set(deg(-12), 0, deg(-62));
      s.rig.rForearm.rotation.z = deg(-12);
      s.rig.lHip.rotation.set(deg(p.hx), 0, deg(p.hz));
      s.rig.lKnee.rotation.x = deg(p.kx);
      return { cam: [1.35, 1.24, 2.55], target: [0, 0.88, 0], matRotY: 0, cue };
    },

    // 16. Seated Terminal Knee Extension & VMO Hold
    'kn-terminal-ext': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.6, [
        { at: 0.0, p: { kx: 86, ax: 0 }, cue: 'Sit tall · Thighs supported' },
        { at: 0.32, p: { kx: 4, ax: -18 }, cue: 'Extend knee straight · Pull toes up' },
        { at: 0.74, p: { kx: 4, ax: -18 }, cue: 'Squeeze quad above kneecap (4s)' },
        { at: 1.0, p: { kx: 86, ax: 0 }, cue: 'Lower over 3 controlled seconds' }
      ]);
      s.props.chair.visible = true;
      applyChairSeatedBase(s.rig);
      s.rig.lKnee.rotation.x = deg(p.kx);
      s.rig.lAnkle.rotation.x = deg(p.ax);
      return { cam: [1.58, 1.04, 2.08], target: [0, 0.52, 0.08], matRotY: 0, cue };
    },

    // 17. Active Supine Hamstring & Sciatic Glide (Supine on Blue Yoga Mat)
    'kn-hamstring-glide': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.4, [
        { at: 0.0, p: { kx: 88, ax: 0 }, cue: 'Clasp behind vertical thigh at 90°' },
        { at: 0.4, p: { kx: 8, ax: -14 }, cue: 'Extend heel smoothly toward ceiling' },
        { at: 0.74, p: { kx: 8, ax: -14 }, cue: 'Pause 2s · Lower back flat on mat' },
        { at: 1.0, p: { kx: 88, ax: 0 }, cue: 'Bend knee smoothly down' }
      ]);
      s.rig.pelvis.position.set(0, 0.13, 0.08);
      s.rig.pelvis.rotation.x = deg(-88);
      // Right leg resting flat on blue mat; Left thigh vertical at 90° relative to supine torso
      s.rig.rHip.rotation.x = deg(-4);
      s.rig.rKnee.rotation.x = deg(8);
      s.rig.lHip.rotation.x = deg(-88);
      s.rig.lKnee.rotation.x = deg(p.kx);
      s.rig.lAnkle.rotation.x = deg(p.ax);
      // Arms reaching to hold behind left thigh
      s.rig.lArm.rotation.set(deg(-62), 0, deg(-8));
      s.rig.lForearm.rotation.x = deg(-32);
      s.rig.rArm.rotation.set(deg(-62), 0, deg(14));
      s.rig.rForearm.rotation.x = deg(-32);
      return { cam: [1.95, 0.92, 1.35], target: [0, 0.32, -0.05], matRotY: 0, cue };
    },

    // 18. Countertop-Supported Deep Squat Pry
    'kn-supported-squat': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.8, [
        { at: 0.0, p: { py: 0.94, pz: -0.08, hRx: -6, kRx: 8, aRx: -4, armRx: -58 }, cue: 'Hold sturdy barre · Heels flat' },
        { at: 0.4, p: { py: 0.54, pz: -0.22, hRx: -98, kRx: 108, aRx: -22, armRx: -86 }, cue: 'Sit hips smoothly down & back' },
        { at: 0.76, p: { py: 0.54, pz: -0.22, hRx: -98, kRx: 108, aRx: -22, armRx: -86 }, cue: 'Unloaded gentle hold · Tall chest' },
        { at: 1.0, p: { py: 0.94, pz: -0.08, hRx: -6, kRx: 8, aRx: -4, armRx: -58 }, cue: 'Drive through heels to stand' }
      ]);
      s.props.counter.visible = true;
      s.rig.pelvis.position.set(0, p.py, p.pz);
      s.rig.spine.rotation.x = deg(10);
      s.rig.lHip.rotation.set(deg(p.hRx), deg(-12), deg(12));
      s.rig.lKnee.rotation.x = deg(p.kRx);
      s.rig.lAnkle.rotation.x = deg(p.aRx);
      s.rig.rHip.rotation.set(deg(p.hRx), deg(12), deg(-12));
      s.rig.rKnee.rotation.x = deg(p.kRx);
      s.rig.rAnkle.rotation.x = deg(p.aRx);
      s.rig.lArm.rotation.set(deg(p.armRx), 0, deg(4));
      s.rig.rArm.rotation.set(deg(p.armRx), 0, deg(-4));
      return { cam: [1.95, 1.12, 1.85], target: [0, 0.68, 0.08], matRotY: 0, cue };
    },

    // 19. Knee-to-Wall Ankle Dorsiflexion Mobilization
    'ak-knee-wall': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.2, [
        { at: 0.0, p: { pz: -0.08, py: 0.90, fHip: -32, fKnee: 36, fAnk: -6 }, cue: 'Toes ~1 fist from wall · Heel flat' },
        { at: 0.42, p: { pz: 0.07, py: 0.84, fHip: -48, fKnee: 68, fAnk: -26 }, cue: 'Glide knee forward to touch wall' },
        { at: 0.74, p: { pz: 0.07, py: 0.84, fHip: -48, fKnee: 68, fAnk: -26 }, cue: 'Pause 2s · Heel stays glued flat!' },
        { at: 1.0, p: { pz: -0.08, py: 0.90, fHip: -32, fKnee: 36, fAnk: -6 }, cue: 'Glide smoothly back' }
      ]);
      s.props.wall.visible = true;
      s.props.wall.rotation.y = 0;
      s.props.wall.position.set(0, 0, 0.46);
      s.rig.pelvis.position.set(0, p.py, p.pz);
      // Front left leg gliding knee over toes toward wall
      s.rig.lHip.rotation.x = deg(p.fHip);
      s.rig.lKnee.rotation.x = deg(p.fKnee);
      s.rig.lAnkle.rotation.x = deg(p.fAnk);
      // Back right leg split stance
      s.rig.rHip.rotation.x = deg(22);
      s.rig.rKnee.rotation.x = deg(14);
      s.rig.rAnkle.rotation.x = deg(-28);
      // Hands resting lightly on wall
      s.rig.lArm.rotation.x = deg(-68);
      s.rig.rArm.rotation.x = deg(-68);
      return { cam: [1.95, 1.08, 1.65], target: [0, 0.66, 0.14], matRotY: 0, cue };
    },

    // 20. Ankle Circles, Calf Pumps & Toe Yoga (Chair-Seated)
    'ak-circles-toe-yoga': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 4.0, [
        { at: 0.0, p: { ax: -26, az: 0 }, cue: '1. Pull toes up toward shin' },
        { at: 0.25, p: { ax: 0, az: 24 }, cue: '2. Sweep foot wide outward' },
        { at: 0.5, p: { ax: 30, az: 0 }, cue: '3. Point toes · Calf pump' },
        { at: 0.75, p: { ax: 0, az: -24 }, cue: '4. Sweep inward · Full circle' },
        { at: 1.0, p: { ax: -26, az: 0 }, cue: 'Smooth 360° ankle circle' }
      ]);
      s.props.chair.visible = true;
      applyChairSeatedBase(s.rig);
      s.rig.lHip.rotation.x = deg(-96);
      s.rig.lKnee.rotation.x = deg(42);
      s.rig.lAnkle.rotation.set(deg(p.ax), 0, deg(p.az));
      return { cam: [1.45, 0.88, 1.92], target: [0.05, 0.42, 0.14], matRotY: 0, cue };
    },

    // 21. Single-Leg Balance & 3-Point Clock Tap
    'ak-clock-reach': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 5.2, [
        { at: 0.0, p: { hx: -8, hz: 4, kx: 16 }, cue: 'Balance steady on standing foot' },
        { at: 0.25, p: { hx: -34, hz: 4, kx: 8 }, cue: 'Light tap forward (12 o’clock)' },
        { at: 0.5, p: { hx: -4, hz: 34, kx: 6 }, cue: 'Light tap out to side (3 o’clock)' },
        { at: 0.78, p: { hx: 26, hz: 6, kx: 12 }, cue: 'Light tap behind (6 o’clock)' },
        { at: 1.0, p: { hx: -8, hz: 4, kx: 16 }, cue: 'Return controlled to center' }
      ]);
      s.rig.rKnee.rotation.x = deg(8);
      s.rig.lHip.rotation.set(deg(p.hx), 0, deg(p.hz));
      s.rig.lKnee.rotation.x = deg(p.kx);
      s.rig.lArm.rotation.z = deg(28);
      s.rig.rArm.rotation.z = deg(-28);
      return { cam: [1.18, 1.24, 2.58], target: [0, 0.86, 0], matRotY: deg(-16), cue };
    },

    // ---- WARM-UPS ----
    'wu-neck-scapula': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 3.2, [
        { at: 0.0, p: { shRx: -18, shRz: 22, hd: -8 }, cue: 'Inhale: Roll shoulders forward & up' },
        { at: 0.5, p: { shRx: 14, shRz: 14, hd: 8 }, cue: 'Exhale: Roll shoulders back & down' },
        { at: 1.0, p: { shRx: -18, shRz: 22, hd: -8 }, cue: 'Smooth cervical & scapular warm-up' }
      ]);
      applySeatedCrossLeggedBase(s.rig);
      s.rig.lArm.rotation.set(deg(p.shRx - 16), 0, deg(p.shRz));
      s.rig.rArm.rotation.set(deg(p.shRx - 16), 0, deg(-p.shRz));
      s.rig.head.rotation.x = deg(p.hd);
      return { cam: [0.92, 0.94, 2.05], target: [0, 0.46, 0], matRotY: deg(-24), cue };
    },

    'wu-thoracic-wave': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 3.4, [
        { at: 0.0, p: { yaw: -38, lA: -48, rA: 24 }, cue: 'Sway ribcage & swing arms right' },
        { at: 0.5, p: { yaw: 38, lA: 24, rA: -48 }, cue: 'Sway ribcage & swing arms left' },
        { at: 1.0, p: { yaw: -38, lA: -48, rA: 24 }, cue: 'Rhythmic warm-up · Easy breath' }
      ]);
      s.rig.lHip.rotation.z = deg(7);
      s.rig.rHip.rotation.z = deg(-7);
      s.rig.spine.rotation.y = deg(p.yaw * 0.45);
      s.rig.chest.rotation.y = deg(p.yaw * 0.55);
      s.rig.head.rotation.y = deg(p.yaw * 0.35);
      s.rig.lArm.rotation.set(deg(p.lA), deg(-22), deg(18));
      s.rig.lForearm.rotation.x = deg(-36);
      s.rig.rArm.rotation.set(deg(p.rA), deg(22), deg(-18));
      s.rig.rForearm.rotation.x = deg(-36);
      return { cam: [1.18, 1.26, 2.58], target: [0, 0.92, 0], matRotY: deg(-18), cue };
    },

    'wu-hip-march': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 2.8, [
        { at: 0.0, p: { lH: -78, lK: 88, rH: 4, rK: 4, lA: 24, rA: -46 }, cue: 'March left knee tall · Upright chest' },
        { at: 0.5, p: { lH: 4, lK: 4, rH: -78, rK: 88, lA: -46, rA: 24 }, cue: 'Switch smoothly · March right knee' },
        { at: 1.0, p: { lH: -78, lK: 88, rH: 4, rK: 4, lA: 24, rA: -46 }, cue: 'Steady hip synovial warm-up' }
      ]);
      s.rig.lHip.rotation.x = deg(p.lH);
      s.rig.lKnee.rotation.x = deg(p.lK);
      s.rig.rHip.rotation.x = deg(p.rH);
      s.rig.rKnee.rotation.x = deg(p.rK);
      s.rig.lArm.rotation.x = deg(p.lA);
      s.rig.lForearm.rotation.x = deg(-38);
      s.rig.rArm.rotation.x = deg(p.rA);
      s.rig.rForearm.rotation.x = deg(-38);
      return { cam: [1.52, 1.24, 2.45], target: [0, 0.88, 0], matRotY: deg(-16), cue };
    },

    'wu-ankle-calf-pump': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 3.2, [
        { at: 0.0, p: { py: 0.99, ax: 24 }, cue: 'Rise onto balls of feet · Calf pump' },
        { at: 0.5, p: { py: 0.93, ax: -14 }, cue: 'Rock onto heels · Lift toes gently' },
        { at: 1.0, p: { py: 0.99, ax: 24 }, cue: 'Flush warm blood through calves' }
      ]);
      s.rig.pelvis.position.y = p.py;
      s.rig.lAnkle.rotation.x = deg(p.ax);
      s.rig.rAnkle.rotation.x = deg(p.ax);
      return { cam: [1.65, 1.18, 2.38], target: [0, 0.84, 0], matRotY: deg(-14), cue };
    },

    // ---- TEAR-DOWNS ----
    'td-neck-shoulder-melt': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 6.0, [
        { at: 0.0, p: { chRx: 4, shZ: 14 }, cue: 'Exhale 6s: Let shoulders melt down' },
        { at: 0.42, p: { chRx: -4, shZ: 20 }, cue: 'Inhale 4s quietly into lower ribs' },
        { at: 1.0, p: { chRx: 4, shZ: 14 }, cue: 'Exhale 6s: Release all neck tension' }
      ]);
      applySeatedCrossLeggedBase(s.rig);
      s.rig.chest.rotation.x = deg(p.chRx);
      s.rig.lArm.rotation.z = deg(p.shZ);
      s.rig.rArm.rotation.z = deg(-p.shZ);
      return { cam: [0.92, 0.92, 2.05], target: [0, 0.45, 0], matRotY: deg(-24), cue };
    },

    'td-counter-decompression': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 5.2, [
        { at: 0.0, p: { pz: -0.22, kRx: 14 }, cue: 'Hands on barre · Walk feet back' },
        { at: 0.5, p: { pz: -0.32, kRx: 24 }, cue: 'Draw hips gently back · Long spine' },
        { at: 1.0, p: { pz: -0.22, kRx: 14 }, cue: 'Slow breaths into back of ribcage' }
      ]);
      s.props.counter.visible = true;
      s.rig.pelvis.position.set(0, 0.86, p.pz);
      s.rig.spine.rotation.x = deg(42);
      s.rig.chest.rotation.x = deg(42);
      s.rig.lHip.rotation.x = deg(-12);
      s.rig.lKnee.rotation.x = deg(p.kRx);
      s.rig.rHip.rotation.x = deg(-12);
      s.rig.rKnee.rotation.x = deg(p.kRx);
      s.rig.lArm.rotation.x = deg(-168);
      s.rig.rArm.rotation.x = deg(-168);
      return { cam: [1.98, 1.16, 1.75], target: [0, 0.72, 0.06], matRotY: 0, cue };
    },

    'td-supine-knees-breath': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 5.2, [
        { at: 0.0, p: { hRx: -98, kRx: 108 }, cue: 'Supine on mat · Hold behind thighs' },
        { at: 0.5, p: { hRx: -116, kRx: 122 }, cue: 'Exhale: Hug knees gently toward chest' },
        { at: 1.0, p: { hRx: -98, kRx: 108 }, cue: 'Soften lower back & pelvis completely' }
      ]);
      s.rig.pelvis.position.set(0, 0.14, 0.08);
      s.rig.pelvis.rotation.x = deg(-86);
      s.rig.lHip.rotation.x = deg(p.hRx);
      s.rig.lKnee.rotation.x = deg(p.kRx);
      s.rig.rHip.rotation.x = deg(p.hRx);
      s.rig.rKnee.rotation.x = deg(p.kRx);
      s.rig.lArm.rotation.set(deg(-65), 0, deg(-8));
      s.rig.lForearm.rotation.x = deg(-42);
      s.rig.rArm.rotation.set(deg(-65), 0, deg(8));
      s.rig.rForearm.rotation.x = deg(-42);
      return { cam: [1.85, 0.96, 1.45], target: [0, 0.24, -0.06], matRotY: 0, cue };
    },

    'td-ankle-diaphragm-reset': (s, t) => {
      const { p, cue } = sampleKeyframes(t, 5.0, [
        { at: 0.0, p: { footRot: -18, chRx: 0 }, cue: 'Shake out calves & feet · Relax legs' },
        { at: 0.5, p: { footRot: 18, chRx: -4 }, cue: 'Inhale calm · Exhale long & unhurried' },
        { at: 1.0, p: { footRot: -18, chRx: 0 }, cue: 'Notice light, fluid joint comfort' }
      ]);
      s.rig.pelvis.position.set(0, 0.13, 0.04);
      s.rig.pelvis.rotation.x = deg(-88);
      s.rig.chest.rotation.x = deg(p.chRx);
      s.rig.lHip.rotation.set(deg(-3), deg(p.footRot), deg(6));
      s.rig.rHip.rotation.set(deg(-3), deg(-p.footRot), deg(-6));
      s.rig.lArm.rotation.set(deg(-8), 0, deg(24));
      s.rig.rArm.rotation.set(deg(-8), 0, deg(-24));
      return { cam: [1.65, 1.02, 1.68], target: [0, 0.18, 0.02], matRotY: 0, cue };
    }
  };

  /* ------------------------------------------------------------------------
     SINGLE-WEBGL-CONTEXT MULTI-CANVAS RENDER DISPATCHER
     Zero WebGL context exhaustion on Android across 21 cards + Full Player!
     ------------------------------------------------------------------------ */
  const mountedTargets = new Map(); // canvas2d -> { exerciseId, visible, isPlayer }
  let rafId = null;

  const visObserver =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              const item = mountedTargets.get(entry.target);
              if (item) item.visible = entry.isIntersecting;
            });
            ensure3DLoop();
          },
          { threshold: 0.05 }
        )
      : null;

  function renderPoseToCanvas2D(targetCanvas, info, nowSec) {
    const s = initStudio3D();
    if (!s) return;

    const rect = targetCanvas.getBoundingClientRect();
    const cssW = Math.round(rect.width) || 320;
    const cssH = Math.round(rect.height) || 220;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxW = Math.max(64, Math.round(cssW * dpr));
    const pxH = Math.max(64, Math.round(cssH * dpr));

    if (targetCanvas.width !== pxW || targetCanvas.height !== pxH) {
      targetCanvas.width = pxW;
      targetCanvas.height = pxH;
    }

    // Resize shared offscreen WebGL buffer if needed
    const glCanvas = s.renderer.domElement;
    if (glCanvas.width !== pxW || glCanvas.height !== pxH) {
      s.renderer.setSize(pxW, pxH, false);
    }

    s.camera.aspect = pxW / pxH;
    s.camera.updateProjectionMatrix();

    // Hide optional props before pose runs
    s.props.chair.visible = false;
    s.props.wall.visible = false;
    s.props.wall.rotation.set(0, 0, 0);
    s.props.counter.visible = false;
    s.yogaMat.rotation.y = 0;

    resetRig(s.rig);
    const poseFn = POSES_3D[info.exerciseId] || POSES_3D['nk-upper-trap-release'];
    const view = poseFn(s, nowSec);

    s.yogaMat.rotation.y = view.matRotY ?? 0;

    // Adaptive portrait framing: pull camera back smoothly on narrow mobile portrait stages
    // so the full blue yoga mat, head, feet, and outstretched arms never clip!
    const aspect = pxW / pxH;
    const distScale = aspect < 1.42 ? (1.52 / Math.max(0.58, aspect)) * 1.08 : 1.15;
    const tx = view.target[0];
    const ty = view.target[1];
    const tz = view.target[2];
    const cx = tx + (view.cam[0] - tx) * distScale;
    const cy = ty + (view.cam[1] - ty) * distScale;
    const cz = tz + (view.cam[2] - tz) * distScale;

    s.camera.position.set(cx, cy, cz);
    s.camera.lookAt(tx, ty, tz);

    s.renderer.render(s.scene, s.camera);

    const ctx2d = targetCanvas.getContext('2d');
    if (!ctx2d) return;
    ctx2d.clearRect(0, 0, pxW, pxH);
    ctx2d.drawImage(glCanvas, 0, 0, pxW, pxH);

    // Optional clean subtle cue pill on library cards (Player displays cue in its own studio UI)
    if (!info.isPlayer && view.cue) {
      ctx2d.save();
      ctx2d.scale(dpr, dpr);
      ctx2d.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      const pillW = Math.min(cssW - 20, ctx2d.measureText(view.cue).width + 18);
      ctx2d.beginPath();
      ctx2d.roundRect(10, 10, pillW, 22, 11);
      ctx2d.fillStyle = 'rgba(24, 28, 32, 0.06)';
      ctx2d.fill();
      ctx2d.fillStyle = '#22282C';
      ctx2d.textBaseline = 'middle';
      ctx2d.fillText(view.cue, 19, 21);
      ctx2d.restore();
    }
  }

  let frameCounter = 0;

  function loop3D(tsMs) {
    const nowSec = tsMs / 1000;
    frameCounter += 1;
    let anyActive = false;

    // Check if the full-screen Workout Player canvas is currently visible
    let playerActive = false;
    mountedTargets.forEach((info, canvas) => {
      if (canvas.isConnected && info.isPlayer && canvas.offsetParent !== null) {
        playerActive = true;
      }
    });

    const visibleCards = [];
    mountedTargets.forEach((info, canvas) => {
      if (!canvas.isConnected) {
        if (visObserver) visObserver.unobserve(canvas);
        mountedTargets.delete(canvas);
        return;
      }
      if (info.isPlayer && playerActive) {
        anyActive = true;
        renderPoseToCanvas2D(canvas, info, nowSec);
      } else if (!playerActive && info.visible && canvas.offsetParent !== null) {
        anyActive = true;
        visibleCards.push([canvas, info]);
      }
    });

    // When browsing cards grid, smoothly update visible cards (staggered 2 per frame = 30fps per card, 60fps overall)
    if (!playerActive && visibleCards.length > 0) {
      const batch = Math.min(visibleCards.length, 3);
      for (let b = 0; b < batch; b++) {
        const idx = (frameCounter * batch + b) % visibleCards.length;
        const [c, inf] = visibleCards[idx];
        renderPoseToCanvas2D(c, inf, nowSec);
      }
    }

    if (anyActive) {
      rafId = requestAnimationFrame(loop3D);
    } else {
      rafId = null;
    }
  }

  function ensure3DLoop() {
    if (!rafId) {
      rafId = requestAnimationFrame(loop3D);
    }
  }

  function getExerciseAnimationMarkup(exerciseId, label, isPlayer = false) {
    const safeLabel = String(label || exerciseId).replace(/"/g, '&quot;');
    return `<canvas class="male-trainer-canvas" data-anim-id="${exerciseId}" data-is-player="${isPlayer ? '1' : '0'}" role="img" aria-label="3D studio male trainer demonstrating ${safeLabel}"></canvas>`;
  }

  function hydrateAnimations(rootEl = document) {
    const canvases = rootEl.querySelectorAll('canvas.male-trainer-canvas[data-anim-id]');
    const nowSec = performance.now() / 1000;

    canvases.forEach((canvas) => {
      const exerciseId = canvas.getAttribute('data-anim-id');
      const isPlayer = canvas.getAttribute('data-is-player') === '1';
      let info = mountedTargets.get(canvas);
      if (!info) {
        info = { exerciseId, visible: true, isPlayer };
        mountedTargets.set(canvas, info);
        if (visObserver && !isPlayer) visObserver.observe(canvas);
      } else {
        info.exerciseId = exerciseId;
        info.isPlayer = isPlayer;
      }
      renderPoseToCanvas2D(canvas, info, nowSec);
    });

    ensure3DLoop();
  }

  /* ------------------------------------------------------------------------
     2. PROCEDURAL MOTIVATING STUDIO MUSIC ENGINE (Web Audio API)
     ------------------------------------------------------------------------ */
  const MUSIC_TRACKS = [
    { id: 'motivating', label: 'Motivating Studio Pulse (102 BPM)' },
    { id: 'zen', label: 'Zen Mobility Flow (Calm Chords)' },
    { id: 'acoustic', label: 'Morning Sun Plucks (Uplifting)' },
    { id: 'deep', label: 'Deep Breath Drone (Evening Calm)' },
    { id: 'off', label: 'Music Off' }
  ];

  const MusicEngine = (function () {
    let ctx = null;
    let masterGain = null;
    let isPlaying = false;
    let currentStyle = 'motivating';
    let baseVolume = 0.35;
    let isDucked = false;
    let stepTimer = null;
    let stepCount = 0;

    const CHORDS = [
      [146.83, 220.0, 277.18, 329.63, 369.99],
      [123.47, 185.0, 220.0, 293.66, 369.99],
      [98.0, 196.0, 246.94, 293.66, 369.99],
      [110.0, 220.0, 246.94, 329.63, 369.99]
    ];

    function ensureContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(baseVolume, ctx.currentTime);
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function updateMasterGain() {
      if (!ctx || !masterGain) return;
      const target = currentStyle === 'off' ? 0 : isDucked ? baseVolume * 0.28 : baseVolume;
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.14);
    }

    function playWarmNote(freq, durationSec, type, gainLevel, filterHz) {
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz || 1100, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainLevel, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
    }

    function playSoftShaker(gainLevel) {
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      const bufferSize = Math.floor(ctx.sampleRate * 0.045);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(5200, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainLevel, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      noise.connect(bandpass);
      bandpass.connect(g);
      g.connect(masterGain);
      noise.start(now);
    }

    function tickSequencer() {
      if (!isPlaying || currentStyle === 'off') return;
      const chordIdx = Math.floor(stepCount / 8) % CHORDS.length;
      const chord = CHORDS[chordIdx];
      const subStep = stepCount % 8;

      if (currentStyle === 'motivating') {
        if (subStep === 0) {
          playWarmNote(chord[0], 1.4, 'sine', 0.24, 400);
          chord.slice(1).forEach((f) => playWarmNote(f, 1.8, 'triangle', 0.075, 1300));
        } else if (subStep === 4) {
          playWarmNote(chord[0] * 1.5, 0.7, 'sine', 0.14, 500);
          playWarmNote(chord[3], 0.9, 'triangle', 0.06, 1400);
        }
        if (subStep % 2 === 0) {
          playWarmNote(chord[1 + ((subStep / 2) % 4)] * 2, 0.38, 'sine', 0.045, 1800);
        }
        playSoftShaker(subStep % 2 === 0 ? 0.045 : 0.022);
      } else if (currentStyle === 'zen') {
        if (subStep === 0) chord.forEach((f) => playWarmNote(f, 3.4, 'sine', 0.075, 900));
        if (subStep === 2 || subStep === 5) {
          playWarmNote(chord[1 + (stepCount % 4)] * 2, 1.5, 'sine', 0.05, 1600);
        }
      } else if (currentStyle === 'acoustic') {
        const arpNote = chord[(stepCount * 2) % chord.length] * (subStep % 3 === 0 ? 2 : 1);
        playWarmNote(arpNote, 0.75, 'triangle', 0.095, 1650);
        if (subStep === 0) playWarmNote(chord[0], 2.0, 'sine', 0.16, 450);
      } else if (currentStyle === 'deep') {
        if (subStep === 0) {
          playWarmNote(chord[0], 4.2, 'sine', 0.18, 350);
          playWarmNote(chord[1], 4.2, 'sine', 0.09, 600);
          playWarmNote(chord[3], 4.2, 'sine', 0.06, 750);
        }
      }
      stepCount += 1;
    }

    function start(style, vol) {
      if (style !== undefined) currentStyle = style;
      if (vol !== undefined) baseVolume = vol;
      if (currentStyle === 'off') {
        stop();
        return;
      }
      if (!ensureContext()) return;
      stop();
      isPlaying = true;
      stepCount = 0;
      updateMasterGain();

      const intervalMs =
        currentStyle === 'motivating' ? 294 : currentStyle === 'acoustic' ? 325 : 440;
      tickSequencer();
      stepTimer = setInterval(tickSequencer, intervalMs);
    }

    function stop() {
      isPlaying = false;
      if (stepTimer) {
        clearInterval(stepTimer);
        stepTimer = null;
      }
    }

    function setStyle(style) {
      currentStyle = style;
      if (isPlaying) {
        if (style === 'off') stop();
        else start(style, baseVolume);
      }
    }

    function setVolume(vol) {
      baseVolume = Math.max(0, Math.min(1, Number(vol)));
      updateMasterGain();
    }

    function duck(active) {
      isDucked = !!active;
      updateMasterGain();
    }

    return {
      tracks: MUSIC_TRACKS,
      start,
      stop,
      setStyle,
      setVolume,
      duck,
      isPlaying: () => isPlaying
    };
  })();

  /* ------------------------------------------------------------------------
     3. SPOKEN VOICE COACH ENGINE (Web Speech API)
     ------------------------------------------------------------------------ */
  const VOICE_PROFILES = [
    { id: 'calm', label: 'Calm Studio Coach (Recommended)', rate: 0.96, pitch: 1.0, preferGender: 'female' },
    { id: 'steady', label: 'Steady Male Coach', rate: 0.95, pitch: 0.86, preferGender: 'male' },
    { id: 'motivating', label: 'Motivating Trainer (Upbeat)', rate: 1.04, pitch: 1.06, preferGender: 'female' },
    { id: 'gentle', label: 'Slow & Gentle Pace', rate: 0.87, pitch: 0.98, preferGender: 'any' },
    { id: 'off', label: 'Voice Off (Chimes Only)', rate: 1, pitch: 1, preferGender: 'any' }
  ];

  const VoiceCoach = (function () {
    let profileId = 'calm';
    let volume = 0.95;
    let cachedVoices = [];

    function refreshVoices() {
      if (!('speechSynthesis' in window)) return [];
      cachedVoices = window.speechSynthesis.getVoices() || [];
      return cachedVoices;
    }

    if ('speechSynthesis' in window) {
      refreshVoices();
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = refreshVoices;
      }
    }

    function pickBestSystemVoice(preferGender) {
      const voices = cachedVoices.length ? cachedVoices : refreshVoices();
      if (!voices.length) return null;
      const englishVoices = voices.filter((v) => /^en(-|_|$)/i.test(v.lang));
      const pool = englishVoices.length ? englishVoices : voices;

      if (preferGender === 'male') {
        const m = pool.find((v) => /male|daniel|david|alex|guy|james|arthur|google uk english male/i.test(v.name));
        if (m) return m;
      } else if (preferGender === 'female') {
        const f = pool.find((v) => /female|samantha|victoria|karen|siri|zira|aria|jenny|google us english|google uk english female/i.test(v.name));
        if (f) return f;
      }
      return pool[0];
    }

    function speak(text, opts = {}) {
      if (profileId === 'off' || !text || !('speechSynthesis' in window)) {
        if (opts.onDone) opts.onDone();
        return;
      }
      try {
        if (opts.interrupt !== false) window.speechSynthesis.cancel();
        const profile = VOICE_PROFILES.find((p) => p.id === profileId) || VOICE_PROFILES[0];
        const utter = new SpeechSynthesisUtterance(text);
        const chosen = pickBestSystemVoice(profile.preferGender);
        if (chosen) utter.voice = chosen;
        utter.rate = profile.rate;
        utter.pitch = profile.pitch;
        utter.volume = Math.max(0.1, Math.min(1, volume));

        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          MusicEngine.duck(false);
          if (opts.onDone) opts.onDone();
        };

        utter.onstart = () => MusicEngine.duck(true);
        utter.onend = finish;
        utter.onerror = finish;
        window.speechSynthesis.speak(utter);
      } catch (_) {
        MusicEngine.duck(false);
        if (opts.onDone) opts.onDone();
      }
    }

    function stop() {
      if ('speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch (_) {}
      }
      MusicEngine.duck(false);
    }

    function setProfile(id) {
      profileId = id;
      if (id === 'off') stop();
    }

    function setVolume(vol) {
      volume = Math.max(0, Math.min(1, Number(vol)));
    }

    return {
      profiles: VOICE_PROFILES,
      speak,
      stop,
      setProfile,
      setVolume,
      getProfile: () => profileId
    };
  })();

  window.MOVEWELL_MEDIA = {
    getExerciseAnimationSvg: getExerciseAnimationMarkup,
    hydrateAnimations,
    MusicEngine,
    VoiceCoach
  };
})();
