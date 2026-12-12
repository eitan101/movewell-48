/* ==========================================================================
   MoveWell 48+ — Visual Exercise Animator, Voice Coach & Studio Music Engine
   100% Offline-Capable SVG Animations + Web Speech TTS + Web Audio Synth
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. LIVE ANIMATED SVG EXERCISE DEMONSTRATIONS (29 Distinct Drills)
     High-contrast articulated figures with highlighted target joints
     ------------------------------------------------------------------------ */
  function wrapSvgScene(innerSvg, label) {
    return `<svg class="ex-anim-svg" viewBox="0 0 220 148" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">
      <!-- Subtle Studio Mat / Floor Baseline -->
      <line x1="18" y1="132" x2="202" y2="132" stroke="currentColor" stroke-opacity="0.22" stroke-width="3" stroke-linecap="round"/>
      ${innerSvg}
    </svg>`;
  }

  const ANIMATIONS = {
    // ---- NECK ----
    'nk-chin-tuck': () => wrapSvgScene(`
      <!-- Torso & Shoulders (Side Profile) -->
      <path d="M110 130V74" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
      <circle cx="110" cy="76" r="5" fill="#C85A32"/>
      <!-- Animated Neck + Head Gliding Horizontally Back -->
      <g>
        <animateTransform attributeName="transform" type="translate" values="8 0; -9 0; -9 0; 8 0" keyTimes="0; 0.4; 0.75; 1" dur="3.6s" repeatCount="indefinite"/>
        <line x1="110" y1="74" x2="114" y2="52" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
        <circle cx="116" cy="38" r="14" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="3.5"/>
        <!-- Nose / Gaze Line -->
        <path d="M130 38H135" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      </g>
      <!-- Horizontal Glide Guide Arrow -->
      <path d="M154 38H138M138 38L144 33M138 38L144 43" stroke="#C85A32" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    `, 'Animated cervical chin tuck gliding head horizontally backward'),

    'nk-diagonal-rotation': () => wrapSvgScene(`
      <!-- Front Shoulders & Collarbone -->
      <path d="M68 128C72 98 88 88 110 88C132 88 148 98 152 128" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <line x1="110" y1="88" x2="110" y2="70" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
      <circle cx="110" cy="75" r="4.5" fill="#C85A32"/>
      <!-- Head Rotating Left and Right -->
      <circle cx="110" cy="48" r="17" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="3.5"/>
      <g>
        <animateTransform attributeName="transform" type="translate" values="-11 0; 11 0; -11 0" dur="4.2s" repeatCount="indefinite"/>
        <circle cx="105" cy="46" r="2" fill="currentColor"/>
        <circle cx="115" cy="46" r="2" fill="currentColor"/>
        <line x1="110" y1="48" x2="110" y2="54" stroke="#C85A32" stroke-width="2.5" stroke-linecap="round"/>
      </g>
      <path d="M74 48C78 36 86 30 94 28M146 48C142 36 134 30 126 28" stroke="#C85A32" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="3 3"/>
    `, 'Animated controlled neck rotation left and right'),

    'nk-upper-trap-release': () => wrapSvgScene(`
      <path d="M70 128C75 98 90 88 110 88C130 88 145 98 150 128" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <!-- Anchored Arm Behind Back -->
      <path d="M142 96C148 110 136 122 118 120" stroke="#C85A32" stroke-width="4" stroke-linecap="round"/>
      <!-- Head & Neck Tilting Smoothly Toward Opposite Shoulder -->
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 110 84; -22 110 84; -22 110 84; 0 110 84" keyTimes="0; 0.38; 0.76; 1" dur="4.4s" repeatCount="indefinite"/>
        <line x1="110" y1="86" x2="110" y2="66" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
        <circle cx="110" cy="48" r="16" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="3.5"/>
      </g>
      <path d="M124 72C130 78 134 84 136 90" stroke="#C85A32" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="3 3"/>
    `, 'Animated upper trapezius lateral neck tilt release'),

    // ---- SHOULDERS ----
    'sh-wall-slides': () => wrapSvgScene(`
      <!-- Wall Reference -->
      <line x1="42" y1="16" x2="42" y2="132" stroke="currentColor" stroke-opacity="0.3" stroke-width="3" stroke-dasharray="5 4"/>
      <!-- Front Figure Against Wall -->
      <circle cx="115" cy="42" r="12" stroke="currentColor" stroke-width="3.2"/>
      <line x1="115" y1="54" x2="115" y2="104" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <path d="M115 104L103 130M115 104L127 130" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
      <circle cx="97" cy="64" r="4.5" fill="#C85A32"/>
      <circle cx="133" cy="64" r="4.5" fill="#C85A32"/>
      <!-- Left Arm Goalpost Sliding Up & Down -->
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 6; 0 -18; 0 6" dur="3.8s" repeatCount="indefinite"/>
        <path d="M97 66L76 68L76 42" stroke="#C85A32" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M133 66L154 68L154 42" stroke="#C85A32" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    `, 'Animated scapular wall slides moving arms from W to Y overhead'),

    'sh-cars': () => wrapSvgScene(`
      <!-- Side Standing Figure -->
      <circle cx="106" cy="36" r="11" stroke="currentColor" stroke-width="3.2"/>
      <line x1="106" y1="48" x2="106" y2="96" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <path d="M106 96L98 130M106 96L114 130" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
      <!-- Orbit Guide Circle -->
      <circle cx="106" cy="58" r="38" stroke="#C85A32" stroke-opacity="0.32" stroke-width="2" stroke-dasharray="4 4"/>
      <!-- 360 Rotating Arm -->
      <g>
        <animateTransform attributeName="transform" type="rotate" from="0 106 58" to="-360 106 58" dur="4.6s" repeatCount="indefinite"/>
        <line x1="106" y1="58" x2="106" y2="95" stroke="#C85A32" stroke-width="5" stroke-linecap="round"/>
        <circle cx="106" cy="58" r="5" fill="#C85A32"/>
      </g>
    `, 'Animated 360-degree controlled shoulder circle'),

    'sh-sternum-opener': () => wrapSvgScene(`
      <!-- Doorway Frame -->
      <rect x="68" y="18" width="84" height="114" stroke="currentColor" stroke-opacity="0.25" stroke-width="3"/>
      <g>
        <animateTransform attributeName="transform" type="scale" values="1 1; 1.04 1.02; 1 1" additive="sum" dur="4s" repeatCount="indefinite"/>
        <circle cx="110" cy="40" r="11" stroke="currentColor" stroke-width="3.2"/>
        <line x1="110" y1="52" x2="110" y2="100" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
        <path d="M110 100L98 130M110 100L122 130" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
        <!-- Forearms on Frame + Open Chest Glow -->
        <path d="M96 62L70 66V44M124 62L150 66V44" stroke="#C85A32" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="110" cy="64" r="6" fill="#C85A32" fill-opacity="0.7">
          <animate attributeName="r" values="4;8;4" dur="4s" repeatCount="indefinite"/>
        </circle>
      </g>
    `, 'Animated doorway pectoral and sternum opener'),

    'sh-posterior-capsule': () => wrapSvgScene(`
      <circle cx="110" cy="38" r="12" stroke="currentColor" stroke-width="3.2"/>
      <path d="M84 128V64C84 58 94 55 110 55C126 55 136 58 136 64V128" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
      <circle cx="88" cy="64" r="5" fill="#C85A32"/>
      <!-- Arm Drawing Smoothly Across Chest -->
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 8 -2; 8 -2; 0 0" keyTimes="0; 0.35; 0.75; 1" dur="4s" repeatCount="indefinite"/>
        <line x1="88" y1="65" x2="138" y2="68" stroke="#C85A32" stroke-width="5" stroke-linecap="round"/>
        <path d="M124 84L120 62" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>
      </g>
    `, 'Animated cross-body posterior shoulder stretch'),

    // ---- SPINE ----
    'sp-open-book': () => wrapSvgScene(`
      <!-- Side-Lying Figure on Mat -->
      <circle cx="58" cy="112" r="10" stroke="currentColor" stroke-width="3"/>
      <line x1="68" y1="116" x2="122" y2="118" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <!-- Stacked Bent Knees -->
      <path d="M122 118L148 98L168 122" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Bottom Arm Fixed Forward -->
      <line x1="84" y1="116" x2="132" y2="116" stroke="currentColor" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round"/>
      <!-- Top Arm Arcing Open 160 Degrees Like a Book -->
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 84 116; -145 84 116; -145 84 116; 0 84 116" keyTimes="0; 0.42; 0.72; 1" dur="4.5s" repeatCount="indefinite"/>
        <line x1="84" y1="116" x2="132" y2="116" stroke="#C85A32" stroke-width="5" stroke-linecap="round"/>
        <circle cx="84" cy="116" r="5" fill="#C85A32"/>
      </g>
      <path d="M130 102C122 72 90 62 56 76" stroke="#C85A32" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="4 3"/>
    `, 'Animated open-book thoracic spine rotation arcing arm overhead'),

    'sp-cat-cow': () => wrapSvgScene(`
      <!-- Quadruped Arms & Knees -->
      <line x1="74" y1="78" x2="74" y2="130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <line x1="146" y1="80" x2="146" y2="130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <line x1="146" y1="130" x2="170" y2="130" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
      <!-- Morphing Spine Wave (Cat Round <-> Cow Arch) -->
      <path stroke="#C85A32" stroke-width="6.5" stroke-linecap="round" fill="none">
        <animate attributeName="d"
          values="M74 78 Q110 50 146 80; M74 78 Q110 100 146 80; M74 78 Q110 50 146 80"
          dur="4.4s" repeatCount="indefinite"/>
      </path>
      <!-- Head Tilting Down & Up with Breath -->
      <circle r="10" stroke="currentColor" stroke-width="3.2" cx="58">
        <animate attributeName="cy" values="86; 68; 86" dur="4.4s" repeatCount="indefinite"/>
      </circle>
    `, 'Animated segmental cat-cow spinal wave'),

    'sp-seated-rotation': () => wrapSvgScene(`
      <!-- Chair Profile -->
      <path d="M84 62V130M84 98H126V130" stroke="currentColor" stroke-opacity="0.32" stroke-width="3.5" stroke-linecap="round"/>
      <!-- Seated Lower Body Fixed -->
      <path d="M96 94H132L136 130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Torso & Crossed Shoulders Rotating -->
      <circle cx="98" cy="36" r="10.5" stroke="currentColor" stroke-width="3.2"/>
      <line x1="98" y1="48" x2="98" y2="94" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <g>
        <animateTransform attributeName="transform" type="translate" values="-10 0; 12 0; -10 0" dur="3.8s" repeatCount="indefinite"/>
        <line x1="80" y1="62" x2="116" y2="62" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round"/>
        <circle cx="98" cy="62" r="4.5" fill="#C85A32"/>
      </g>
    `, 'Animated seated thoracic rotation on chair'),

    'sp-lateral-arc': () => wrapSvgScene(`
      <!-- Standing Legs Fixed -->
      <path d="M100 94L92 130M120 94L128 130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <!-- Upper Body & Overhead Arm Arcing Sideways -->
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 110 94; 20 110 94; 20 110 94; 0 110 94" keyTimes="0; 0.4; 0.72; 1" dur="4.2s" repeatCount="indefinite"/>
        <line x1="110" y1="94" x2="110" y2="52" stroke="#C85A32" stroke-width="6" stroke-linecap="round"/>
        <circle cx="110" cy="38" r="11" stroke="currentColor" stroke-width="3.2"/>
        <!-- Overhead Arcing Arm -->
        <path d="M98 56C92 34 102 18 124 16" stroke="#C85A32" stroke-width="4.5" stroke-linecap="round"/>
      </g>
    `, 'Animated lateral ribcage and side waist arc'),

    // ---- HIPS ----
    'hp-flexor-tilt': () => wrapSvgScene(`
      <!-- Back Kneeling Leg & Front Planted Foot -->
      <path d="M92 130H64" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 11 0; 11 0; 0 0" keyTimes="0; 0.4; 0.75; 1" dur="4.2s" repeatCount="indefinite"/>
        <circle cx="104" cy="36" r="10.5" stroke="currentColor" stroke-width="3.2"/>
        <!--Overhead Reach Arm -->
        <line x1="104" y1="54" x2="98" y2="18" stroke="#C85A32" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="104" y1="48" x2="104" y2="92" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
        <!-- Hip Socket Highlight -->
        <circle cx="104" cy="92" r="6" fill="#C85A32"/>
        <!-- Back Thigh to Knee & Front Lunge Leg -->
        <line x1="104" y1="92" x2="92" y2="130" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M104 92L140 92L142 130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    `, 'Animated half-kneeling hip flexor tilt and reach'),

    'hp-90-90': () => wrapSvgScene(`
      <!-- Seated Upright Torso -->
      <circle cx="110" cy="40" r="11" stroke="currentColor" stroke-width="3.2"/>
      <line x1="110" y1="52" x2="110" y2="104" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <path d="M96 68L76 128M124 68L144 128" stroke="currentColor" stroke-opacity="0.35" stroke-width="4" stroke-linecap="round"/>
      <!-- Windshield Wiper 90/90 Knees Sweeping Left & Right -->
      <g>
        <animateTransform attributeName="transform" type="skewX" values="-22; 22; -22" dur="4.2s" repeatCount="indefinite"/>
        <path d="M96 126L96 96L110 116L126 96L126 126" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <circle cx="98" cy="112" r="4.5" fill="#C85A32"/>
      <circle cx="122" cy="112" r="4.5" fill="#C85A32"/>
    `, 'Animated 90/90 hip internal and external windshield switches'),

    'hp-figure-four': () => wrapSvgScene(`
      <!-- Chair -->
      <path d="M78 62V130M78 98H122V130" stroke="currentColor" stroke-opacity="0.32" stroke-width="3.5" stroke-linecap="round"/>
      <!-- Seated Legs with Crossed Figure-4 Ankle -->
      <path d="M92 94H132L134 130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="94" y1="94" x2="128" y2="88" stroke="#C85A32" stroke-width="5" stroke-linecap="round"/>
      <circle cx="94" cy="94" r="5.5" fill="#C85A32"/>
      <!-- Tall Torso Hinging Forward from Hip Crease -->
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 92 94; 24 92 94; 24 92 94; 0 92 94" keyTimes="0; 0.38; 0.74; 1" dur="4.2s" repeatCount="indefinite"/>
        <line x1="92" y1="94" x2="92" y2="48" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
        <circle cx="92" cy="35" r="10.5" stroke="currentColor" stroke-width="3.2"/>
      </g>
    `, 'Animated seated figure-4 hip and glute hinge'),

    'hp-standing-cars': () => wrapSvgScene(`
      <!-- Wall Support -->
      <line x1="56" y1="24" x2="56" y2="132" stroke="currentColor" stroke-opacity="0.3" stroke-width="3.5"/>
      <circle cx="102" cy="34" r="11" stroke="currentColor" stroke-width="3.2"/>
      <line x1="102" y1="46" x2="102" y2="88" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <line x1="102" y1="58" x2="58" y2="62" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      <!-- Standing Leg -->
      <line x1="98" y1="88" x2="98" y2="130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <!-- Active Working Hip Circle -->
      <circle cx="106" cy="88" r="5.5" fill="#C85A32"/>
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 106 88; -68 106 88; 28 106 88; 0 106 88" dur="4.4s" repeatCount="indefinite"/>
        <path d="M106 88L114 112L108 126" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    `, 'Animated wall-supported standing hip circle'),

    // ---- KNEES ----
    'kn-terminal-ext': () => wrapSvgScene(`
      <!-- Chair -->
      <path d="M74 58V130M74 96H120V130" stroke="currentColor" stroke-opacity="0.32" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="88" cy="36" r="10.5" stroke="currentColor" stroke-width="3.2"/>
      <line x1="88" y1="48" x2="88" y2="92" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <line x1="88" y1="92" x2="124" y2="92" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <circle cx="124" cy="92" r="5.5" fill="#C85A32"/>
      <!-- Lower Leg Extending Straight & Holding -->
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 124 92; -82 124 92; -82 124 92; 0 124 92" keyTimes="0; 0.32; 0.72; 1" dur="4.2s" repeatCount="indefinite"/>
        <path d="M124 92L126 128L135 128" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    `, 'Animated seated terminal knee extension and quad hold'),

    'kn-hamstring-glide': () => wrapSvgScene(`
      <!-- Supine Figure on Mat -->
      <circle cx="56" cy="118" r="10" stroke="currentColor" stroke-width="3.2"/>
      <line x1="68" y1="122" x2="120" y2="122" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <line x1="120" y1="122" x2="174" y2="126" stroke="currentColor" stroke-opacity="0.45" stroke-width="5" stroke-linecap="round"/>
      <!-- Vertical Thigh Held at 90 Degrees -->
      <line x1="120" y1="122" x2="118" y2="82" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <line x1="84" y1="120" x2="116" y2="94" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="118" cy="82" r="5" fill="#C85A32"/>
      <!-- Lower Leg Extending Smoothly Toward Ceiling -->
      <g>
        <animateTransform attributeName="transform" type="rotate" values="80 118 82; 6 118 82; 6 118 82; 80 118 82" keyTimes="0; 0.4; 0.7; 1" dur="4s" repeatCount="indefinite"/>
        <line x1="118" y1="82" x2="118" y2="42" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round"/>
      </g>
    `, 'Animated active supine hamstring extension toward ceiling'),

    'kn-supported-squat': () => wrapSvgScene(`
      <!-- Sturdy Countertop / Post -->
      <path d="M62 72V132M50 72H76" stroke="currentColor" stroke-opacity="0.38" stroke-width="4" stroke-linecap="round"/>
      <!-- Squatting Figure Holding Countertop -->
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 0 24; 0 24; 0 0" keyTimes="0; 0.38; 0.72; 1" dur="4.4s" repeatCount="indefinite"/>
        <circle cx="124" cy="36" r="10.5" stroke="currentColor" stroke-width="3.2"/>
        <line x1="124" y1="48" x2="128" y2="88" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
        <line x1="124" y1="56" x2="74" y2="66" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
        <circle cx="128" cy="88" r="5" fill="#C85A32"/>
      </g>
      <!-- Knees & Ankles Bending with Heels Flat -->
      <path stroke="#C85A32" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <animate attributeName="d"
          values="M128 88 L118 110 L120 130; M128 112 L104 108 L120 130; M128 112 L104 108 L120 130; M128 88 L118 110 L120 130"
          keyTimes="0; 0.38; 0.72; 1" dur="4.4s" repeatCount="indefinite"/>
      </path>
    `, 'Animated countertop-supported heels-down squat'),

    // ---- ANKLES ----
    'ak-knee-wall': () => wrapSvgScene(`
      <!-- Wall on Right -->
      <line x1="164" y1="24" x2="164" y2="132" stroke="currentColor" stroke-opacity="0.4" stroke-width="4"/>
      <!-- Planted Front Foot Flat -->
      <line x1="124" y1="130" x2="148" y2="130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="126" cy="128" r="5" fill="#C85A32"/>
      <!-- Shin & Knee Gliding Forward to Touch Wall -->
      <path stroke="#C85A32" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <animate attributeName="d"
          values="M104 38 L104 86 L128 104 L126 128; M118 42 L118 88 L160 102 L126 128; M118 42 L118 88 L160 102 L126 128; M104 38 L104 86 L128 104 L126 128"
          keyTimes="0; 0.4; 0.7; 1" dur="3.8s" repeatCount="indefinite"/>
      </path>
      <!-- Back Leg -->
      <line x1="110" y1="88" x2="76" y2="130" stroke="currentColor" stroke-opacity="0.5" stroke-width="5" stroke-linecap="round"/>
    `, 'Animated knee-to-wall weight-bearing ankle dorsiflexion'),

    'ak-circles-toe-yoga': () => wrapSvgScene(`
      <!-- Seated Leg & Highlighted Ankle Joint -->
      <path d="M64 88H116L132 108" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="132" cy="108" r="5.5" fill="#C85A32"/>
      <!-- Orbit Guide -->
      <circle cx="148" cy="108" r="22" stroke="#C85A32" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="4 3"/>
      <!-- Foot Drawing Full Slow Circles -->
      <g>
        <animateTransform attributeName="transform" type="rotate" from="0 132 108" to="360 132 108" dur="3.6s" repeatCount="indefinite"/>
        <line x1="132" y1="108" x2="156" y2="98" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round"/>
      </g>
    `, 'Animated full-range ankle circles and calf pump'),

    'ak-clock-reach': () => wrapSvgScene(`
      <circle cx="110" cy="32" r="10.5" stroke="currentColor" stroke-width="3.2"/>
      <line x1="110" y1="44" x2="110" y2="86" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <line x1="90" y1="58" x2="130" y2="58" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Rooted Standing Leg -->
      <line x1="106" y1="86" x2="106" y2="130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="106" cy="128" r="4.5" fill="#C85A32"/>
      <!-- Free Leg Tapping Forward, Side, Back -->
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 114 86; -32 114 86; 0 114 86; 28 114 86; 0 114 86" dur="4.6s" repeatCount="indefinite"/>
        <line x1="114" y1="86" x2="122" y2="126" stroke="#C85A32" stroke-width="5" stroke-linecap="round"/>
      </g>
    `, 'Animated single-leg balance and 3-point clock reach'),

    // ---- WARM-UPS ----
    'wu-neck-scapula': () => wrapSvgScene(`
      <circle cx="110" cy="40" r="12" stroke="currentColor" stroke-width="3.2"/>
      <path d="M76 128C80 96 92 84 110 84C128 84 140 96 144 128" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <!-- Rolling Shoulders Orbit -->
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 2; 0 -6; 0 2" dur="2.4s" repeatCount="indefinite"/>
        <circle cx="84" cy="88" r="6" fill="#C85A32"/>
        <circle cx="136" cy="88" r="6" fill="#C85A32"/>
      </g>
    `, 'Animated warm-up shoulder rolls and neck glides'),

    'wu-thoracic-wave': () => wrapSvgScene(`
      <circle cx="110" cy="34" r="11" stroke="currentColor" stroke-width="3.2"/>
      <line x1="110" y1="46" x2="110" y2="92" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <path d="M104 92L90 130M116 92L130 130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <g>
        <animateTransform attributeName="transform" type="translate" values="-16 0; 16 0; -16 0" dur="2.8s" repeatCount="indefinite"/>
        <path d="M78 64Q110 74 142 64" stroke="#C85A32" stroke-width="5" stroke-linecap="round"/>
      </g>
    `, 'Animated warm-up torso sway and arm swing'),

    'wu-hip-march': () => wrapSvgScene(`
      <circle cx="110" cy="32" r="10.5" stroke="currentColor" stroke-width="3.2"/>
      <line x1="110" y1="44" x2="110" y2="86" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <line x1="104" y1="86" x2="102" y2="130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 114 86; -58 114 86; 0 114 86" dur="2.2s" repeatCount="indefinite"/>
        <path d="M114 86L124 108L122 128" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="114" cy="86" r="5" fill="#C85A32"/>
      </g>
    `, 'Animated warm-up alternating standing hip march'),

    'wu-ankle-calf-pump': () => wrapSvgScene(`
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 0 -10; 0 0" dur="2.4s" repeatCount="indefinite"/>
        <circle cx="110" cy="34" r="10.5" stroke="currentColor" stroke-width="3.2"/>
        <line x1="110" y1="46" x2="110" y2="88" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
        <line x1="110" y1="88" x2="110" y2="124" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
        <circle cx="110" cy="124" r="5" fill="#C85A32"/>
      </g>
      <line x1="108" y1="128" x2="128" y2="130" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round"/>
    `, 'Animated warm-up heel-to-toe calf pump'),

    // ---- TEAR-DOWNS ----
    'td-neck-shoulder-melt': () => wrapSvgScene(`
      <!-- Expanding Calm Breath Halo -->
      <circle cx="110" cy="78" r="26" fill="#1F4D3D" fill-opacity="0.14">
        <animate attributeName="r" values="20; 38; 20" dur="5.6s" repeatCount="indefinite"/>
      </circle>
      <circle cx="110" cy="42" r="12" stroke="currentColor" stroke-width="3.2"/>
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 -2; 0 5; 0 -2" dur="5.6s" repeatCount="indefinite"/>
        <path d="M74 126C80 96 92 86 110 86C128 86 140 96 146 126" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round"/>
      </g>
    `, 'Animated tear-down long-exhale shoulder melt'),

    'td-counter-decompression': () => wrapSvgScene(`
      <!-- Countertop -->
      <path d="M62 76V132M48 76H76" stroke="currentColor" stroke-opacity="0.38" stroke-width="4" stroke-linecap="round"/>
      <!-- Flat Traction Hinge -->
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 6 0; 0 0" dur="4.8s" repeatCount="indefinite"/>
        <line x1="74" y1="76" x2="146" y2="78" stroke="#C85A32" stroke-width="6" stroke-linecap="round"/>
        <circle cx="96" cy="72" r="9.5" stroke="currentColor" stroke-width="3"/>
        <line x1="146" y1="78" x2="142" y2="130" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      </g>
    `, 'Animated tear-down countertop spinal traction decompression'),

    'td-supine-knees-breath': () => wrapSvgScene(`
      <circle cx="62" cy="118" r="10" stroke="currentColor" stroke-width="3.2"/>
      <line x1="74" y1="122" x2="130" y2="122" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 126 122; -10 126 122; 0 126 122" dur="4.8s" repeatCount="indefinite"/>
        <path d="M130 122L106 90L138 96" stroke="#C85A32" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="90" y1="118" x2="112" y2="94" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      </g>
    `, 'Animated tear-down supine knee-to-chest lumbar settle'),

    'td-ankle-diaphragm-reset': () => wrapSvgScene(`
      <circle cx="110" cy="76" r="24" fill="#C85A32" fill-opacity="0.13">
        <animate attributeName="r" values="18; 34; 18" dur="5.2s" repeatCount="indefinite"/>
      </circle>
      <circle cx="62" cy="114" r="10" stroke="currentColor" stroke-width="3.2"/>
      <line x1="74" y1="120" x2="170" y2="122" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>
      <g>
        <animateTransform attributeName="transform" type="rotate" values="-8 170 122; 8 170 122; -8 170 122" dur="2.6s" repeatCount="indefinite"/>
        <line x1="170" y1="122" x2="174" y2="104" stroke="#C85A32" stroke-width="5" stroke-linecap="round"/>
      </g>
    `, 'Animated tear-down leg shake-out and calm diaphragmatic reset')
  };

  function getExerciseAnimationSvg(exerciseId, fallbackName) {
    const fn = ANIMATIONS[exerciseId];
    if (fn) return fn();
    return ANIMATIONS['wu-thoracic-wave']();
  }

  /* ------------------------------------------------------------------------
     2. PROCEDURAL MOTIVATING STUDIO MUSIC ENGINE (Web Audio API)
     Warm chords, uplifting rhythm, offline-ready, with auto voice-ducking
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

    // Warm D Major 9 / B Minor 7 / G Major 7 / A69 motivating chord progression
    const CHORDS = [
      [146.83, 220.0, 277.18, 329.63, 369.99], // Dmaj9
      [123.47, 185.0, 220.0, 293.66, 369.99],  // Bm9
      [98.0, 196.0, 246.94, 293.66, 369.99],   // Gmaj7
      [110.0, 220.0, 246.94, 329.63, 369.99]   // Asus4/6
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
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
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
        // Motivating 102 BPM Studio Groove: warm chord stabs, bass pulse & shaker
        if (subStep === 0) {
          playWarmNote(chord[0], 1.4, 'sine', 0.24, 400); // Warm sub-bass
          chord.slice(1).forEach((f) => playWarmNote(f, 1.8, 'triangle', 0.075, 1300));
        } else if (subStep === 4) {
          playWarmNote(chord[0] * 1.5, 0.7, 'sine', 0.14, 500);
          playWarmNote(chord[3], 0.9, 'triangle', 0.06, 1400);
        }
        if (subStep % 2 === 0) {
          playWarmNote(chord[1 + (subStep / 2) % 4] * 2, 0.38, 'sine', 0.045, 1800);
        }
        playSoftShaker(subStep % 2 === 0 ? 0.045 : 0.022);
      } else if (currentStyle === 'zen') {
        // Lush slow ambient pad + gentle bell arpeggio
        if (subStep === 0) {
          chord.forEach((f) => playWarmNote(f, 3.4, 'sine', 0.075, 900));
        }
        if (subStep === 2 || subStep === 5) {
          const note = chord[1 + (stepCount % 4)] * 2;
          playWarmNote(note, 1.5, 'sine', 0.05, 1600);
        }
      } else if (currentStyle === 'acoustic') {
        // Uplifting plucked pentatonic harp/kalimba
        const arpNote = chord[(stepCount * 2) % chord.length] * (subStep % 3 === 0 ? 2 : 1);
        playWarmNote(arpNote, 0.75, 'triangle', 0.095, 1650);
        if (subStep === 0) {
          playWarmNote(chord[0], 2.0, 'sine', 0.16, 450);
        }
      } else if (currentStyle === 'deep') {
        // Deep calm breathing drone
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
        currentStyle === 'motivating'
          ? 294 // ~102 BPM eighth-note pulse
          : currentStyle === 'acoustic'
          ? 325
          : 440;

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
     3. SPOKEN VOICE COACH ENGINE (Web Speech API + Profile Selection)
     ------------------------------------------------------------------------ */
  const VOICE_PROFILES = [
    { id: 'calm', label: 'Calm Studio Coach (Recommended)', rate: 0.96, pitch: 1.0, preferGender: 'female' },
    { id: 'motivating', label: 'Motivating Trainer (Upbeat)', rate: 1.04, pitch: 1.06, preferGender: 'female' },
    { id: 'steady', label: 'Steady Deep Coach', rate: 0.95, pitch: 0.86, preferGender: 'male' },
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
        const maleMatch = pool.find((v) => /male|daniel|david|alex|guy|james|arthur|google uk english male/i.test(v.name));
        if (maleMatch) return maleMatch;
      } else if (preferGender === 'female') {
        const femaleMatch = pool.find((v) => /female|samantha|victoria|karen|siri|zira|aria|jenny|google us english|google uk english female/i.test(v.name));
        if (femaleMatch) return femaleMatch;
      }
      return pool[0];
    }

    function speak(text, opts = {}) {
      if (profileId === 'off' || !text) {
        if (opts.onDone) opts.onDone();
        return;
      }
      if (!('speechSynthesis' in window)) {
        if (opts.onDone) opts.onDone();
        return;
      }

      try {
        if (opts.interrupt !== false) {
          window.speechSynthesis.cancel();
        }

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

        utter.onstart = () => {
          MusicEngine.duck(true);
        };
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
    getExerciseAnimationSvg,
    MusicEngine,
    VoiceCoach
  };
})();
