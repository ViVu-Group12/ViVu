/* ==========================================================================
   ViVu prototype — data, icons, state and domain helpers
   (Traveler-only scope; see specs/_shared/business/scope-update.md)
   ========================================================================== */

const IMG = {
  danang: './assets/card-danang.jpg',
  hoian: './assets/card-hoian.jpg',
  halong: './assets/card-halong.jpg',
  hero: './assets/hero-halong.jpg',
  door: './assets/anhdoc1.jpg',
  door2: './assets/anhdoc2.avif',
};

/* ---------- tiny helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const vnd = (n) => `${Math.round(Number(n) || 0).toLocaleString('vi-VN')} ₫`;
const fmtT = (m) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
};

const ICONS = {
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  globe:
    '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  search: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  heart:
    '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  locate:
    '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
  compass:
    '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  right: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  arrowleft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  ext: '<path d="M7 17 17 7M8 7h9v9"/>',
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  trash:
    '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  bridge: '<path d="M2 19h20M4 19c0-6 3.6-10 8-10s8 4 8 10M8 19v-6M12 19V9M16 19v-6"/>',
  peaks: '<path d="m2 19 6-11 4 7 3-4 7 8z"/>',
  hills: '<path d="M3 18c1-5 4-8 9-8s8 3 9 8M3 18h18M8 18c.5-3 1.8-5 4-5s3.5 2 4 5"/>',
  lantern:
    '<path d="M9 2.5h6M10 2.5v2M14 2.5v2"/><rect x="6" y="4.5" width="12" height="12" rx="6"/><path d="M12 16.5v5"/>',
  waves:
    '<path d="M2 9c2.5-3 4.5-3 7 0s4.5 3 7 0 4-2 6-.5M2 16c2.5-3 4.5-3 7 0s4.5 3 7 0 4-2 6-.5"/>',
  utensils: '<path d="M4 3v7a2 2 0 0 0 4 0V3M6 3v18M20 3c-3 2-4 5-4 8h4v10"/>',
  bed: '<path d="M3 20V6M3 16h18v4M21 16v-4a3 3 0 0 0-3-3H10v7"/><circle cx="6.5" cy="12" r="1.5"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  dots: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
};
const ic = (name, size = 18, extra = '') =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${ICONS[name] || ''}</svg>`;
const star = (size = 13) =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="#f2b544"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
const logo = () =>
  `<span class="logo"><svg width="32" height="24" viewBox="0 0 32 24"><path d="M1 17 12 4l5 6 3-3.2L29 17z"/><path d="M3 21c3 0 3 1.6 6.4 1.6S12.6 21 16 21s3.2 1.6 6.6 1.6S25.8 21 29 21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span>ViVu</span></span>`;
const googleG = `<svg width="16" height="16" viewBox="0 0 48 48"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2 5-4.3 6.5v5.4h6.9c4-3.7 6.7-9.2 6.7-15.9z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-6.9-5.4c-2 1.3-4.5 2.1-7.6 2.1-5.8 0-10.8-3.9-12.5-9.2H4.4v5.6C8 41.4 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.5 28.2c-.5-1.3-.7-2.7-.7-4.2s.3-2.9.7-4.2v-5.6H4.4C2.9 17.2 2 20.5 2 24s.9 6.8 2.4 9.8l7.1-5.6z"/><path fill="#EA4335" d="M24 10.6c3.3 0 6.2 1.1 8.5 3.3l6.4-6.4C34.9 3.9 29.9 2 24 2 15.4 2 8 6.6 4.4 14.2l7.1 5.6c1.7-5.3 6.7-9.2 12.5-9.2z"/></svg>`;

/* ---------- catalog (discovery records, source-backed mock data) ---------- */
const PLACES = {
  dragon: {
    id: 'dragon',
    name: 'Dragon Bridge',
    title: 'Dragon Bridge · Han River',
    cat: 'Landmark',
    icon: 'bridge',
    rating: 4.7,
    count: 1420,
    desc: 'Iconic dragon bridge with weekend fire & water shows.',
    blurb: 'Golden beaches, Han River skyline & weekend fire shows.',
    area: 'Han River, Da Nang',
    address: 'Nguyen Van Linh St, Hai Chau District, Da Nang · Iconic Landmark',
    region: 'da nang',
    tags: ['han river', 'river'],
    times: ['evening'],
    allergens: [],
    food: false,
    pos: { x: 705, y: 343 },
    side: 'r',
    quiet: false,
    image: IMG.danang,
    from: 'From 1.200.000 ₫/day',
    groups: ['central'],
    about:
      "Spanning 666 meters across the Han River, Da Nang's iconic golden Dragon Bridge comes alive every Saturday and Sunday evening at 21:00 with a dramatic fire and water show visible from both riverbanks.",
    facts: [
      ['Opening Hours', 'Open 24/7'],
      ['Fire & Water Show', 'Sat & Sun · 21:00'],
      ['Admission', 'Free (0 ₫)'],
      ['Suggested Stay', '45 – 60 min'],
    ],
    web: 'https://dragonbridge-danang.example.com',
    phone: '+84 236 382 1234',
    slot: { s: 1230, e: 1290, note: 'Evening Show' },
    cost: '0 ₫ · Free public landmark',
    source: 'Community & Maps',
    fresh: '2d ago',
    cross: 'Not a food venue',
    nearby: [
      ['mykhe', '8 min drive'],
      ['marble', '16 min drive'],
      ['hoian', '35 min drive'],
    ],
    summary: {
      n: 48,
      updated: 'Nov 20, 2026',
      ctx: 'Mixed day/night context',
      pros: 'Iconic 21:00 fire show, free riverfront walk, great evening breeze.',
      cons: 'Crowded east pier before showtime, limited scooter parking nearby.',
      notes: [
        {
          dir: 'concern',
          h: 'Weather-dependent show',
          t: 'One 4★ review says the fire display was cancelled on the first night because of strong wind — check the schedule on the day.',
          by: 'Mai Anh · Oct 20, 2026 · 4★',
        },
        {
          dir: 'pos',
          h: 'Accessibility strength (inside a critical review)',
          t: 'A 3★ review about crowding praises staff who guided a wheelchair user to a step-free viewing spot.',
          by: 'Huy Vo · Oct 29, 2026 · 3★',
        },
      ],
    },
    reviews: [
      {
        a: 'Linh Nguyen',
        d: 'Nov 14, 2026',
        r: 5.0,
        t: 'Arrive by 20:30 on the east riverbank for an unobstructed view of the dragon breathing fire!',
      },
      {
        a: 'Khoa Pham',
        d: 'Nov 08, 2026',
        r: 4.5,
        t: 'Great evening walk right after seafood dinner. Slightly breezy near the water so bring a light layer.',
      },
      {
        a: 'Huy Vo',
        d: 'Oct 29, 2026',
        r: 3.0,
        t: "Packed east pier before the show, but staff guided my mother's wheelchair to a step-free spot right away.",
      },
      {
        a: 'Mai Anh',
        d: 'Oct 20, 2026',
        r: 4.0,
        t: 'Loved the show, but the fire display was cancelled the first night due to strong wind. Check the schedule that day.',
      },
    ],
  },
  banahills: {
    id: 'banahills',
    name: 'Ba Na Hills',
    title: 'Ba Na Hills · Golden Bridge',
    cat: 'Attraction',
    icon: 'peaks',
    rating: 4.5,
    count: 980,
    desc: 'Hilltop resort village famed for the Golden Bridge.',
    blurb: 'Misty mountain crest connected by iconic stone-hand bridge.',
    area: 'Hoa Ninh, Hoa Vang · Da Nang',
    address: 'Hoa Ninh, Hoa Vang District, Da Nang · Mountain Attraction',
    region: 'da nang',
    tags: ['mountain'],
    times: ['morning'],
    allergens: [],
    food: false,
    pos: { x: 575, y: 508 },
    side: 'r',
    quiet: false,
    image: IMG.hero,
    from: 'From 900.000 ₫/ticket',
    groups: ['central', 'highlands'],
    about:
      'A hilltop resort village reached by record-length cable cars, known for the Golden Bridge held by two giant stone hands, French-style gardens and cooler mountain air.',
    facts: [
      ['Opening Hours', '08:00 – 17:00'],
      ['Cable Car', 'Every ~5 min'],
      ['Entry (indicative)', 'From 900.000 ₫'],
      ['Suggested Stay', '4 – 6 hrs'],
    ],
    web: 'https://banahills-danang.example.com',
    phone: '+84 236 379 1999',
    slot: { s: 540, e: 780, note: 'Cable car & gardens' },
    cost: 'From 900.000 ₫ · Entry ticket (indicative)',
    source: 'Community & Maps',
    fresh: '3d ago',
    cross: 'Not a food venue',
    summary: null,
    reviews: [
      {
        a: 'Trang Le',
        d: 'Nov 02, 2026',
        r: 4.5,
        t: 'Go right at opening — the Golden Bridge is calm and foggy before 10:00.',
      },
      {
        a: 'Duc Hoang',
        d: 'Oct 18, 2026',
        r: 4.0,
        t: 'Beautiful but busy by noon. Cable car queue was about 20 minutes.',
      },
    ],
  },
  marble: {
    id: 'marble',
    name: 'Marble Mountains',
    title: 'Marble Mountains · Ngu Hanh Son',
    cat: 'Nature',
    icon: 'hills',
    rating: 4.6,
    count: 760,
    desc: 'Limestone hills with quiet caves and coastal views.',
    blurb: 'Five marble and limestone peaks with hidden cave pagodas.',
    area: 'Ngu Hanh Son · Da Nang',
    address: 'Hoa Hai Ward, Ngu Hanh Son District, Da Nang · Natural Landmark',
    region: 'da nang',
    tags: ['mountain', 'coast'],
    times: ['morning'],
    allergens: [],
    food: false,
    pos: { x: 752, y: 535 },
    side: 'r',
    quiet: false,
    image: IMG.danang,
    from: 'From 40.000 ₫/entry',
    groups: ['central'],
    destTag: 'Culture',
    about:
      'Five limestone and marble hills with Buddhist sanctuaries, cave pagodas and panoramic views of the Non Nuoc coastline. An optional elevator covers the first steps.',
    facts: [
      ['Opening Hours', '07:00 – 17:30'],
      ['Best Time', 'Before 09:00'],
      ['Entry (indicative)', '40.000 ₫'],
      ['Suggested Stay', '1.5 – 2 hrs'],
    ],
    web: 'https://nguhanhson-danang.example.com',
    phone: null,
    slot: { s: 540, e: 660, note: 'Caves & viewpoints' },
    cost: '40.000 ₫ · Entry (indicative)',
    source: 'Da Nang Tourism Directory',
    fresh: '8d ago',
    cross: 'Not a food venue',
    summary: {
      n: 31,
      updated: 'Nov 18, 2026',
      ctx: 'Morning-heavy visits',
      pros: 'Atmospheric cave shrines, sweeping coastal viewpoints, optional elevator.',
      cons: 'Marble steps get slick after rain; midday heat is intense.',
      notes: [
        {
          dir: 'concern',
          h: 'Slippery steps after showers',
          t: 'Several reviewers warn that polished stone near Am Phu Cave lacks grip when wet.',
          by: 'Kien Pham · Nov 05, 2026 · 4★',
        },
      ],
    },
    reviews: [
      {
        a: 'Kien Pham',
        d: 'Nov 05, 2026',
        r: 4.0,
        t: 'Stunning morning light inside Huyen Khong Cave. Wear grippy shoes — the marble gets slick after rain.',
      },
    ],
  },
  mykhe: {
    id: 'mykhe',
    name: 'My Khe Beach',
    title: 'My Khe & Son Tra Coast',
    cat: 'Beach',
    icon: 'waves',
    rating: 4.7,
    count: 2310,
    desc: 'Morning swim, coastal walk & iced coffee.',
    blurb: 'Powder-white sunrise sands and panoramic peninsula drives.',
    area: 'My Khe · Son Tra, Da Nang',
    address: 'Vo Nguyen Giap St, Son Tra District, Da Nang · Public Beach',
    region: 'da nang',
    tags: ['beach', 'coast'],
    times: ['morning'],
    allergens: [],
    food: false,
    pos: { x: 920, y: 175 },
    side: 'r',
    quiet: false,
    image: IMG.halong,
    from: 'Free public access',
    groups: ['central'],
    about:
      'A long, gently sloping white-sand beach on the east coast of Da Nang. Best for sunrise swims and breezy coastal walks, with plenty of cafes along the promenade.',
    facts: [
      ['Opening Hours', 'Open 24/7'],
      ['Best Time', 'Sunrise · 05:30'],
      ['Admission', 'Free (0 ₫)'],
      ['Suggested Stay', '2 – 3 hrs'],
    ],
    web: null,
    phone: null,
    slot: { s: 510, e: 660, note: 'Morning swim' },
    cost: '0 ₫ · Free public beach',
    source: 'Community & Maps',
    fresh: '5d ago',
    cross: 'Not a food venue',
    summary: null,
    reviews: [
      {
        a: 'Phuong Do',
        d: 'Nov 10, 2026',
        r: 4.5,
        t: 'Calm water before 08:00 and the promenade cafes open early.',
      },
    ],
  },
  nonnuoc: {
    id: 'nonnuoc',
    name: 'Non Nuoc Coast',
    title: 'Non Nuoc Coast',
    cat: 'Coastline',
    icon: 'waves',
    rating: 4.6,
    count: 540,
    desc: 'Marble craft village & scenic coastal drive.',
    blurb: 'Marble craft village & scenic coastal drive.',
    area: 'Ngu Hanh Son · Da Nang',
    address: 'Non Nuoc Village, Ngu Hanh Son District, Da Nang · Coastline',
    region: 'da nang',
    tags: ['coast', 'marble'],
    times: ['afternoon'],
    allergens: [],
    food: false,
    pos: { x: 910, y: 409 },
    side: 'l',
    quiet: false,
    image: IMG.danang,
    from: 'Free public access',
    groups: ['central'],
    about:
      'A quiet stretch of coast south of My Khe, known for the marble sculpture village and an easy scenic drive toward Hoi An.',
    facts: [
      ['Opening Hours', 'Open 24/7'],
      ['Craft Village', '08:00 – 17:00'],
      ['Admission', 'Free (0 ₫)'],
      ['Suggested Stay', '1.5 – 2 hrs'],
    ],
    web: null,
    phone: null,
    slot: { s: 810, e: 930, note: 'Craft village' },
    cost: '0 ₫ · Free public area',
    source: 'Community & Maps',
    fresh: '6d ago',
    cross: 'Not a food venue',
    summary: null,
    reviews: [
      {
        a: 'An Tran',
        d: 'Oct 27, 2026',
        r: 4.5,
        t: 'Easy afternoon stop. The sculptors let you watch them work.',
      },
    ],
  },
  hoian: {
    id: 'hoian',
    name: 'Hoi An Ancient Town',
    title: 'Hoi An Ancient Town · Old Quarter',
    cat: 'Heritage',
    icon: 'lantern',
    rating: 4.8,
    count: 3120,
    desc: 'Lantern-lit riverside lanes, tailors and historic shophouses.',
    blurb: 'Lantern-lit riverside lanes, tailors and historic shophouses.',
    area: 'Old Quarter · Hoi An',
    address: 'Old Quarter, Hoi An, Quang Nam · UNESCO Heritage Town',
    region: 'hoi an',
    tags: ['river', 'old town'],
    times: ['evening'],
    allergens: [],
    food: false,
    pos: { x: 856, y: 676 },
    side: 'l',
    quiet: false,
    image: IMG.hoian,
    from: 'From 950.000 ₫/day',
    groups: ['central', 'heritage'],
    about:
      'A preserved trading port with lantern-lit lanes, wooden shophouses and riverside dining. The best light is late afternoon through dusk when the lanterns come on.',
    facts: [
      ['Old Town Ticket', '120.000 ₫'],
      ['Lantern Hour', 'After 18:00'],
      ['Best Time', 'Late afternoon'],
      ['Suggested Stay', '3 – 4 hrs'],
    ],
    web: 'https://hoian-oldtown.example.com',
    phone: '+84 235 386 1327',
    slot: { s: 1050, e: 1260, note: 'Lantern stroll & dinner' },
    cost: '120.000 ₫ · Old Town ticket (indicative)',
    source: 'Quang Nam Heritage Office',
    fresh: '4d ago',
    cross: 'Not a food venue',
    summary: {
      n: 64,
      updated: 'Nov 19, 2026',
      ctx: 'Evening-heavy visits',
      pros: 'Lantern-lit lanes at dusk, walkable riverside dining, easy tailor stops.',
      cons: 'Very crowded 19:00–21:00; motorbikes in some lanes.',
      notes: [
        {
          dir: 'pos',
          h: 'Practical detail inside a critical review',
          t: 'A 3★ crowding complaint still notes that the north riverbank is calmer and has step-free access.',
          by: 'Quang Do · Nov 01, 2026 · 3★',
        },
      ],
    },
    reviews: [
      {
        a: 'Mai Anh',
        d: 'Nov 11, 2026',
        r: 5.0,
        t: 'Arrive before sunset, wander the lanes, then eat on the river as the lanterns turn on.',
      },
      {
        a: 'Quang Do',
        d: 'Nov 01, 2026',
        r: 3.0,
        t: 'Too crowded after 19:00, but the north riverbank was calmer and fully step-free.',
      },
    ],
  },
  bepque: {
    id: 'bepque',
    name: 'Bep Que Coastal Kitchen',
    title: 'Bep Que Coastal Kitchen',
    cat: 'Restaurant',
    icon: 'utensils',
    rating: 4.7,
    count: 18,
    desc: 'Family-run coastal kitchen serving grilled mackerel and clay-pot dishes.',
    blurb: '',
    area: 'My Khe Beach · Son Tra',
    address: 'Vo Nguyen Giap St, Son Tra District, Da Nang · Restaurant',
    region: 'da nang',
    tags: ['dining', 'coast', 'beach'],
    times: ['evening'],
    allergens: ['Shellfish'],
    food: true,
    ingredient: 'Partially listed by venue',
    cross: 'Unknown — confirm preparation with the venue',
    pos: { x: 835, y: 300 },
    side: 'l',
    quiet: true,
    image: IMG.danang,
    from: '280.000 ₫ / person',
    groups: [],
    about:
      'Family-run coastal kitchen near My Khe serving grilled mackerel, herb rolls and clay-pot dishes. Menus are priced in VND.',
    facts: [
      ['Cuisine', 'Central coast seafood'],
      ['Avg. Price', '280.000 ₫ / person'],
      ['Peak Hours', '18:30 – 20:00'],
      ['Suggested Stay', '60 – 90 min'],
    ],
    web: 'https://bepque-danang.example.com',
    phone: '+84 236 394 1188',
    slot: { s: 1110, e: 1200, note: 'Dinner' },
    cost: '280.000 ₫ · Avg. per person (indicative)',
    source: 'ViVu Curated Catalog',
    fresh: '5d ago',
    summary: {
      n: 18,
      updated: 'Nov 20, 2026',
      ctx: 'Dinner-heavy visits',
      pros: 'Fresh grilled seafood, clear VND menus, staff willing to explain sauces.',
      cons: '20–30 min wait at peak dinner; street noise at open-air tables.',
      notes: [
        {
          dir: 'concern',
          h: 'Hygiene report (single reviewer)',
          t: 'A reviewer who rated the food 4★ reported seeing a rodent near the outdoor alley bin during late dinner.',
          by: 'Minh Pham · Oct 14, 2026 · 4★',
          note: 'Allegation, not a verified fact; one report does not imply recurrence.',
        },
        {
          dir: 'pos',
          h: 'Accessibility strength (inside a critical review)',
          t: 'A 2★ review about street noise highlights a step-free ramp and staff quickly rearranging tables for a wheelchair user.',
          by: 'Lan Nguyen · Sep 29, 2026 · 2★',
        },
      ],
    },
    reviews: [
      {
        a: 'Minh Pham',
        d: 'Oct 14, 2026',
        r: 4.0,
        t: 'Grilled mackerel and tamarind broth were delicious. I spotted a rat near the back alley bin around 20:30 — pick indoor seating.',
      },
      {
        a: 'Lan Nguyen',
        d: 'Sep 29, 2026',
        r: 2.0,
        t: "Too loud near the street. That said, the step-free ramp was genuinely helpful for my father's wheelchair.",
      },
      {
        a: 'Huy Vo',
        d: 'Nov 08, 2026',
        r: 5.0,
        t: 'Asked about peanut oil; staff checked and said sesame oil only, but the kitchen handles nuts in other dishes.',
      },
    ],
  },
  miquang: {
    id: 'miquang',
    name: 'Mi Quang Ba Mua',
    title: 'Mi Quang Ba Mua',
    cat: 'Food',
    icon: 'utensils',
    rating: 4.6,
    count: 12,
    desc: 'Turmeric noodle specialty with braised pork, shrimp and roasted peanuts.',
    blurb: '',
    area: 'Hai Chau District, Da Nang',
    address: 'Hai Chau District, Da Nang · Regional Food',
    region: 'da nang',
    tags: ['dining', 'local food'],
    times: ['morning'],
    allergens: ['Peanuts', 'Shellfish'],
    food: true,
    ingredient: 'Lists roasted peanuts and shrimp broth',
    cross: 'Shared prep surfaces for peanuts and shellfish',
    pos: { x: 590, y: 395 },
    side: 'l',
    quiet: true,
    image: IMG.danang,
    from: '65.000 ₫ / bowl',
    groups: [],
    about:
      'Signature Quang Nam turmeric rice noodles topped with braised pork, shrimp, rice crackers and roasted peanuts.',
    facts: [
      ['Dish', 'Mi Quang (turmeric noodles)'],
      ['Price', '65.000 ₫ / bowl'],
      ['Peak Hours', '06:30 – 09:00'],
      ['Suggested Stay', '30 – 45 min'],
    ],
    web: 'https://miquang-bamua.example.com',
    phone: '+84 236 382 4421',
    slot: { s: 450, e: 510, note: 'Breakfast' },
    cost: '65.000 ₫ · Per bowl (indicative)',
    source: 'Regional Food Registry',
    fresh: '7d ago',
    summary: {
      n: 12,
      updated: 'Nov 19, 2026',
      ctx: 'Breakfast visits',
      pros: 'Authentic broth, fast service, budget friendly.',
      cons: 'Peanuts and shrimp are standard — unsuitable for those allergies.',
      notes: [
        {
          dir: 'concern',
          h: 'Allergen notice',
          t: 'Reviewers say roasted peanuts are pre-portioned over bowls unless omitted, and prep counters are shared.',
          by: 'Thu Ha · Nov 03, 2026 · 5★',
        },
      ],
    },
    reviews: [
      {
        a: 'Thu Ha',
        d: 'Nov 03, 2026',
        r: 5.0,
        t: 'Rich flavor and crisp crackers. Roasted peanuts are added by default at the counter.',
      },
    ],
  },
  anbang: {
    id: 'anbang',
    name: 'An Bang Garden Boutique Hotel',
    title: 'An Bang Garden Boutique Hotel',
    cat: 'Hotel',
    icon: 'bed',
    rating: 4.8,
    count: 24,
    desc: 'Quiet courtyard hotel 250 m from An Bang Beach with bicycles.',
    blurb: '',
    area: 'An Bang Beach · Hoi An',
    address: 'An Bang Beach, Hoi An, Quang Nam · Boutique Hotel',
    region: 'hoi an',
    tags: ['stay', 'beach', 'coast'],
    times: [],
    allergens: [],
    food: true,
    ingredient: 'Breakfast ingredients not fully itemized',
    cross: 'Unknown — confirm kitchen prep with the hotel',
    pos: { x: 935, y: 740 },
    side: 'r',
    quiet: true,
    image: IMG.hoian,
    from: '1.650.000 ₫ / night',
    groups: [],
    about:
      'An 18-room courtyard hotel 250 m from An Bang Beach with complimentary bicycles and shaded garden terraces.',
    facts: [
      ['Check-in', 'From 14:00'],
      ['Indicative Rate', '1.650.000 ₫ / night'],
      ['Beach Distance', '250 m'],
      ['Rooms', '18 rooms'],
    ],
    web: 'https://anbang-garden.example.com',
    phone: '+84 235 391 7740',
    slot: { s: 900, e: 1020, note: 'Garden & beach walk' },
    cost: '1.650.000 ₫ · Indicative nightly rate',
    source: 'ViVu Curated Catalog',
    fresh: '3d ago',
    summary: {
      n: 24,
      updated: 'Nov 21, 2026',
      ctx: 'Mixed stays',
      pros: 'Shaded garden courtyard, 3-minute walk to the beach, helpful front desk.',
      cons: 'Neighbouring renovation noise 08:00–10:00 in Oct; rates vary on holidays.',
      notes: [
        {
          dir: 'pos',
          h: 'Practical help inside a mixed review',
          t: 'A 3★ review about morning noise says the host moved the guest to a quiet garden-wing room at no charge.',
          by: 'Quang Do · Oct 19, 2026 · 3★',
        },
      ],
    },
    reviews: [
      {
        a: 'Quang Do',
        d: 'Oct 19, 2026',
        r: 3.0,
        t: 'Construction next door woke us at 8am. Reception moved us to the garden wing within an hour.',
      },
      {
        a: 'Mai Anh',
        d: 'Nov 11, 2026',
        r: 5.0,
        t: 'Peaceful greenery and spotless rooms. We confirmed dates and VND rate on their website.',
      },
    ],
  },
  caolau: {
    id: 'caolau',
    name: 'Hem 18 Heritage Cao Lau Stall',
    title: 'Hem 18 Heritage Cao Lau Stall',
    cat: 'Food',
    icon: 'utensils',
    rating: null,
    count: 0,
    desc: 'Alley stall serving traditional Hoi An Cao Lau noodles in the afternoon.',
    blurb: '',
    area: 'Old Town Alley 18 · Hoi An',
    address: 'Alley 18, Old Quarter, Hoi An · Street Food Stall',
    region: 'hoi an',
    tags: ['dining', 'old town', 'local food'],
    times: [],
    allergens: ['Soy', 'Gluten'],
    food: true,
    ingredient: 'Soy sauce and wheat-ash noodles listed; garnish list incomplete',
    cross: 'Unknown — street stall with shared utensils',
    pos: { x: 625, y: 765 },
    side: 'r',
    quiet: true,
    image: IMG.hoian,
    from: '55.000 ₫ / bowl',
    groups: [],
    about:
      'A small alley stall serving traditional Cao Lau in the afternoon. No official website or phone number is on file for this record.',
    facts: [
      ['Dish', 'Cao Lau noodles'],
      ['Price', '55.000 ₫ / bowl'],
      ['Hours', 'Afternoons (varies)'],
      ['Contact', 'Not on file'],
    ],
    web: null,
    phone: null,
    slot: { s: 750, e: 840, note: 'Late lunch' },
    cost: '55.000 ₫ · Per bowl (indicative)',
    source: 'Community Field Note',
    fresh: '13d ago',
    summary: null,
    reviews: [],
  },
  halong: {
    id: 'halong',
    name: 'Ha Long Bay',
    title: 'Ha Long Bay',
    cat: 'Nature',
    icon: 'peaks',
    rating: 4.8,
    count: 12000,
    desc: 'Emerald waters dotted with thousands of limestone karsts.',
    blurb: 'Emerald waters dotted with thousands of limestone karsts.',
    area: 'Quang Ninh · Northern Bay',
    address: 'Quang Ninh Province · UNESCO Natural Site',
    region: 'ha long',
    tags: ['nature'],
    times: ['morning'],
    allergens: [],
    food: false,
    pos: null,
    side: 'r',
    quiet: true,
    image: IMG.halong,
    from: 'From 2.400.000 ₫/day',
    groups: ['north'],
    about:
      'Thousands of limestone karsts rise from emerald water. Day cruises and kayaking leave from Bai Chay and Tuan Chau piers.',
    facts: [
      ['Best Season', 'Oct – Apr'],
      ['Typical Cruise', '5 – 6 hrs'],
      ['Indicative Cost', 'From 2.400.000 ₫'],
      ['Suggested Stay', '1 – 2 days'],
    ],
    web: 'https://halong-guide.example.com',
    phone: '+84 203 384 6120',
    slot: { s: 540, e: 840, note: 'Day cruise' },
    cost: '2.400.000 ₫ · Indicative day cruise',
    source: 'Quang Ninh Visitor Guide',
    fresh: '4d ago',
    cross: 'Not a food venue',
    summary: null,
    reviews: [
      {
        a: 'Trang Le',
        d: 'Nov 12, 2026',
        r: 5.0,
        t: 'Calm emerald water and far fewer boats if you leave before 09:00.',
      },
    ],
  },
};
/* Ha Long plan stops: off the Da Nang map (pos: null) and outside discovery lists */
const lightPlace = (id, name, cat, icon, desc, slot) => ({
  id,
  name,
  title: name,
  cat,
  icon,
  rating: null,
  count: 0,
  desc,
  blurb: desc,
  area: 'Ha Long Bay · Quang Ninh',
  address: 'Ha Long Bay, Quang Ninh Province',
  region: 'ha long',
  tags: ['nature'],
  times: [],
  allergens: [],
  food: false,
  pos: null,
  side: 'r',
  quiet: true,
  image: IMG.halong,
  from: '',
  groups: [],
  about: desc,
  facts: [['Region', 'Ha Long Bay']],
  web: null,
  phone: null,
  slot,
  cost: 'Confirm with the operator',
  source: 'Quang Ninh Visitor Guide',
  fresh: '4d ago',
  cross: 'Not a food venue',
  summary: null,
  reviews: [],
});
PLACES.sungsot = lightPlace(
  'sungsot',
  'Sung Sot Cave',
  'Nature',
  'hills',
  'Large cave chamber reached by a short island climb.',
  { s: 900, e: 990, note: 'Cave walk' },
);
PLACES.titop = lightPlace(
  'titop',
  'Ti Top Island',
  'Beach',
  'waves',
  'Small beach and summit viewpoint over the bay.',
  { s: 1020, e: 1110, note: 'Viewpoint' },
);
PLACES.baichay = lightPlace(
  'baichay',
  'Bai Chay Waterfront',
  'Coastline',
  'waves',
  'Seafront promenade and night market near the pier.',
  { s: 480, e: 570, note: 'Morning walk' },
);

