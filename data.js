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

  warmups: [
    {
      id: 'wu-neck-scapula',
      name: 'Gentle Neck Glides & Shoulder Blade Circles',
      phase: 'warmup',
      phaseLabel: 'Warm-Up',
      region: 'shoulders',
      regionLabel: 'Neck & Shoulders',
      targets: ['neck', 'shoulders'],
      sets: 1,
      reps: 10,
      holdSeconds: 45,
      unilateral: false,
      prescriptionText: '45s gentle continuous flow',
      why48: 'Raises local tissue temperature and synovial lubrication in cervical facets and shoulder girdles before deeper stretches.',
      steps: [
        'Stand or sit tall and take a slow nasal inhale as you roll both shoulders forward and up, then exhale rolling them back and down.',
        'Alternate 5 slow backward shoulder circles with gentle yes/no head nods in a completely effortless, pain-free zone.',
        'Keep movements smooth and rhythmic at 30–40% effort to wake up joint receptors.'
      ],
      modification: 'Perform seated with hands resting lightly on your thighs.',
      safetyCue: 'Keep jaw unclenched and breathing relaxed.'
    },
    {
      id: 'wu-thoracic-wave',
      name: 'Ribcage Breath Expansion & Gentle Torso Sway',
      phase: 'warmup',
      phaseLabel: 'Warm-Up',
      region: 'spine',
      regionLabel: 'Spine & Ribcage',
      targets: ['spine', 'shoulders', 'neck'],
      sets: 1,
      reps: 10,
      holdSeconds: 45,
      unilateral: false,
      prescriptionText: '45s rhythmic sway & breath',
      why48: 'Warms thoracic fascia and intercostal rib muscles so spinal rotation drills open further without stiffness.',
      steps: [
        'Stand with feet wider than hips, knees soft, and let your arms swing loosely across your torso left and right.',
        'Allow your back heel to pivot lightly off the floor so hips and mid-back rotate gently together.',
        'Match movement with slow nasal inhales and long exhales.'
      ],
      modification: 'Perform seated with arms crossed lightly, swaying ribcage side to side.',
      safetyCue: 'Let arms stay heavy like ropes—zero forced twisting.'
    },
    {
      id: 'wu-hip-march',
      name: 'Dynamic Weight-Shift Rock & Hip March',
      phase: 'warmup',
      phaseLabel: 'Warm-Up',
      region: 'hips',
      regionLabel: 'Hips & Pelvis',
      targets: ['hips', 'knees', 'spine'],
      sets: 1,
      reps: 16,
      holdSeconds: 50,
      unilateral: false,
      prescriptionText: '50s alternating march',
      why48: 'Circulates synovial fluid inside the hip socket and wakes up glute stabilizers and hip flexors safely.',
      steps: [
        'Stand tall near a wall or chair back and shift weight smoothly from foot to foot.',
        'Begin marching one knee at a time toward hip height at a comfortable, controlled tempo.',
        'Swing opposite arm lightly to coordinate cross-body core and pelvis warmth.'
      ],
      modification: 'Keep fingertips resting lightly on a counter or chair back for steady balance.',
      safetyCue: 'Stay tall through your spine—avoid hunching down toward the lifting knee.'
    },
    {
      id: 'wu-ankle-calf-pump',
      name: 'Heel-to-Toe Rockers & Calf Circulation Pump',
      phase: 'warmup',
      phaseLabel: 'Warm-Up',
      region: 'ankles',
      regionLabel: 'Ankles & Knees',
      targets: ['ankles', 'knees'],
      sets: 1,
      reps: 15,
      holdSeconds: 45,
      unilateral: false,
      prescriptionText: '45s smooth heel-toe rocks',
      why48: 'Warms the Achilles tendon, plantar fascia, and calf venous pump before weight-bearing knee or ankle drills.',
      steps: [
        'Stand holding a wall or chair lightly with feet hip-width apart.',
        'Roll smoothly onto the balls of your feet (gentle heel raise), pause 1 second, then rock back lifting your toes slightly.',
        'Continue rocking rhythmically to flush warm blood through calves, shins, and ankles.'
      ],
      modification: 'Perform seated in a chair alternating brisk heel raises and toe lifts.',
      safetyCue: 'Control the lowering phase rather than dropping heels abruptly.'
    }
  ],

  teardowns: [
    {
      id: 'td-neck-shoulder-melt',
      name: 'Long-Exhale Shoulder Drop & Neck Decompression',
      phase: 'teardown',
      phaseLabel: 'Tear-Down',
      region: 'neck',
      regionLabel: 'Neck & Shoulders',
      targets: ['neck', 'shoulders'],
      sets: 1,
      reps: 5,
      holdSeconds: 45,
      unilateral: false,
      prescriptionText: '45s slow 4s-in / 6s-out breaths',
      why48: 'Down-regulates protective upper-trapezius muscle tone so newly gained neck and shoulder range locks in.',
      steps: [
        'Sit or stand comfortably with arms resting heavy at your sides or in your lap.',
        'Inhale quietly through your nose for 4 seconds into your lower ribs.',
        'Exhale slowly for 6 seconds, letting both collarbones and shoulder blades melt 1 cm lower on every exhale.'
      ],
      modification: 'Close your eyes if seated to deepen nervous-system relaxation.',
      safetyCue: 'Zero muscular effort—pure decompression.'
    },
    {
      id: 'td-counter-decompression',
      name: 'Supported Countertop Spinal Traction & Lat Release',
      phase: 'teardown',
      phaseLabel: 'Tear-Down',
      region: 'spine',
      regionLabel: 'Spine & Shoulders',
      targets: ['spine', 'shoulders', 'hips'],
      sets: 1,
      reps: 1,
      holdSeconds: 45,
      unilateral: false,
      prescriptionText: '45s gentle traction breath',
      why48: 'Unloads spinal discs after active rotation and lengthens the lats from pelvis to shoulder.',
      steps: [
        'Rest both hands on a kitchen counter, sturdy desk, or chair backrest and walk your feet back until your torso hinges parallel to the floor.',
        'Soften your knees generously and let your hips draw gently backward to create long, soothing traction along your spine.',
        'Take 5 slow breaths into the back of your ribcage, then walk feet forward and stand up slowly.'
      ],
      modification: 'On a floor mat, use wide-knee Supported Child’s Pose with a cushion under your chest or knees.',
      safetyCue: 'Rise slowly at the end so blood pressure adjusts smoothly.'
    },
    {
      id: 'td-supine-knees-breath',
      name: 'Supine Knee-to-Chest & Lumbar Settle',
      phase: 'teardown',
      phaseLabel: 'Tear-Down',
      region: 'hips',
      regionLabel: 'Hips & Lower Back',
      targets: ['hips', 'spine', 'knees'],
      sets: 1,
      reps: 6,
      holdSeconds: 50,
      unilateral: false,
      prescriptionText: '50s gentle rock & settle',
      why48: 'Releases any residual psoas or lumbar tension and leaves the pelvis and lower back calm and balanced.',
      steps: [
        'Lie comfortably on your back (or sit leaned back in a supportive chair) and hug one or both knees lightly toward your chest, hands behind thighs.',
        'Rock gently 3 cm side to side across your sacrum and lower back.',
        'Breathe slowly into your belly for 50 seconds, letting hips and lower back soften completely.'
      ],
      modification: 'Hold behind the thighs rather than over the shins if knees prefer a gentler bend angle.',
      safetyCue: 'Keep head and shoulders resting heavy on the mat or pillow.'
    },
    {
      id: 'td-ankle-diaphragm-reset',
      name: 'Lower-Limb Shake-Out & Parasympathetic Breath Reset',
      phase: 'teardown',
      phaseLabel: 'Tear-Down',
      region: 'ankles',
      regionLabel: 'Legs & Recovery',
      targets: ['ankles', 'knees', 'hips'],
      sets: 1,
      reps: 5,
      holdSeconds: 45,
      unilateral: false,
      prescriptionText: '45s leg flush & calm breath',
      why48: 'Clears muscle tension from calves, quads, and ankles while transitioning your nervous system into recovery mode.',
      steps: [
        'Sit comfortably or lie on your back with legs extended loosely.',
        'Gently windshield-wiper your feet and thighs left and right for 15 seconds to shake out all residual tension.',
        'Rest still for 30 seconds taking 4 slow nasal inhales and long, unhurried exhales.'
      ],
      modification: 'Rest calves up on a footstool or sofa cushion for enhanced venous recovery.',
      safetyCue: 'Finish noticing how much lighter and freer your joints feel compared to before.'
    }
  ],

  tests: [
    {
      id: 'test-neck',
      name: 'Neck Rotation (Car Blind-Spot Check)',
      region: 'neck',
      regionLabel: 'Neck',
      shortPrompt: 'Sit tall with shoulders still. Slowly turn your head left, then right, as if checking a car blind spot.',
      shortGoal: '48+ Target: Scale 4–5 (chin aligns cleanly over collarbone/shoulder both ways)',
      scaleOptions: [
        {
          scale: 1,
          label: 'Very Tight',
          summary: '< 45° · Needs torso twist',
          looksLike: 'My chin stops halfway to my shoulder, feels immediately tight/pinched, and I have to twist my upper body to look behind me.'
        },
        {
          scale: 2,
          label: 'Stiff',
          summary: '~50–60° · Noticeable pull',
          looksLike: 'My chin turns partway toward my collarbone, but one or both sides feel stiff and my opposite shoulder wants to creep up.'
        },
        {
          scale: 3,
          label: 'Functional',
          summary: '~65–70° · Everyday comfort',
          looksLike: 'My chin reaches over the middle of my collarbone comfortably; slight difference between left and right sides.'
        },
        {
          scale: 4,
          label: 'Healthy 48+',
          summary: '~75–80° · Over shoulder',
          looksLike: 'My chin aligns nearly over my shoulder on both left and right with shoulders relaxed and zero strain.'
        },
        {
          scale: 5,
          label: 'Supple',
          summary: '80°+ · Effortless & even',
          looksLike: 'Full, symmetric, effortless head turn over both shoulders with smooth glide and zero neck tension.'
        }
      ],
      recommendedIds: ['nk-chin-tuck', 'nk-diagonal-rotation', 'nk-upper-trap-release']
    },
    {
      id: 'test-shoulder',
      name: 'Shoulder Overhead & Behind-Back Reach',
      region: 'shoulders',
      regionLabel: 'Shoulders',
      shortPrompt: 'Stand with your back & ribs flat against a wall and raise both arms overhead—then try reaching one hand over your shoulder and the other behind your waist.',
      shortGoal: '48+ Target: Scale 4–5 (wrists touch wall ribs-down & fingers close behind back)',
      scaleOptions: [
        {
          scale: 1,
          label: 'Very Tight',
          summary: 'Stops early / back arches',
          looksLike: 'Arms stop well in front of the wall (or lower back arches hard), and hands stay more than 20 cm apart behind my back.'
        },
        {
          scale: 2,
          label: 'Stiff',
          summary: 'Elbows near wall · wide gap',
          looksLike: 'Upper arms get close to the wall but wrists stay 8–12 cm off; hands are 12–20 cm apart behind my back.'
        },
        {
          scale: 3,
          label: 'Functional',
          summary: 'Elbows touch · 6–11 cm gap',
          looksLike: 'Elbows touch the wall with ribs mostly down (wrists hover slightly); fingertips come within a palm-width behind my back.'
        },
        {
          scale: 4,
          label: 'Healthy 48+',
          summary: 'Wrists touch · fingers close',
          looksLike: 'Backs of wrists touch the wall overhead without rib flare, and fingertips brush or come within 3–5 cm on both sides.'
        },
        {
          scale: 5,
          label: 'Supple',
          summary: 'Full glide & finger overlap',
          looksLike: 'Arms slide smoothly up and down the wall ribs-flat, and fingers easily touch or overlap behind my back on both sides.'
        }
      ],
      recommendedIds: ['sh-wall-slides', 'sh-cars', 'sh-sternum-opener', 'sh-posterior-capsule']
    },
    {
      id: 'test-thoracic',
      name: 'Seated Spine & Ribcage Twist',
      region: 'spine',
      regionLabel: 'Spine',
      shortPrompt: 'Sit tall on a chair, knees pressed together so hips stay locked forward. Cross arms on your chest and turn your torso left, then right.',
      shortGoal: '48+ Target: Scale 4–5 (chest turns 45°+ toward room corner without hip shift)',
      scaleOptions: [
        {
          scale: 1,
          label: 'Very Tight',
          summary: '< 25° · Mid-back locked',
          looksLike: 'My chest barely turns past straight ahead before my ribs feel locked or my knees try to shift.'
        },
        {
          scale: 2,
          label: 'Stiff',
          summary: '~30° · Stops before diagonal',
          looksLike: 'I can turn slightly, stopping noticeably short of a 45° diagonal angle, or one direction feels much stiffer.'
        },
        {
          scale: 3,
          label: 'Functional',
          summary: '~40° · Near diagonal',
          looksLike: 'My chest turns close to a 45° diagonal with steady breathing, though end-range feels snug.'
        },
        {
          scale: 4,
          label: 'Healthy 48+',
          summary: '45°–50° · Clean diagonal',
          looksLike: 'My shoulders and chest rotate cleanly to 45°+ both ways while sitting tall with hips completely still.'
        },
        {
          scale: 5,
          label: 'Supple',
          summary: '55°+ · Fluid upper-back rotation',
          looksLike: 'Effortless, symmetric 55°+ rotation in both directions with deep, unrestricted ribcage breathing.'
        }
      ],
      recommendedIds: ['sp-open-book', 'sp-seated-rotation', 'sp-cat-cow', 'sp-lateral-arc']
    },
    {
      id: 'test-hip-squat',
      name: 'Heels-Down Squat & Figure-4 Hip Openness',
      region: 'hips',
      regionLabel: 'Hips',
      shortPrompt: 'Squat down barefoot as far as your heels stay glued flat—and while seated in a chair, cross one ankle over your opposite knee (Figure-4).',
      shortGoal: '48+ Target: Scale 4–5 (parallel squat heels-down & relaxed level Figure-4 knee)',
      scaleOptions: [
        {
          scale: 1,
          label: 'Very Tight',
          summary: 'Quarter squat · difficult cross',
          looksLike: 'Heels lift or hips pinch above half-squat, and crossing my ankle onto my opposite knee in a chair is very difficult.'
        },
        {
          scale: 2,
          label: 'Stiff',
          summary: 'Half squat · high crossed knee',
          looksLike: 'I stop noticeably above chair-seat parallel (~60°), and in seated Figure-4 my crossed knee points steeply upward.'
        },
        {
          scale: 3,
          label: 'Functional',
          summary: 'Near parallel · moderate hip',
          looksLike: 'I reach near chair height with arms stretched forward for balance, and seated Figure-4 feels moderately tight.'
        },
        {
          scale: 4,
          label: 'Healthy 48+',
          summary: 'Parallel 90° · relaxed Figure-4',
          looksLike: 'Thighs reach parallel (90°) with heels flat and chest upright, and my Figure-4 shin rests comfortably near horizontal.'
        },
        {
          scale: 5,
          label: 'Supple',
          summary: 'Deep rest squat & easy 90/90',
          looksLike: 'I can rest comfortably below parallel with heels flat and sit upright on the floor in a 90/90 hip position.'
        }
      ],
      recommendedIds: ['hp-90-90', 'hp-flexor-tilt', 'hp-figure-four', 'hp-standing-cars']
    },
    {
      id: 'test-knees-hinge',
      name: 'Knees, Hamstrings & No-Hands Chair Rise',
      region: 'knees',
      regionLabel: 'Knees & Thighs',
      shortPrompt: 'Stand with legs straight (not locked) and hinge forward toward your toes—then sit on a chair and stand up smoothly 5 times with arms crossed.',
      shortGoal: '48+ Target: Scale 4–5 (fingers reach ankles/toes & crisp no-hands chair stands)',
      scaleOptions: [
        {
          scale: 1,
          label: 'Very Tight',
          summary: 'Knees/upper shins · needs hands',
          looksLike: 'Fingertips stop around my knees/upper shins on a straight-leg hinge, or I need my hands on thighs/armrests to push up from a chair.'
        },
        {
          scale: 2,
          label: 'Stiff',
          summary: 'Mid-shins · slow/stiff knee rise',
          looksLike: 'Fingertips reach mid-shins with tight hamstrings, and rising from a chair without hands feels stiff around the knees.'
        },
        {
          scale: 3,
          label: 'Functional',
          summary: 'Lower shins · steady chair rise',
          looksLike: 'Fingertips reach lower shins/ankles, and I can stand up from a chair arms-crossed at a steady everyday pace.'
        },
        {
          scale: 4,
          label: 'Healthy 48+',
          summary: 'Touches toes · 15+ stands/30s',
          looksLike: 'Fingertips touch toes (or shoe tops) without back strain, and no-hands chair stands feel brisk, quiet, and strong.'
        },
        {
          scale: 5,
          label: 'Supple',
          summary: 'Knuckles/palms to floor & springy',
          looksLike: 'Knuckles or palms touch the floor easily on a forward fold, and single/double-leg knee control feels effortless.'
        }
      ],
      recommendedIds: ['kn-terminal-ext', 'kn-hamstring-glide', 'kn-supported-squat']
    },
    {
      id: 'test-ankle-balance',
      name: 'Ankle Wall Bend & Single-Leg Balance',
      region: 'ankles',
      regionLabel: 'Ankles & Balance',
      helperTimerSec: 30,
      shortPrompt: 'Place your toes ~1 fist-width (9 cm) from a wall and bend your knee to touch the wall with heel flat—then stand barefoot on one leg.',
      shortGoal: '48+ Target: Scale 4–5 (knee touches wall at fist distance & 30s+ steady balance)',
      scaleOptions: [
        {
          scale: 1,
          label: 'Very Tight',
          summary: 'Toes at wall · < 8s balance',
          looksLike: 'My heel lifts unless toes are almost touching the wall (< 4 cm), or I wobble and touch down within a few seconds on one foot.'
        },
        {
          scale: 2,
          label: 'Stiff',
          summary: '2–3 fingers gap · 10–15s balance',
          looksLike: 'Knee touches wall only at 2–3 finger-widths (~5 cm), and single-leg balance requires noticeable arm waving after 10–15s.'
        },
        {
          scale: 3,
          label: 'Functional',
          summary: '4 fingers gap · ~20s balance',
          looksLike: 'Knee touches wall at 4 fingers (~7–8 cm) heel-flat, and I hold single-leg balance around 20 seconds per side.'
        },
        {
          scale: 4,
          label: 'Healthy 48+',
          summary: 'Full fist (9–11 cm) · 30s+ steady',
          looksLike: 'Knee touches wall cleanly from a closed-fist distance (9–11 cm) on both ankles, and I stand calm on one foot for 30+ seconds.'
        },
        {
          scale: 5,
          label: 'Supple',
          summary: 'Fist + thumb (12+ cm) · 45s+ rock-solid',
          looksLike: 'Knee glides easily to the wall from fist-plus-thumb distance (12+ cm) and 45s+ single-leg balance feels effortless.'
        }
      ],
      recommendedIds: ['ak-knee-wall', 'ak-circles-toe-yoga', 'ak-clock-reach']
    }
  ]
};

