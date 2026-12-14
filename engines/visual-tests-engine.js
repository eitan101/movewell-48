/* ==========================================================================
   MoveWell 48+ — Engine 4: Visual & Objective Mobility Tests Engine
   Replaces subjective text scales ("very stiff", "stiff", etc.) with 3D
   visual posture cards + objective physical anatomical landmarks
   (bent knees vs. straight knees, fingertips vs. knuckles vs. full palms,
   parallel squat crease, hand-length gap, closed-fist wall distance).
   ========================================================================== */

(function () {
  'use strict';

  const OBJECTIVE_MOBILITY_TESTS = [
    {
      id: 'forward-fold',
      title: 'Standing Forward Fold Reach',
      region: 'Hamstrings · Calves · Lower Back',
      protocol:
        'Stand barefoot with feet hip-width apart. Hinge forward smoothly and select the card matching your exact physical reach.',
      milestones: [
        {
          level: 1,
          badge: 'Knees / Mid-Shins',
          kneeTag: 'Straight Knees',
          landmark: 'Hands stop at knees or mid-shins',
          detail: 'Knees straight (180°) · Fingertips remain 20–35 cm above floor',
          overlayKind: 'fold-shin'
        },
        {
          level: 2,
          badge: 'Floor · Bent Knees',
          kneeTag: 'Bent Knees (~45°)',
          landmark: 'Touch floor with bent knees',
          detail: 'Fingertips reach floor when bending knees ~45–55°',
          overlayKind: 'fold-bent'
        },
        {
          level: 3,
          badge: 'Fingertips · Straight',
          kneeTag: 'Straight Knees',
          landmark: 'Touch toes / floor without bending knees',
          detail: 'Fingertips touch floor or toes with legs kept straight',
          overlayKind: 'fold-tips'
        },
        {
          level: 4,
          badge: 'Knuckles · Straight',
          kneeTag: 'Straight Knees',
          landmark: 'Knuckles / closed fists rest on floor',
          detail: 'Knuckles contact floor cleanly without bending knees',
          overlayKind: 'fold-knuckles'
        },
        {
          level: 5,
          badge: 'Full Palms · Straight',
          kneeTag: 'Straight Knees',
          landmark: 'Full palms flat on floor without bending knees',
          detail: 'Both palms press flat onto floor with knees straight',
          overlayKind: 'fold-palms'
        }
      ]
    },
    {
      id: 'squat-depth',
      title: 'Heels-Flat Squat Depth',
      region: 'Hips · Knees · Ankles',
      protocol:
        'Stand feet shoulder-width apart. Lower slowly and stop the moment your heels begin to peel off the floor.',
      milestones: [
        {
          level: 1,
          badge: 'Quarter (~45°)',
          kneeTag: 'Heels Flat',
          landmark: 'Quarter squat (~45° knee bend)',
          detail: 'Hips stay well above chair height before heels want to lift',
          overlayKind: 'squat-1'
        },
        {
          level: 2,
          badge: 'Above Parallel',
          kneeTag: 'Heels Flat',
          landmark: 'Half squat above chair height (~70°)',
          detail: 'Thighs angled ~20° above horizontal with heels planted',
          overlayKind: 'squat-2'
        },
        {
          level: 3,
          badge: 'Parallel (90°)',
          kneeTag: 'Heels Flat',
          landmark: 'Thighs parallel to floor (chair height)',
          detail: 'Femur reaches horizontal 90° line with heels flat on mat',
          overlayKind: 'squat-3'
        },
        {
          level: 4,
          badge: 'Below Parallel',
          kneeTag: 'Heels Flat',
          landmark: 'Hip crease drops below knee height',
          detail: 'Hips sink below knees using forward arm counterbalance',
          overlayKind: 'squat-4'
        },
        {
          level: 5,
          badge: 'Deep Resting Squat',
          kneeTag: 'Heels Flat',
          landmark: 'Hips near ankles · Chest tall & heels flat',
          detail: 'Full resting squat depth with upright torso and grounded heels',
          overlayKind: 'squat-5'
        }
      ]
    },
    {
      id: 'shoulder-reach',
      title: 'Behind-Back Hand Reach',
      region: 'Shoulders · Rotator Cuff · Thoracic',
      protocol:
        'Reach one hand down over your shoulder and the other hand up your mid-back. Measure the distance using your own hand.',
      milestones: [
        {
          level: 1,
          badge: '> 2 Hand-Lengths',
          kneeTag: '> 20 cm Gap',
          landmark: 'Hands more than 2 hand-lengths apart',
          detail: 'Top hand at neck base, bottom hand near lower back (>20 cm)',
          overlayKind: 'reach-1'
        },
        {
          level: 2,
          badge: '1 Hand-Length',
          kneeTag: '12–18 cm Gap',
          landmark: 'Hands 1 hand-length apart',
          detail: 'About one palm/hand length separating middle fingertips',
          overlayKind: 'reach-2'
        },
        {
          level: 3,
          badge: '2–3 Finger Widths',
          kneeTag: '2–5 cm Gap',
          landmark: 'Fingertips within 2–5 cm of touching',
          detail: 'Two to three finger-widths separating fingertips',
          overlayKind: 'reach-3'
        },
        {
          level: 4,
          badge: 'Fingertips Touch',
          kneeTag: '0 cm Gap',
          landmark: 'Middle fingertips touch cleanly',
          detail: 'Fingertips meet behind mid-back without arching lower spine',
          overlayKind: 'reach-4'
        },
        {
          level: 5,
          badge: 'Fingers Overlap',
          kneeTag: '+3 cm Overlap',
          landmark: 'Fingers overlap & hook together',
          detail: 'Fingers clasp comfortably past the first knuckle',
          overlayKind: 'reach-5'
        }
      ]
    },
    {
      id: 'ankle-wall',
      title: 'Knee-to-Wall Foot Distance',
      region: 'Ankles · Soleus · Achilles',
      protocol:
        'Kneel facing a wall. Find the farthest toe-to-wall distance where your front knee touches the wall with your front heel flat.',
      milestones: [
        {
          level: 1,
          badge: 'Toes at Wall',
          kneeTag: '0–1 cm',
          landmark: 'Big toe touching wall (0 cm)',
          detail: 'Front knee touches wall only when big toe is right at baseboard',
          overlayKind: 'wall-1'
        },
        {
          level: 2,
          badge: '2 Finger-Widths',
          kneeTag: '3–4 cm',
          landmark: 'Toes 2 finger-widths from wall',
          detail: 'Knee touches wall cleanly with 2 fingers placed behind wall',
          overlayKind: 'wall-2'
        },
        {
          level: 3,
          badge: '4 Finger-Widths',
          kneeTag: '~7 cm',
          landmark: 'Toes 4 finger-widths (flat palm width) from wall',
          detail: 'Knee contacts wall at 4-finger distance without heel lift',
          overlayKind: 'wall-3'
        },
        {
          level: 4,
          badge: '1 Closed Fist',
          kneeTag: '~10 cm',
          landmark: '1 closed fist between big toe & wall',
          detail: 'Knee touches wall at full fist width (~10 cm) with heel flat',
          overlayKind: 'wall-4'
        },
        {
          level: 5,
          badge: 'Fist + Thumb',
          kneeTag: '13+ cm',
          landmark: 'Closed fist + extended thumb from wall',
          detail: 'Full thumbs-up fist width (13+ cm) with grounded heel',
          overlayKind: 'wall-5'
        }
      ]
    }
  ];

  // Draws crisp anatomical measurement markers on top of the 3D rendered pose card
  function drawObjectiveOverlay(canvas, testId, milestone) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const s = w / 200;

    ctx.save();

    if (testId === 'forward-fold') {
      // Floor contact reference line
      const floorY = h * 0.855;
      ctx.strokeStyle = milestone.level >= 2 ? '#16a34a' : '#94a3b8';
      ctx.lineWidth = 2 * s;
      ctx.setLineDash([5 * s, 4 * s]);
      ctx.beginPath();
      ctx.moveTo(w * 0.16, floorY);
      ctx.lineTo(w * 0.84, floorY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Highlight bent-knee angle arc vs straight knee line + floor touch dot
      if (milestone.level === 2) {
        // Bent knee indicator badge
        ctx.fillStyle = 'rgba(245, 158, 11, 0.92)';
        ctx.beginPath();
        ctx.arc(w * 0.46, h * 0.56, 5.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      if (milestone.level >= 2) {
        // Green floor-contact marker right where hands/knuckles/palms meet mat
        const cx = milestone.level === 5 ? w * 0.39 : w * 0.35;
        ctx.fillStyle = 'rgba(22, 163, 74, 0.22)';
        ctx.beginPath();
        ctx.arc(cx, floorY - 2 * s, 11 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 2.2 * s;
        ctx.beginPath();
        ctx.arc(cx, floorY - 2 * s, 5.5 * s, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (testId === 'squat-depth') {
      // 90-degree chair/parallel reference line
      const parallelY = h * 0.63;
      ctx.strokeStyle = milestone.level >= 3 ? '#0284c7' : '#cbd5e1';
      ctx.lineWidth = 1.8 * s;
      ctx.setLineDash([4 * s, 4 * s]);
      ctx.beginPath();
      ctx.moveTo(w * 0.16, parallelY);
      ctx.lineTo(w * 0.84, parallelY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#0369a1';
      ctx.font = `600 ${Math.round(9.5 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText('90° Parallel', w * 0.16, parallelY - 4 * s);
    } else if (testId === 'shoulder-reach') {
      // Gap measurement bracket along mid-back
      const gapPx = [38, 24, 12, 2, -6][milestone.level - 1] * s;
      const midY = h * 0.47;
      const rx = w * 0.78;
      ctx.strokeStyle = milestone.level >= 4 ? '#16a34a' : '#ea580c';
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      if (gapPx > 0) {
        ctx.moveTo(rx - 5 * s, midY - gapPx / 2);
        ctx.lineTo(rx, midY - gapPx / 2);
        ctx.lineTo(rx, midY + gapPx / 2);
        ctx.lineTo(rx - 5 * s, midY + gapPx / 2);
      } else {
        ctx.arc(rx - 2 * s, midY, 6 * s, 0, Math.PI * 2);
      }
      ctx.stroke();
    } else if (testId === 'ankle-wall') {
      // Toe-to-wall floor ruler arrow (wall is at fixed x ≈ 0.35*w, foot steps back to right!)
      const floorY = h * 0.86;
      const span = [4, 10, 17, 24, 31][milestone.level - 1] * s;
      const wallX = 0.35 * w;
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      ctx.moveTo(wallX, floorY);
      ctx.lineTo(wallX + span, floorY);
      ctx.moveTo(wallX, floorY - 4 * s);
      ctx.lineTo(wallX, floorY + 4 * s);
      ctx.moveTo(wallX + span, floorY - 4 * s);
      ctx.lineTo(wallX + span, floorY + 4 * s);
      ctx.stroke();
    }

    ctx.restore();
  }

  class VisualMobilityTestsEngine {
    constructor(options = {}) {
      this.tests = OBJECTIVE_MOBILITY_TESTS;
      this.trainerEngine = options.trainerEngine || null;
      this.selections = {
        'forward-fold': 2,
        'squat-depth': 3,
        'shoulder-reach': 2,
        'ankle-wall': 3
      };
      this.currentTestId = options.initialTest || 'forward-fold';
      this.onSelectionChange = options.onSelectionChange || null;
    }

    getTest(testId) {
      return this.tests.find((t) => t.id === testId) || this.tests[0];
    }

    renderInto(containerEl, testId = this.currentTestId) {
      this.currentTestId = testId;
      const test = this.getTest(testId);
      const selectedLevel = this.selections[test.id] || 2;

      containerEl.innerHTML = `
        <div class="vtest-header">
          <div>
            <span class="vtest-region">${test.region}</span>
            <h3 class="vtest-title">${test.title}</h3>
          </div>
          <span class="vtest-score-pill">Milestone <strong>${selectedLevel}</strong> / 5</span>
        </div>
        <p class="vtest-protocol">${test.protocol}</p>
        <div class="vtest-grid">
          ${test.milestones
            .map(
              (m) => `
            <button type="button" class="vtest-card ${
              m.level === selectedLevel ? 'is-selected' : ''
            }" data-level="${m.level}">
              <div class="vtest-canvas-wrap">
                <span class="vtest-step-num">${m.level}</span>
                <span class="vtest-knee-chip">${m.kneeTag}</span>
                <img class="vtest-pose-canvas" src="./images/tests/${test.id}-${m.level}.jpg?v=2" alt="${m.landmark}" loading="eager" />
              </div>
              <div class="vtest-card-body">
                <div class="vtest-badge">${m.badge}</div>
                <div class="vtest-landmark">${m.landmark}</div>
                <div class="vtest-detail">${m.detail}</div>
              </div>
            </button>
          `
            )
            .join('')}
        </div>
      `;

      // Bind card selection clicks
      containerEl.querySelectorAll('.vtest-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          const lv = Number(btn.dataset.level);
          this.selections[test.id] = lv;
          containerEl.querySelectorAll('.vtest-card').forEach((b) => {
            b.classList.toggle('is-selected', Number(b.dataset.level) === lv);
          });
          const pill = containerEl.querySelector('.vtest-score-pill strong');
          if (pill) pill.textContent = String(lv);
          if (this.onSelectionChange) {
            const m = test.milestones.find((x) => x.level === lv);
            this.onSelectionChange({ test, level: lv, milestone: m });
          }
        });
      });
    }
  }

  VisualMobilityTestsEngine.drawObjectiveOverlay = drawObjectiveOverlay;
  window.VisualMobilityTestsEngine = VisualMobilityTestsEngine;
})();