const PLACE_ORDER = [
  'dragon',
  'banahills',
  'marble',
  'mykhe',
  'nonnuoc',
  'hoian',
  'bepque',
  'miquang',
  'anbang',
  'caolau',
  'halong',
];
const DEST_ORDER = ['dragon', 'hoian', 'halong', 'banahills', 'mykhe', 'marble'];
const LEGS = { 'mykhe>nonnuoc': { min: 18, km: 9.5 }, 'nonnuoc>hoian': { min: 25, km: 18 } };

/* ---------- plan templates (each trip receives its own deep copy) ---------- */
const PLAN_META = [
  { title: 'Da Nang – Hoi An · 3-Day Plan', img: IMG.danang, est: 12400000 },
  { title: 'Ha Long Bay Cruise · 2-Day Plan', img: IMG.halong, est: 6800000 },
  { title: 'Hoi An Lantern & Food Escape', img: IMG.hoian, est: 8250000 },
];
const PLAN_DAYS = [
  [
    {
      sub: 'Da Nang',
      stops: [
        {
          id: 's1',
          pid: 'mykhe',
          s: 510,
          e: 660,
          tag: 'Beach',
          desc: 'Morning swim, coastal walk & iced coffee.',
        },
        {
          id: 's2',
          pid: 'nonnuoc',
          s: 810,
          e: 930,
          tag: 'Coastline',
          desc: 'Marble craft village & scenic coastal drive.',
        },
        {
          id: 's3',
          pid: 'hoian',
          s: 1050,
          e: 1260,
          tag: 'Heritage',
          desc: 'Lantern-lit Old Quarter stroll & riverside dinner.',
        },
      ],
    },
    {
      sub: 'Coast',
      stops: [
        {
          id: 's4',
          pid: 'marble',
          s: 540,
          e: 690,
          tag: 'Nature',
          desc: 'Limestone hills with quiet caves & coastal views.',
        },
        {
          id: 's5',
          pid: 'banahills',
          s: 750,
          e: 960,
          tag: 'Attraction',
          desc: 'Golden Bridge & cable-car views.',
        },
        {
          id: 's6',
          pid: 'dragon',
          s: 930,
          e: 1020,
          tag: 'Landmark',
          desc: 'Riverside stroll before the evening crowd.',
        },
      ],
    },
    {
      sub: 'Hoi An',
      stops: [
        {
          id: 's7',
          pid: 'hoian',
          s: 540,
          e: 720,
          tag: 'Heritage',
          desc: 'Morning lanes, tailors and coffee.',
        },
        {
          id: 's8',
          pid: 'caolau',
          s: 750,
          e: 840,
          tag: 'Food',
          desc: 'Late lunch of traditional Cao Lau.',
        },
        {
          id: 's9',
          pid: 'anbang',
          s: 900,
          e: 1020,
          tag: 'Hotel',
          desc: 'Garden courtyard & easy beach walk.',
        },
      ],
    },
  ],
  [
    {
      sub: 'Bay cruise',
      stops: [
        {
          id: 'h1',
          pid: 'halong',
          s: 540,
          e: 840,
          tag: 'Nature',
          desc: 'Day cruise through the limestone karsts.',
        },
        {
          id: 'h2',
          pid: 'sungsot',
          s: 900,
          e: 990,
          tag: 'Nature',
          desc: 'Cave walk on Bo Hon Island.',
        },
        {
          id: 'h3',
          pid: 'titop',
          s: 1020,
          e: 1110,
          tag: 'Beach',
          desc: 'Summit viewpoint & short swim.',
        },
      ],
    },
    {
      sub: 'Bai Chay',
      stops: [
        {
          id: 'h4',
          pid: 'baichay',
          s: 480,
          e: 570,
          tag: 'Coastline',
          desc: 'Waterfront walk before checkout.',
        },
        {
          id: 'h5',
          pid: 'halong',
          s: 600,
          e: 720,
          tag: 'Nature',
          desc: 'Kayaking among the karsts.',
        },
      ],
    },
  ],
  [
    {
      sub: 'Old Town',
      stops: [
        {
          id: 'l1',
          pid: 'hoian',
          s: 960,
          e: 1260,
          tag: 'Heritage',
          desc: 'Lantern lanes at dusk & river boat.',
        },
        {
          id: 'l2',
          pid: 'anbang',
          s: 840,
          e: 930,
          tag: 'Hotel',
          desc: 'Check in to the garden courtyard.',
        },
      ],
    },
    {
      sub: 'Food',
      stops: [
        {
          id: 'l3',
          pid: 'miquang',
          s: 450,
          e: 510,
          tag: 'Food',
          desc: 'Mi Quang breakfast (lists peanuts & shrimp).',
        },
        {
          id: 'l4',
          pid: 'caolau',
          s: 750,
          e: 840,
          tag: 'Food',
          desc: 'Traditional Cao Lau lunch.',
        },
        {
          id: 'l5',
          pid: 'nonnuoc',
          s: 900,
          e: 1020,
          tag: 'Coastline',
          desc: 'Craft village & coastal drive.',
        },
      ],
    },
    {
      sub: 'Coast',
      stops: [
        {
          id: 'l6',
          pid: 'marble',
          s: 540,
          e: 660,
          tag: 'Nature',
          desc: 'Caves & viewpoints before the heat.',
        },
        {
          id: 'l7',
          pid: 'bepque',
          s: 1110,
          e: 1200,
          tag: 'Restaurant',
          desc: 'Farewell seafood dinner — confirm allergens.',
        },
      ],
    },
  ],
];
/* Deep-copies a plan so edits in one trip never leak into another trip or the template. */
function buildDays(planIdx, dates, prefix = '', withStops = true) {
  return PLAN_DAYS[planIdx].slice(0, dates.length).map((d, i) => ({
    n: i + 1,
    sub: withStops ? d.sub : 'Open',
    date: dates[i],
    stops: withStops ? d.stops.map((s) => ({ ...s, id: prefix ? `${prefix}-${s.id}` : s.id })) : [],
  }));
}
const DEFAULT_MEMBERS = [
  {
    id: 'm1',
    name: 'Minh Tran',
    email: 'minh.tran@vivu.vn',
    role: 'Owner',
    status: 'Joined',
    part: true,
    ini: 'MT',
    tone: '',
  },
  {
    id: 'm2',
    name: 'Linh Nguyen',
    email: 'linh.nguyen@vivu.vn',
    role: 'Editor',
    status: 'Joined',
    part: true,
    ini: 'LN',
    tone: 'avatar--teal',
  },
  {
    id: 'm3',
    name: 'Khoa Pham',
    email: 'khoa.pham@vivu.vn',
    role: 'Editor',
    status: 'Joined',
    part: true,
    ini: 'KP',
    tone: '',
  },
  {
    id: 'm4',
    name: 'An Le',
    email: 'an.le@vivu.vn',
    role: 'Viewer',
    status: 'Pending',
    part: true,
    ini: 'AL',
    tone: 'avatar--muted',
  },
];
const cloneMembers = (n = DEFAULT_MEMBERS.length) =>
  DEFAULT_MEMBERS.slice(0, n).map((m) => ({ ...m }));
