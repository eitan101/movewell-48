/* ==========================================================================
   MoveWell 48+ — Clinical Exercise Library, Guided Flows & Mobility Tests
   Tailored for joint capsule hydration, thoracic mobility & longevity at 48+
   ========================================================================== */

window.MOVEWELL_DATA = {
  regions: [
    { id: 'all', label: 'All Body Parts', shortLabel: 'All' },
    { id: 'neck', label: 'Neck & Cervical', shortLabel: 'Neck' },
    { id: 'shoulders', label: 'Shoulders & Scapula', shortLabel: 'Shoulders' },
    { id: 'spine', label: 'Spine & Ribcage', shortLabel: 'Spine' },
    { id: 'hips', label: 'Hips & Pelvis', shortLabel: 'Hips' },
    { id: 'knees', label: 'Knees & Thighs', shortLabel: 'Knees' },
    { id: 'ankles', label: 'Ankles, Feet & Balance', shortLabel: 'Ankles' }
  ],

  regionIcons: {
    neck: `<svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="11" r="5.5" stroke="currentColor" stroke-width="2.2"/>
      <path d="M18 16.5V24M10 28C11.5 24.5 14.5 23 18 23C21.5 23 24.5 24.5 26 28" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M9 11H11.5M24.5 11H27" stroke="#C85A32" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    shoulders: `<svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="11" r="4" stroke="currentColor" stroke-width="2"/>
      <path d="M11 26V18.5C11 17 13 16 18 16C23 16 25 17 25 18.5V26" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M9 18C6.5 13.5 9.5 7 15 6M27 18C29.5 13.5 26.5 7 21 6" stroke="#C85A32" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 2"/>
    </svg>`,
    spine: `<svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M18 6C15.5 11 20.5 16 18 21C16 25 18 28.5 18 30" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M13 11H23M12 16H24M13 21H23M14 26H22" stroke="#C85A32" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    hips: `<svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M11 13C11 10.5 14 9 18 9C22 9 25 10.5 25 13C25 16.5 22 19 18 19C14 19 11 16.5 11 13Z" stroke="currentColor" stroke-width="2.1"/>
      <path d="M13.5 18.5L10.5 29M22.5 18.5L25.5 29" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="13.5" cy="18.5" r="2.3" fill="#C85A32"/>
      <circle cx="22.5" cy="18.5" r="2.3" fill="#C85A32"/>
    </svg>`,
    knees: `<svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M15 7L19 18L14 29" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="19" cy="18" r="3" fill="#C85A32"/>
      <path d="M24 13C26.5 15.8 26.5 20.2 24 23" stroke="#C85A32" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    ankles: `<svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M15 7V23L25 26.5C26.5 27 27 28.5 25.5 29H12.5C11.5 29 11 28 11.5 26.5L15 23" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="15" cy="22.5" r="2.5" fill="#C85A32"/>
      <path d="M20 15C23 16 25 18.5 25.5 21.5" stroke="#C85A32" stroke-width="2" stroke-linecap="round"/>
    </svg>`
  },

  flows: [
    {
      id: 'flow-morning',
      name: '8-Min Morning Joint Wake-Up',
      durationLabel: '8 min · 5 moves',
      tag: 'Full-Body Synovial Flow',
      description: 'Hydrates stiff spinal discs, opens hips and chest, and prepares ankles for pain-free first steps.',
      exerciseIds: ['sp-cat-cow', 'sp-open-book', 'hp-flexor-tilt', 'sh-wall-slides', 'ak-knee-wall']
    },
    {
      id: 'flow-desk',
      name: '7-Min Desk & Driving Reset',
      durationLabel: '7 min · 4 moves',
      tag: 'Upper Posture & Hips',
      description: 'Reverses forward-head posture, rounded shoulders, and locked hip flexors after screen or driving hours.',
      exerciseIds: ['nk-chin-tuck', 'sh-sternum-opener', 'sp-seated-rotation', 'hp-figure-four']
    },
    {
      id: 'flow-lower',
      name: '10-Min Lower-Body Longevity',
      durationLabel: '10 min · 5 moves',
      tag: 'Hips, Knees & Balance',
      description: 'Restores hip capsule rotation, knee tracking control, calf circulation, and single-leg stability.',
      exerciseIds: ['hp-90-90', 'kn-supported-squat', 'kn-terminal-ext', 'ak-knee-wall', 'ak-clock-reach']
    }
  ],

  exercises: [
    // ================= NECK & CERVICAL =================
    {
      id: 'nk-chin-tuck',
      name: 'Cervical Chin Tuck & Axial Glide',
      region: 'neck',
      regionLabel: 'Neck',
      sets: 2,
      reps: 10,
      holdSeconds: 5,
      unilateral: false,
      prescriptionText: '2 sets × 10 reps (5s hold)',
      why48: 'Decompresses C5–C7 cervical discs and strengthens deep neck flexors weakened by years of screen and driving posture.',
      steps: [
        'Sit or stand tall with your gaze level and shoulders relaxed down away from your ears.',
        'Gently glide your head straight backward—like sliding on a horizontal rail—creating a mild double chin without tilting your nose up or down.',
        'Hold the gentle elongation at the base of your skull for 5 slow seconds, then release smoothly.'
      ],
      modification: 'Perform lying supine on the floor with a thin folded towel under your head for tactile feedback.',
      safetyCue: 'Keep jaw relaxed at 40% effort; stop short of any tingling down the shoulder or arm.'
    },
    {
      id: 'nk-diagonal-rotation',
      name: 'Controlled Neck Rotation & Mirror Check',
      region: 'neck',
      regionLabel: 'Neck',
      sets: 2,
      reps: 6,
      holdSeconds: 25,
      unilateral: true,
      prescriptionText: '25s per side × 6 slow sweeps',
      why48: 'Maintains the 70°+ cervical rotation required for effortless blind-spot checks while driving without twisting the lower back.',
      steps: [
        'Sit upright, lightly anchoring your opposite hand under the chair seat to keep your collarbone depressed.',
        'Slowly turn your chin over one shoulder until you feel a clean, comfortable end-range stretch.',
        'Take one slow nasal breath at end range, return to center, and sweep smoothly during the timed interval.'
      ],
      modification: 'Place fingertips lightly on your sternum to ensure your torso stays still while only your neck rotates.',
      safetyCue: 'Never force past pinching; smooth motion beats aggressive stretching.'
    },
    {
      id: 'nk-upper-trap-release',
      name: 'Upper Trap & Levator Scapulae Release',
      region: 'neck',
      regionLabel: 'Neck',
      sets: 2,
      reps: 1,
      holdSeconds: 30,
      unilateral: true,
      prescriptionText: '2 sets × 30s hold / side',
      why48: 'Releases chronic protective tension between neck and shoulder blade that triggers tension headaches and stiff mornings.',
      steps: [
        'Sit tall and tuck one hand behind your lower back to gently anchor that shoulder blade downward.',
        'Tilt your opposite ear toward your opposite shoulder, then angle your nose 30° downward toward your armpit.',
        'Breathe slowly into the side of your neck for 30 seconds without pulling hard on your head.'
      ],
      modification: 'Skip placing any hand on the head—let gravity alone create a gentle tension release.',
      safetyCue: 'You should feel warmth and lengthening on the side being stretched, never compression on the closing side.'
    },

    // ================= SHOULDERS & SCAPULA =================
    {
      id: 'sh-wall-slides',
      name: 'Scapular Wall Angels (Wall Slides)',
      region: 'shoulders',
      regionLabel: 'Shoulders',
      sets: 2,
      reps: 10,
      holdSeconds: 35,
      unilateral: false,
      prescriptionText: '2 sets × 10 slow glides',
      why48: 'Re-trains upward scapular rotation and lower trapezius firing, preventing rotator cuff pinching when reaching high shelves.',
      steps: [
        'Stand with your back, head, and ribs gently against a wall, feet 15 cm forward and knees soft.',
        'Bring elbows and backs of wrists toward the wall at 90° goalpost position without flaring your lower ribs.',
        'Slowly slide arms upward into a wide "Y" only as high as ribs stay down and shoulders stay pain-free, then lower with control.'
      ],
      modification: 'Perform lying flat on your back with knees bent ("Floor Angels") so gravity assists your wrists.',
      safetyCue: 'If your wrists don’t touch the wall yet, hover them 2–5 cm away rather than overarching your lower back.'
    },
    {
      id: 'sh-cars',
      name: 'Standing Shoulder CARs (Joint Circles)',
      region: 'shoulders',
      regionLabel: 'Shoulders',
      sets: 2,
      reps: 5,
      holdSeconds: 40,
      unilateral: true,
      prescriptionText: '5 full circles / side',
      why48: 'Circulates synovial fluid across the entire ball-and-socket capsule to prevent adhesive stiffness ("frozen shoulder" risk peaks 45–60).',
      steps: [
        'Stand tall, lightly bracing your core so your torso cannot twist.',
        'Raise one straight arm forward and overhead with thumb pointing back.',
        'At your peak overhead height, slowly rotate your palm outward (thumb turns down/in) as you sweep the arm behind you to your hip, then reverse.'
      ],
      modification: 'Make the circle 20% smaller in radius to bypass any clicking or front-shoulder pinch.',
      safetyCue: 'Move through thick imaginary water—slow, deliberate, zero momentum.'
    },
    {
      id: 'sh-sternum-opener',
      name: 'Doorway & Sternum Pectoral Opener',
      region: 'shoulders',
      regionLabel: 'Shoulders',
      sets: 2,
      reps: 1,
      holdSeconds: 30,
      unilateral: false,
      prescriptionText: '2 sets × 30s hold',
      why48: 'Lengthens shortened pectoralis minor tissue that pulls shoulders forward and restricts deep ribcage expansion.',
      steps: [
        'Stand in an open doorway with forearms resting vertically on the frame, elbows slightly below shoulder height.',
        'Step one foot gently through the doorway while lifting your breastbone (sternum) forward and slightly up.',
        'Draw shoulder blades softly down your back and take 5 slow 4-second exhales.'
      ],
      modification: 'Clasp hands behind your hips (or hold a small towel behind your back) and gently lift your sternum anywhere.',
      safetyCue: 'Keep elbows slightly below 90° if you have any history of anterior shoulder sensitivity.'
    },
    {
      id: 'sh-posterior-capsule',
      name: 'Cross-Body Posterior Capsule Release',
      region: 'shoulders',
      regionLabel: 'Shoulders',
      sets: 2,
      reps: 1,
      holdSeconds: 30,
      unilateral: true,
      prescriptionText: '2 sets × 30s hold / side',
      why48: 'Restores posterior shoulder capsule pliability needed for reaching behind your back (tucking shirts, fastening straps).',
      steps: [
        'Pin your working shoulder blade gently back and down first so the joint stays centered.',
        'Draw that arm straight across your chest below chin level using your opposite forearm above the elbow.',
        'Hold steady for 30 seconds while keeping the stretched shoulder down away from your ear.'
      ],
      modification: 'Lean the back of your shoulder blade lightly against a wall so the scapula stays anchored.',
      safetyCue: 'Feel the stretch at the back of the shoulder, never a sharp pinch in the front.'
    },

    // ================= SPINE & RIBCAGE =================
    {
      id: 'sp-open-book',
      name: 'Side-Lying Open Book Thoracic Rotation',
      region: 'spine',
      regionLabel: 'Spine',
      sets: 2,
      reps: 8,
      holdSeconds: 40,
      unilateral: true,
      prescriptionText: '8 slow opens / side',
      why48: 'Unlocks mid-back rotation (>45°) while locking the pelvis, protecting aging lumbar discs from compensatory rotational shear.',
      steps: [
        'Lie on your side with knees bent up to 90° at hip height (rest top knee on a pillow if helpful) and palms stacked in front.',
        'Keep knees glued together as you arc your top arm up and over toward the floor behind you, following your hand with your eyes.',
        'Exhale softly at end range for 2–3 seconds so your upper ribs melt open, then close the book.'
      ],
      modification: 'Perform standing next to a wall ("Wall Windmills") with your inside knee braced on a chair.',
      safetyCue: 'Do not let your top knee slide backward—all rotation comes from your ribcage.'
    },
    {
      id: 'sp-cat-cow',
      name: 'Segmental Cat-Cow Spinal Wave',
      region: 'spine',
      regionLabel: 'Spine',
      sets: 2,
      reps: 10,
      holdSeconds: 45,
      unilateral: false,
      prescriptionText: '10 breath-paced waves',
      why48: 'Spinal discs have no direct blood supply after adulthood—gentle flexion/extension pumping draws nutrients and fluid into discs.',
      steps: [
        'Start on hands and knees (knees on a padded mat) or seated tall on the front edge of a chair.',
        'Exhale as you initiate movement from your tailbone tucking under, rippling vertebra by vertebra up to your mid-back and neck.',
        'Inhale as you tip your pelvis gently forward, lifting your chest and collarbones one segment at a time.'
      ],
      modification: 'Seated Chair Cat-Cow: rest hands on knees and glide spine smoothly without wrist or knee pressure.',
      safetyCue: 'Focus movement in your stiff upper/mid back rather than hinging sharply at one lower-back spot.'
    },
    {
      id: 'sp-seated-rotation',
      name: 'Seated Thoracic Rotation & Reach',
      region: 'spine',
      regionLabel: 'Spine',
      sets: 2,
      reps: 8,
      holdSeconds: 30,
      unilateral: true,
      prescriptionText: '8 reps / side (3s pause)',
      why48: 'Quick chair-friendly drill that restores rotational symmetry for golf, tennis, reaching into the back seat, and upright walking gait.',
      steps: [
        'Sit tall on a sturdy chair, squeezing a cushion or rolled towel lightly between your knees to lock your pelvis.',
        'Cross arms over your chest and rotate your ribcage smoothly to one side.',
        'At end range, take one deep inhale into your ribs, gain 2° more effortless rotation on the exhale, and return.'
      ],
      modification: 'Hold the side of the chair backrest *lightly* for feedback without yanking your lumbar spine.',
      safetyCue: 'Stay tall through the crown of your head—never twist while slouched.'
    },
    {
      id: 'sp-lateral-arc',
      name: 'Lateral Ribcage & QL Side Arc',
      region: 'spine',
      regionLabel: 'Spine',
      sets: 2,
      reps: 1,
      holdSeconds: 25,
      unilateral: true,
      prescriptionText: '2 sets × 25s hold / side',
      why48: 'Decompresses the quadratus lumborum (QL) and intercostal muscles between ribs, improving waist suppleness and lung capacity.',
      steps: [
        'Stand with feet hip-width apart (or sit anchored evenly on both sit-bones).',
        'Reach one arm straight overhead and arc up-and-over like bending over a tall beach ball—avoid collapsing downward.',
        'Breathe deeply into the open side ribs for 25 seconds, expanding them like an accordion.'
      ],
      modification: 'Rest your bottom hand against your thigh or chair armrest for steady support.',
      safetyCue: 'Keep chest facing straight ahead rather than twisting forward.'
    },

    // ================= HIPS & PELVIS =================
    {
      id: 'hp-flexor-tilt',
      name: 'Half-Kneeling Posterior Tilt Hip Flexor',
      region: 'hips',
      regionLabel: 'Hips',
      sets: 2,
      reps: 1,
      holdSeconds: 30,
      unilateral: true,
      prescriptionText: '2 sets × 30s hold / side',
      why48: 'Unlocks shortened iliopsoas muscles that tug forward on the lumbar spine and restrict stride length when walking.',
      steps: [
        'Set up in a half-kneeling lunge on a folded towel (or standing split stance holding a chair back).',
        'Before shifting forward, gently tuck your tailbone under (squeeze the back glute at 50%) until you already feel a front-hip stretch.',
        'Glide forward just 3–5 cm while raising the back-leg arm overhead for 30 calm seconds.'
      ],
      modification: 'Perform standing with your back foot resting on a low step, or seated side-saddle on a firm chair.',
      safetyCue: 'Because of the glute tuck, you barely need to lean forward—never dump into your lower back.'
    },
    {
      id: 'hp-90-90',
      name: '90/90 Hip Internal & External Switches',
      region: 'hips',
      regionLabel: 'Hips',
      sets: 2,
      reps: 8,
      holdSeconds: 45,
      unilateral: false,
      prescriptionText: '8 controlled windshield switches',
      why48: 'Loss of hip internal rotation is one of the earliest signs of hip joint aging and forces the knees and low back to absorb twist.',
      steps: [
        'Sit on the floor with knees bent wide in front of you, feet wider than hips, hands propped comfortably behind your back.',
        'Slowly lower both knees toward the right toward 90° angles while keeping your spine tall.',
        'Pause 2 seconds at end range, lift the trail knee first to open hips wide, and rotate smoothly to the left.'
      ],
      modification: 'Sit elevated on a yoga block, firm sofa cushion, or low footstool to make keeping an upright spine effortless.',
      safetyCue: 'Keep heels pivoted smoothly on the floor; never force knee pressure.'
    },
    {
      id: 'hp-figure-four',
      name: 'Seated or Supine Figure-4 Glute & Piriformis',
      region: 'hips',
      regionLabel: 'Hips',
      sets: 2,
      reps: 1,
      holdSeconds: 30,
      unilateral: true,
      prescriptionText: '2 sets × 30s hold / side',
      why48: 'Relieves deep external hip tightness around the piriformis and sciatic pathway—essential for putting on socks and shoes easily.',
      steps: [
        'Sit upright on a sturdy chair (or lie on your back with knees bent) and cross one ankle over the opposite thigh above the knee.',
        'Flex the crossed foot slightly to protect your knee joint.',
        'Keep your chest tall and hinge gently forward from the hip crease until a deep, pleasant stretch registers in the outer hip.'
      ],
      modification: 'Lying on your back on a mat or bed completely unloads the lower spine if seated hinging feels tight.',
      safetyCue: 'Hinge with a flat back rather than rounding your shoulders forward.'
    },
    {
      id: 'hp-standing-cars',
      name: 'Wall-Supported Standing Hip CARs',
      region: 'hips',
      regionLabel: 'Hips',
      sets: 2,
      reps: 5,
      holdSeconds: 40,
      unilateral: true,
      prescriptionText: '5 slow circles / leg',
      why48: 'Builds active muscular strength at the outer edges of hip motion—turning passive flexibility into true fall-resistant joint control.',
      steps: [
        'Stand tall holding a wall or kitchen counter lightly for balance.',
        'Lift one knee up to hip height in front of you, open the knee out to the side without turning your pelvis.',
        'Rotate your foot upward behind you as you sweep the thigh backward into hip extension, return knee-to-knee, and reverse.'
      ],
      modification: 'Keep range smaller at first so your standing hip stays tall and doesn’t hike upward.',
      safetyCue: 'Zero back arching as the leg sweeps behind you.'
    },

    // ================= KNEES & THIGHS =================
    {
      id: 'kn-terminal-ext',
      name: 'Seated Terminal Knee Extension & VMO Hold',
      region: 'knees',
      regionLabel: 'Knees',
      sets: 2,
      reps: 12,
      holdSeconds: 45,
      unilateral: true,
      prescriptionText: '12 reps / leg (4s top hold)',
      why48: 'Pumps synovial nourishment across patellar cartilage and strengthens inner quad (VMO) tracking for pain-free stairs.',
      steps: [
        'Sit upright in a sturdy chair with feet hip-width apart and thighs supported.',
        'Slowly straighten one knee until fully extended, pulling toes gently back toward your shin.',
        'Squeeze the thigh muscle above your kneecap firmly for 4 seconds, then lower over 3 controlled seconds.'
      ],
      modification: 'Place a rolled towel under your distal thigh for gentle leverage and comfort.',
      safetyCue: 'Focus on smooth muscular tension in the quad, never snapping the knee backward.'
    },
    {
      id: 'kn-hamstring-glide',
      name: 'Active Supine Hamstring & Sciatic Glide',
      region: 'knees',
      regionLabel: 'Knees',
      sets: 2,
      reps: 10,
      holdSeconds: 35,
      unilateral: true,
      prescriptionText: '10 active extensions / leg',
      why48: 'Restores posterior thigh elasticity and back-of-knee extension without yanking on lumbar discs like toe-touches do.',
      steps: [
        'Lie on your back and clasp both hands behind one thigh, holding the thigh vertical at 90°.',
        'Slowly extend your heel toward the ceiling until you feel a clean hamstring stretch, pausing 2 seconds.',
        'Bend the knee back down smoothly and repeat—each rep warms and lengthens tissue further.'
      ],
      modification: 'Loop a towel or belt behind your thigh if clasping with hands rounds your shoulders off the floor.',
      safetyCue: 'Keep toes relaxed if pointing/flexing creates sharp calf nerve zings.'
    },
    {
      id: 'kn-supported-squat',
      name: 'Countertop-Supported Deep Squat Pry',
      region: 'knees',
      regionLabel: 'Knees',
      sets: 2,
      reps: 1,
      holdSeconds: 30,
      unilateral: false,
      prescriptionText: '2 sets × 30s gentle hold',
      why48: 'Unloads bodyweight via the arms so hips, knees, and ankles safely reclaim comfortable deep flexion together.',
      steps: [
        'Stand facing a heavy kitchen counter, sturdy doorframe, or sink edge, feet slightly wider than shoulders, toes turned out 15°.',
        'Hold firmly with both hands, lean back slightly, and sit your hips down only to your pain-free comfortable depth with heels flat.',
        'Gently sway weight 2 cm left and right to lubricate ankles, knees, and hips, then pull yourself smoothly up.'
      ],
      modification: 'Stop at parallel chair height (90°) at first—depth expands naturally over weeks, never by forcing.',
      safetyCue: 'Zero sharp knee pressure; keep heels planted (place a 2 cm book under heels if ankles are tight).'
    },

    // ================= ANKLES, FEET & BALANCE =================
    {
      id: 'ak-knee-wall',
      name: 'Knee-to-Wall Ankle Dorsiflexion Mobilization',
      region: 'ankles',
      regionLabel: 'Ankles',
      sets: 2,
      reps: 12,
      holdSeconds: 35,
      unilateral: true,
      prescriptionText: '12 pulses / ankle (2s pause)',
      why48: 'Stiff ankles force knees inward and heels upward on stairs and squats; restoring dorsiflexion protects the Achilles and knee.',
      steps: [
        'Stand facing a wall in a short split stance with your front big toe 6–10 cm from the baseboard.',
        'Keep your entire front heel glued flat to the floor as you glide your knee forward over your 2nd/3rd toe toward the wall.',
        'Pause 2 seconds feeling a deep stretch low in the soleus/Achilles, glide back, and repeat.'
      ],
      modification: 'Adjust foot distance so your knee just brushes the wall right before your heel wants to lift.',
      safetyCue: 'Do not let your front arch collapse inward—track knee cleanly over middle toes.'
    },
    {
      id: 'ak-circles-toe-yoga',
      name: 'Ankle Circles, Calf Pumps & Toe Yoga',
      region: 'ankles',
      regionLabel: 'Ankles',
      sets: 2,
      reps: 10,
      holdSeconds: 40,
      unilateral: true,
      prescriptionText: '10 full circles + pumps / foot',
      why48: 'Stimulates venous return via the calf muscle pump and wakes up intrinsic foot sensory receptors essential for crisp balance.',
      steps: [
        'Sit tall in a chair and extend one foot slightly off the floor.',
        'Draw the largest, slowest circle possible with your big toe—10 clockwise, then 10 counter-clockwise—moving only at the ankle.',
        'Plant both feet and alternate lifting just your big toes while keeping the 4 outer toes down, then switch.'
      ],
      modification: 'Cross ankle over opposite shin to watch and guide smooth circular arcs without jerky shortcuts.',
      safetyCue: 'Move slowly through sticky corners of the circle where mobility hides.'
    },
    {
      id: 'ak-clock-reach',
      name: 'Single-Leg Balance & 3-Point Clock Tap',
      region: 'ankles',
      regionLabel: 'Ankles',
      sets: 2,
      reps: 6,
      holdSeconds: 30,
      unilateral: true,
      prescriptionText: '30s / leg (12–3–6 o’clock taps)',
      why48: 'Proprioception and ankle stabilizer reflexes subtly decline in the late 40s unless trained—this builds effortless agility.',
      steps: [
        'Stand near a wall or chair back (hover fingertips nearby for safety) and root through your standing tripod foot (big toe, little toe, heel).',
        'Soften your standing knee slightly and lightly tap your free foot forward (12 o’clock), out to the side (3/9 o’clock), and behind (6 o’clock).',
        'Return to center between taps without setting weight on the moving foot.'
      ],
      modification: 'Start with simple Tandem Stance (heel-to-toe tightrope stand) for 30 seconds before adding reaches.',
      safetyCue: 'Keep gaze fixed on a steady horizon point ahead.'
    }
  ],

  tests: [
    {
      id: 'test-ankle',
      name: 'Ankle Dorsiflexion (Knee-to-Wall)',
      region: 'ankles',
      regionLabel: 'Ankles',
      inputType: 'number',
      unit: 'cm',
      min: 0,
      max: 22,
      step: 0.5,
      defaultVal: 9,
      shortGoal: '48+ Target: 9–12+ cm toe-to-wall with heel flat',
      protocol: [
        'Stand barefoot facing a wall. Place a ruler or tape on the floor (or measure with hand: 1 finger ≈ 1.8 cm, closed fist ≈ 8.5 cm, fist + extended thumb ≈ 11.5 cm).',
        'Slide your foot back to the farthest distance where your front knee still touches the wall WITHOUT your heel lifting or arch caving in.',
        'Test both ankles and enter the weaker ankle’s distance in centimeters (keeps left/right symmetry honest).'
      ],
      benchmarks: [
        { level: 1, label: 'Restricted', rangeText: '< 5 cm', check: (v) => v < 5 },
        { level: 2, label: 'Developing', rangeText: '5 – 8.5 cm', check: (v) => v >= 5 && v < 9 },
        { level: 3, label: 'Healthy 48+', rangeText: '9 – 11.5 cm', check: (v) => v >= 9 && v < 12 },
        { level: 4, label: 'Optimal', rangeText: '12+ cm', check: (v) => v >= 12 }
      ],
      recommendedIds: ['ak-knee-wall', 'ak-circles-toe-yoga', 'kn-supported-squat']
    },
    {
      id: 'test-shoulder',
      name: 'Shoulder Overhead & Back Reach',
      region: 'shoulders',
      regionLabel: 'Shoulders',
      inputType: 'tier',
      unit: 'tier',
      defaultVal: 3,
      shortGoal: '48+ Target: Wrists reach wall overhead & fingers within 5 cm behind back',
      protocol: [
        'Check 1 (Wall Angel): Stand with butt, upper back, and head on wall. Raise arms in 90° goalpost without arching your lower back off the wall.',
        'Check 2 (Apley Scratch): Reach one hand over your shoulder down your spine and the other behind your waist up your spine.',
        'Select the mobility tier that best matches your weaker side without pain.'
      ],
      tierOptions: [
        { value: 1, title: 'Level 1 — Restricted', desc: 'Elbows/wrists stay >8 cm off wall OR hands >15 cm apart behind back' },
        { value: 2, title: 'Level 2 — Developing', desc: 'Elbows touch wall (wrists hover) & fingers within 8–15 cm behind back' },
        { value: 3, title: 'Level 3 — Healthy 48+ Target', desc: 'Elbows & wrists touch wall ribs-down & fingertips within 0–7 cm behind back' },
        { value: 4, title: 'Level 4 — Optimal Longevity', desc: 'Smooth full overhead wall glide & fingertips overlap on both sides' }
      ],
      benchmarks: [
        { level: 1, label: 'Restricted', rangeText: 'Tier 1', check: (v) => v === 1 },
        { level: 2, label: 'Developing', rangeText: 'Tier 2', check: (v) => v === 2 },
        { level: 3, label: 'Healthy 48+', rangeText: 'Tier 3', check: (v) => v === 3 },
        { level: 4, label: 'Optimal', rangeText: 'Tier 4', check: (v) => v >= 4 }
      ],
      recommendedIds: ['sh-wall-slides', 'sh-cars', 'sh-sternum-opener', 'sh-posterior-capsule']
    },
    {
      id: 'test-thoracic',
      name: 'Seated Thoracic Spine Rotation',
      region: 'spine',
      regionLabel: 'Spine',
      inputType: 'slider',
      unit: '°',
      min: 15,
      max: 65,
      step: 5,
      defaultVal: 45,
      shortGoal: '48+ Target: 45°+ torso rotation each way with pelvis locked',
      protocol: [
        'Sit tall on a chair facing a corner or straight wall reference. Squeeze a pillow or rolled towel between your knees so your hips cannot shift.',
        'Cross arms over your chest and rotate your shoulders as far right, then left, as comfortable without leaning sideways.',
        'Estimate the angle your chest turned from straight ahead (45° = diagonal corner; use the interactive slider below).'
      ],
      benchmarks: [
        { level: 1, label: 'Restricted', rangeText: '< 30°', check: (v) => v < 30 },
        { level: 2, label: 'Developing', rangeText: '30° – 40°', check: (v) => v >= 30 && v < 45 },
        { level: 3, label: 'Healthy 48+', rangeText: '45° – 50°', check: (v) => v >= 45 && v < 55 },
        { level: 4, label: 'Optimal', rangeText: '55°+', check: (v) => v >= 55 }
      ],
      recommendedIds: ['sp-open-book', 'sp-seated-rotation', 'sp-cat-cow']
    },
    {
      id: 'test-hip-squat',
      name: 'Heels-Down Squat & Hip Capsule Screen',
      region: 'hips',
      regionLabel: 'Hips',
      inputType: 'tier',
      unit: 'tier',
      defaultVal: 3,
      shortGoal: '48+ Target: Parallel or deeper squat with heels flat & tall chest',
      protocol: [
        'Stand barefoot with feet shoulder-width apart and toes turned out 10°–20°.',
        'Squat down slowly as low as comfortable while keeping both heels completely flat on the floor, holding the bottom for 3 seconds.',
        'Choose the tier matching your natural depth and comfort.'
      ],
      tierOptions: [
        { value: 1, title: 'Level 1 — Restricted', desc: 'Quarter squat only before heels lift, torso folds forward, or hips pinch' },
        { value: 2, title: 'Level 2 — Developing', desc: 'Above parallel (~60–75° knee bend) with heels flat, needs light hand counterbalance' },
        { value: 3, title: 'Level 3 — Healthy 48+ Target', desc: 'Thighs parallel to floor (90°), heels flat, chest upright for 5+ seconds' },
        { value: 4, title: 'Level 4 — Optimal Longevity', desc: 'Comfortable deep resting squat below parallel + easy upright 90/90 floor sit' }
      ],
      benchmarks: [
        { level: 1, label: 'Restricted', rangeText: 'Quarter', check: (v) => v === 1 },
        { level: 2, label: 'Developing', rangeText: 'Above 90°', check: (v) => v === 2 },
        { level: 3, label: 'Healthy 48+', rangeText: 'Parallel', check: (v) => v === 3 },
        { level: 4, label: 'Optimal', rangeText: 'Deep Rest', check: (v) => v >= 4 }
      ],
      recommendedIds: ['hp-90-90', 'hp-flexor-tilt', 'kn-supported-squat', 'hp-figure-four']
    },
    {
      id: 'test-chair-stand',
      name: '30-Sec Chair Sit-to-Stand (CDC Test)',
      region: 'knees',
      regionLabel: 'Knees & Lower Power',
      inputType: 'rep_timer',
      unit: 'reps',
      min: 1,
      max: 40,
      step: 1,
      defaultVal: 16,
      shortGoal: '48+ Target: 15–19+ full stands in 30 seconds (arms crossed)',
      protocol: [
        'Place a standard sturdy chair (~43 cm seat height) against a wall so it cannot slide.',
        'Sit in the middle of the seat, feet flat, arms crossed over your chest (or phone in one hand tapping the counter button below).',
        'Start the built-in 30-second timer and count how many full stands you complete with control.'
      ],
      benchmarks: [
        { level: 1, label: 'Restricted', rangeText: '< 12 reps', check: (v) => v < 12 },
        { level: 2, label: 'Developing', rangeText: '12 – 14 reps', check: (v) => v >= 12 && v < 15 },
        { level: 3, label: 'Healthy 48+', rangeText: '15 – 18 reps', check: (v) => v >= 15 && v < 19 },
        { level: 4, label: 'Optimal', rangeText: '19+ reps', check: (v) => v >= 19 }
      ],
      recommendedIds: ['kn-terminal-ext', 'kn-supported-squat', 'hp-standing-cars']
    },
    {
      id: 'test-balance',
      name: 'Single-Leg Balance Stance (Eyes Open)',
      region: 'ankles',
      regionLabel: 'Balance & Stability',
      inputType: 'stopwatch',
      unit: 'sec',
      min: 1,
      max: 90,
      step: 1,
      defaultVal: 30,
      shortGoal: '48+ Target: 30+ seconds steady per leg (eyes open, barefoot)',
      protocol: [
        'Stand barefoot next to a counter or wall (within reach for safety, not touching).',
        'Tap Start on the built-in stopwatch as you lift one foot 10 cm off the floor (don’t hook it behind your standing calf).',
        'Tap Stop if your lifted foot touches down or your hand grabs support. Test both legs and log your shorter side (max 60s needed).'
      ],
      benchmarks: [
        { level: 1, label: 'Restricted', rangeText: '< 12 sec', check: (v) => v < 12 },
        { level: 2, label: 'Developing', rangeText: '12 – 24 sec', check: (v) => v >= 12 && v < 25 },
        { level: 3, label: 'Healthy 48+', rangeText: '25 – 39 sec', check: (v) => v >= 25 && v < 40 },
        { level: 4, label: 'Optimal', rangeText: '40+ sec', check: (v) => v >= 40 }
      ],
      recommendedIds: ['ak-clock-reach', 'ak-circles-toe-yoga', 'hp-standing-cars']
    }
  ]
};
