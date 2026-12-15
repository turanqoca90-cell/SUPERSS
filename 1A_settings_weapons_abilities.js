import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// ---------- SETTINGS (tweak these) ----------
const SPEED = 9, JUMP = 11, GRAVITY = 25, DASH_SPEED = 30, DASH_TIME = 0.15, DASH_CD = 3;
const WALL_JUMP = 11, WALL_PUSH = 9, WALL_BOOST = 4, WALL_MAX = 18, MAX_WALL_JUMPS = 3;
const SLIDE_TIME = 0.8, SLIDE_SPEED = 14, SLIDE_DECEL = 11, SLIDE_CD = 1.2;
// PERFECT SLIDE CHAIN: slide jump, then press slide just before landing (within CHAIN_AIR height) = perfect slide: speed x CHAIN_BOOST + CHAIN_ADD (max CHAIN_MAX), barely slows down (CHAIN_DECEL). Slide jump out of it and repeat to keep stacking.
const CHAIN_AIR = 2.2, CHAIN_BOOST = 1.12, CHAIN_ADD = 2, CHAIN_MAX = 36, CHAIN_DECEL = 0.25, CHAIN_KEEP = 2.4;
const PERFECT_WIN = 0.3, PERFECT_GRACE = 0.15; // time a dash or jump in the last 0.3s of a slide (or just after) for a boost
const SLAM_SPEED = 22, SLAM_MAX = 32; // pressing slide in the air dives down
const PAD_Y = 5, PAD_SPEED = 28, PAD_UP = 7; // launch pads on walls
const MAX_BONUS = 18; // speed damage cap: 0.5 per speed, so a max perfect slide (36 speed) now reaches the full 18 (it used to cap at 12 = speed 24)
// ---------- WEAPONS (picked at the start of every round) ----------
// mag, delay (s between shots), reload (s), pellets per shot, spread, head / body damage per pellet,
// sb = how much of the speed damage bonus it gets, kick = recoil size, len = length of the bot gun
// icon = rectangles [x, y, w, h] for the pick screen, fp = first-person parts [w, h, d, color, x, y, z], muzzle = flash z
const WEAPONS = [
  { name: 'REVOLVER', tag: 'Headshot = one shot', mag: 6, delay: 0.6, reload: 1.8, pellets: 1, spread: 0, head: 100, body: 34, sb: 1, kick: 1, len: 1, muzzle: -0.45,
    icon: [[30, 10, 52, 7], [18, 8, 24, 13], [32, 5, 13, 4], [20, 21, 9, 16], [8, 21, 12, 7]],
    fp: [[0.05, 0.06, 0.36, 0x9ca3af, 0, 0.02, -0.22], [0.02, 0.035, 0.03, 0xfacc15, 0, 0.07, -0.38], [0.09, 0.09, 0.2, 0x4b5563, 0, -0.01, 0.04], [0.12, 0.12, 0.13, 0x6b7280, 0, 0, 0.01], [0.07, 0.2, 0.09, 0x78350f, 0, -0.14, 0.14]], drumAt: 3 },
  { name: 'SHOTGUN', tag: '8 pellets, close range', mag: 2, delay: 0.9, reload: 2.2, pellets: 8, spread: 0.07, head: 20, body: 9, sb: 0.1, kick: 1.2, len: 1.5, muzzle: -0.75,
    icon: [[12, 11, 80, 6], [12, 18, 68, 5], [0, 15, 20, 13], [44, 23, 20, 7], [20, 28, 7, 8]],
    fp: [[0.05, 0.05, 0.7, 0x4b5563, 0, 0.03, -0.35], [0.05, 0.04, 0.6, 0x374151, 0, -0.02, -0.3], [0.09, 0.07, 0.2, 0x78350f, 0, -0.06, -0.35], [0.09, 0.1, 0.3, 0x6b7280, 0, 0, 0.05], [0.07, 0.16, 0.09, 0x78350f, 0, -0.12, 0.16]] },
  { name: 'SMG', tag: 'Very fast fire', mag: 24, delay: 0.09, reload: 1.6, pellets: 1, spread: 0.035, head: 30, body: 8, sb: 0.3, kick: 0.25, len: 0.9, muzzle: -0.5,
    icon: [[14, 11, 52, 12], [66, 13, 26, 5], [36, 23, 8, 15], [22, 23, 8, 11], [0, 13, 14, 5], [40, 7, 14, 4]],
    fp: [[0.08, 0.1, 0.35, 0x374151, 0, 0, -0.05], [0.04, 0.04, 0.25, 0x9ca3af, 0, 0.01, -0.33], [0.05, 0.2, 0.07, 0x111827, 0, -0.15, -0.05], [0.07, 0.16, 0.08, 0x1f2937, 0, -0.12, 0.1], [0.02, 0.03, 0.03, 0xfacc15, 0, 0.07, -0.18]] },
  { name: 'RIFLE', tag: 'Slow and heavy', mag: 12, delay: 0.38, reload: 2.3, pellets: 1, spread: 0.02, head: 57, body: 19, sb: 0.6, kick: 0.8, len: 1.5, muzzle: -0.72,
    icon: [[20, 12, 50, 9], [70, 14, 28, 4], [0, 11, 22, 13], [40, 21, 9, 14], [34, 7, 18, 4], [28, 21, 7, 11]],
    fp: [[0.08, 0.1, 0.5, 0x4b5563, 0, 0, -0.1], [0.04, 0.04, 0.4, 0x9ca3af, 0, 0.01, -0.5], [0.07, 0.1, 0.25, 0x78350f, 0, -0.03, 0.25], [0.05, 0.18, 0.08, 0x111827, 0, -0.14, -0.1], [0.04, 0.05, 0.12, 0x111827, 0, 0.08, -0.15]] },
  { name: 'SNIPER', tag: 'Slow, huge damage', mag: 3, delay: 1.3, reload: 2.6, pellets: 1, spread: 0, head: 100, body: 65, sb: 0.5, kick: 1, len: 2, muzzle: -1.05,
    icon: [[30, 16, 68, 3], [12, 12, 32, 9], [28, 5, 30, 6], [0, 11, 14, 12], [20, 21, 6, 11], [34, 21, 8, 8]],
    fp: [[0.08, 0.1, 0.55, 0x374151, 0, 0, -0.1], [0.035, 0.035, 0.7, 0x9ca3af, 0, 0.01, -0.7], [0.06, 0.06, 0.3, 0x111827, 0, 0.1, -0.15], [0.07, 0.12, 0.3, 0x1f2937, 0, -0.03, 0.28]] },
  { name: 'PISTOL', tag: 'Light and quick', mag: 12, delay: 0.26, reload: 1.2, pellets: 1, spread: 0.01, head: 50, body: 14, sb: 0.8, kick: 0.6, len: 0.7, muzzle: -0.33,
    icon: [[22, 9, 46, 10], [68, 11, 16, 5], [26, 19, 13, 17], [30, 4, 5, 4], [62, 4, 5, 4]],
    fp: [[0.06, 0.07, 0.3, 0x6b7280, 0, 0.02, -0.15], [0.06, 0.16, 0.08, 0x1f2937, 0, -0.1, 0.0], [0.02, 0.03, 0.03, 0xfacc15, 0, 0.07, -0.28]] },
  { name: 'AK47', tag: 'Accurate all-rounder', mag: 12, delay: 0.2, reload: 2, pellets: 1, spread: 0.012, head: 58, body: 16, sb: 0.6, kick: 0.45, len: 1.5, muzzle: -0.74,
    icon: [[18, 12, 48, 8], [66, 13, 28, 4], [0, 11, 20, 12], [30, 20, 9, 14], [38, 26, 9, 10], [50, 8, 20, 5], [24, 20, 7, 11]],
    fp: [[0.08, 0.1, 0.45, 0x4b5563, 0, 0, -0.1], [0.04, 0.04, 0.4, 0x9ca3af, 0, 0.01, -0.5], [0.07, 0.06, 0.28, 0x92400e, 0, -0.01, -0.4], [0.07, 0.11, 0.25, 0x92400e, 0, -0.03, 0.25], [0.05, 0.2, 0.08, 0x111827, 0, -0.15, -0.05], [0.05, 0.1, 0.08, 0x111827, 0, -0.24, 0]] },
  { name: 'RAYGUN', tag: 'Hold for a beam. 0.45 dmg per tick', mag: 300, delay: 0.017, reload: 2.4, pellets: 1, spread: 0, head: 0.45, body: 0.45, sb: 0, kick: 0, len: 1.1, muzzle: -0.46, beam: true,
    icon: [[20, 10, 46, 12], [66, 12, 24, 8], [34, 22, 9, 14], [26, 4, 26, 5], [50, 24, 16, 4]],
    fp: [[0.09, 0.1, 0.32, 0xe5e7eb, 0, 0, -0.1], [0.05, 0.05, 0.2, 0xff5ad9, 0, 0.01, -0.34], [0.1, 0.03, 0.18, 0xef4444, 0, 0.07, -0.05], [0.07, 0.16, 0.08, 0x1f2937, 0, -0.12, 0.08]] },
];