const NEW_TRIP_DATES = ['Fri, Nov 21', 'Sat, Nov 22', 'Sun, Nov 23'];

/* ---------- application state ---------- */
const S = {
  view: 'home',
  ui: 'success',
  role: 'Owner',
  signedIn: false,
  userMenu: false,
  mobileMenu: false,
  dockOpen: typeof window !== 'undefined' ? window.innerWidth >= 960 : true,
  // explore
  exTab: 'recommended',
  day: 1,
  hl: 'dragon',
  selStop: null,
  panelOpen: true,
  assistantOpen: typeof window !== 'undefined' ? window.innerWidth >= 1320 : true,
  zoom: 1,
  query: 'Evening river spots, nut-free dining nearby...',
  chips: [],
  text: '',
  showManual: false,
  saved: new Set(['dragon', 'hoian', 'banahills', 'mykhe']),
  savedFilter: 'All',
  stale: false,
  version: 13,
  preview: null,
  kept: {},
  chat: [
    { who: 'bot', text: 'Welcome back! Want a scenic evening spot to round out Day 1 in Da Nang?' },
    { who: 'me', text: 'Yes—something atmospheric with dinner nearby.' },
    {
      who: 'bot',
      text: 'Hoi An Ancient Town glows with lanterns at dusk—ideal for riverside dining:',
      card: 'hoian',
    },
  ],
  // detail
  detail: 'dragon',
  addDay: 1,
  // dest / trips / forms
  destFilter: 'All Regions',
  destQuery: '',
  tripsTab: 'Upcoming',
  authMode: 'signin',
  pwVisible: false,
  profile: {
    currency: 'VND',
    lang: 'English',
    notif: { exp: true, rem: true, spot: false, retain: false },
  },
  cg: { plan: 0, tab: 'plans', imports: [true, true, true], invited: [], role: 'Editor' },
  review: {
    tab: 'write',
    rating: 5,
    hl: ['Great night view', 'Family friendly'],
    uploadFail: false,
    failShown: false,
  },
  // Each trip owns its itinerary, members and ledger in `data`; the active trip's data is mirrored on S.
  activeTrip: 't1',
  trips: [
    {
      id: 't1',
      title: 'Da Nang – Hoi An',
      dates: 'Nov 21 – Nov 23, 2026 · 3 Days',
      img: IMG.danang,
      badge: 'Active Trip',
      status: 'Upcoming',
      people: 4,
      role: 'Owner',
      budget: 12400000,
    },
    {
      id: 't2',
      title: 'Ha Long Bay Cruise',
      dates: 'Dec 18 – Dec 19, 2026 · 2 Days',
      img: IMG.halong,
      badge: 'Upcoming',
      status: 'Upcoming',
      people: 2,
      role: 'Owner',
      budget: 6800000,
      data: {
        days: buildDays(1, ['Fri, Dec 18', 'Sat, Dec 19'], 't2'),
        members: cloneMembers(2),
        expenses: [],
        settled: new Set(),
        version: 4,
        kept: {},
      },
    },
    {
      id: 't3',
      title: 'Hoi An Lantern Escape',
      dates: 'Oct 04 – Oct 06, 2026 · 3 Days',
      img: IMG.hoian,
      badge: 'Completed',
      status: 'Completed',
      people: 3,
      role: 'Editor',
      budget: 8250000,
      data: {
        days: buildDays(2, ['Sun, Oct 04', 'Mon, Oct 05', 'Tue, Oct 06'], 't3'),
        members: cloneMembers(3),
        expenses: [],
        settled: new Set(),
        version: 7,
        kept: {},
      },
    },
  ],
  days: buildDays(0, NEW_TRIP_DATES),
  members: cloneMembers(),
  expenses: [
    {
      id: 'e1',
      title: 'Boutique Hotel · My Khe (2 nights)',
      date: 'Nov 21',
      cat: 'Stay',
      paidBy: 'm1',
      amount: 5600000,
    },
    {
      id: 'e2',
      title: 'Ba Na Hills Cable Car Tickets (×4)',
      date: 'Nov 22',
      cat: 'Tickets',
      paidBy: 'm2',
      amount: 3600000,
    },
    {
      id: 'e3',
      title: 'Riverside Seafood Dinner · Hoi An',
      date: 'Nov 22',
      cat: 'Dining',
      paidBy: 'm3',
      amount: 2000000,
    },
    {
      id: 'e4',
      title: 'Private Van · Da Nang ↔ Hoi An',
      date: 'Nov 23',
      cat: 'Transport',
      paidBy: 'm1',
      amount: 1200000,
    },
  ],
  settled: new Set(),
};
S.chips = [
  { id: 'c1', type: 'tag', label: 'Han River', value: 'han river' },
  { id: 'c2', type: 'time', label: 'Evening', value: 'evening' },
  { id: 'c3', type: 'allergy', label: 'Exclude: Peanuts', value: 'Peanuts' },
];
S.page = 1;
S.pageSize = 4;
S.clarification = null;
S.pickIds = new Set(S.days[0].stops.slice(0, 3).map((s) => s.id));
S.orderErr = null;
S.selStop = 's1';
S.trips[0].data = {
  days: S.days,
  members: S.members,
  expenses: S.expenses,
  settled: S.settled,
  version: S.version,
  kept: S.kept,
};

