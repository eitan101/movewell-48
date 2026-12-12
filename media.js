/* ==========================================================================
   MoveWell 48+ — Realistic Male Anatomical Trainer Animator + Audio Studio
   HiDPI Canvas2D Articulated Male Figure (29 Biomechanical Drills)
   + Web Speech Guide Voice + Procedural Motivating Background Music
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. REALISTIC ARTICULATED MALE ANATOMICAL RENDERER (HiDPI Canvas 2D)
     ------------------------------------------------------------------------ */
  const PALETTE = {
    skinNear: '#DFA585',
    skinFar: '#C08668',
    skinStroke: '#8E5A3E',
    hair: '#37403D',
    hairSilver: '#7F8B87',
    beardShadow: 'rgba(52, 62, 58, 0.20)',
    shirtNear: '#235745',
    shirtBody: '#1D4A3A',
    shirtFar: '#15362A',
    shirtCollar: '#112B21',
    shortsNear: '#323E3B',
    shortsFar: '#232C2A',
    shoeNear: '#EAE5DC',
    shoeSole: '#4A5450',
    matFill: '#D8CFC0',
    matStroke: '#B8AD9B',
    propWood: '#9C8265',
    propStroke: '#6E5A44',
    accent: '#C85A32',
    accentGlow: 'rgba(200, 90, 50, 0.22)'
  };

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOut(t) {
    return 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));
  }

  // Timeline helper: takes cycleSec & array of { at: 0..1, pose: {...}, cue: '...' }
  function sampleTimeline(nowSec, cycleSec, keyframes) {
    const u = ((nowSec % cycleSec) / cycleSec + 1) % 1;
    let i = 0;
    while (i < keyframes.length - 2 && u >= keyframes[i + 1].at) {
      i += 1;
    }
    const k0 = keyframes[i];
    const k1 = keyframes[i + 1];
    const span = Math.max(0.0001, k1.at - k0.at);
    const localT = easeInOut((u - k0.at) / span);

    const out = {};
    const keys = Object.keys(k0.pose);
    for (let idx = 0; idx < keys.length; idx++) {
      const key = keys[idx];
      out[key] = lerp(k0.pose[key], k1.pose[key], localT);
    }
    return { pose: out, cue: localT < 0.55 ? k0.cue : k1.cue };
  }

  // Forward kinematics helper: returns [x, y] from origin + angleDeg (0 = down, +90 = right, -90 = left)
  function limbEnd(x, y, len, degDown) {
    const r = (degDown * Math.PI) / 180;
    return [x + Math.sin(r) * len, y + Math.cos(r) * len];
  }

  // Draws a contoured anatomical human segment (bicep, forearm, thigh, calf) with muscle belly curve
  function drawContouredLimb(ctx, x1, y1, x2, y2, r1, r2, bulgeLeft, bulgeRight, fill, stroke) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const ang = Math.atan2(dy, dx);

    const p1L = [x1 + nx * r1, y1 + ny * r1];
    const p2L = [x2 + nx * r2, y2 + ny * r2];
    const p2R = [x2 - nx * r2, y2 - ny * r2];
    const p1R = [x1 - nx * r1, y1 - ny * r1];

    const midX = (x1 + x2) * 0.5;
    const midY = (y1 + y2) * 0.5;
    const cL = [midX + nx * ((r1 + r2) * 0.5 + bulgeLeft), midY + ny * ((r1 + r2) * 0.5 + bulgeLeft)];
    const cR = [midX - nx * ((r1 + r2) * 0.5 + bulgeRight), midY - ny * ((r1 + r2) * 0.5 + bulgeRight)];

    ctx.beginPath();
    ctx.arc(x1, y1, r1, ang + Math.PI * 0.5, ang + Math.PI * 1.5, false);
    ctx.quadraticCurveTo(cR[0], cR[1], p2R[0], p2R[1]);
    ctx.arc(x2, y2, r2, ang - Math.PI * 0.5, ang + Math.PI * 0.5, false);
    ctx.quadraticCurveTo(cL[0], cL[1], p1L[0], p1L[1]);
    ctx.closePath();

    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }
  }

  function drawHandSide(ctx, wx, wy, forearmDegDown, scale, isNear) {
    const r = (forearmDegDown * Math.PI) / 180;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(-r);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.ellipse(0, 4.5, 3.6, 5.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = isNear ? PALETTE.skinNear : PALETTE.skinFar;
    ctx.fill();
    ctx.strokeStyle = PALETTE.skinStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Draws an anatomical male foot (barefoot/sock profile with heel, arch & toes)
  // footDeg: 0 = flat horizontal pointing right (if dir=1) or left (if dir=-1)
  function drawFootSide(ctx, ax, ay, footDeg, dir, scale, isNear) {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate((footDeg * Math.PI) / 180);
    ctx.scale(dir * scale, scale);

    ctx.beginPath();
    ctx.moveTo(-4.5, -2);
    ctx.quadraticCurveTo(-6.2, 4.5, -3.5, 6);
    ctx.lineTo(14, 6);
    ctx.quadraticCurveTo(17.5, 5.8, 16.5, 2.8);
    ctx.quadraticCurveTo(9, 0.5, 3.5, -3);
    ctx.closePath();

    ctx.fillStyle = isNear ? PALETTE.skinNear : PALETTE.skinFar;
    ctx.fill();
    ctx.strokeStyle = PALETTE.skinStroke;
    ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.restore();
  }

  // Draws a realistic masculine side-profile head (neck, jaw, beard shadow, nose, ear, short salt & pepper hair)
  function drawMaleHeadSide(ctx, neckX, neckY, headX, headY, lookDeg, dir, scale) {
    // Muscular male neck
    drawContouredLimb(ctx, neckX, neckY, headX - dir * 1.5 * scale, headY + 3 * scale, 6.2 * scale, 5.4 * scale, 0.8 * scale, 0.5 * scale, PALETTE.skinNear, PALETTE.skinStroke);

    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate((lookDeg * Math.PI) / 180);
    ctx.scale(dir * scale, scale);

    // Cranium + Masculine Jawline
    ctx.beginPath();
    ctx.moveTo(-9.5, -4);
    ctx.bezierCurveTo(-10.5, -13, -1, -15.5, 6.5, -12.5);
    ctx.bezierCurveTo(10.5, -10.5, 11, -5.5, 11, -2.5);
    // Nose bridge
    ctx.lineTo(13.4, 0.6);
    ctx.quadraticCurveTo(13.6, 2.2, 11.2, 2.6);
    // Upper lip & squared chin
    ctx.lineTo(11.0, 6.8);
    ctx.quadraticCurveTo(10.6, 10.2, 6.8, 10.5);
    // Strong jawline back toward ear
    ctx.lineTo(-1.5, 8.8);
    ctx.quadraticCurveTo(-8.5, 6.5, -9.5, -4);
    ctx.closePath();
    ctx.fillStyle = PALETTE.skinNear;
    ctx.fill();
    ctx.strokeStyle = PALETTE.skinStroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Subtle groomed beard/jaw shadow (48+ mature athletic look)
    ctx.beginPath();
    ctx.moveTo(0, 3.5);
    ctx.quadraticCurveTo(5, 4.5, 10.8, 3.0);
    ctx.lineTo(10.6, 7.2);
    ctx.quadraticCurveTo(9.8, 10, 6.5, 10.2);
    ctx.lineTo(-1.2, 8.4);
    ctx.closePath();
    ctx.fillStyle = PALETTE.beardShadow;
    ctx.fill();

    // Short cropped salt-and-pepper male hair
    ctx.beginPath();
    ctx.moveTo(-9.6, -2.5);
    ctx.bezierCurveTo(-11, -13.5, -1, -16.2, 7.5, -13);
    ctx.quadraticCurveTo(10.2, -11.4, 9.4, -7.8);
    ctx.quadraticCurveTo(4.5, -9.8, 1.2, -7.2);
    ctx.quadraticCurveTo(-0.5, -4.5, -2.2, -2.2);
    ctx.quadraticCurveTo(-3.2, -5.2, -5.0, -3.5);
    ctx.lineTo(-6.2, 1.5);
    ctx.quadraticCurveTo(-9.2, 1.0, -9.6, -2.5);
    ctx.closePath();
    ctx.fillStyle = PALETTE.hair;
    ctx.fill();

    // Silver-gray temple accent
    ctx.beginPath();
    ctx.arc(-2.5, -5.5, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.hairSilver;
    ctx.globalAlpha = 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Ear & Eye/Brow
    ctx.beginPath();
    ctx.ellipse(-2.8, 0.8, 2.1, 3.4, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.skinNear;
    ctx.fill();
    ctx.strokeStyle = PALETTE.skinStroke;
    ctx.lineWidth = 0.95;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(6.5, -4.4);
    ctx.lineTo(10.0, -3.8);
    ctx.strokeStyle = PALETTE.hair;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(8.2, -2.1, 1.15, 0, Math.PI * 2);
    ctx.fillStyle = '#242C29';
    ctx.fill();

    ctx.restore();
  }

  // Draws a realistic front-view masculine head with 3D yaw (-1..+1) and lateral tiltDeg
  function drawMaleHeadFront(ctx, neckBaseX, neckBaseY, headX, headY, yaw, tiltDeg, scale) {
    // Broad masculine neck + trapezius slope
    ctx.beginPath();
    ctx.moveTo(neckBaseX - 15 * scale, neckBaseY + 4 * scale);
    ctx.quadraticCurveTo(neckBaseX - 7.5 * scale, neckBaseY - 2 * scale, headX - 6.5 * scale, headY + 8 * scale);
    ctx.lineTo(headX + 6.5 * scale, headY + 8 * scale);
    ctx.quadraticCurveTo(neckBaseX + 7.5 * scale, neckBaseY - 2 * scale, neckBaseX + 15 * scale, neckBaseY + 4 * scale);
    ctx.closePath();
    ctx.fillStyle = PALETTE.skinNear;
    ctx.fill();
    ctx.strokeStyle = PALETTE.skinStroke;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate((tiltDeg * Math.PI) / 180);
    ctx.scale(scale, scale);

    // Ears (shift subtly opposite to yaw)
    const earShift = -yaw * 2.2;
    [-10.6 + earShift, 10.6 + earShift].forEach((ex, i) => {
      if ((i === 0 && yaw < -0.65) || (i === 1 && yaw > 0.65)) return;
      ctx.beginPath();
      ctx.ellipse(ex, 0.5, 2.0, 3.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.skinNear;
      ctx.fill();
      ctx.strokeStyle = PALETTE.skinStroke;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    });

    // Squared masculine face contour
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.bezierCurveTo(-10.5, -14.5, 10.5, -14.5, 10, -5);
    ctx.lineTo(9.4, 4.2);
    ctx.quadraticCurveTo(8.5, 9.8, 3.5, 11.4);
    ctx.lineTo(-3.5, 11.4);
    ctx.quadraticCurveTo(-8.5, 9.8, -9.4, 4.2);
    ctx.closePath();
    ctx.fillStyle = PALETTE.skinNear;
    ctx.fill();
    ctx.strokeStyle = PALETTE.skinStroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Subtle beard stubble contour
    ctx.beginPath();
    ctx.moveTo(-8.8, 3.2);
    ctx.quadraticCurveTo(0, 5.5, 8.8, 3.2);
    ctx.lineTo(8.5, 5.5);
    ctx.quadraticCurveTo(7.5, 10.2, 3.2, 11.1);
    ctx.lineTo(-3.2, 11.1);
    ctx.quadraticCurveTo(-7.5, 10.2, -8.5, 5.5);
    ctx.closePath();
    ctx.fillStyle = PALETTE.beardShadow;
    ctx.fill();

    // Facial features shifted by yaw (-1 = looking left, +1 = looking right)
    const fx = yaw * 5.8;
    // Brows & Eyes
    ctx.strokeStyle = PALETTE.hair;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(fx - 6.2, -3.5);
    ctx.lineTo(fx - 2.2, -3.2);
    ctx.moveTo(fx + 2.2, -3.2);
    ctx.lineTo(fx + 6.2, -3.5);
    ctx.stroke();

    ctx.fillStyle = '#242C29';
    ctx.beginPath();
    ctx.arc(fx - 4.2, -1.3, 1.15, 0, Math.PI * 2);
    ctx.arc(fx + 4.2, -1.3, 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Nose & Calm mouth
    ctx.strokeStyle = PALETTE.skinStroke;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(fx, -1.8);
    ctx.lineTo(fx + yaw * 1.6, 2.8);
    ctx.lineTo(fx - 1.1, 3.2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(fx - 2.8, 6.6);
    ctx.quadraticCurveTo(fx, 7.4, fx + 2.8, 6.6);
    ctx.stroke();

    // Cropped Male Hairline + Silver Temples
    ctx.beginPath();
    ctx.moveTo(-10.2, -3.2);
    ctx.bezierCurveTo(-11.2, -15.8, 11.2, -15.8, 10.2, -3.2);
    ctx.lineTo(9.2, -6.5);
    ctx.quadraticCurveTo(0, -10.2, -9.2, -6.5);
    ctx.closePath();
    ctx.fillStyle = PALETTE.hair;
    ctx.fill();

    ctx.restore();
  }

  // Draws side-view male torso (fitted athletic T-shirt + curved spine + athletic shorts pelvis)
  function drawSideTorso(ctx, hipX, hipY, shoulderX, shoulderY, spineArchOffset, scale, facingDir) {
    const dx = shoulderX - hipX;
    const dy = shoulderY - hipY;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * facingDir; // points toward chest front
    const ny = (dx / len) * facingDir;

    const midX = (hipX + shoulderX) * 0.5 + nx * spineArchOffset;
    const midY = (hipY + shoulderY) * 0.5 + ny * spineArchOffset;

    const hipFront = [hipX + nx * 9.5 * scale, hipY + ny * 9.5 * scale];
    const hipBack = [hipX - nx * 10.5 * scale, hipY - ny * 10.5 * scale];
    const chestFront = [shoulderX + nx * 12.5 * scale, shoulderY + ny * 12.5 * scale];
    const upperBack = [shoulderX - nx * 11.0 * scale, shoulderY - ny * 11.0 * scale];

    const ctrlFront = [midX + nx * 12.5 * scale, midY + ny * 12.5 * scale];
    const ctrlBack = [midX - nx * 11.5 * scale, midY - ny * 11.5 * scale];

    // Athletic T-Shirt Torso
    ctx.beginPath();
    ctx.moveTo(hipBack[0], hipBack[1]);
    ctx.quadraticCurveTo(ctrlBack[0], ctrlBack[1], upperBack[0], upperBack[1]);
    ctx.quadraticCurveTo(shoulderX, shoulderY - 3 * scale, chestFront[0], chestFront[1]);
    ctx.quadraticCurveTo(ctrlFront[0], ctrlFront[1], hipFront[0], hipFront[1]);
    ctx.closePath();
    ctx.fillStyle = PALETTE.shirtBody;
    ctx.fill();
    ctx.strokeStyle = PALETTE.shirtCollar;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Pelvis Shorts Base Cap
    ctx.beginPath();
    ctx.ellipse(hipX, hipY, 10.5 * scale, 10.5 * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.shortsNear;
    ctx.fill();
  }

  // Draws side-view male leg (shorts upper thigh + sculpted quad/hamstring + calf + anatomical foot)
  function drawSideLeg(ctx, hipX, hipY, kneeX, kneeY, ankleX, ankleY, footDeg, dir, scale, isNear) {
    const skin = isNear ? PALETTE.skinNear : PALETTE.skinFar;
    const shorts = isNear ? PALETTE.shortsNear : PALETTE.shortsFar;

    // Bare thigh
    drawContouredLimb(
      ctx,
      hipX,
      hipY,
      kneeX,
      kneeY,
      9.6 * scale,
      6.4 * scale,
      dir > 0 ? 2.6 * scale : 1.0 * scale,
      dir > 0 ? 1.0 * scale : 2.6 * scale,
      skin,
      PALETTE.skinStroke
    );

    // Athletic shorts leg sleeve (top 54% of thigh)
    const sx = lerp(hipX, kneeX, 0.54);
    const sy = lerp(hipY, kneeY, 0.54);
    drawContouredLimb(ctx, hipX, hipY, sx, sy, 10.5 * scale, 8.8 * scale, 0.8 * scale, 0.8 * scale, shorts, '#1A2220');

    // Calf (gastrocnemius bulge on posterior side)
    drawContouredLimb(
      ctx,
      kneeX,
      kneeY,
      ankleX,
      ankleY,
      6.3 * scale,
      4.1 * scale,
      dir > 0 ? 0.5 * scale : 2.4 * scale,
      dir > 0 ? 2.4 * scale : 0.5 * scale,
      skin,
      PALETTE.skinStroke
    );

    // Foot
    drawFootSide(ctx, ankleX, ankleY, footDeg, dir, scale, isNear);
  }

  // Draws side-view male arm (short T-shirt sleeve over deltoid + bicep + forearm + hand)
  function drawSideArm(ctx, shX, shY, elX, elY, wrX, wrY, scale, isNear) {
    const skin = isNear ? PALETTE.skinNear : PALETTE.skinFar;
    const sleeve = isNear ? PALETTE.shirtNear : PALETTE.shirtFar;

    // Upper arm bicep/tricep
    drawContouredLimb(ctx, shX, shY, elX, elY, 6.8 * scale, 5.2 * scale, 1.4 * scale, 1.1 * scale, skin, PALETTE.skinStroke);

    // T-shirt deltoid sleeve (top 48%)
    const slX = lerp(shX, elX, 0.48);
    const slY = lerp(shY, elY, 0.48);
    drawContouredLimb(ctx, shX, shY, slX, slY, 7.8 * scale, 6.8 * scale, 0.8 * scale, 0.8 * scale, sleeve, PALETTE.shirtCollar);

    // Forearm
    drawContouredLimb(ctx, elX, elY, wrX, wrY, 5.1 * scale, 3.6 * scale, 1.1 * scale, 0.8 * scale, skin, PALETTE.skinStroke);

    const angDown = (Math.atan2(wrX - elX, wrY - elY) * 180) / Math.PI;
    drawHandSide(ctx, wrX, wrY, angDown, scale, isNear);
  }

  // Draws front-view male torso (V-taper athletic shirt + training shorts)
  function drawFrontTorso(ctx, hipX, hipY, chestX, chestY, scale, torsoYaw = 0) {
    const shHalf = (23 - Math.abs(torsoYaw) * 3.5) * scale;
    const waistHalf = 14.5 * scale;
    const hipHalf = 15.8 * scale;

    // Shorts pelvis block
    ctx.beginPath();
    ctx.moveTo(hipX - waistHalf, hipY - 4 * scale);
    ctx.lineTo(hipX + waistHalf, hipY - 4 * scale);
    ctx.lineTo(hipX + hipHalf, hipY + 13 * scale);
    ctx.lineTo(hipX + 1.5 * scale, hipY + 11 * scale);
    ctx.lineTo(hipX - 1.5 * scale, hipY + 11 * scale);
    ctx.lineTo(hipX - hipHalf, hipY + 13 * scale);
    ctx.closePath();
    ctx.fillStyle = PALETTE.shortsNear;
    ctx.fill();
    ctx.strokeStyle = '#1A2220';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // V-Taper Athletic T-Shirt
    ctx.beginPath();
    ctx.moveTo(chestX - shHalf, chestY);
    ctx.quadraticCurveTo(chestX, chestY - 5 * scale, chestX + shHalf, chestY);
    ctx.quadraticCurveTo(
      lerp(chestX + shHalf, hipX + waistHalf, 0.55),
      lerp(chestY, hipY, 0.55),
      hipX + waistHalf,
      hipY
    );
    ctx.quadraticCurveTo(hipX, hipY + 3 * scale, hipX - waistHalf, hipY);
    ctx.quadraticCurveTo(
      lerp(chestX - shHalf, hipX - waistHalf, 0.55),
      lerp(chestY, hipY, 0.55),
      chestX - shHalf,
      chestY
    );
    ctx.closePath();
    ctx.fillStyle = PALETTE.shirtBody;
    ctx.fill();
    ctx.strokeStyle = PALETTE.shirtCollar;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Subtle chest pectoral contour line + crew collar
    ctx.beginPath();
    ctx.arc(chestX, chestY - 2 * scale, 7.5 * scale, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.strokeStyle = PALETTE.shirtCollar;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const pecShift = torsoYaw * 7 * scale;
    ctx.beginPath();
    ctx.moveTo(chestX - 13 * scale + pecShift, chestY + 13 * scale);
    ctx.quadraticCurveTo(chestX - 4 * scale + pecShift, chestY + 15 * scale, chestX - 1.5 * scale + pecShift, chestY + 12 * scale);
    ctx.moveTo(chestX + 1.5 * scale + pecShift, chestY + 12 * scale);
    ctx.quadraticCurveTo(chestX + 4 * scale + pecShift, chestY + 15 * scale, chestX + 13 * scale + pecShift, chestY + 13 * scale);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Draws studio floor mat, chair, wall, or countertop
  function drawStudioFloor(ctx, y = 166) {
    ctx.beginPath();
    ctx.roundRect(38, y, 244, 6, 3);
    ctx.fillStyle = PALETTE.matFill;
    ctx.fill();
    ctx.strokeStyle = PALETTE.matStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawChairSide(ctx, seatX, seatY) {
    ctx.strokeStyle = PALETTE.propStroke;
    ctx.fillStyle = PALETTE.propWood;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    // Legs & backrest
    ctx.beginPath();
    ctx.moveTo(seatX - 16, seatY - 42);
    ctx.lineTo(seatX - 16, 166);
    ctx.moveTo(seatX + 18, seatY);
    ctx.lineTo(seatX + 20, 166);
    ctx.stroke();
    // Padded seat
    ctx.beginPath();
    ctx.roundRect(seatX - 18, seatY - 4, 40, 6, 3);
    ctx.fill();
    ctx.stroke();
  }

  function drawWallSide(ctx, wallX) {
    ctx.fillStyle = 'rgba(156, 130, 101, 0.14)';
    ctx.fillRect(wallX, 18, 8, 148);
    ctx.beginPath();
    ctx.moveTo(wallX, 18);
    ctx.lineTo(wallX, 166);
    ctx.strokeStyle = PALETTE.propStroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawCounterSide(ctx, x, topY) {
    ctx.fillStyle = 'rgba(156, 130, 101, 0.18)';
    ctx.fillRect(x - 16, topY, 22, 166 - topY);
    ctx.beginPath();
    ctx.roundRect(x - 20, topY - 4, 28, 7, 3);
    ctx.fillStyle = PALETTE.propWood;
    ctx.fill();
    ctx.strokeStyle = PALETTE.propStroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawJointFocusGlow(ctx, x, y, nowSec, rBase = 12) {
    const pulse = rBase + Math.sin(nowSec * 4.2) * 2.8;
    ctx.beginPath();
    ctx.arc(x, y, pulse, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.accentGlow;
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawMotionArrow(ctx, x1, y1, cx, cy, x2, y2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.stroke();

    const ang = Math.atan2(y2 - cy, x2 - cx);
    ctx.translate(x2, y2);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(-6, -3.5);
    ctx.lineTo(0, 0);
    ctx.lineTo(-6, 3.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawPhaseCueBadge(ctx, cueText) {
    if (!cueText) return;
    ctx.save();
    ctx.font = '600 10px "Plus Jakarta Sans", system-ui, sans-serif';
    const w = Math.min(210, ctx.measureText(cueText).width + 16);
    ctx.beginPath();
    ctx.roundRect(8, 6, w, 20, 10);
    ctx.fillStyle = 'rgba(31, 77, 61, 0.90)';
    ctx.fill();
    ctx.fillStyle = '#FAF7F2';
    ctx.textBaseline = 'middle';
    ctx.fillText(cueText, 16, 16.5);
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     COMPOSITE POSE HELPERS (Portrait, Standing Side, Standing Front, Chair, Floor)
     ------------------------------------------------------------------------ */

  // Helper A: Zoomed Upper-Body Portrait (Front) — realistic neck-to-shoulder proportion
  function renderFrontPortraitMale(ctx, opts) {
    const cx = 160;
    const shY = 114 + (opts.shDrop || 0);
    const hipY = 190;
    const sc = 1.42;

    if (opts.rightArmBehind) {
      drawSideArm(ctx, cx - 32, shY + 2, cx - 44, shY + 36, cx - 12, shY + 52, 1.25, false);
    }

    drawFrontTorso(ctx, cx, hipY, cx, shY, sc, opts.torsoYaw || 0);

    if (!opts.rightArmBehind && !opts.customArms) {
      drawSideArm(ctx, cx - 32, shY + 3, cx - 39, shY + 46, cx - 37, shY + 80, 1.24, true);
    }
    if (!opts.customArms) {
      drawSideArm(ctx, cx + 32, shY + 3, cx + 39, shY + 46, cx + 37, shY + 80, 1.24, true);
    }

    if (opts.customArms) opts.customArms(ctx, cx, shY);

    drawMaleHeadFront(
      ctx,
      cx,
      shY - 3,
      cx + (opts.headShiftX || 0),
      79 + (opts.headShiftY || 0),
      opts.yaw || 0,
      opts.tiltDeg || 0,
      1.46
    );
  }

  // Helper B: Full-Body Front Standing Male (clear headroom below top-left cue pill)
  function renderFullFrontMale(ctx, p) {
    drawStudioFloor(ctx, 173);
    const hipX = p.hipX ?? 160;
    const hipY = p.hipY ?? 106;
    const chestX = hipX + (p.sideBendX || 0);
    const chestY = hipY - 37 + Math.abs(p.sideBendX || 0) * 0.15;
    const sc = 0.94;

    if (p.backdrop) p.backdrop(ctx);

    const rHip = [hipX - 9, hipY + 8];
    const lHip = [hipX + 9, hipY + 8];
    const rKnee = limbEnd(rHip[0], rHip[1], 29, p.rThighDeg ?? -3);
    const rAnkle = limbEnd(rKnee[0], rKnee[1], 28, p.rShinDeg ?? -1);
    const lKnee = limbEnd(lHip[0], lHip[1], 29, p.lThighDeg ?? 3);
    const lAnkle = limbEnd(lKnee[0], lKnee[1], 28, p.lShinDeg ?? 1);

    drawSideLeg(ctx, rHip[0], rHip[1], rKnee[0], rKnee[1], rAnkle[0], rAnkle[1], 0, -1, sc, true);
    drawSideLeg(ctx, lHip[0], lHip[1], lKnee[0], lKnee[1], lAnkle[0], lAnkle[1], 0, 1, sc, true);

    drawFrontTorso(ctx, hipX, hipY, chestX, chestY, sc, p.torsoYaw || 0);

    const headShift = (p.sideBendX || 0) * 1.45;
    drawMaleHeadFront(ctx, chestX, chestY - 3, chestX + headShift, chestY - 20, p.headYaw || 0, p.headTilt || 0, 0.96);

    const rSh = [chestX - 20 + (p.torsoYaw || 0) * 5, chestY + 2];
    const lSh = [chestX + 20 + (p.torsoYaw || 0) * 5, chestY + 2];
    const rEl = limbEnd(rSh[0], rSh[1], 22, p.rUpperArmDeg ?? -14);
    const rWr = limbEnd(rEl[0], rEl[1], 20, p.rForearmDeg ?? -8);
    const lEl = limbEnd(lSh[0], lSh[1], 22, p.lUpperArmDeg ?? 14);
    const lWr = limbEnd(lEl[0], lEl[1], 20, p.lForearmDeg ?? 8);

    drawSideArm(ctx, rSh[0], rSh[1], rEl[0], rEl[1], rWr[0], rWr[1], sc, true);
    drawSideArm(ctx, lSh[0], lSh[1], lEl[0], lEl[1], lWr[0], lWr[1], sc, true);

    return { chestX, chestY, hipX, hipY, rSh, lSh, lKnee, lAnkle };
  }

  /* ------------------------------------------------------------------------
     29 CHOREOGRAPHED MALE TRAINER EXERCISE SCENES
     ------------------------------------------------------------------------ */
  const SCENES = {
    // 1. Cervical Chin Tuck (Zoomed Side Profile Male — natural masculine neck length)
    'nk-chin-tuck': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.2, [
        { at: 0.0, pose: { glide: 9 }, cue: '1. Relax tall · Neutral gaze' },
        { at: 0.35, pose: { glide: -7 }, cue: '2. Glide head straight back' },
        { at: 0.75, pose: { glide: -7 }, cue: '3. Hold 5s · Lengthen neck' },
        { at: 1.0, pose: { glide: 9 }, cue: '4. Release smoothly' }
      ]);
      const shX = 152;
      const shY = 122;
      drawSideTorso(ctx, 150, 190, shX, shY, 0, 1.48, 1);
      drawJointFocusGlow(ctx, shX + 2, 102, t, 14);
      drawMaleHeadSide(ctx, shX, shY - 5, shX + 5 + pose.glide, 86, 0, 1, 1.48);
      drawSideArm(ctx, shX - 2, shY + 6, shX - 4, 170, shX + 6, 194, 1.38, true);
      drawMotionArrow(ctx, 198, 84, 188, 84, 176, 84);
      drawPhaseCueBadge(ctx, cue);
    },

    // 2. Controlled Neck Rotation (Zoomed Front Portrait Male)
    'nk-diagonal-rotation': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 5.2, [
        { at: 0.0, pose: { yaw: 0 }, cue: 'Sit tall · Collarbones down' },
        { at: 0.25, pose: { yaw: -0.95 }, cue: 'Turn chin over right shoulder' },
        { at: 0.42, pose: { yaw: -0.95 }, cue: 'Breathe softly at end range' },
        { at: 0.68, pose: { yaw: 0.95 }, cue: 'Sweep smoothly to left side' },
        { at: 0.85, pose: { yaw: 0.95 }, cue: 'Shoulders stay square' },
        { at: 1.0, pose: { yaw: 0 }, cue: 'Return to center' }
      ]);
      drawJointFocusGlow(ctx, 160, 86, t, 15);
      renderFrontPortraitMale(ctx, { yaw: pose.yaw });
      drawMotionArrow(ctx, 126, 46, 160, 32, 194, 46);
      drawPhaseCueBadge(ctx, cue);
    },

    // 3. Upper Trap & Levator Release (Zoomed Front Portrait Male)
    'nk-upper-trap-release': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.8, [
        { at: 0.0, pose: { tilt: 0, shDrop: 0 }, cue: 'Anchor arm behind lower back' },
        { at: 0.35, pose: { tilt: 23, shDrop: 3 }, cue: 'Tilt ear gently toward shoulder' },
        { at: 0.78, pose: { tilt: 23, shDrop: 3 }, cue: 'Hold & breathe into side of neck' },
        { at: 1.0, pose: { tilt: 0, shDrop: 0 }, cue: 'Return upright slowly' }
      ]);
      drawJointFocusGlow(ctx, 136, 94, t, 16);
      renderFrontPortraitMale(ctx, {
        rightArmBehind: true,
        tiltDeg: pose.tilt,
        headShiftX: pose.tilt * 0.42,
        shDrop: pose.shDrop
      });
      drawPhaseCueBadge(ctx, cue);
    },

    // 4. Scapular Wall Slides (Front Male Against Studio Wall)
    'sh-wall-slides': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.6, [
        { at: 0.0, pose: { uDeg: 85, fDeg: 174 }, cue: 'Back & ribs flat on wall (90° W)' },
        { at: 0.45, pose: { uDeg: 142, fDeg: 168 }, cue: 'Slide arms up into overhead Y' },
        { at: 0.65, pose: { uDeg: 142, fDeg: 168 }, cue: 'Keep ribs down · Zero shrug' },
        { at: 1.0, pose: { uDeg: 85, fDeg: 174 }, cue: 'Draw shoulder blades down' }
      ]);
      const joints = renderFullFrontMale(ctx, {
        rUpperArmDeg: -pose.uDeg,
        rForearmDeg: -pose.fDeg,
        lUpperArmDeg: pose.uDeg,
        lForearmDeg: pose.fDeg,
        backdrop: (c) => {
          c.fillStyle = 'rgba(156,130,101,0.10)';
          c.fillRect(96, 18, 128, 148);
          c.strokeStyle = 'rgba(110,90,68,0.28)';
          c.strokeRect(96, 18, 128, 148);
        }
      });
      drawJointFocusGlow(ctx, joints.rSh[0], joints.rSh[1], t, 12);
      drawJointFocusGlow(ctx, joints.lSh[0], joints.lSh[1], t, 12);
      drawPhaseCueBadge(ctx, cue);
    },

    // 5. Standing Shoulder CARs (Side Standing Male 360° Joint Circle)
    'sh-cars': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 5.2, [
        { at: 0.0, pose: { armDeg: 8 }, cue: 'Brace core · Torso stays still' },
        { at: 0.28, pose: { armDeg: 110 }, cue: 'Sweep straight arm forward & up' },
        { at: 0.52, pose: { armDeg: 178 }, cue: 'Rotate thumb out at overhead peak' },
        { at: 0.78, pose: { armDeg: 255 }, cue: 'Circle slowly behind hip' },
        { at: 1.0, pose: { armDeg: 368 }, cue: 'Complete full joint circle' }
      ]);
      drawStudioFloor(ctx, 166);
      const hipX = 156, hipY = 100, shX = 156, shY = 58;
      // Orbit dashed guide
      ctx.beginPath();
      ctx.arc(shX, shY, 40, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(200, 90, 50, 0.30)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      drawSideLeg(ctx, hipX - 2, hipY, hipX - 1, 133, hipX - 2, 160, 0, 1, 0.96, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.96, 1);
      drawMaleHeadSide(ctx, shX, shY - 4, shX + 3, shY - 19, 0, 1, 0.98);
      drawSideLeg(ctx, hipX, hipY, hipX + 2, 133, hipX, 160, 0, 1, 0.96, true);

      drawJointFocusGlow(ctx, shX, shY, t, 13);
      const el = limbEnd(shX, shY, 22, pose.armDeg);
      const wr = limbEnd(el[0], el[1], 20, pose.armDeg);
      drawSideArm(ctx, shX, shY, el[0], el[1], wr[0], wr[1], 0.96, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // 6. Doorway & Sternum Pectoral Opener (Front Male in Doorway)
    'sh-sternum-opener': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.6, [
        { at: 0.0, pose: { sc: 0.94, uDeg: 82 }, cue: 'Forearms vertical on doorframe' },
        { at: 0.4, pose: { sc: 1.01, uDeg: 74 }, cue: 'Step gently forward · Lift sternum' },
        { at: 0.8, pose: { sc: 1.01, uDeg: 74 }, cue: 'Breathe slowly · Open chest' },
        { at: 1.0, pose: { sc: 0.94, uDeg: 82 }, cue: 'Ease back gently' }
      ]);
      renderFullFrontMale(ctx, {
        rUpperArmDeg: -pose.uDeg,
        rForearmDeg: -178,
        lUpperArmDeg: pose.uDeg,
        lForearmDeg: 178,
        backdrop: (c) => {
          c.strokeStyle = PALETTE.propWood;
          c.lineWidth = 5;
          c.strokeRect(114, 18, 92, 148);
        }
      });
      drawJointFocusGlow(ctx, 160, 68, t, 15 * pose.sc);
      drawPhaseCueBadge(ctx, cue);
    },

    // 7. Cross-Body Posterior Capsule Release (Zoomed Front Portrait Male)
    'sh-posterior-capsule': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.6, [
        { at: 0.0, pose: { pull: 0 }, cue: 'Keep working shoulder blade down' },
        { at: 0.35, pose: { pull: 18 }, cue: 'Draw arm smoothly across chest' },
        { at: 0.8, pose: { pull: 18 }, cue: 'Hold 30s · Feel back of shoulder' },
        { at: 1.0, pose: { pull: 0 }, cue: 'Release gently' }
      ]);
      drawJointFocusGlow(ctx, 126, 112, t, 16);
      renderFrontPortraitMale(ctx, {
        customArms: (c, cx, shY) => {
          // Right arm crossing horizontally across chest
          drawSideArm(c, cx - 32, shY + 4, cx + 2 + pose.pull * 0.7, shY + 14, cx + 38 + pose.pull, shY + 10, 1.26, true);
          // Left arm cradling elbow
          drawSideArm(c, cx + 32, shY + 4, cx + 22, shY + 42, cx + 6 + pose.pull * 0.5, shY + 12, 1.26, true);
        }
      });
      drawPhaseCueBadge(ctx, cue);
    },

    // 8. Side-Lying Open Book Thoracic Rotation
    'sp-open-book': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.8, [
        { at: 0.0, pose: { openDeg: 85, headYaw: 0.8 }, cue: 'Side-lying · Knees stacked at 90°' },
        { at: 0.45, pose: { openDeg: -72, headYaw: -0.7 }, cue: 'Arc top arm open across floor' },
        { at: 0.78, pose: { openDeg: -72, headYaw: -0.7 }, cue: 'Exhale · Let upper ribs melt open' },
        { at: 1.0, pose: { openDeg: 85, headYaw: 0.8 }, cue: 'Close book with control' }
      ]);
      drawStudioFloor(ctx, 152);
      const hipX = 148, hipY = 140, shX = 102, shY = 138;
      // Stacked bent 90-degree legs on mat
      drawSideLeg(ctx, hipX, hipY, 186, 122, 206, 145, 70, 1, 0.92, false);
      drawSideLeg(ctx, hipX, hipY, 184, 125, 204, 147, 70, 1, 0.92, true);
      // Bottom arm extended forward on mat
      drawSideArm(ctx, shX, shY, 130, 144, 158, 145, 0.9, false);

      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.92, -1);
      drawMaleHeadFront(ctx, shX - 4, shY, 80, 136, pose.headYaw, -82, 0.94);

      drawJointFocusGlow(ctx, 122, 138, t, 14);
      // Top arm arcing open in huge semi-circle
      const el = limbEnd(shX, shY - 3, 24, pose.openDeg);
      const wr = limbEnd(el[0], el[1], 22, pose.openDeg);
      drawSideArm(ctx, shX, shY - 3, el[0], el[1], wr[0], wr[1], 0.94, true);
      drawMotionArrow(ctx, 148, 108, 110, 66, 62, 104);
      drawPhaseCueBadge(ctx, cue);
    },

    // 9. Segmental Cat-Cow Spinal Wave (Side Quadruped Male)
    'sp-cat-cow': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.8, [
        { at: 0.0, pose: { arch: -14, headLook: 18, headY: -8 }, cue: 'Inhale (Cow): Tip pelvis & lift chest' },
        { at: 0.5, pose: { arch: 17, headLook: -32, headY: 10 }, cue: 'Exhale (Cat): Tuck tailbone & round back' },
        { at: 1.0, pose: { arch: -14, headLook: 18, headY: -8 }, cue: 'Inhale (Cow): Ripple spine open' }
      ]);
      drawStudioFloor(ctx, 158);
      const hipX = 122, hipY = 104, shX = 186, shY = 102;

      // Far arm & knee
      drawSideLeg(ctx, hipX - 3, hipY, 120, 151, 90, 153, 85, -1, 0.92, false);
      drawSideArm(ctx, shX - 3, shY, 186, 130, 188, 152, 0.92, false);

      // Articulated arching/rounding torso
      drawSideTorso(ctx, hipX, hipY, shX, shY, pose.arch, 0.94, 1);
      drawJointFocusGlow(ctx, 154, 102 - pose.arch * 0.8, t, 15);
      drawMaleHeadSide(ctx, shX + 3, shY - 2, 207, shY - 4 + pose.headY, pose.headLook, 1, 0.94);

      // Near arm & knee
      drawSideLeg(ctx, hipX, hipY, 124, 152, 93, 154, 85, -1, 0.94, true);
      drawSideArm(ctx, shX, shY + 2, 190, 131, 192, 153, 0.94, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // 10. Seated Thoracic Rotation & Reach (Front Chair-Seated Male)
    'sp-seated-rotation': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.8, [
        { at: 0.0, pose: { yaw: 0 }, cue: 'Sit tall · Knees locked forward' },
        { at: 0.28, pose: { yaw: -0.9 }, cue: 'Rotate ribcage right (45°+)' },
        { at: 0.44, pose: { yaw: -0.9 }, cue: 'Exhale · Gain 2° effortless turn' },
        { at: 0.72, pose: { yaw: 0.9 }, cue: 'Rotate ribcage smoothly left' },
        { at: 0.88, pose: { yaw: 0.9 }, cue: 'Hips stay glued to chair' },
        { at: 1.0, pose: { yaw: 0 }, cue: 'Return to center' }
      ]);
      drawStudioFloor(ctx, 166);
      // Front chair seat & legs
      ctx.fillStyle = PALETTE.propWood;
      ctx.fillRect(134, 120, 52, 6);
      ctx.strokeStyle = PALETTE.propStroke;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(138, 126); ctx.lineTo(136, 166);
      ctx.moveTo(182, 126); ctx.lineTo(184, 166);
      ctx.stroke();

      const hipX = 160, hipY = 112, chestX = 160 + pose.yaw * 4, chestY = 72;
      drawFrontTorso(ctx, hipX, hipY, chestX, chestY, 0.96, pose.yaw);
      // Seated knees facing straight toward viewer
      drawSideLeg(ctx, 150, 118, 149, 132, 149, 160, 0, -1, 0.92, true);
      drawSideLeg(ctx, 170, 118, 171, 132, 171, 160, 0, 1, 0.92, true);

      drawJointFocusGlow(ctx, chestX, 92, t, 14);
      drawMaleHeadFront(ctx, chestX, chestY - 3, chestX + pose.yaw * 5, chestY - 21, pose.yaw * 0.95, 0, 0.98);
      // Arms crossed over chest rotating with shoulders
      const shift = pose.yaw * 10;
      drawSideArm(ctx, chestX - 20 + shift * 0.5, chestY + 3, chestX - 10 + shift, chestY + 20, chestX + 12 + shift, chestY + 14, 0.92, true);
      drawSideArm(ctx, chestX + 20 + shift * 0.5, chestY + 3, chestX + 10 + shift, chestY + 20, chestX - 12 + shift, chestY + 14, 0.92, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // 11. Lateral Ribcage & QL Side Arc
    'sp-lateral-arc': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.6, [
        { at: 0.0, pose: { bend: 0, armU: 165, armF: 170 }, cue: 'Stand tall · Reach arm overhead' },
        { at: 0.4, pose: { bend: 14, armU: 138, armF: 112 }, cue: 'Arc up-and-over · Open side ribs' },
        { at: 0.78, pose: { bend: 14, armU: 138, armF: 112 }, cue: 'Breathe deep into open ribcage' },
        { at: 1.0, pose: { bend: 0, armU: 165, armF: 170 }, cue: 'Return tall' }
      ]);
      renderFullFrontMale(ctx, {
        sideBendX: pose.bend,
        headTilt: pose.bend * 1.1,
        rUpperArmDeg: -pose.armU,
        rForearmDeg: pose.bend > 4 ? 135 : -pose.armF,
        lUpperArmDeg: 22,
        lForearmDeg: -26
      });
      drawJointFocusGlow(ctx, 146, 82, t, 14);
      drawPhaseCueBadge(ctx, cue);
    },

    // 12. Half-Kneeling Posterior Tilt Hip Flexor (Side Male Lunge)
    'hp-flexor-tilt': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.8, [
        { at: 0.0, pose: { shift: 0, armDeg: 25 }, cue: '1. Tuck tailbone · Squeeze back glute' },
        { at: 0.38, pose: { shift: 15, armDeg: 168 }, cue: '2. Glide forward 5 cm · Reach tall' },
        { at: 0.78, pose: { shift: 15, armDeg: 168 }, cue: '3. Hold 30s · Feel front of hip' },
        { at: 1.0, pose: { shift: 0, armDeg: 25 }, cue: '4. Ease back with control' }
      ]);
      drawStudioFloor(ctx, 164);
      const hipX = 142 + pose.shift, hipY = 114;
      const shX = hipX - 2, shY = 72;

      // Front lunging leg (far)
      drawSideLeg(ctx, hipX, hipY, 188, 116, 188, 158, 0, 1, 0.94, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.94, 1);
      drawMaleHeadSide(ctx, shX, shY - 4, shX + 3, shY - 19, -4, 1, 0.96);

      // Back kneeling leg (near — target hip flexor!)
      drawSideLeg(ctx, hipX, hipY, 134, 157, 98, 159, 85, -1, 0.95, true);
      drawJointFocusGlow(ctx, hipX + 4, hipY + 3, t, 14);

      const el = limbEnd(shX, shY + 2, 22, pose.armDeg);
      const wr = limbEnd(el[0], el[1], 20, pose.armDeg + 6);
      drawSideArm(ctx, shX, shY + 2, el[0], el[1], wr[0], wr[1], 0.94, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // 13. 90/90 Hip Internal & External Switches (Floor-Seated Male)
    'hp-90-90': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 5.0, [
        { at: 0.0, pose: { sweep: -1 }, cue: '90/90 Right · Spine tall' },
        { at: 0.25, pose: { sweep: 0 }, cue: 'Lift knees wide through center' },
        { at: 0.5, pose: { sweep: 1 }, cue: 'Lower smoothly to 90/90 Left' },
        { at: 0.68, pose: { sweep: 1 }, cue: 'Pause 2s · Rotate from hip socket' },
        { at: 1.0, pose: { sweep: -1 }, cue: 'Windshield-switch back right' }
      ]);
      drawStudioFloor(ctx, 160);
      const hipX = 160, hipY = 142, chestX = 160, chestY = 102;
      // Support arms propped lightly behind hips
      drawSideArm(ctx, chestX - 20, chestY + 4, 128, 132, 120, 156, 0.9, false);
      drawSideArm(ctx, chestX + 20, chestY + 4, 192, 132, 200, 156, 0.9, false);

      drawFrontTorso(ctx, hipX, hipY, chestX, chestY, 0.94, pose.sweep * 0.25);
      drawMaleHeadFront(ctx, chestX, chestY - 3, chestX, chestY - 21, pose.sweep * 0.25, 0, 0.96);

      // Windshield knees sweeping left & right
      const sw = pose.sweep * 24;
      drawSideLeg(ctx, hipX - 10, hipY + 4, 134 + sw, 128 + Math.abs(sw) * 0.45, 138 + sw * 0.5, 154, 0, -1, 0.9, true);
      drawSideLeg(ctx, hipX + 10, hipY + 4, 186 + sw, 128 + Math.abs(sw) * 0.45, 182 + sw * 0.5, 154, 0, 1, 0.9, true);
      drawJointFocusGlow(ctx, hipX - 11, hipY + 4, t, 11);
      drawJointFocusGlow(ctx, hipX + 11, hipY + 4, t, 11);
      drawPhaseCueBadge(ctx, cue);
    },

    // 14. Seated Figure-4 Glute & Piriformis (Chair-Seated Male)
    'hp-figure-four': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.6, [
        { at: 0.0, pose: { hinge: 0 }, cue: 'Cross ankle over opposite knee' },
        { at: 0.38, pose: { hinge: 22 }, cue: 'Hinge flat back forward from hips' },
        { at: 0.8, pose: { hinge: 22 }, cue: 'Hold 30s · Deep outer-hip release' },
        { at: 1.0, pose: { hinge: 0 }, cue: 'Sit back up tall' }
      ]);
      drawStudioFloor(ctx, 166);
      drawChairSide(ctx, 138, 124);

      const hipX = 140, hipY = 114;
      const sh = limbEnd(hipX, hipY, 42, 180 - pose.hinge);
      // Planted supporting leg
      drawSideLeg(ctx, hipX, hipY, 178, 118, 180, 160, 0, 1, 0.94, false);
      drawSideTorso(ctx, hipX, hipY, sh[0], sh[1], 0, 0.94, 1);
      drawMaleHeadSide(ctx, sh[0], sh[1] - 3, sh[0] + 6, sh[1] - 18, pose.hinge * 0.5, 1, 0.96);

      // Crossed Figure-4 leg resting ankle on opposite knee
      drawSideLeg(ctx, hipX, hipY, 162, 102, 175, 114, -20, 1, 0.94, true);
      drawJointFocusGlow(ctx, hipX + 2, hipY + 2, t, 14);
      drawSideArm(ctx, sh[0], sh[1] + 4, sh[0] + 10, sh[1] + 24, 166, 108, 0.92, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // 15. Wall-Supported Standing Hip CARs
    'hp-standing-cars': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.8, [
        { at: 0.0, pose: { thigh: 4, shin: 2 }, cue: 'Hold wall lightly · Stand tall' },
        { at: 0.28, pose: { thigh: 78, shin: 12 }, cue: '1. Lift knee up to hip height' },
        { at: 0.56, pose: { thigh: 45, shin: -18 }, cue: '2. Open knee out & sweep back' },
        { at: 0.82, pose: { thigh: -28, shin: -52 }, cue: '3. Extend hip behind · Core tight' },
        { at: 1.0, pose: { thigh: 4, shin: 2 }, cue: '4. Return knee-to-knee' }
      ]);
      drawStudioFloor(ctx, 166);
      drawWallSide(ctx, 212);

      const hipX = 152, hipY = 100, shX = 152, shY = 58;
      // Standing support leg
      drawSideLeg(ctx, hipX - 2, hipY, 152, 132, 150, 160, 0, 1, 0.95, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.95, 1);
      drawMaleHeadSide(ctx, shX, shY - 4, shX + 3, shY - 19, 0, 1, 0.96);
      // Hand resting lightly on wall
      drawSideArm(ctx, shX, shY + 3, 182, 72, 210, 68, 0.92, false);

      // Active working leg
      const kn = limbEnd(hipX, hipY, 30, pose.thigh);
      const ak = limbEnd(kn[0], kn[1], 28, pose.shin);
      drawSideLeg(ctx, hipX, hipY, kn[0], kn[1], ak[0], ak[1], 0, 1, 0.96, true);
      drawJointFocusGlow(ctx, hipX, hipY, t, 14);
      drawPhaseCueBadge(ctx, cue);
    },

    // 16. Seated Terminal Knee Extension & VMO Hold (Chair-Seated Male)
    'kn-terminal-ext': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.6, [
        { at: 0.0, pose: { shinDeg: 4, footDeg: 0 }, cue: 'Sit tall · Feet hip-width apart' },
        { at: 0.32, pose: { shinDeg: 86, footDeg: -16 }, cue: 'Extend knee straight · Pull toes up' },
        { at: 0.72, pose: { shinDeg: 86, footDeg: -16 }, cue: 'Squeeze quad above knee (4s)' },
        { at: 1.0, pose: { shinDeg: 4, footDeg: 0 }, cue: 'Lower over 3 controlled seconds' }
      ]);
      drawStudioFloor(ctx, 166);
      drawChairSide(ctx, 128, 124);

      const hipX = 130, hipY = 114, shX = 128, shY = 72;
      drawSideLeg(ctx, hipX, hipY, 166, 117, 168, 160, 0, 1, 0.94, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.94, 1);
      drawMaleHeadSide(ctx, shX, shY - 4, shX + 4, shY - 19, 0, 1, 0.96);

      const kneeX = 168, kneeY = 116;
      const ak = limbEnd(kneeX, kneeY, 32, pose.shinDeg);
      drawSideLeg(ctx, hipX, hipY, kneeX, kneeY, ak[0], ak[1], pose.footDeg - pose.shinDeg * 0.85, 1, 0.96, true);
      drawJointFocusGlow(ctx, kneeX, kneeY, t, 13);
      drawSideArm(ctx, shX, shY + 4, 126, 98, 144, 112, 0.92, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // 17. Active Supine Hamstring & Sciatic Glide (Supine Male on Mat)
    'kn-hamstring-glide': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.4, [
        { at: 0.0, pose: { shinDeg: 100 }, cue: 'Hold behind vertical thigh at 90°' },
        { at: 0.4, pose: { shinDeg: 174 }, cue: 'Extend heel smoothly toward ceiling' },
        { at: 0.72, pose: { shinDeg: 174 }, cue: 'Pause 2s · Back stays flat on mat' },
        { at: 1.0, pose: { shinDeg: 100 }, cue: 'Bend knee smoothly down' }
      ]);
      drawStudioFloor(ctx, 154);
      const hipX = 152, hipY = 142, shX = 104, shY = 142;
      // Resting bottom leg on mat
      drawSideLeg(ctx, hipX, hipY, 192, 144, 226, 147, -75, 1, 0.92, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.92, -1);
      drawMaleHeadSide(ctx, shX - 4, shY, 82, 139, -86, 1, 0.94);

      const kneeX = 150, kneeY = 104;
      const ak = limbEnd(kneeX, kneeY, 32, pose.shinDeg);
      drawSideLeg(ctx, hipX, hipY, kneeX, kneeY, ak[0], ak[1], 180 - pose.shinDeg, 1, 0.94, true);
      drawJointFocusGlow(ctx, kneeX, kneeY, t, 13);
      // Hands clasping behind thigh
      drawSideArm(ctx, shX + 4, shY - 2, 126, 132, 148, 114, 0.92, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // 18. Countertop-Supported Deep Squat Pry
    'kn-supported-squat': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.8, [
        { at: 0.0, pose: { drop: 0, kneeFwd: 2 }, cue: 'Hold sturdy counter · Heels flat' },
        { at: 0.4, pose: { drop: 32, kneeFwd: -18 }, cue: 'Sit hips smoothly down & back' },
        { at: 0.75, pose: { drop: 32, kneeFwd: -18 }, cue: 'Unloaded gentle hold · Tall chest' },
        { at: 1.0, pose: { drop: 0, kneeFwd: 2 }, cue: 'Drive through heels to stand' }
      ]);
      drawStudioFloor(ctx, 166);
      drawCounterSide(ctx, 110, 98);

      const hipX = 178 + pose.drop * 0.35;
      const hipY = 100 + pose.drop;
      const shX = hipX - 6;
      const shY = 58 + pose.drop * 0.88;
      const kneeX = 166 + pose.kneeFwd * 0.4;
      const kneeY = 132 + pose.drop * 0.15;

      drawSideLeg(ctx, hipX - 2, hipY, kneeX - 2, kneeY, 166, 160, 0, -1, 0.94, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.94, -1);
      drawMaleHeadSide(ctx, shX, shY - 4, shX - 3, shY - 19, 0, -1, 0.96);
      drawSideLeg(ctx, hipX, hipY, kneeX, kneeY, 168, 160, 0, -1, 0.96, true);

      drawJointFocusGlow(ctx, kneeX, kneeY, t, 12);
      drawJointFocusGlow(ctx, hipX, hipY, t, 12);
      // Both arms holding countertop
      drawSideArm(ctx, shX, shY + 3, 146, shY + 14, 116, 97, 0.94, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // 19. Knee-to-Wall Ankle Dorsiflexion Mobilization
    'ak-knee-wall': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.2, [
        { at: 0.0, pose: { glide: 0 }, cue: 'Toes ~1 fist from wall · Heel flat' },
        { at: 0.42, pose: { glide: 20 }, cue: 'Glide knee forward to kiss wall' },
        { at: 0.72, pose: { glide: 20 }, cue: 'Pause 2s · Keep heel glued down!' },
        { at: 1.0, pose: { glide: 0 }, cue: 'Glide smoothly back' }
      ]);
      drawStudioFloor(ctx, 166);
      drawWallSide(ctx, 214);

      const hipX = 152 + pose.glide * 0.65, hipY = 102;
      const shX = hipX + 2, shY = 60;
      const frontAnkleX = 186, frontAnkleY = 160;
      const frontKneeX = 189 + pose.glide, frontKneeY = 131;

      // Back split-stance leg
      drawSideLeg(ctx, hipX - 3, hipY, 134 + pose.glide * 0.3, 134, 114, 160, 0, 1, 0.94, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.94, 1);
      drawMaleHeadSide(ctx, shX, shY - 4, shX + 3, shY - 19, 4, 1, 0.96);

      // Front working ankle & knee gliding to wall
      drawSideLeg(ctx, hipX, hipY, frontKneeX, frontKneeY, frontAnkleX, frontAnkleY, 0, 1, 0.96, true);
      drawJointFocusGlow(ctx, frontAnkleX, frontAnkleY - 2, t, 14);
      drawSideArm(ctx, shX, shY + 3, 184, 78, 212, 74, 0.92, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // 20. Ankle Circles, Calf Pumps & Toe Yoga (Zoomed Seated Lower Leg & Foot)
    'ak-circles-toe-yoga': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 4.0, [
        { at: 0.0, pose: { fDeg: -26, sw: 0 }, cue: '1. Pull toes up toward shin' },
        { at: 0.25, pose: { fDeg: 0, sw: 6 }, cue: '2. Sweep big toe wide outward' },
        { at: 0.5, pose: { fDeg: 32, sw: 0 }, cue: '3. Point foot · Calf pump' },
        { at: 0.75, pose: { fDeg: 0, sw: -6 }, cue: '4. Sweep inward · Full circle' },
        { at: 1.0, pose: { fDeg: -26, sw: 0 }, cue: 'Smooth 360° ankle rotation' }
      ]);
      drawStudioFloor(ctx, 166);
      drawChairSide(ctx, 114, 122);
      const hipX = 116, hipY = 112, shX = 114, shY = 68;
      drawSideLeg(ctx, hipX, hipY, 152, 116, 154, 160, 0, 1, 0.95, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.95, 1);
      drawMaleHeadSide(ctx, shX, shY - 4, shX + 4, shY - 19, 8, 1, 0.96);

      // Lifted leg drawing smooth ankle circles
      const akX = 186, akY = 136 + pose.sw * 0.4;
      drawSideLeg(ctx, hipX, hipY, 156, 112, akX, akY, pose.fDeg, 1, 1.02, true);
      drawJointFocusGlow(ctx, akX, akY, t, 15);

      ctx.beginPath();
      ctx.arc(akX + 12, akY + 2, 18, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(200, 90, 50, 0.35)';
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      drawSideArm(ctx, shX, shY + 4, 120, 96, 140, 108, 0.94, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // 21. Single-Leg Balance & 3-Point Clock Tap
    'ak-clock-reach': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 5.2, [
        { at: 0.0, pose: { lThigh: 6, lShin: 4 }, cue: 'Root standing foot · Soft knee' },
        { at: 0.25, pose: { lThigh: 24, lShin: 22 }, cue: 'Light tap forward (12 o’clock)' },
        { at: 0.5, pose: { lThigh: 38, lShin: 38 }, cue: 'Light tap out to side (3 o’clock)' },
        { at: 0.78, pose: { lThigh: -14, lShin: -22 }, cue: 'Reach lightly behind (6 o’clock)' },
        { at: 1.0, pose: { lThigh: 6, lShin: 4 }, cue: 'Return steady to center' }
      ]);
      const j = renderFullFrontMale(ctx, {
        rThighDeg: -2,
        rShinDeg: 0,
        lThighDeg: pose.lThigh,
        lShinDeg: pose.lShin,
        rUpperArmDeg: -32,
        rForearmDeg: -24,
        lUpperArmDeg: 32,
        lForearmDeg: 24
      });
      drawJointFocusGlow(ctx, 151, 160, t, 13);
      drawPhaseCueBadge(ctx, cue);
    },

    // ---- WARM-UPS ----
    'wu-neck-scapula': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 3.2, [
        { at: 0.0, pose: { drop: 2, tilt: -5 }, cue: 'Inhale: Roll shoulders forward & up' },
        { at: 0.5, pose: { drop: -7, tilt: 5 }, cue: 'Exhale: Roll back & melt down' },
        { at: 1.0, pose: { drop: 2, tilt: -5 }, cue: 'Smooth gentle joint warm-up' }
      ]);
      drawJointFocusGlow(ctx, 126, 108, t, 14);
      drawJointFocusGlow(ctx, 194, 108, t, 14);
      renderFrontPortraitMale(ctx, { shDrop: pose.drop, tiltDeg: pose.tilt });
      drawPhaseCueBadge(ctx, cue);
    },

    'wu-thoracic-wave': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 3.4, [
        { at: 0.0, pose: { yaw: -0.85, rA: 42, lA: -55 }, cue: 'Sway ribcage & swing arms right' },
        { at: 0.5, pose: { yaw: 0.85, rA: 55, lA: -42 }, cue: 'Sway ribcage & swing arms left' },
        { at: 1.0, pose: { yaw: -0.85, rA: 42, lA: -55 }, cue: 'Rhythmic warm-up · Easy breath' }
      ]);
      renderFullFrontMale(ctx, {
        torsoYaw: pose.yaw,
        headYaw: pose.yaw * 0.7,
        rThighDeg: -9,
        lThighDeg: 9,
        rUpperArmDeg: pose.rA,
        rForearmDeg: pose.rA + 25,
        lUpperArmDeg: pose.lA,
        lForearmDeg: pose.lA - 25
      });
      drawJointFocusGlow(ctx, 160, 82, t, 15);
      drawPhaseCueBadge(ctx, cue);
    },

    'wu-hip-march': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 2.8, [
        { at: 0.0, pose: { th1: 72, sh1: 4, th2: -4, sh2: -2, arm: -42 }, cue: 'March right knee tall · Upright chest' },
        { at: 0.5, pose: { th1: -4, sh1: -2, th2: 72, sh2: 4, arm: 45 }, cue: 'Switch smoothly · March left knee' },
        { at: 1.0, pose: { th1: 72, sh1: 4, th2: -4, sh2: -2, arm: -42 }, cue: 'Steady hip synovial warm-up' }
      ]);
      drawStudioFloor(ctx, 166);
      const hipX = 156, hipY = 100, shX = 156, shY = 58;
      const kFar = limbEnd(hipX, hipY, 30, pose.th2);
      const aFar = limbEnd(kFar[0], kFar[1], 29, pose.sh2);
      drawSideLeg(ctx, hipX, hipY, kFar[0], kFar[1], aFar[0], aFar[1], 0, 1, 0.95, false);

      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.95, 1);
      drawMaleHeadSide(ctx, shX, shY - 4, shX + 3, shY - 19, 0, 1, 0.96);

      const kNear = limbEnd(hipX, hipY, 30, pose.th1);
      const aNear = limbEnd(kNear[0], kNear[1], 29, pose.sh1);
      drawSideLeg(ctx, hipX, hipY, kNear[0], kNear[1], aNear[0], aNear[1], 0, 1, 0.96, true);
      drawJointFocusGlow(ctx, hipX, hipY, t, 13);

      const el = limbEnd(shX, shY + 3, 22, pose.arm);
      const wr = limbEnd(el[0], el[1], 20, pose.arm + 35);
      drawSideArm(ctx, shX, shY + 3, el[0], el[1], wr[0], wr[1], 0.94, true);
      drawPhaseCueBadge(ctx, cue);
    },

    'wu-ankle-calf-pump': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 3.2, [
        { at: 0.0, pose: { liftY: -10, fDeg: 22 }, cue: 'Rise onto balls of feet · Calf pump' },
        { at: 0.5, pose: { liftY: 0, fDeg: -15 }, cue: 'Rock onto heels · Lift toes slightly' },
        { at: 1.0, pose: { liftY: -10, fDeg: 22 }, cue: 'Flush warm circulation through calves' }
      ]);
      drawStudioFloor(ctx, 166);
      drawWallSide(ctx, 208);
      const hipX = 152, hipY = 100 + pose.liftY, shX = 152, shY = 58 + pose.liftY;
      drawSideLeg(ctx, hipX - 2, hipY, 152, 131 + pose.liftY, 152, 159 + pose.liftY * 0.5, pose.fDeg, 1, 0.95, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, 0, 0.95, 1);
      drawMaleHeadSide(ctx, shX, shY - 4, shX + 3, shY - 19, 0, 1, 0.96);
      drawSideLeg(ctx, hipX, hipY, 154, 131 + pose.liftY, 154, 159 + pose.liftY * 0.5, pose.fDeg, 1, 0.96, true);
      drawJointFocusGlow(ctx, 154, 154, t, 14);
      drawSideArm(ctx, shX, shY + 3, 180, 74, 206, 70, 0.92, true);
      drawPhaseCueBadge(ctx, cue);
    },

    // ---- TEAR-DOWNS ----
    'td-neck-shoulder-melt': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 6.0, [
        { at: 0.0, pose: { drop: 4, halo: 34 }, cue: 'Exhale 6s: Let collarbones melt down' },
        { at: 0.42, pose: { drop: -2, halo: 54 }, cue: 'Inhale 4s quietly into lower ribs' },
        { at: 1.0, pose: { drop: 4, halo: 34 }, cue: 'Exhale 6s: Release all neck tension' }
      ]);
      ctx.beginPath();
      ctx.arc(160, 118, pose.halo, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(31, 77, 61, 0.11)';
      ctx.fill();
      renderFrontPortraitMale(ctx, { shDrop: pose.drop });
      drawPhaseCueBadge(ctx, cue);
    },

    'td-counter-decompression': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 5.2, [
        { at: 0.0, pose: { pullBack: 0 }, cue: 'Hands on counter · Walk feet back' },
        { at: 0.5, pose: { pullBack: 10 }, cue: 'Draw hips gently back · Long spine' },
        { at: 1.0, pose: { pullBack: 0 }, cue: 'Slow breaths into back of ribcage' }
      ]);
      drawStudioFloor(ctx, 166);
      drawCounterSide(ctx, 98, 96);
      const hipX = 186 + pose.pullBack, hipY = 100;
      const shX = 142 + pose.pullBack * 0.4, shY = 96;

      drawSideLeg(ctx, hipX - 2, hipY, 182 + pose.pullBack * 0.6, 132, 184, 160, 0, -1, 0.94, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, -2, 0.94, -1);
      drawMaleHeadSide(ctx, shX - 3, shY, shX - 17, shY + 2, -78, -1, 0.94);
      drawSideLeg(ctx, hipX, hipY, 184 + pose.pullBack * 0.6, 132, 186, 160, 0, -1, 0.96, true);
      drawJointFocusGlow(ctx, 164, 98, t, 15);
      drawSideArm(ctx, shX, shY, 122, 96, 102, 95, 0.94, true);
      drawPhaseCueBadge(ctx, cue);
    },

    'td-supine-knees-breath': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 5.2, [
        { at: 0.0, pose: { hug: 0 }, cue: 'Supine on mat · Hold behind thighs' },
        { at: 0.5, pose: { hug: 12 }, cue: 'Exhale: Hug knees gently toward chest' },
        { at: 1.0, pose: { hug: 0 }, cue: 'Soften lower back & pelvis completely' }
      ]);
      drawStudioFloor(ctx, 154);
      const hipX = 158, hipY = 142, shX = 106, shY = 142;
      drawSideTorso(ctx, hipX, hipY, shX, shY, -3, 0.93, -1);
      drawMaleHeadSide(ctx, shX - 4, shY, 84, 139, -86, 1, 0.94);

      const knX = 138 - pose.hug, knY = 110;
      drawSideLeg(ctx, hipX, hipY, knX, knY, knX + 34, 118, -70, 1, 0.94, true);
      drawJointFocusGlow(ctx, 144, 142, t, 14);
      drawSideArm(ctx, shX + 4, shY - 2, 124, 128, knX + 6, 114, 0.92, true);
      drawPhaseCueBadge(ctx, cue);
    },

    'td-ankle-diaphragm-reset': (ctx, t) => {
      const { pose, cue } = sampleTimeline(t, 5.0, [
        { at: 0.0, pose: { belly: 0, footW: -12 }, cue: 'Shake out calves & feet · Relax legs' },
        { at: 0.5, pose: { belly: 4, footW: 14 }, cue: 'Inhale calm · Exhale long & unhurried' },
        { at: 1.0, pose: { belly: 0, footW: -12 }, cue: 'Notice light, fluid joint comfort' }
      ]);
      drawStudioFloor(ctx, 154);
      const hipX = 148, hipY = 143, shX = 100, shY = 142;
      drawSideLeg(ctx, hipX, hipY, 188, 144, 224, 146, -75 - pose.footW, 1, 0.92, false);
      drawSideTorso(ctx, hipX, hipY, shX, shY, -pose.belly, 0.92, -1);
      drawMaleHeadSide(ctx, shX - 4, shY, 78, 139, -86, 1, 0.94);
      drawSideLeg(ctx, hipX, hipY, 188, 145, 226, 147, -75 + pose.footW, 1, 0.94, true);
      drawSideArm(ctx, shX + 4, shY, 122, 146, 142, 140 - pose.belly, 0.92, true);
      drawJointFocusGlow(ctx, 126, 136, t, 14 + pose.belly);
      drawPhaseCueBadge(ctx, cue);
    }
  };

  /* ------------------------------------------------------------------------
     ANIMATION STAGE CONTROLLER (IntersectionObserver + HiDPI Canvas Loop)
     ------------------------------------------------------------------------ */
  const activeStages = new Map(); // canvas -> { exerciseId, visible, width, height }
  let rafHandle = null;

  const visibilityObserver =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              const info = activeStages.get(entry.target);
              if (info) {
                info.visible = entry.isIntersecting;
              }
            });
            ensureLoopRunning();
          },
          { threshold: 0.05 }
        )
      : null;

  function renderSingleCanvasFrame(canvas, info, nowSec) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.round(rect.width) || 280;
    const h = Math.round(rect.height) || 175;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);

    if (info.width !== w || info.height !== h || info.dpr !== dpr) {
      info.width = w;
      info.height = h;
      info.dpr = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Uniformly fit virtual 320x186 studio coordinate space into container
    const virtualW = 320;
    const virtualH = 186;
    const scale = Math.min(w / virtualW, h / virtualH);
    const offsetX = (w - virtualW * scale) * 0.5;
    const offsetY = (h - virtualH * scale) * 0.5;

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const sceneFn = SCENES[info.exerciseId] || SCENES['wu-thoracic-wave'];
    sceneFn(ctx, nowSec);
    ctx.restore();
  }

  function animationTick(tsMs) {
    const nowSec = tsMs / 1000;
    let anyVisible = false;

    activeStages.forEach((info, canvas) => {
      if (!canvas.isConnected) {
        if (visibilityObserver) visibilityObserver.unobserve(canvas);
        activeStages.delete(canvas);
        return;
      }
      if (info.visible) {
        anyVisible = true;
        renderSingleCanvasFrame(canvas, info, nowSec);
      }
    });

    if (anyVisible) {
      rafHandle = requestAnimationFrame(animationTick);
    } else {
      rafHandle = null;
    }
  }

  function ensureLoopRunning() {
    if (!rafHandle) {
      rafHandle = requestAnimationFrame(animationTick);
    }
  }

  // Returns HTML markup containing a data-anim-id canvas placeholder
  function getExerciseAnimationMarkup(exerciseId, label) {
    const safeLabel = String(label || exerciseId).replace(/"/g, '&quot;');
    return `<canvas class="male-trainer-canvas" data-anim-id="${exerciseId}" role="img" aria-label="Realistic male demonstration of ${safeLabel}"></canvas>`;
  }

  // Mounts and activates all [data-anim-id] canvases inside rootEl (or document)
  function hydrateAnimations(rootEl = document) {
    const canvases = rootEl.querySelectorAll('canvas.male-trainer-canvas[data-anim-id]');
    const nowSec = performance.now() / 1000;

    canvases.forEach((canvas) => {
      const exerciseId = canvas.getAttribute('data-anim-id');
      let info = activeStages.get(canvas);
      if (!info) {
        info = { exerciseId, visible: true, width: 0, height: 0, dpr: 1 };
        activeStages.set(canvas, info);
        if (visibilityObserver) visibilityObserver.observe(canvas);
      } else {
        info.exerciseId = exerciseId;
      }
      renderSingleCanvasFrame(canvas, info, nowSec);
    });

    ensureLoopRunning();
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