// ---------- ABILITIES (picked every round, after the weapon; press E / the ABILITY button) ----------
// cd = seconds before the next use, uses = how many times per round, short = label on the HUD button, svg = pick screen icon
const GRAPPLE_RANGE = 45, GRAPPLE_SPEED = 34, GRAPPLE_TIME = 1.4, GRAPPLE_MAX_Y = 6.5; // max height keeps wall tops out of reach
const SMOKE_R = 11.4, SMOKE_LIFE = 9, SMOKE_THROW = 17, SMOKE_SEE = 0.1; // cloud size (3x the old 3.8), seconds it lasts, throw speed, puff opacity for the thrower's team (low = about 80% see-through)
const MOLOTOV_R = 9, MOLOTOV_LIFE = 7, MOLOTOV_DPS = 14, MOLOTOV_THROW = 22; // giant fire zone: radius, seconds, damage/s to enemies, throw speed
const IMPLANT_TIME = 3, IMPLANT_MULT = 2, GHOST_LIFE = 0.55; // implant: seconds, speed multiplier, afterimage lifetime
const RAY_TICK = 1 / 60; // raygun: damage is dealt once per tick (a tick is 1/60 s)
const BOOST_SPEED = 26, BOOST_UP = 8, BOOST_MAX = 3; // placed boost pads: launch speed, upward kick, pads each player can have out
const LAUNCH_UP = 21; // launch ability: upward speed (about 8.8 m high), works on the ground and in the air
const STIM_HEAL = 50, TELE_WIND = 1; // stim health, teleporter wind-up seconds
const ABILITIES = [
  { id: 'grapple', name: 'GRAPPLE', short: 'HOOK', tag: 'Hook a wall and pull yourself in', cd: 5, uses: Infinity, color: '#22d3ee',
    svg: '<rect x="8" y="26" width="46" height="4" rx="2" transform="rotate(-20 8 28)"/><path d="M70 4h8v16a10 10 0 0 1-20 0h6a4 4 0 0 0 8 0z"/>' },
  { id: 'smoke', name: 'SMOKE', short: 'SMOKE', tag: 'Huge cloud: enemies are blind, your team sees through', cd: 2, uses: 2, color: '#cbd5e1',
    svg: '<circle cx="32" cy="24" r="12"/><circle cx="52" cy="17" r="14"/><circle cx="70" cy="25" r="11"/>' },
  { id: 'boost', name: 'BOOST PAD', short: 'BOOST', tag: 'Place a pad that flings you forward', cd: 1.5, uses: 3, color: '#4ade80',
    svg: '<rect x="14" y="33" width="72" height="5" rx="2"/><path d="M50 3l17 18H57v9H43v-9H33z"/>' },
  { id: 'stim', name: 'STIM', short: 'STIM', tag: '+50 health', cd: 2, uses: 2, color: '#f472b6',
    svg: '<path d="M43 3h14v11h11v14H57v11H43V28H32V14h11z"/>' },
  { id: 'tele', name: 'TELEPORTER', short: 'TELE', tag: 'Back to spawn after 1s. One use', cd: 0, uses: 1, color: '#c084fc',
    svg: '<circle cx="50" cy="20" r="15" fill="none" stroke="#e2e8f0" stroke-width="5"/><circle cx="50" cy="20" r="6"/>' },
  { id: 'molotov', name: 'MOLOTOV', short: 'FIRE', tag: 'Giant fire zone that burns enemies', cd: 3, uses: 2, color: '#fb923c',
    svg: '<rect x="45" y="10" width="10" height="9"/><path d="M40 20h20l4 6v12H36V26z"/><path d="M50 0c7 4 7 8 0 10-7-2-7-6 0-10z"/>' },
  { id: 'implant', name: 'IMPLANT', short: 'IMPLANT', tag: '2x speed for 3s, leaves blue afterimages', cd: 4, uses: 2, color: '#38bdf8',
    svg: '<g transform="rotate(-20 12.0 30.0)"><rect x="6.5" y="25.5" width="11.0" height="9" rx="3"/><path d="M9.5 25.5l2.5 -6 2.5 6z"/></g><g transform="rotate(-13 24.7 20.0)"><rect x="18.9" y="15.5" width="11.7" height="9" rx="3"/><path d="M22.2 15.5l2.5 -6 2.5 6z"/></g><g transform="rotate(-7 37.4 12.7)"><rect x="31.2" y="8.2" width="12.3" height="9" rx="3"/><path d="M34.9 8.2l2.5 -6 2.5 6z"/></g><g transform="rotate(0 50.1 10.0)"><rect x="43.6" y="5.5" width="13.0" height="9" rx="3"/><path d="M47.6 5.5l2.5 -6 2.5 6z"/></g><g transform="rotate(7 62.8 12.7)"><rect x="56.6" y="8.2" width="12.3" height="9" rx="3"/><path d="M60.3 8.2l2.5 -6 2.5 6z"/></g><g transform="rotate(13 75.5 20.0)"><rect x="69.7" y="15.5" width="11.7" height="9" rx="3"/><path d="M73.0 15.5l2.5 -6 2.5 6z"/></g><g transform="rotate(20 88.2 30.0)"><rect x="82.7" y="25.5" width="11.0" height="9" rx="3"/><path d="M85.7 25.5l2.5 -6 2.5 6z"/></g>' },
  { id: 'launch', name: 'LAUNCH', short: 'LAUNCH', tag: 'Fling yourself high up, also in mid air', cd: 2.5, uses: 3, color: '#a3e635',
    svg: '<path d="M50 1l24 15-6 5-18-11-18 11-6-5z"/><path d="M50 17l24 15-6 5-18-11-18 11-6-5z"/>' }
];
const BOT_ABILITIES = [1, 2, 3, 4, 5, 6, 7]; // bots do not use the grapple