/* ---------- trip selection (trip-specific itinerary, members and ledger) ---------- */
const TRIP_KEYS = ['days', 'members', 'expenses', 'settled', 'version', 'kept'];
const NO_TRIP = { id: null, title: 'No active trip', dates: '', data: null };
const curTrip = () => S.trips.find((t) => t.id === S.activeTrip) || NO_TRIP;
const tripDates = () => curTrip().dates.split('·')[0].trim();
function saveActiveTrip() {
  const t = curTrip();
  if (t.data)
    TRIP_KEYS.forEach((k) => {
      t.data[k] = S[k];
    });
}
function selectTrip(id) {
  const t = S.trips.find((x) => x.id === id);
  if (!t) return;
  if (t.id !== S.activeTrip) saveActiveTrip();
  S.activeTrip = t.id;
  TRIP_KEYS.forEach((k) => {
    S[k] = t.data[k];
  });
  S.day = 1;
  S.addDay = 1;
  S.preview = null;
  S.orderErr = null;
  S.pickIds = new Set((S.days[0]?.stops || []).slice(0, 3).map((s) => s.id));
  const first = S.days[0]?.stops[0];
  S.selStop = first ? first.id : null;
  if (first) S.hl = first.pid;
}
const tripStopCount = (t) =>
  (t.id === S.activeTrip ? S.days : t.data.days).reduce((n, d) => n + d.stops.length, 0);

/* ---------- permissions ---------- */
const canEdit = () => S.role === 'Owner' || S.role === 'Editor';
const isOwner = () => S.role === 'Owner';
/* Every itinerary write (manual or preview) must pass this: role check + stale-version protection. */
function canWriteItinerary(notify) {
  if (!canEdit()) {
    notify?.('Viewer role is read-only');
    return false;
  }
  if (S.stale) {
    notify?.(`A newer version (v${S.version + 1}) exists — Reload Latest before editing`);
    return false;
  }
  return true;
}
const curDay = () => S.days.find((d) => d.n === S.day);
const stopOf = (pid) => curDay().stops.find((s) => s.pid === pid);

/* ---------- discovery: interpreter + deterministic exclusions (US009 / US019 / BR33–BR35) ---------- */
const isSafeUrl = (u) => typeof u === 'string' && /^https?:\/\/[^\s]+$/i.test(u.trim());
const isSafePhone = (p) => typeof p === 'string' && /^\+?[\d\s\-()]{7,}$/.test(p.trim());
function kindOf(p) {
  if (p.kind) return p.kind;
  const c = (p.cat || '').toLowerCase();
  if (c === 'food' || c === 'regional food') return 'Regional Food';
  if (c === 'restaurant' || c === 'dining') return 'Restaurant';
  if (c === 'hotel' || c === 'stay') return 'Hotel';
  return 'Destination';
}
function priceTierOf(p) {
  if (p.priceTier) return p.priceTier;
  const raw = String(p.cost || '').toLowerCase();
  if (!raw || raw.includes('unknown')) return 'unknown';
  if (raw.includes('free') || raw.startsWith('0 ₫')) return 'free';
  const m = raw.replace(/\./g, '').match(/(\d+)/);
  if (!m) return 'unknown';
  const amt = Number(m[1]);
  if (amt < 200000) return 'low';
  if (amt <= 500000) return 'mid';
  return 'high';
}
const VOCAB = [
  { re: /han river|river/, type: 'tag', label: 'Han River', value: 'han river' },
  { re: /beach|coast/, type: 'tag', label: 'Coast', value: 'coast' },
  { re: /mountain|hill/, type: 'tag', label: 'Mountains', value: 'mountain' },
  { re: /old town|heritage|lantern/, type: 'tag', label: 'Old Town', value: 'old town' },
  {
    re: /dinner|dining|restaurant|noodle|local food|eat|food|spicy/,
    type: 'tag',
    label: 'Dining',
    value: 'dining',
  },
  { re: /hotel|stay|boutique/, type: 'tag', label: 'Stay', value: 'stay' },
  { re: /evening|night|sunset|dusk/, type: 'time', label: 'Evening', value: 'evening' },
  { re: /morning|sunrise|breakfast/, type: 'time', label: 'Morning', value: 'morning' },
];
const REGIONS = [
  { re: /ha long|halong/, label: 'Ha Long Bay', value: 'ha long' },
  { re: /hoi an/, label: 'Hoi An', value: 'hoi an' },
  { re: /da nang|danang/, label: 'Da Nang', value: 'da nang' },
];
const ALLERGY_VOCAB = [
  {
    re: /peanut[- ]?free|no peanut|without peanut|exclude peanut/,
    label: 'Exclude: Peanuts',
    value: 'Peanuts',
  },
  { re: /tree[- ]?nut|cashew|almond|walnut/, label: 'Exclude: Tree Nuts', value: 'Tree Nuts' },
  {
    re: /shellfish[- ]?free|no (shellfish|shrimp)/,
    label: 'Exclude: Shellfish',
    value: 'Shellfish',
  },
  { re: /gluten[- ]?free|no gluten/, label: 'Exclude: Gluten', value: 'Gluten' },
  { re: /soy[- ]?free|no soy/, label: 'Exclude: Soy', value: 'Soy' },
];
const AMBIGUOUS_NUT_RE =
  /\bnut[- ]?free\b|\bno nuts?\b|\bwithout nuts?\b|\bnut allergy\b|\bavoid nuts?\b/;
let chipSeq = 10;
function interpret(query) {
  const q = (query || '').toLowerCase();
  const chips = [];
  REGIONS.forEach(
    (r) =>
      r.re.test(q) &&
      chips.push({ id: `c${++chipSeq}`, type: 'region', label: r.label, value: r.value }),
  );
  VOCAB.forEach(
    (v) =>
      v.re.test(q) &&
      chips.push({ id: `c${++chipSeq}`, type: v.type, label: v.label, value: v.value }),
  );
  ALLERGY_VOCAB.forEach(
    (a) =>
      a.re.test(q) &&
      chips.push({ id: `c${++chipSeq}`, type: 'allergy', label: a.label, value: a.value }),
  );
  if (AMBIGUOUS_NUT_RE.test(q)) {
    if (!chips.some((c) => c.type === 'allergy' && c.value === 'Peanuts')) {
      chips.push({
        id: `c${++chipSeq}`,
        type: 'allergy',
        label: 'Exclude: Peanuts',
        value: 'Peanuts',
      });
    }
    S.clarification = {
      raw: 'nut allergy',
      options: ['Peanuts', 'Tree Nuts', 'Sesame Seeds'],
      chosen: new Set(['Peanuts', 'Tree Nuts']),
    };
  } else {
    S.clarification = null;
  }
  S.chips = chips;
  S.text = chips.length === 0 && q.trim() ? q.trim() : '';
  S.page = 1;
}
function discover() {
  const regionChips = S.chips.filter((c) => c.type === 'region');
  const kindChips = S.chips.filter((c) => c.type === 'kind');
  const priceChips = S.chips.filter((c) => c.type === 'price');
  const soft = S.chips.filter((c) => c.type === 'tag' || c.type === 'time');
  const excl = S.chips.filter((c) => c.type === 'allergy');
  const hidden = [];
  const scored = [];
  PLACE_ORDER.forEach((id, idx) => {
    const p = PLACES[id];
    if (regionChips.length && !regionChips.some((c) => c.value === p.region)) return;
    if (kindChips.length && !kindChips.some((c) => c.value === kindOf(p))) return;
    if (priceChips.length && !priceChips.some((c) => c.value === priceTierOf(p))) return;
    if (S.text) {
      const hay = `${p.name} ${p.area} ${p.cat} ${kindOf(p)} ${p.region}`.toLowerCase();
      if (!hay.includes(S.text.toLowerCase())) return;
    }
    const conflict = excl.find((c) =>
      p.allergens.some((a) => a.toLowerCase() === c.value.toLowerCase()),
    );
    if (conflict) {
      hidden.push({ p, allergen: conflict.value });
      return;
    }
    const score = soft.reduce(
      (n, c) => n + ((c.type === 'tag' ? p.tags : p.times).includes(c.value) ? 1 : 0),
      0,
    );
    scored.push({ p, score, idx });
  });
  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const all = scored.map((x) => x.p);
  const totalPages = Math.max(1, Math.ceil(all.length / S.pageSize));
  const page = Math.min(Math.max(1, S.page), totalPages);
  S.page = page;
  const start = (page - 1) * S.pageSize;
  const pageItems = all.slice(start, start + S.pageSize);
  return { list: all, pageItems, hidden, total: all.length, page, totalPages, start };
}

/* ---------- itinerary maths ---------- */
function kmBetween(a, b) {
  const pa = PLACES[a].pos,
    pb = PLACES[b].pos;
  if (!pa || !pb) return 12;
  return Math.round(Math.hypot(pa.x - pb.x, pa.y - pb.y) * 0.037 * 10) / 10;
}
function leg(a, b) {
  const known = LEGS[`${a}>${b}`] || LEGS[`${b}>${a}`];
  if (known) return known;
  const km = kmBetween(a, b);
  return { km, min: Math.max(5, Math.round(km * 1.9)) };
}
function dayTransit(day) {
  let km = 0,
    min = 0;
  for (let i = 0; i < day.stops.length - 1; i++) {
    const l = leg(day.stops[i].pid, day.stops[i + 1].pid);
    km += l.km;
    min += l.min;
  }
  return { km: Math.round(km * 10) / 10, min };
}
function overlapsOf(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i],
        b = list[j];
      const s = Math.max(a.s, b.s),
        e = Math.min(a.e, b.e);
      if (s < e) out.push({ a, b, min: e - s, s, e, key: `${a.id}|${b.id}` });
    }
  }
  return out;
}
function pathLength(order) {
  let t = 0;
  for (let i = 0; i < order.length - 1; i++) t += kmBetween(order[i].pid, order[i + 1].pid);
  return t;
}
function bestOrder(stops) {
  if (stops.length < 2) return stops.slice();
  if (stops.length > 7)
    return stops.slice().sort((a, b) => (PLACES[a.pid].pos?.y ?? 0) - (PLACES[b.pid].pos?.y ?? 0));
  let best = stops.slice(),
    bestLen = pathLength(best);
  const perm = (arr, rest) => {
    if (!rest.length) {
      const len = pathLength(arr);
      if (len < bestLen - 0.05) {
        bestLen = len;
        best = arr.slice();
      }
      return;
    }
    rest.forEach((r, i) => perm([...arr, r], [...rest.slice(0, i), ...rest.slice(i + 1)]));
  };
  perm([], stops);
  return best;
}
function makePreview(day, selIds) {
  const all = day.stops;
  const selected = all.filter((s) => selIds.has(s.id));
  const proposed = bestOrder(selected);
  const changed = proposed.some((s, i) => s.id !== selected[i].id);
  // US007-AC05: preserve every stop's dates and times untouched; only positions of selected stops reorder.
  const cloned = proposed.map((s) => ({ ...s }));
  const rows = cloned.map((s, i) => ({
    stop: s,
    from: selected.findIndex((x) => x.id === s.id) + 1,
    to: i + 1,
    moved: changed && selected.findIndex((x) => x.id === s.id) !== i,
  }));
  let q = 0;
  const merged = all.map((s) => (selIds.has(s.id) ? cloned[q++] : s));
  const km = Math.round((pathLength(selected) - pathLength(proposed)) * 10) / 10;
  return {
    rows,
    changed,
    merged,
    saves: Math.max(0, Math.round(km * 1.9)),
    overlaps: changed ? overlapsOf(merged) : [],
  };
}

/* ---------- expenses (exact integer VND equal split, BR21–BR24) ---------- */
function splitEqual(amount, ids) {
  const n = ids.length,
    base = Math.floor(amount / n);
  let rem = amount - base * n;
  const out = {};
  ids.forEach((id) => {
    out[id] = base + (rem-- > 0 ? 1 : 0);
  });
  return out;
}
const participants = () => S.members.filter((m) => m.part);
function ledger() {
  const ids = participants().map((m) => m.id);
  const net = {};
  const paid = {};
  const owed = {};
  ids.forEach((id) => {
    net[id] = 0;
    paid[id] = 0;
    owed[id] = 0;
  });
  S.expenses.forEach((e) => {
    const sh = splitEqual(e.amount, ids);
    paid[e.paidBy] += e.amount;
    ids.forEach((id) => {
      owed[id] += sh[id];
    });
  });
  ids.forEach((id) => {
    net[id] = paid[id] - owed[id];
  });
  const cred = ids
    .filter((i) => net[i] > 0)
    .map((i) => ({ id: i, v: net[i] }))
    .sort((a, b) => b.v - a.v);
  const debt = ids
    .filter((i) => net[i] < 0)
    .map((i) => ({ id: i, v: -net[i] }))
    .sort((a, b) => b.v - a.v);
  const transfers = [];
  let ci = 0,
    di = 0;
  while (ci < cred.length && di < debt.length) {
    const amt = Math.min(cred[ci].v, debt[di].v);
    transfers.push({ from: debt[di].id, to: cred[ci].id, amt });
    cred[ci].v -= amt;
    debt[di].v -= amt;
    if (cred[ci].v === 0) ci++;
    if (debt[di].v === 0) di++;
  }
  const total = S.expenses.reduce((s, e) => s + e.amount, 0);
  return { net, paid, owed, transfers, total, netSum: ids.reduce((s, i) => s + net[i], 0) };
}
const memberById = (id) => S.members.find((m) => m.id === id);
