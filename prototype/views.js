/* ==========================================================================
   ViVu prototype — view renderers (HTML strings)
   ========================================================================== */

/* ---------- navigation ---------- */
function renderNav() {
  const v = S.view;
  if (v === 'auth') return '';
  const variant = v === 'home' ? 'home' : v === 'group' ? 'plain' : 'photo';
  const active =
    v === 'explore'
      ? 'explore'
      : v === 'destinations' || v === 'detail'
        ? 'dest'
        : ['trips', 'group', 'create-group', 'profile', 'states'].includes(v)
          ? 'planner'
          : '';
  const link = (key, label, view, extra = '') =>
    `<button class="nav__link ${active === key ? 'is-active' : ''}" data-act="nav" data-view="${view}">${label}${extra}</button>`;
  const userPill = `<button class="user-pill" data-act="user-menu"><span class="avatar">MT</span>Minh Tran ${ic('down', 14)}</button>
    ${
      S.userMenu
        ? `<div class="menu"><div class="menu__head"><strong>Minh Tran</strong><span>Traveler · ${S.role} on ${esc(curTrip().title)}</span></div>
      <button data-act="nav" data-view="profile">${ic('gear', 16)} Profile &amp; Settings</button>
      <button data-act="nav" data-view="trips">${ic('calendar', 16)} My Trips</button>
      <button data-act="sign-out">${ic('logout', 16)} Sign Out</button></div>`
        : ''
    }`;
  const mobMenu = S.mobileMenu
    ? `<div class="mob-menu" role="menu">
        <button data-act="nav" data-view="home">${ic('compass', 15)} Home</button>
        <button data-act="nav" data-view="explore">${ic('pin', 15)} Explore Map</button>
        <button data-act="nav" data-view="destinations">${ic('globe', 15)} Destinations</button>
        <button data-act="nav" data-view="trips">${ic('calendar', 15)} My Trips</button>
        <button data-act="nav" data-view="group">${ic('users', 15)} Group &amp; Expenses</button>
        <button data-act="nav" data-view="profile">${ic('gear', 15)} Profile &amp; Settings</button>
        <button data-act="nav" data-view="auth" data-mode="signin">${ic('user', 15)} Sign In / Sign Up</button>
      </div>`
    : '';
  const burger = `<button class="nav__burger" data-act="mob-menu" aria-label="Open menu" aria-expanded="${S.mobileMenu}">${ic(S.mobileMenu ? 'x' : 'menu', 20)}</button>`;
  if (variant === 'home') {
    return `<header class="nav nav--home">
      <div class="nav__left">${burger}${logo()}</div>
      <nav class="nav__links">
        ${link('explore', 'Explore', 'explore', ic('down', 14))}
        ${link('dest', 'Destinations', 'destinations')}
        <button class="nav__link" data-act="toast" data-msg="About page is outside this prototype's scope">About</button>
        ${link('planner', 'Travel Planner', 'trips')}
      </nav>
      <div class="nav__right">
        <span class="nav__icon">${ic('globe', 20)}</span>
        ${S.signedIn ? userPill : `<button class="pill-white" data-act="nav" data-view="auth" data-mode="signin">Sign In</button><button class="pill-dark" data-act="nav" data-view="auth" data-mode="signup">Sign Up</button>`}
      </div>
      ${mobMenu}
    </header>`;
  }
  return `<header class="nav nav--${variant}">
    <div class="nav__left">
      ${burger}
      <button data-act="nav" data-view="home">${logo()}</button>
      <span class="nav__divider"></span>
      <button class="trip-chip" data-act="nav" data-view="trips">${ic('calendar', 14)} ${esc(curTrip().title)} · ${S.days.length} Days</button>
    </div>
    <nav class="nav__links">
      ${link('explore', 'Explore', 'explore')}
      ${link('dest', 'Destinations', 'destinations')}
      ${link('planner', 'Travel Planner', 'trips')}
    </nav>
    <div class="nav__right"><span class="nav__icon">${ic('globe', 20)}</span>${userPill}</div>
    ${mobMenu}
  </header>`;
}

/* ---------- shared fragments ---------- */
function skeletonCards(
  n = 3,
  caption = 'Loading curated destinations, map routes & review summaries...',
) {
  return `<div>${Array.from({ length: n }, () => `<div class="skrow"><div class="skel" style="width:56px;height:56px"></div><div style="flex:1"><div class="skel" style="height:12px;width:46%"></div><div class="skel" style="height:10px;width:86%;margin-top:9px"></div><div class="skel" style="height:8px;width:34%;margin-top:9px"></div></div></div>`).join('')}
  <p class="muted" style="font-size:12px;margin-top:8px">${caption}</p></div>`;
}
function emptyBox(title, body, btn, act, extra = '') {
  return `<div class="st-box" style="padding:16px 18px"><h4>${title}</h4><p>${body}</p>${btn ? `<button class="btn btn-dark btn-sm" style="margin-top:10px" data-act="${act}" ${extra}>${btn}</button>` : ''}</div>`;
}
const rate = (r) =>
  r == null
    ? `<span class="muted" style="font-size:12px">Unrated</span>`
    : `<span class="pcard__rate">${star(13)} ${r.toFixed(1)}</span>`;

/* ---------- HOME (A1) ---------- */
function renderHome() {
  const err = S.ui === 'error';
  const feat = [
    { id: 'halong', name: 'Ha Long Bay', rate: '4.8 (12k reviews)', img: IMG.halong },
    { id: 'hoian', name: 'Hoi An', rate: '4.7 (9k reviews)', img: IMG.hoian },
    { id: 'dragon', name: 'Da Nang', rate: '4.7 (11k reviews)', img: IMG.danang },
  ];
  return `
  <section class="hero">
    <img class="hero__img" src="${IMG.hero}" alt="Ha Long Bay limestone karsts" />
    <div class="hero__shade"></div>
    <div class="hero__body">
      <h1 class="hero__title">Discover the world,<br /><em>your way.</em></h1>
      <p class="hero__sub">Plan trips, explore destinations, and create unforgettable memories with ViVu.</p>
      <form class="search-pill" data-form="home-search">
        ${ic('search', 18)}
        <input name="q" placeholder="Where do you want to go?" autocomplete="off" ${err ? '' : ''} />
        <span class="search-pill__date">${ic('calendar', 17)} Any date ${ic('down', 14)}</span>
        <button class="btn btn-dark" type="submit">Search</button>
      </form>
      <div class="popular">Popular searches:
        ${['Ha Long Bay', 'Da Nang', 'Hoi An', 'Sapa'].map((x) => `<button class="chip-glass" data-act="popular" data-q="${x}">${ic('pin', 12)} ${x}</button>`).join('')}
      </div>
    </div>
  </section>
  <section class="section section--home"><div class="container">
    ${err ? `<div class="banner banner-red" style="margin-bottom:16px"><div><strong>Natural-language search is unavailable right now.</strong>Destinations and manual filters still work — open Explore Map to continue.</div><button class="btn btn-red btn-sm" data-act="nav" data-view="explore">Use manual filters</button></div>` : ''}
    <div class="accent-line"></div>
    <div class="sec-head"><h2>Featured Destinations</h2><button class="link-arrow" data-act="nav" data-view="destinations">Explore more ${ic('right', 16)}</button></div>
    ${
      S.ui === 'loading'
        ? `<div class="feat-grid">${[1, 2, 3, 4].map(() => `<div class="skel" style="height:218px;border-radius:18px"></div>`).join('')}</div>`
        : S.ui === 'empty'
          ? `<div class="card card-pad" style="text-align:center;padding:48px"><h3 class="serif" style="font-size:24px">No featured destinations yet</h3><p class="muted" style="margin:8px 0 16px">Curated regions will appear here once the catalog is available. You can still search or start a blank trip.</p><button class="btn btn-dark" data-act="nav" data-view="create-group">Start a trip</button></div>`
          : `<div class="feat-grid">
      ${feat
        .map(
          (
            f,
          ) => `<button class="feat-card" data-act="open" data-id="${f.id}"><img src="${f.img}" alt="${f.name}" /><span class="feat-card__heart">${ic('heart', 15)}</span>
        <span class="feat-card__foot"><b>${ic('pin', 15)} ${f.name}</b><span>${star(12)} ${f.rate}</span></span></button>`,
        )
        .join('')}
      <div class="assist-card">
        <h3>${ic('compass', 26)}<span>Order the stops you choose</span></h3>
        <p>Preview a smarter order for activities you pick. Nothing changes until you confirm.</p>
        <svg class="assist-card__art" viewBox="0 0 110 150" aria-hidden="true"><path d="M8 70l32-10 30 10 32-10v62l-32 10-30-10-32 10z" fill="#bcd7c6"/><path d="M40 60v62M70 70v62" stroke="#8db39f" stroke-width="1.5"/><circle cx="62" cy="38" r="20" fill="#fff" stroke="#0b3b30" stroke-width="3"/><path d="M62 24l7 18-7-4-7 4z" fill="#0b3b30"/><path d="M18 22c20-16 50-18 74-4" fill="none" stroke="#7fa595" stroke-dasharray="4 4"/></svg>
        <button class="btn btn-dark" data-act="open-itinerary">Open Trip Assistant ${ic('right', 16)}</button>
      </div>
    </div>`
    }
  </div></section>`;
}

/* ---------- EXPLORE (A2 / A3 / A9 / A14) ---------- */
const mp = (p) => `left:${(p.pos.x / 1440) * 100}%;top:${(p.pos.y / 828) * 100}%`;

function mapMarkup(list) {
  const day = curDay();
  const loading = S.ui === 'loading';
  const stopIds = day.stops.map((s) => s.pid);
  const visibleIds = Array.from(new Set([...stopIds, ...list.map((p) => p.id)])).filter(
    (id) => PLACES[id].pos,
  );
  const route = day.stops.filter((s) => PLACES[s.pid].pos);
  const poly = route.map((s) => `${PLACES[s.pid].pos.x},${PLACES[s.pid].pos.y}`).join(' ');
  const svg = `<svg class="map__svg" viewBox="0 0 1440 828" preserveAspectRatio="none" aria-hidden="true">
    <rect width="1440" height="828" fill="#f3f1ec"/>
    <path d="M985 78C990 190 1010 126 1170 130C1300 134 1390 92 1440 40V828H878C905 700 975 400 985 78Z" fill="#d8eae7"/>
    <path d="M960 0H1172C1176 74 1130 128 1062 128C992 128 962 74 960 0Z" fill="#e4eee8"/>
    <path d="M480 0H702C706 44 692 100 652 118C592 132 520 112 490 60Z" fill="#d8eae7"/>
    <path d="M700 40C720 200 704 330 742 430C782 520 768 700 800 828H858C830 700 842 520 806 420C772 330 792 180 766 40Z" fill="#d8eae7"/>
    <ellipse cx="520" cy="500" rx="104" ry="128" fill="#d9e9df"/>
    <rect x="720" y="498" width="160" height="92" rx="42" fill="#d9e9df"/>
    <rect x="760" y="273" width="70" height="46" rx="12" fill="#d9e9df"/>
    <rect x="645" y="143" width="52" height="76" rx="16" fill="#d9e9df"/>
    <rect x="613" y="620" width="84" height="52" rx="12" fill="#d9e9df"/>
    <g fill="#eae6de">
      <rect x="577" y="280" width="58" height="48" rx="3"/><rect x="758" y="175" width="70" height="42" rx="3"/><rect x="845" y="193" width="63" height="50" rx="3"/>
      <rect x="862" y="320" width="68" height="53" rx="3"/><rect x="768" y="350" width="77" height="44" rx="3"/><rect x="611" y="396" width="70" height="45" rx="3"/>
      <rect x="571" y="223" width="62" height="40" rx="3"/><rect x="648" y="242" width="47" height="36" rx="3"/><rect x="795" y="640" width="52" height="40" rx="3"/>
    </g>
    <g stroke="#ece8df" stroke-width="2" fill="none"><path d="M545 300V828M420 640H700M900 120V560"/></g>
    <g stroke="#ffffff" fill="none" stroke-linecap="round">
      <path d="M985 78C978 300 930 520 880 808" stroke-width="9"/>
      <path d="M703 48C708 300 732 540 800 808" stroke-width="8"/>
      <path d="M448 133H950" stroke-width="5"/><path d="M428 353H990" stroke-width="5"/>
      <path d="M705 418H960" stroke-width="5"/><path d="M425 523L705 418" stroke-width="5"/><path d="M510 673H900" stroke-width="5"/>
    </g>
    ${route.length > 1 ? `<polyline points="${poly}" fill="none" stroke="#0b3b30" stroke-width="3" stroke-dasharray="8 7" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
  </svg>`;
  const texts = [
    ['DA NANG BAY', 548, 44],
    ['HAN RIVER', 738, 94],
    ['SON TRA PENINSULA', 1004, 54],
    ['EAST SEA', 1140, 204],
    ['NGU HANH SON', 734, 608],
    ['HOI AN', 772, 758],
  ]
    .map(
      ([t, x, y]) =>
        `<span class="mlabel-txt" style="left:${(x / 1440) * 100}%;top:${(y / 828) * 100}%">${t}</span>`,
    )
    .join('');
  let pins = '',
    legs = '',
    popup = '';
  if (!loading) {
    visibleIds.forEach((id) => {
      const p = PLACES[id];
      const idx = stopIds.indexOf(id);
      const active = S.hl === id;
      const label = `<span class="mlab mlab--${p.side}">${esc(p.name)}</span>`;
      if (idx >= 0) {
        pins += `<button class="mpin mpin--num ${active ? 'mpin--active' : ''}" style="${mp(p)}" data-act="hl" data-id="${id}"><span class="mpin__num">${idx + 1}</span>${label}</button>`;
      } else if (active) {
        pins += `<button class="mpin mpin--bigwrap" style="${mp(p)}" data-act="hl" data-id="${id}"><span class="mpin__big">${ic('pin', 26, 'stroke-width="1.6"')}</span></button>`;
      } else {
        pins += `<button class="mpin ${p.quiet ? 'mpin--quiet' : ''}" style="${mp(p)}" data-act="hl" data-id="${id}"><svg class="mpin__icon" width="30" height="38" viewBox="0 0 28 36"><path d="M14 1C7 1 2 6.2 2 12.6 2 21 14 35 14 35s12-14 12-22.4C26 6.2 21 1 14 1z" fill="#1f7a69" stroke="#fff" stroke-width="2"/><circle cx="14" cy="12.5" r="4.5" fill="#fff"/></svg>${label}</button>`;
      }
    });
    if (S.exTab !== 'recommended') {
      for (let i = 0; i < route.length - 1; i++) {
        const a = PLACES[route[i].pid].pos,
          b = PLACES[route[i + 1].pid].pos;
        const l = leg(route[i].pid, route[i + 1].pid);
        legs += `<span class="leg-chip" style="left:calc(${((a.x + b.x) / 2 / 1440) * 100}% + 56px);top:${((a.y + b.y) / 2 / 828) * 100}%">${l.min} min · ${l.km} km</span>`;
      }
    }
    const hp = PLACES[S.hl];
    if (hp && hp.pos) {
      const st = day.stops.find((s) => s.pid === hp.id);
      const idx = day.stops.findIndex((s) => s.pid === hp.id);
      if (st && S.exTab !== 'recommended') {
        popup = `<div class="popup popup--right" style="${mp(hp)}">
          <div class="popup__stophead"><span class="chip">Day ${day.n} · Stop ${idx + 1}</span><span class="t">${fmtT(st.s)} – ${fmtT(st.e)}</span></div>
          <div class="popup__stoptitle">${esc(hp.name)} <span class="pcard__rate">${star(13)} ${hp.rating?.toFixed(1) ?? '–'}</span></div>
          <p class="popup__desc">${esc(st.desc)}</p>
          <div class="popup__actions"><button class="btn btn-dark" style="flex:1" data-act="toast" data-msg="Directions open in your maps app (prototype)">Directions</button>
          <button class="btn btn-gray" data-act="edit-time" data-id="${st.id}" ${canEdit() ? '' : 'disabled'}>Edit Time</button></div></div>`;
      } else {
        const inDay = !!st;
        popup = `<div class="popup popup--top" style="${mp(hp)}">
          <div class="popup__row"><div class="popup__tile">${ic(hp.icon, 30)}</div><div><div class="popup__title">${esc(hp.name)}</div>
          <div class="popup__meta">${star(12)} ${hp.rating?.toFixed(1) ?? 'Unrated'} · ${esc(hp.cat)}</div><div class="popup__meta">${esc(hp.area)}</div></div></div>
          <div class="popup__actions"><button class="btn btn-dark" style="flex:1" data-act="add" data-id="${hp.id}" ${canEdit() && !inDay ? '' : 'disabled'}>${inDay ? `In Day ${day.n} ✓` : '+ Add to Trip'}</button>
          <button class="btn btn-gray" data-act="open" data-id="${hp.id}">Details</button></div></div>`;
      }
    }
  }
  return `<div class="map__stage" style="transform:scale(${S.zoom})">${svg}${texts}${legs}${pins}${popup}</div>
    <div class="map-ctrls"><div class="grp"><button data-act="zoom" data-d="0.15" aria-label="Zoom in">${ic('plus', 18)}</button><button data-act="zoom" data-d="-0.15" aria-label="Zoom out">${ic('minus', 18)}</button></div>
    <div class="solo"><button data-act="zoom" data-d="0" aria-label="Recenter">${ic('locate', 18)}</button></div></div>
    ${loading ? `<div class="map-loading"><span>Loading map routes…</span></div>` : ''}`;
}

function pcard(p) {
  const hl = S.hl === p.id;
  const inDay = !!stopOf(p.id);
  const kind = kindOf(p);
  const srcMeta = `Source: ${esc(p.source || 'Unknown')} · Updated ${esc(p.fresh || 'Unknown')}`;
  const priceTxt = p.cost ? esc(p.cost.split('·')[0].trim()) : 'Price: Unknown';
  const warn = p.food
    ? `<div class="pcard__warn">Ingredient evidence: ${p.ingredient ? esc(p.ingredient) : 'Unknown'} · <b>Cross-contact: Unknown</b> (${p.allergens.length ? `lists ${esc(p.allergens.join(', '))}` : 'no allergens listed — not verified safe'})</div>`
    : '';
  return `<article class="pcard ${hl ? 'is-hl' : ''}" data-act="hl" data-id="${p.id}">
    <div class="pcard__tile"><img src="${p.image}" alt="${esc(p.name)}" />
      <span class="pcard__heart ${S.saved.has(p.id) ? 'on' : ''}" data-act="save" data-id="${p.id}">${ic('heart', 13)}</span></div>
    <div class="pcard__main">
      <div class="pcard__top"><span class="pcard__name">${esc(p.name)}</span>${p.rating ? rate(p.rating) : '<span class="pcard__unrated">Unrated</span>'}</div>
      <div class="pcard__meta">${srcMeta} · ${priceTxt}</div>
      <p class="pcard__desc">${esc(p.desc)}</p>
      ${hl ? `<div class="pcard__hl">Highlighted on map</div>` : ''}${warn}
      <div class="pcard__foot"><span class="chip">${esc(kind)}</span>
        <button class="btn ${hl && !inDay ? 'btn-dark' : 'btn-outline'}" data-act="add" data-id="${p.id}" ${canEdit() && !inDay ? '' : 'disabled'}>${inDay ? 'In Day ✓' : 'Add to Trip'}</button></div>
    </div></article>`;
}

function panelRecommended() {
  const { list, pageItems, hidden, total, page, totalPages, start } = discover();
  const err = S.ui === 'error';
  const invalid = S.ui === 'invalid';
  const prefChips = S.chips.filter((c) => c.type !== 'allergy');
  const allergyChips = S.chips.filter((c) => c.type === 'allergy');
  const hasFilters = S.chips.length || S.text;
  const prefHtml =
    prefChips
      .map(
        (c) =>
          `<span class="chip">${esc(c.label)}<button data-act="chip-x" data-id="${c.id}" aria-label="Remove ${esc(c.label)}">×</button></span>`,
      )
      .join('') +
    (S.text
      ? `<span class="chip">“${esc(S.text)}”<button data-act="clear-text">×</button></span>`
      : '');
  const allergyHtml = allergyChips
    .map(
      (c) =>
        `<span class="chip chip-peach">${esc(c.label)}<button data-act="chip-x" data-id="${c.id}" aria-label="Remove ${esc(c.label)}">×</button></span>`,
    )
    .join('');
  const interp = hasFilters
    ? `<div class="interp"><div class="interp__head"><span>Interpreted filters · edit or clear</span><button data-act="manual">${S.showManual ? 'Hide manual filters' : 'Manual filters'}</button></div>
      <div class="interp__split">
        <div class="interp__grp"><small>1. Preferences (soft · editable)</small><div class="interp__chips">${prefHtml || '<span class="muted" style="font-size:11.5px">None</span>'}</div></div>
        <div class="interp__grp interp__grp--allergy"><small>2. Hard allergy exclusions (never relaxed)</small><div class="interp__chips">${allergyHtml || '<span class="muted" style="font-size:11.5px">None</span>'}</div></div>
      </div>
      <p class="interp__src">3. Ingredient &amp; cross-contact evidence: Missing data is labeled <b>Unknown</b>. ViVu never guarantees an option is allergy-safe — confirm directly with the venue.</p></div>`
    : `<div style="text-align:right;margin:-2px 0 8px"><button class="link-arrow" style="font-size:12px;color:var(--teal)" data-act="manual">${S.showManual ? 'Hide manual filters' : 'Manual filters (Kind · Region · Price · Allergies)'}</button></div>`;
  const clarBox = S.clarification
    ? `<div class="clarbox"><div class="clarbox__head"><strong>Clarify ambiguous allergy (“${esc(S.clarification.raw)}”)</strong><span>Constraint not relaxed</span></div>
      <p>Choose which allergens to exclude deterministically — ViVu never silently relaxes allergy exclusions:</p>
      <div class="clarbox__opts">${S.clarification.options
        .map(
          (opt) =>
            `<label class="clarbox__opt"><input type="checkbox" data-act="clarify-toggle" data-v="${esc(opt)}" ${S.clarification.chosen.has(opt) ? 'checked' : ''}/> ${esc(opt)}</label>`,
        )
        .join('')}</div>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="btn btn-dark btn-sm" data-act="clarify-confirm">Confirm Exact Exclusions</button><button class="btn btn-gray btn-sm" data-act="manual">Use Manual Filters</button></div></div>`
    : '';
  const manual = S.showManual
    ? `<div class="manual-grid">
      <select class="field" data-change="add-chip"><option value="">+ Kind (US009)…</option>
        <option value="kind|Destination|Kind: Destination">Destination</option><option value="kind|Regional Food|Kind: Regional Food">Regional Food</option><option value="kind|Restaurant|Kind: Restaurant">Restaurant</option><option value="kind|Hotel|Kind: Hotel">Hotel</option></select>
      <select class="field" data-change="add-chip"><option value="">+ Region / Tag…</option>
        <option value="region|da nang|Region: Da Nang">Region: Da Nang</option><option value="region|hoi an|Region: Hoi An">Region: Hoi An</option><option value="region|ha long|Region: Ha Long">Region: Ha Long</option>
        <option value="tag|han river|Han River">Han River</option><option value="tag|coast|Coast">Coast</option><option value="tag|mountain|Mountains">Mountains</option><option value="tag|dining|Dining">Dining</option></select>
      <select class="field" data-change="add-chip"><option value="">+ Indicative price…</option>
        <option value="price|free|Price: Free">Free (0 ₫)</option><option value="price|low|Price: < 200k ₫">&lt; 200k ₫</option><option value="price|mid|Price: 200k–500k ₫">200k–500k ₫</option><option value="price|high|Price: > 500k ₫">&gt; 500k ₫</option><option value="price|unknown|Price: Unknown">Unknown price</option></select>
      <select class="field" data-change="add-allergy"><option value="">+ Exclude allergen…</option><option value="Peanuts">Peanuts</option><option value="Tree Nuts">Tree Nuts</option><option value="Shellfish">Shellfish</option><option value="Gluten">Gluten</option><option value="Soy">Soy</option></select></div>`
    : '';
  const errBanner = err
    ? `<div class="banner banner-red" style="margin-bottom:10px;font-size:12px"><div><strong style="font-size:12.5px">Natural-language search unavailable</strong>Structured manual filters remain active below (no LLM required).</div><button class="btn btn-red btn-sm" data-act="reset-ui">Retry</button></div>`
    : invalid
      ? `<div class="banner banner-red" style="margin-bottom:10px;font-size:12px"><div><strong style="font-size:12.5px">Search interpretation rejected (BR34)</strong>Invalid model filters or IDs were blocked. Your itinerary was not changed; manual filters remain active.</div><button class="btn btn-red btn-sm" data-act="reset-ui">Switch to Manual</button></div>`
      : '';
  let body;
  if (S.ui === 'loading') body = skeletonCards();
  else if (S.ui === 'empty' || list.length === 0) {
    body = emptyBox(
      'No evidence-backed matches found',
      `ViVu never relaxes allergy exclusions or invents venues. ${hidden.length ? `${hidden.length} record(s) were excluded due to known allergen conflicts.` : 'Try a broader manual filter or another region.'}`,
      'Clear filters',
      'reset-filters',
    );
  } else {
    const pager =
      totalPages > 1
        ? `<div class="pager"><span>Showing ${start + 1}–${Math.min(start + S.pageSize, total)} of ${total} eligible records</span><div><button class="btn btn-gray btn-sm" data-act="page" data-d="-1" ${page <= 1 ? 'disabled' : ''}>← Prev</button> <button class="btn btn-gray btn-sm" data-act="page" data-d="1" ${page >= totalPages ? 'disabled' : ''}>Next →</button></div></div>`
        : `<div class="pager"><span>Showing 1–${total} of ${total} eligible source-backed records</span></div>`;
    body = pageItems.map(pcard).join('') + pager;
  }
  return `<form class="searchbox" data-form="explore-search">${ic('search', 17)}<input name="q" value="${esc(S.query)}" placeholder="Try: 'Da Nang noodles, no nuts'..." ${err ? 'disabled' : ''} autocomplete="off"/></form>
    ${errBanner}${interp}${clarBox}${manual}
    ${hidden.length ? `<div class="hide-note">${hidden.length} record hidden by your hard allergen exclusion: ${hidden.map((h) => `${esc(h.p.name)} (lists ${esc(h.allergen)})`).join('; ')}. Unknown ingredients are never treated as safe.</div>` : ''}
    <div class="plabel"><span>Source-backed catalog</span><span>No Provider slots · No internal booking</span></div>${body}`;
}

function panelItinerary() {
  const day = curDay();
  const stops = day.stops;
  const over = overlapsOf(stops);
  const tr = dayTransit(day);
  const editable = canEdit();
  const err = S.ui === 'error';
  const invalid = S.ui === 'invalid';
  const pv = S.preview;
  let html = '';
  if (!editable)
    html += `<div class="banner banner-peach" style="margin-bottom:10px;font-size:12px"><div style="line-height:1.35"><strong>Viewing as Viewer (403 Read-Only)</strong><br/>Requesting or applying order changes requires Owner or Editor permission.</div></div>`;
  if (S.stale)
    html += `<div class="banner banner-peach" style="margin-bottom:10px;font-size:12px"><div style="line-height:1.35"><strong>Stale Day Version (409 Conflict)</strong><br/>Newer version saved by Linh (v${S.version + 1}). Reload before applying — your manual plan stays intact.</div><button class="btn btn-dark btn-sm" data-act="reload">Reload Latest</button></div>`;
  if (err)
    html += `<div class="st-box red" style="margin-bottom:10px"><h4>Ordering service unavailable — manual controls remain active</h4><p>You can retry ordering later or continue dragging &amp; reordering stops manually with version checks.</p><div style="display:flex;gap:8px;margin-top:8px"><button class="btn btn-red btn-sm" data-act="reset-ui">Retry Ordering</button><button class="btn btn-gray btn-sm" data-act="dismiss-ui">Keep Manual Order</button></div></div>`;
  if (invalid)
    html += `<div class="st-box red" style="margin-bottom:10px"><h4>Ordering preview rejected — invalid model IDs (US007-AC03)</h4><p>Output contained unknown, omitted, or duplicate activity IDs and was rejected. Your saved itinerary was not changed and manual controls remain active.</p><div style="display:flex;gap:8px;margin-top:8px"><button class="btn btn-gray btn-sm" data-act="dismiss-ui">Continue Manually</button></div></div>`;

  if (pv) {
    const res = makePreview(day, pv.sel);
    pv.res = res;
    html += `<div class="prevbox"><div class="prevbox__head">Read-Only Order Preview · ${pv.sel.size} selected<span>${res.changed ? `Exact ${pv.sel.size}/${pv.sel.size} IDs · Saves ~${res.saves} min` : 'No change needed'}</span></div>
      <div class="prevbox__acts"><button class="btn btn-dark" data-act="pv-apply" ${res.changed && editable && !S.stale ? '' : 'disabled'}>Confirm &amp; Apply Order</button>
      <button class="btn btn-gray" data-act="pv-edit">Edit</button><button class="btn btn-gray" data-act="pv-dismiss">Dismiss</button></div>
      <p class="prevbox__note">${!editable ? 'Viewer role is read-only — Confirm is locked.' : S.stale ? 'Reload the latest version before applying.' : res.changed ? 'Saved itinerary is unchanged until you confirm. Unselected activities, dates, and times stay untouched.' : 'The selected stops already follow the shortest route.'}</p></div>`;
    stops.forEach((s) => {
      const row = res.rows.find((r) => r.stop.id === s.id);
      const p = PLACES[s.pid];
      if (!row) {
        html += `<div class="prow"><div class="prow__top"><button type="button" class="cbox cbox--off" data-act="pv-toggle" data-id="${s.id}" aria-label="Select ${esc(p.name)} for the preview"></button>${esc(p.name)}<span class="tag" style="background:var(--field);color:#6a7771">Unselected · Locked</span></div><div class="prow__sub">${fmtT(s.s)} – ${fmtT(s.e)} · position &amp; time untouched</div></div>`;
        return;
      }
      const ovHere = res.overlaps.filter((o) => o.b.id === s.id || o.a.id === s.id);
      html += ovHere
        .filter((o, i, a) => a.findIndex((x) => x.key === o.key) === i && o.b.id === s.id)
        .map(
          (o) =>
            `<div class="overlap">${ic('alert', 15)} ${o.min} min overlap (${fmtT(o.s)}–${fmtT(o.e)}) · Adjust time slot</div>`,
        )
        .join('');
      html += `<div class="prow ${row.moved ? 'moved' : ''}"><div class="prow__top"><button class="cbox ${pv.sel.has(s.id) ? '' : 'cbox--off'}" data-act="pv-toggle" data-id="${s.id}">${pv.sel.has(s.id) ? ic('check', 13, 'stroke-width="3"') : ''}</button>${row.to}. ${esc(p.name)}<span class="tag">${row.moved ? `Moved #${row.from} → #${row.to}` : 'Unchanged'}</span></div>
        <div class="prow__sub">${fmtT(row.stop.s)} – ${fmtT(row.stop.e)} (time unchanged) · ${esc(s.desc)}</div></div>`;
    });
    return html;
  }

  const validPickCount = stops.filter((s) => S.pickIds.has(s.id)).length;
  html += `<div class="daybox"><div class="days">${S.days.map((d) => `<button class="day ${d.n === S.day ? 'is-on' : ''}" data-act="day" data-n="${d.n}"><b>Day ${d.n}</b>${esc(d.sub)}</button>`).join('')}
    <button class="day-add" data-act="toast" data-msg="This trip is fixed at ${S.days.length} days (${esc(tripDates())})" aria-label="Add day">${ic('plus', 16)}</button></div>
    <div class="dprog"><i style="width:${Math.min(100, Math.round((stops.length / 9) * 100))}%"></i></div>
    <div class="dmeta"><span>${esc(day.date)} · v${S.version} · ${stops.length} stop${stops.length === 1 ? '' : 's'}</span><span>${tr.km} km · ~${tr.min} min transit</span></div></div>`;
  if (S.orderErr) {
    html += `<div class="banner banner-red" style="margin-bottom:10px;font-size:12px"><div><strong style="font-size:12.5px">Selection required (US007-AC01)</strong>${esc(S.orderErr)}</div><button class="btn btn-gray btn-sm" data-act="clear-order-err">OK</button></div>`;
  }
  if (!stops.length) {
    html += emptyBox(
      `No activities planned for Day ${day.n} yet`,
      'Search manually or ask Trip Assistant about places to add stops. Skipping reviews never limits planning.',
      'Browse Explore Map',
      'go-rec',
    );
  }
  stops.forEach((s, i) => {
    const p = PLACES[s.pid];
    const sel = S.selStop === s.id;
    const picked = S.pickIds.has(s.id);
    const ovs = over.filter((o) => o.b.id === s.id);
    html += ovs
      .map((o) => {
        const kept = S.kept[o.key];
        return `<div class="overlap ${kept ? 'overlap--kept' : ''}" style="margin-left:38px">${ic(kept ? 'check' : 'alert', 15)} ${o.min} min overlap (${fmtT(o.s)}–${fmtT(o.e)}) · ${kept ? 'Kept by traveler' : 'Adjust time slot'}
        ${kept ? '' : `<button data-act="edit-time" data-id="${s.id}" ${editable ? '' : 'disabled'}>Adjust</button><button data-act="keep-overlap" data-key="${o.key}" ${editable ? '' : 'disabled'} style="margin-left:6px">Keep</button>`}</div>`;
      })
      .join('');
    const isOver = over.some((o) => (o.a.id === s.id || o.b.id === s.id) && !S.kept[o.key]);
    html += `<div class="stop" ${editable ? `draggable="true"` : ''} data-stop="${s.id}"><span class="stop__n">${i + 1}</span>
      <div class="stop__card ${sel ? 'is-sel' : ''} ${isOver ? 'is-over' : ''}" data-act="stop" data-id="${s.id}">
        <div class="stop__top"><button type="button" class="cbox cbox--sm ${picked ? '' : 'cbox--off'}" data-act="pick-toggle" data-id="${s.id}" title="Select for order preview" aria-label="Select ${esc(p.name)} for order preview">${picked ? ic('check', 11, 'stroke-width="3"') : ''}</button>${fmtT(s.s)} – ${fmtT(s.e)} <span class="chip">${esc(s.tag)}</span><span class="stop__grip">⠿</span></div>
        <div class="stop__name">${esc(p.name)} <span class="pcard__rate">${p.rating ? `${star(12)} ${p.rating.toFixed(1)}` : ''}</span></div>
        <div class="stop__desc">${esc(s.desc)}</div>
        ${
          sel
            ? `<div class="stop__acts"><button class="btn btn-gray" data-act="mv" data-id="${s.id}" data-d="-1" ${editable && i > 0 ? '' : 'disabled'}>↑</button><button class="btn btn-gray" data-act="mv" data-id="${s.id}" data-d="1" ${editable && i < stops.length - 1 ? '' : 'disabled'}>↓</button>
          <button class="btn btn-gray" data-act="edit-time" data-id="${s.id}" ${editable ? '' : 'disabled'}>Edit time</button><button class="btn btn-gray" data-act="open" data-id="${s.pid}">Details</button><button class="btn btn-danger" data-act="rm" data-id="${s.id}" ${editable ? '' : 'disabled'}>Remove</button></div>`
            : ''
        }
      </div></div>`;
    if (i < stops.length - 1) {
      const l = leg(s.pid, stops[i + 1].pid);
      html += `<div class="leg"><i></i><span>${l.min} min drive · ${l.km} km</span></div>`;
    }
  });
  if (stops.length)
    html += `<div class="pbar-cta"><span>Check exact activities to preview an order (${validPickCount} of ${stops.length} selected).</span><button class="btn btn-outline btn-sm" data-act="pv-start" ${err || !editable ? 'disabled' : ''}>Preview order (${validPickCount})</button></div>`;
  return html;
}

function panelSaved() {
  const all = Array.from(S.saved).map((id) => PLACES[id]);
  const pills = ['All', 'Landmark', 'Heritage', 'Beach'];
  const shown = S.savedFilter === 'All' ? all : all.filter((p) => p.cat === S.savedFilter);
  const row = (p) => {
    const st = stopOf(p.id);
    const sub = `${p.rating ? p.rating.toFixed(1) : '–'} · ${esc(p.cat)}${st ? ` · Day ${S.day} Stop ${curDay().stops.indexOf(st) + 1}` : p.id === 'dragon' ? ' · Han River' : p.id === 'banahills' ? ' · Golden Bridge' : ''}`;
    return `<article class="scard ${S.hl === p.id ? 'is-hl' : ''}" data-act="hl" data-id="${p.id}"><img src="${p.image}" alt="${esc(p.name)}"/>
      <div><div class="scard__top"><span class="scard__name">${esc(p.name)}</span><span style="color:var(--red)" data-act="save" data-id="${p.id}">${ic('heart', 15, 'fill="#c93d3d"')}</span></div>
      <div class="scard__meta">${star(12)} ${sub}</div>
      <div class="scard__foot">${st ? `<span class="chip">In Itinerary ✓</span>` : `<button class="btn btn-dark" data-act="add" data-id="${p.id}" ${canEdit() ? '' : 'disabled'}>Add to Trip</button>`}
      <button class="det" data-act="open" data-id="${p.id}">Details ${ic('right', 12)}</button></div></div></article>`;
  };
  let body;
  if (S.ui === 'loading') body = skeletonCards();
  else if (S.ui === 'empty' || !shown.length)
    body = emptyBox(
      'No saved places yet',
      'Tap the heart on any place to compare it later. Saved places sync across trips.',
      'Explore Recommended',
      'go-rec',
    );
  else body = shown.map(row).join('');
  return `<div class="fpills">${pills.map((x) => `<button class="fpill ${S.savedFilter === x ? 'is-on' : ''}" data-act="sfilter" data-v="${x}">${x === 'All' ? `All (${all.length})` : x}</button>`).join('')}</div>${body}`;
}

function assistantMarkup() {
  const day = curDay();
  if (!S.assistantOpen) {
    return `<button class="launcher" data-act="assistant"><span class="launcher__icon">${ic('compass', 20)}</span><span><b>Trip Assistant</b><small>Ask about Day ${S.day}</small></span><span class="dot"></span></button>`;
  }
  const msgs = S.chat
    .map((m) => {
      if (m.who === 'me') return `<div class="msg msg--me">${esc(m.text)}</div>`;
      const p = m.card ? PLACES[m.card] : null;
      return (
        `<div class="msg">${esc(m.text)}${m.action ? `<div style="margin-top:8px"><button class="btn btn-dark btn-sm" data-act="pv-start">Preview order for Day ${S.day}</button></div>` : ''}</div>` +
        (p
          ? `<div class="msg msg--card"><div class="msg__row"><span class="msg__tile">${ic(p.icon, 22)}</span><div><b>${esc(p.name)}</b><small>${star(11)} ${p.rating?.toFixed(1)} · ${esc(p.cat)} · ${esc(p.area.split('·')[0].trim())}</small></div></div>
      <button class="btn btn-dark btn-block" data-act="add" data-id="${p.id}" ${canEdit() && !stopOf(p.id) ? '' : 'disabled'}>${stopOf(p.id) ? `In Day ${S.day} ✓` : 'Add to Trip'}</button></div>`
          : '')
      );
    })
    .join('');
  return `<section class="assistant" aria-label="Trip Assistant">
    <div class="assistant__head"><span class="assistant__icon">${ic('compass', 18)}</span><div><strong>Trip Assistant</strong><small>${esc(curTrip().title)} · ${S.days.length} Days</small></div>
      <span class="x"><button data-act="assistant" aria-label="Minimize">${ic('minus', 16)}</button><button data-act="assistant" aria-label="Close">${ic('x', 16)}</button></span></div>
    <div class="assistant__body" id="chat-body">${S.ui === 'loading' ? skeletonCards(2, 'Assistant is loading…') : msgs}</div>
    <p class="assistant__note">Read-only suggestions. Nothing is added or removed unless you press Add to Trip.</p>
    <form class="assistant__foot" data-form="chat"><div class="assistant__input"><input name="m" placeholder="Ask about places, timing, routes..." autocomplete="off" ${S.ui === 'error' ? 'disabled' : ''}/><button type="submit" aria-label="Send">${ic('right', 16)}</button></div></form>
  </section>`;
}

function renderExplore() {
  const { list } = discover();
  const tabs = [
    ['recommended', 'Recommended', ''],
    ['itinerary', 'Itinerary', curDay().stops.length],
    ['saved', 'Saved', S.saved.size],
  ];
  const heading =
    S.exTab === 'recommended'
      ? `${list.length} highlights`
      : S.exTab === 'itinerary'
        ? `${S.days.length} days · ${esc(tripDates())}`
        : `${S.saved.size} saved spots`;
  const body =
    S.exTab === 'recommended'
      ? panelRecommended()
      : S.exTab === 'itinerary'
        ? panelItinerary()
        : panelSaved();
  let foot = '';
  if (S.exTab === 'itinerary') {
    foot = S.preview
      ? `<div class="panel__foot"><span>Editing as ${S.role} · ${canEdit() ? 'Manual drag enabled' : 'Read-only'}</span><button class="btn btn-gray btn-sm" data-act="nav" data-view="states">UI States ${ic('right', 12)}</button></div>`
      : `<div class="panel__foot" style="border-top:0;padding-top:4px"><button class="btn btn-dark" style="flex:1" data-act="add-activity" ${canEdit() ? '' : 'disabled'}>+ Add Activity</button><button class="btn btn-gray" data-act="nav" data-view="group">${ic('users', 15)} Group (${S.members.length})</button></div>${canEdit() ? '' : `<div class="muted" style="font-size:11.5px;text-align:center">Viewing as ${S.role} · Editing locked</div>`}`;
  } else if (S.exTab === 'saved') {
    foot = `<div class="panel__foot"><span>Saved places sync across trips</span><button class="btn btn-gray btn-sm" data-act="toast" data-msg="Share link copied (prototype)">Share List</button></div>`;
  }
  return `<section class="explore">
    <div class="map" id="map">${mapMarkup(list)}</div>
    <button class="panel-toggle ${S.panelOpen ? '' : 'panel-toggle--closed'}" data-act="panel" aria-label="Toggle panel">${ic('left', 16)}</button>
    <aside class="panel ${S.panelOpen ? '' : 'panel--closed'}">
      <div class="eyebrow">${S.days.length}-day trip · Active trip</div>
      <div class="panel__titlerow"><span class="panel__title">${esc(curTrip().title)}</span><span class="panel__count">${heading}</span></div>
      <div class="seg">${tabs.map(([k, l, n]) => `<button class="${S.exTab === k ? 'is-on' : ''}" data-act="tab" data-tab="${k}">${l}${n !== '' ? `<span class="badge">${n}</span>` : ''}</button>`).join('')}</div>
      <div class="panel__body" id="panel-body">${body}</div>${foot}
    </aside>
    ${assistantMarkup()}
  </section>`;
}

/* ---------- DESTINATIONS (A10) ---------- */
function renderDestinations() {
  const filters = ['All Regions', 'Central Coast', 'Northern Bay', 'Heritage Towns', 'Highlands'];
  const key = {
    'Central Coast': 'central',
    'Northern Bay': 'north',
    'Heritage Towns': 'heritage',
    Highlands: 'highlands',
  }[S.destFilter];
  let items = DEST_ORDER.map((id) => PLACES[id]).filter((p) => !key || p.groups.includes(key));
  if (S.destQuery)
    items = items.filter((p) =>
      `${p.name} ${p.blurb} ${p.cat}`.toLowerCase().includes(S.destQuery.toLowerCase()),
    );
  let body;
  if (S.ui === 'loading')
    body = `<div class="dest-grid">${[1, 2, 3, 4, 5, 6].map(() => `<div class="card"><div class="skel" style="height:154px;border-radius:16px 16px 0 0"></div><div style="padding:14px 16px"><div class="skel" style="height:14px;width:60%"></div><div class="skel" style="height:10px;width:90%;margin-top:10px"></div></div></div>`).join('')}</div>`;
  else if (S.ui === 'empty' || !items.length)
    body = `<div class="card card-pad" style="text-align:center;padding:56px"><h3 class="serif" style="font-size:24px">No destinations match</h3><p class="muted" style="margin:8px 0 16px">Try another region or clear the search box.</p><button class="btn btn-dark" data-act="dest-reset">Show all regions</button></div>`;
  else
    body = `<div class="dest-grid">${items
      .map(
        (
          p,
        ) => `<article class="dcard"><div class="dcard__img"><img src="${p.image}" alt="${esc(p.name)}"/><span class="dcard__tag">${esc(p.destTag || p.cat)}</span></div>
    <div class="dcard__body"><div class="dcard__top"><h3>${esc(p.id === 'dragon' ? 'Da Nang · Dragon Bridge' : p.id === 'mykhe' ? 'My Khe & Son Tra Coast' : p.id === 'banahills' ? 'Ba Na Hills · Golden Bridge' : p.name)}</h3>${rate(p.rating)}</div>
    <p>${esc(p.blurb)}</p><div class="dcard__foot"><span class="dcard__price">${esc(p.from)}</span><span class="dcard__btns"><button class="btn btn-gray" data-act="open" data-id="${p.id}">Details</button><button class="btn btn-dark" data-act="explore-place" data-id="${p.id}">Explore Map</button></span></div></div></article>`,
      )
      .join('')}</div>`;
  return `<div class="page"><div class="container">
    ${S.ui === 'error' ? `<div class="banner banner-red" style="margin-bottom:16px"><div><strong>Catalog freshness check timed out</strong>Showing the last cached destinations with their update dates.</div><button class="btn btn-red btn-sm" data-act="reset-ui">Retry</button></div>` : ''}
    <div class="page-head" style="align-items:flex-start"><div><h1 class="page-title">Curated Vietnam Destinations</h1><p class="page-sub">Explore handpicked regions, landmarks and local hidden gems ready for your map.</p></div>
      <form class="dest-search" data-form="dest-search">${ic('search', 16)}<input name="q" value="${esc(S.destQuery)}" placeholder="Search cities, beaches, heritage..." autocomplete="off"/></form></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px"><div class="pillbar">${filters.map((f) => `<button class="pill ${S.destFilter === f ? 'is-on' : ''}" data-act="dfilter" data-v="${f}">${f}</button>`).join('')}</div>
      <span class="muted" style="font-size:13px">Showing ${S.ui === 'success' ? items.length : 0} curated destinations</span></div>
    ${body}</div></div>`;
}

/* ---------- PLACE DETAIL (A7) ---------- */
function nearbyFor(p) {
  if (p.nearby) return p.nearby;
  return PLACE_ORDER.filter((id) => id !== p.id && PLACES[id].pos)
    .map((id) => ({ id, km: kmBetween(p.id, id) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 3)
    .map((x) => [x.id, `${leg(p.id, x.id).min} min drive`]);
}
function renderDetail() {
  const p = PLACES[S.detail];
  if (S.ui === 'loading') {
    return `<div class="page"><div class="container"><div class="detail"><div><div class="skel" style="height:180px;border-radius:14px"></div><div class="card card-pad" style="margin-top:16px"><div class="skel" style="height:14px;width:30%"></div><div class="skel" style="height:12px;width:92%;margin-top:12px"></div><div class="skel" style="height:12px;width:80%;margin-top:8px"></div></div></div><div class="card card-pad"><div class="skel" style="height:120px"></div></div></div></div></div>`;
  }
  const noReviews = S.ui === 'empty' || p.reviews.length === 0;
  const reviews = noReviews ? [] : p.reviews;
  const sm = p.summary;
  let sumHtml;
  if (noReviews)
    sumHtml = `<div class="revsum"><div class="revsum__head"><span>Review Summary · Unavailable (0 public reviews)</span></div><p class="muted" style="font-size:13px">No eligible public reviews yet for this venue. Participation is optional — share a rating &amp; text anytime without proof.</p></div>`;
  else if (S.ui === 'error')
    sumHtml = `<div class="revsum" style="border-color:var(--red-line);background:var(--red-bg)"><div class="revsum__head"><span style="color:var(--red)">Review Summary · Temporarily unavailable</span><button class="btn btn-red btn-sm" data-act="reset-ui">Retry</button></div><p style="font-size:13px;color:#6b2a2a">The summary could not be validated against source reviews. All ${reviews.length} original public reviews are still shown below.</p></div>`;
  else if (!sm)
    sumHtml = `<div class="revsum"><div class="revsum__head"><span>Review Summary · Not enough reviews yet</span></div><p class="muted" style="font-size:13px">Only ${reviews.length} eligible public review${reviews.length === 1 ? '' : 's'} — a summary needs more evidence. The original reviews are shown below.</p></div>`;
  else
    sumHtml = `<div class="revsum"><div class="revsum__head"><span>Review Summary · ${p.rating?.toFixed(1)}★ mean (${sm.n} public reviews)</span><small>Updated ${sm.updated} · ${sm.ctx}</small></div>
      <div class="prcons"><div class="pros"><small>Common Pros</small>+ ${esc(sm.pros)}</div><div class="cons"><small>Common Cons</small>– ${esc(sm.cons)}</div></div>
      ${sm.notes.length ? `<div class="notes">${sm.notes.map((n) => `<div class="note note--${n.dir === 'pos' ? 'pos' : 'concern'}"><b>${esc(n.h)}</b>${esc(n.t)}<small>${esc(n.by)}${n.note ? ` · ${esc(n.note)}` : ''}</small></div>`).join('')}</div>` : ''}
      <p class="muted" style="font-size:11.5px;margin-top:10px">Analyzed ${reviews.length} of ${sm.n} eligible public reviews shown here · Private evidence is excluded · Allegations are not verified facts.</p></div>`;
  const safety = p.food
    ? `<div class="safety"><b>Dietary &amp; cross-contact transparency</b> — Lists: ${p.allergens.length ? esc(p.allergens.join(', ')) : 'no allergens listed (not verified allergen-free)'}. Ingredients: ${esc(p.ingredient)}. Cross-contact: ${esc(p.cross)} (Source: ${esc(p.source)} · Updated ${esc(p.fresh)}). ViVu cannot guarantee allergen safety — use Visit Website ↗ or Call to confirm directly.</div>`
    : `<div class="safety"><b>Source</b> — ${esc(p.source)} · Updated ${esc(p.fresh)}. Details may change; confirm opening hours with the venue.</div>`;
  const stopHere = S.days
    .map((d) => ({ d, s: d.stops.find((x) => x.pid === p.id) }))
    .find((x) => x.s);
  const dayOpt = S.days.find((d) => d.n === S.addDay);
  return `<div class="page" style="padding-top:22px"><div class="container">
    ${S.ui === 'error' ? '' : ''}
    <div class="detail__top"><div class="crumbs"><button class="back-link" data-act="nav" data-view="explore">${ic('arrowleft', 13)} Back to Explore Map</button><span>·</span><span>${esc(p.area.split('·').pop().trim())}, Vietnam</span></div>
      <div class="acts"><button class="btn btn-gray" data-act="report">${ic('alert', 14)} Report Issue / Bug</button><button class="btn btn-gray" data-act="save" data-id="${p.id}">${ic('heart', 14, S.saved.has(p.id) ? 'fill="#c93d3d" stroke="#c93d3d"' : '')} ${S.saved.has(p.id) ? 'Saved' : 'Save'}</button></div></div>
    <div class="detail"><div>
      <div class="dhero"><img src="${p.image}" alt="${esc(p.name)}"/><div class="dhero__txt"><h1>${esc(p.title)}</h1><p>${esc(p.address)}</p></div>
        <div class="dhero__rate">${p.rating ? `${star(15)} ${p.rating.toFixed(1)} · ${p.count.toLocaleString('en-US')} reviews` : 'Unrated · no eligible reviews'}</div></div>
      <div class="card card-pad about"><h3>About this destination</h3><p>${esc(p.about)}</p>
        <div class="facts">${p.facts.map(([k, v]) => `<div class="fact"><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>${safety}</div>
      <div class="card card-pad revs"><div class="revs__head"><h3>Traveler Reviews</h3><button class="btn btn-dark btn-sm" data-act="review">+ Write a Review</button></div>
        ${sumHtml}
        ${reviews.length ? `<div class="revlist">${reviews.map((r) => `<div class="rev"><div class="rev__top"><span>${esc(r.a)} · ${esc(r.d)}</span><span>${star(12)} ${r.r.toFixed(1)}</span></div>${r.t ? `<p>${esc(r.t)}</p>` : `<p class="muted" style="font-style:italic">Rating only (no written comment).</p>`}</div>`).join('')}</div>` : ''}
        <p class="muted" style="font-size:11.5px;margin-top:12px">Reviews are optional and never required for planning. Attachments stay private and never grant a Verified badge.</p></div>
    </div>
    <aside>
      <div class="card side-card"><h3>Official Venue Contact</h3>
        <div class="contact-btns">${isSafeUrl(p.web) ? `<button class="btn btn-outline" data-act="external" data-kind="web" data-id="${p.id}">Visit Website ${ic('ext', 13)}</button>` : `<div class="na">Website unavailable (missing or invalid URL)</div>`}
          ${isSafePhone(p.phone) ? `<button class="btn btn-gray" data-act="external" data-kind="phone" data-id="${p.id}">Call ${esc(p.phone)}</button>` : `<div class="na">Phone unavailable</div>`}</div>
        <p class="tiny">${isSafeUrl(p.web) || isSafePhone(p.phone) ? 'Opens external website or phone app directly · ViVu does not create bookings, hold availability, or confirm reservations (BR35).' : 'No validated contact is on file — ViVu never invents contacts or opens unverified URL schemes (US020-AC04).'}</p></div>
      <div class="card side-card"><h3 class="big">Add to Your Trip</h3><small class="muted" style="display:block;margin-bottom:12px;font-size:12.5px">Active trip: ${esc(curTrip().title)} (${esc(tripDates())})</small>
        <div class="fld"><small>Select Day</small><select class="field" data-change="addday">${S.days.map((d) => `<option value="${d.n}" ${d.n === S.addDay ? 'selected' : ''}>Day ${d.n} · ${d.date.replace(/^\w+, /, '')} (${d.sub})</option>`).join('')}</select></div>
        <div class="fld"><small>Suggested Slot</small><div class="field" style="display:flex;align-items:center">${fmtT(p.slot.s)} – ${fmtT(p.slot.e)} · ${esc(p.slot.note)}</div></div>
        <div class="fld"><small>Est. Cost</small><div class="field" style="display:flex;align-items:center">${esc(p.cost)}</div></div>
        <button class="btn btn-dark btn-block btn-lg" data-act="add-detail" ${canEdit() && !(dayOpt && dayOpt.stops.some((s) => s.pid === p.id)) ? '' : 'disabled'}>${dayOpt && dayOpt.stops.some((s) => s.pid === p.id) ? `In Day ${S.addDay} Itinerary ✓` : `+ Add to Day ${S.addDay} Itinerary`}</button>
        ${canEdit() ? '' : `<p class="tiny">Viewer role is read-only — switch role to edit.</p>`}${stopHere ? `<p class="tiny">Already planned on Day ${stopHere.d.n}.</p>` : ''}</div>
      <div class="card side-card"><h3>Nearby on Your Map</h3>${nearbyFor(p)
        .map(([id, t]) => {
          const q = PLACES[id];
          const st = curDay().stops.findIndex((s) => s.pid === id);
          return `<button class="nearby" data-act="open" data-id="${id}"><span><b>${esc(q.name)}</b><small>${esc(t)} · ${st >= 0 ? `Day ${S.day} Stop ${st + 1}` : esc(q.cat)}</small></span><span class="pcard__rate">${star(12)} ${q.rating?.toFixed(1) ?? '–'}</span></button>`;
        })
        .join('')}</div>
    </aside></div></div></div>`;
}

/* ---------- MY TRIPS (A8) ---------- */
function renderTrips() {
  const list =
    S.tripsTab === 'Saved Places'
      ? []
      : S.trips.filter((t) =>
          S.tripsTab === 'Completed' ? t.status === 'Completed' : t.status === 'Upcoming',
        );
  const up = S.trips.filter((t) => t.status === 'Upcoming').length,
    done = S.trips.filter((t) => t.status === 'Completed').length;
  const roleOf = (t) => (t.id === S.activeTrip ? S.role : t.role);
  let body;
  if (S.ui === 'loading')
    body = `<div class="trips">${[1, 2, 3].map(() => `<div class="card"><div class="skel" style="height:210px;border-radius:16px 16px 0 0"></div><div style="padding:18px"><div class="skel" style="height:18px;width:60%"></div><div class="skel" style="height:50px;margin-top:16px"></div></div></div>`).join('')}</div>`;
  else if (S.tripsTab === 'Saved Places') {
    const saved = Array.from(S.saved).map((id) => PLACES[id]);
    body = saved.length
      ? `<div class="dest-grid">${saved.map((p) => `<article class="dcard"><div class="dcard__img"><img src="${p.image}" alt=""/><span class="dcard__tag">${esc(p.cat)}</span></div><div class="dcard__body"><div class="dcard__top"><h3>${esc(p.name)}</h3>${rate(p.rating)}</div><p>${esc(p.desc)}</p><div class="dcard__btns" style="justify-content:flex-end"><button class="btn btn-gray" data-act="save" data-id="${p.id}">Remove</button><button class="btn btn-dark" data-act="open" data-id="${p.id}">Details</button></div></div></article>`).join('')}</div>`
      : `<div class="card card-pad" style="text-align:center;padding:50px"><h3 class="serif" style="font-size:22px">No saved places yet</h3><p class="muted" style="margin:6px 0 14px">Tap the heart on any place to keep it here.</p><button class="btn btn-dark" data-act="nav" data-view="explore">Explore Map</button></div>`;
  } else if (S.ui === 'empty' || !list.length)
    body = `<div class="card card-pad" style="text-align:center;padding:56px"><h3 class="serif" style="font-size:24px">You have no ${S.tripsTab.toLowerCase()} trips</h3><p class="muted" style="margin:8px 0 16px">Create a trip, or import an existing plan, to start organizing stops and shared VND expenses.</p><button class="btn btn-dark" data-act="nav" data-view="create-group">+ Plan New Trip</button></div>`;
  else
    body = `<div class="trips">${list
      .map(
        (
          t,
        ) => `<article class="tcard ${t.badge === 'Active Trip' ? 'is-active' : ''}"><div class="tcard__img"><img src="${t.img}" alt="${esc(t.title)}"/><span class="tcard__badge ${t.badge === 'Active Trip' ? 'dark' : ''}">${t.badge}</span>
    ${roleOf(t) === 'Owner' && S.ui !== 'error' ? `<button class="tcard__del" data-act="del-trip" data-id="${t.id}" aria-label="Delete trip" title="Owner only">${ic('trash', 14)}</button>` : ''}</div>
    <div class="tcard__body"><h3>${esc(t.title)}</h3><small>${esc(t.dates)}</small>
    <div class="tcard__info"><span>${t.people} Travelers · ${roleOf(t)}<br/>${tripStopCount(t)} stops ${t.status === 'Completed' ? 'visited' : 'planned'}</span><span class="r">Group Budget<b>${vnd(t.budget)}</b></span></div>
    <div class="tcard__btns"><button class="btn ${t.badge === 'Active Trip' ? 'btn-dark' : 'btn-outline'}" data-act="open-itinerary" data-id="${t.id}">Open Map</button><button class="btn btn-gray" data-act="open-group" data-id="${t.id}">Group &amp; VND</button></div></div></article>`,
      )
      .join('')}</div>`;
  return `<div class="page" style="padding-top:26px"><div class="container">
    ${S.ui === 'error' ? `<div class="banner banner-red" style="margin-bottom:16px"><div><strong>Couldn't sync your trips</strong>Showing cached trips. Deleting is paused until the connection recovers.</div><button class="btn btn-red btn-sm" data-act="reset-ui">Retry</button></div>` : ''}
    <div class="page-head" style="align-items:flex-start"><div><h1 class="page-title" style="font-size:36px">My Trips</h1><p class="page-sub">Manage your upcoming itineraries, shared group budgets and saved stops.</p></div><button class="btn btn-dark btn-lg" data-act="nav" data-view="create-group">+ Plan New Trip</button></div>
    <div class="tabs-row"><div class="tabs">${[
      ['Upcoming', up],
      ['Completed', done],
      ['Saved Places', S.saved.size],
    ]
      .map(
        ([k, n]) =>
          `<button class="${S.tripsTab === k ? 'is-on' : ''}" data-act="ttab" data-v="${k}">${k} (${n})</button>`,
      )
      .join('')}</div>
      <span class="statbox">Minh Tran · Traveler <small>${S.trips.length} Trips · 9 Reviews · ${vnd(12400000)} tracked</small></span></div>
    ${body}
    <div class="banner-group"><div><b>Planning with friends or family?</b><span>Invite group members by link to co-edit your map schedule and split expenses automatically in VND.</span></div><button class="btn btn-dark" data-act="nav" data-view="group">Manage Group ${ic('right', 15)}</button></div>
  </div></div>`;
}

/* ---------- CREATE GROUP & IMPORT PLAN (A13) ---------- */
function renderCreateGroup() {
  const plans = [
    {
      t: 'Da Nang – Hoi An · 3-Day Plan',
      d: '3 Days · 9 map stops · Est. 12.400.000 ₫',
      s: 'Updated today · Includes Day 1–3 schedule',
      img: IMG.danang,
      est: 12400000,
    },
    {
      t: 'Ha Long Bay Cruise · 2-Day Plan',
      d: '2 Days · 5 map stops · Est. 6.800.000 ₫',
      s: 'Saved in My Trips · Dec 2026',
      img: IMG.halong,
      est: 6800000,
    },
    {
      t: 'Hoi An Lantern & Food Escape',
      d: '3 Days · 7 map stops · Est. 8.250.000 ₫',
      s: 'Created manually in My Trips',
      img: IMG.hoian,
      est: 8250000,
    },
  ];
  const cg = S.cg;
  const plan = plans[cg.plan];
  const importStops =
    cg.tab === 'plans' && cg.imports[0]
      ? PLAN_DAYS[cg.plan].reduce((n, d) => n + d.stops.length, 0)
      : 0;
  const importEst = cg.tab === 'plans' && cg.imports[1] ? plan.est : 0;
  const extra = cg.invited.map((e) => ({
    name: e.split('@')[0],
    email: e,
    role: cg.role,
    ini: e.slice(0, 2).toUpperCase(),
  }));
  const mem = (name, email, role, ini, tone, you) =>
    `<div class="member"><span class="avatar ${tone}">${ini}</span><div class="member__info"><b>${name}${you ? ' (You)' : ''}</b><small>${email}</small></div><span class="rolechip ${role === 'Owner' ? 'owner' : role === 'Viewer' ? 'viewer' : ''}">${role}</span></div>`;
  let tabBody;
  if (cg.tab === 'plans') {
    tabBody = `${plans.map((p, i) => `<button class="plan ${cg.plan === i ? 'is-on' : ''}" data-act="cg-plan" data-i="${i}"><img src="${p.img}" alt=""/><span><b>${p.t}</b><small>${p.d}</small><small style="color:#6a7771">${p.s}</small></span><span class="radio">${cg.plan === i ? ic('check', 14, 'stroke-width="3"') : ''}</span></button>`).join('')}
      <div class="imports"><small class="t">What gets imported</small>${['Copy all Day 1–3 stops, schedule times & map route', 'Pre-fill estimated costs into Group Expenses (VND)', 'Keep my original personal copy untouched'].map((t, i) => `<label><button type="button" class="cbox ${cg.imports[i] ? '' : 'cbox--off'}" data-act="cg-imp" data-i="${i}">${cg.imports[i] ? ic('check', 13, 'stroke-width="3"') : ''}</button>${t}</label>`).join('')}</div>`;
  } else if (cg.tab === 'assistant') {
    tabBody = `<div class="st-box" style="padding:16px 18px"><h4>Trip Assistant can't create a trip from a prompt</h4><p>It only previews an order for stops you choose yourself. Start from one of your plans or a blank trip, then add stops manually on the map.</p></div>`;
  } else
    tabBody = `<div class="st-box" style="padding:16px 18px"><h4>Start with a blank group</h4><p>You'll get an empty 3-day schedule. Add stops from Explore Map whenever you're ready.</p></div>`;
  return `<div class="page" style="padding-top:22px"><div class="container">
    <button class="back-link" data-act="nav" data-view="trips">${ic('arrowleft', 13)} Back to My Trips</button>
    <div class="page-head" style="margin:6px 0 18px;align-items:center"><div class="title-row"><h1 class="page-title" style="font-size:36px">Create Travel Group</h1><span class="chip" style="height:24px;font-size:12px">Details · Invite · Import Plan</span></div><button class="btn btn-gray btn-lg" data-act="toast" data-msg="Draft saved locally (prototype)">Save Draft</button></div>
    <div class="cg-grid"><div>
      <div class="card cg-card"><div class="cg-card__head"><h3>1. Group Details</h3><small>Shared trip workspace &amp; default currency</small></div>
        <div class="row2"><div><label class="lbl">Group name</label><input class="field is-focus" id="cg-name" value="Da Nang – Hoi An Autumn Crew"/></div><div><label class="lbl">Destination</label><input class="field" value="Da Nang &amp; Hoi An, Vietnam"/></div></div>
        <div class="row3"><div><label class="lbl">Travel dates</label><div class="field" style="display:flex;align-items:center;gap:10px">${ic('calendar', 16)} Nov 21 – Nov 23, 2026</div></div><div><label class="lbl">Group currency</label><select class="field"><option>VND (₫)</option></select></div><div><label class="lbl">Default split</label><select class="field"><option>Split equally</option></select></div></div></div>
      <div class="card cg-card"><div class="cg-card__head" style="margin-bottom:4px"><div><h3>2. Invite Members</h3><small>Invite friends by email or share an instant join link</small></div><span class="chip">${4 + extra.length} travelers ready</span></div>
        <form class="invite-row" data-form="cg-invite"><input class="field" name="email" type="email" placeholder="Enter friend's email (e.g. huy.tran@gmail.com)..." /><select class="field" name="role"><option>Editor</option><option>Viewer</option></select><button class="btn btn-dark" style="height:44px" type="submit">+ Invite</button></form>
        <div class="mgrid">${mem('Minh Tran', 'minh.tran@vivu.vn', 'Owner', 'MT', '', true)}${mem('Linh Nguyen', 'linh.nguyen@vivu.vn', 'Editor', 'LN', 'avatar--teal')}${mem('Khoa Pham', 'khoa.pham@vivu.vn', 'Editor', 'KP', '')}${mem('An Le', 'an.le@vivu.vn', 'Viewer', 'AL', 'avatar--muted')}${extra.map((m) => mem(esc(m.name), esc(m.email), m.role, esc(m.ini), 'avatar--muted')).join('')}</div>
        <div class="sharelink"><span>${ic('link', 14)} Share join link: vivu.app/join/dn-crew-26</span><button data-act="copy" data-v="vivu.app/join/dn-crew-26">Copy Invite Link</button></div></div>
    </div><div class="card cg-card" style="margin-bottom:0"><div class="cg-card__head" style="display:block"><h3>3. Import Plan into Group</h3><small style="display:block;margin-top:4px">Bring an existing itinerary, map route &amp; estimated costs into this group.</small></div>
      <div class="tabs" style="display:grid;grid-template-columns:1fr 1fr 1fr;margin-bottom:14px;width:100%">${[
        ['plans', `My Plans (3)`],
        ['assistant', 'Trip Assistant'],
        ['blank', 'Start Blank'],
      ]
        .map(
          ([k, l]) =>
            `<button class="${cg.tab === k ? 'is-on' : ''}" data-act="cg-tab" data-v="${k}" style="height:36px;${cg.tab === k ? 'background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.1);color:var(--text)' : ''}">${l}</button>`,
        )
        .join('')}</div>
      ${tabBody}
      <div class="sumrow"><span>Summary: ${4 + extra.length} members · ${importStops} stops imported</span><b>${vnd(importEst)} est.</b></div>
      <button class="btn btn-dark btn-block btn-lg" data-act="cg-create">Create Group &amp; Import Plan ${ic('right', 16)}</button></div></div>
  </div></div>`;
}

/* ---------- GROUP & EXPENSES (A4) ---------- */
function renderGroup() {
  if (S.ui === 'loading')
    return `<div class="page"><div class="container"><div class="group-grid"><div class="card card-pad"><div class="skel" style="height:360px"></div></div><div><div class="stat3">${[1, 2, 3].map(() => `<div class="skel" style="height:92px;border-radius:12px"></div>`).join('')}</div><div class="card card-pad"><div class="skel" style="height:240px"></div></div></div></div></div></div>`;
  const L = ledger();
  const owner = isOwner();
  const empty = S.ui === 'empty';
  const me = 'm1';
  const roleLabel = (m) => (m.id === me ? S.role : m.role);
  const rc = (m) => {
    const r = roleLabel(m);
    return r === 'Owner' ? 'owner' : r === 'Viewer' ? 'viewer' : '';
  };
  const members = S.members
    .map(
      (m) =>
        `<div class="member"><span class="avatar ${m.tone}">${m.ini}</span><div class="member__info"><b>${m.name}${m.id === me ? ' (You)' : ''}</b><small>${esc(m.email)}</small></div>${m.status === 'Pending' ? `<span class="rolechip" style="background:#f9dcc2;color:#7a3d12;margin-right:6px">Pending</span>` : ''}<span class="rolechip ${rc(m)}">${roleLabel(m)}</span></div>`,
    )
    .join('');
  const rows = empty ? [] : S.expenses;
  const myNet = L.net[me] || 0;
  return `<div class="page" style="padding-top:22px"><div class="container">
    <button class="back-link" data-act="nav" data-view="explore">${ic('arrowleft', 13)} Back to Explore Map</button>
    <div class="page-head" style="margin:8px 0 20px;align-items:center"><div class="title-row"><h1 class="page-title" style="font-size:36px">${esc(curTrip().title)} · Group &amp; Expenses</h1><span class="chip" style="height:24px;font-size:12px">${esc(tripDates())} · ${S.members.length} Travelers</span></div>
      <div style="display:flex;gap:12px"><button class="btn btn-gray btn-lg" data-act="toast" data-msg="Summary exported as PDF (prototype)">${ic('download', 16)} Export Summary</button><button class="btn btn-dark btn-lg" data-act="invite" ${owner ? '' : 'disabled'}>+ Invite Member</button></div></div>
    ${S.ui === 'error' ? `<div class="banner banner-red" style="margin-bottom:16px"><div><strong>Expense couldn't be saved</strong>Check the amount is a whole number of VND and try again. Existing balances are unchanged.</div><button class="btn btn-red btn-sm" data-act="reset-ui">Retry</button></div>` : ''}
    ${owner ? '' : `<div class="banner banner-peach-soft" style="margin-bottom:16px"><div><strong>${S.role} access</strong>Only the trip Owner can invite members, add expenses or record settlements. ${S.role === 'Editor' ? 'You can still edit the itinerary on Explore Map.' : 'You have read-only access.'}</div></div>`}
    <div class="group-grid">
      <div class="card card-pad members"><div class="members__head"><div><h3>Trip Members</h3><small>Roles &amp; collaborative itinerary access</small></div><span class="chip">${S.members.length} people</span></div>
        ${members}
        <div class="invite-link"><small>Invite via link</small><div class="box"><span>vivu.app/trip/danang-hoian-26</span><button data-act="copy" data-v="vivu.app/trip/danang-hoian-26">Copy</button></div></div>
        <p class="muted" style="font-size:12.5px;margin-top:14px;line-height:1.45">Owners manage invites and VND expenses. Editors can add destinations and adjust schedules. Viewers have read-only access.</p></div>
      <div>
        <div class="stat3"><div class="stat"><small>Total trip spent</small><b>${vnd(empty ? 0 : L.total)}</b><span style="color:#55645e">${rows.length} shared expenses · VND</span></div>
          <div class="stat"><small>Your share (equal)</small><b>${vnd(empty ? 0 : L.owed[me])}</b><span>You paid: ${vnd(empty ? 0 : L.paid[me])}</span></div>
          <div class="stat is-pos"><small>Your net balance</small><b>${myNet >= 0 ? '+' : '−'}${vnd(Math.abs(empty ? 0 : myNet))}</b><span style="color:#35514a">${myNet >= 0 ? 'Group owes you back' : 'You owe the group'}</span></div></div>
        <div class="card card-pad exp"><div class="exp__head"><div><h3>Shared Expenses</h3><small>All items split equally across ${participants().length} travelers</small></div><button class="btn btn-dark" data-act="add-expense" ${owner ? '' : 'disabled'}>+ Add Expense</button></div>
          ${
            rows.length
              ? `<div class="table-wrap"><table class="etable"><thead><tr><th>Expense</th><th>Category</th><th>Paid by</th><th>Split</th><th>Amount</th></tr></thead><tbody>${rows.map((e) => `<tr><td>${esc(e.title)}<small>${e.date}</small></td><td><span class="cat">${e.cat}</span></td><td>${esc(memberById(e.paidBy).name)}</td><td style="font-size:12.5px;color:#55645e">Equal (${participants().length})</td><td class="amt">${vnd(e.amount)}</td></tr>`).join('')}</tbody></table></div>`
              : `<div class="st-box" style="margin:0"><h4>No shared expenses yet</h4><p>Only the Owner can add expenses. Contacting a venue never creates an expense automatically.</p></div>`
          }
          ${rows.length ? `<p class="muted" style="font-size:11.5px;margin-top:10px">Exact integer-VND split with a deterministic remainder · Member balances reconcile to ${vnd(L.netSum)}.</p>` : ''}</div>
        <div class="card settle"><div class="settle__head"><h3>Suggested Settlements</h3><small>${empty ? 0 : L.transfers.length} transfers to settle all balances</small></div>
          ${
            empty
              ? `<p class="muted" style="font-size:13px">Nothing to settle yet.</p>`
              : `<div class="settle__grid">${L.transfers
                  .map(
                    (
                      t,
                      i,
                    ) => `<div class="sitem"><div class="sitem__who">${esc(memberById(t.from).name.split(' ')[0] === 'Minh' ? 'Minh Tran' : memberById(t.from).name)} <span style="color:var(--teal)">→</span> ${esc(memberById(t.to).name)}</div><div class="sitem__row"><b>${vnd(t.amt)}</b>
            <button class="btn ${S.settled.has(i) ? 'btn-mint' : 'btn-outline'}" data-act="settle" data-i="${i}" ${owner && !S.settled.has(i) ? '' : 'disabled'}>${S.settled.has(i) ? 'Settled ✓' : 'Settle'}</button></div></div>`,
                  )
                  .join('')}</div>`
          }</div>
      </div></div></div></div>`;
}

/* ---------- PROFILE (A12) ---------- */
function renderProfile() {
  const pf = S.profile;
  const sw = (key, title, sub) =>
    `<div class="setrow"><div><b>${title}</b><small>${sub}</small></div><button class="switch ${pf.notif[key] ? 'on' : ''}" data-act="switch" data-k="${key}" role="switch" aria-checked="${pf.notif[key]}"></button></div>`;
  return `<div class="page" style="padding-top:26px"><div class="container">
    <div class="page-head" style="align-items:flex-start"><div><h1 class="page-title" style="font-size:36px">Account &amp; Travel Preferences</h1><p class="page-sub">Customize your currency, language, notifications and Trip Assistant preferences.</p></div><button class="btn btn-danger btn-lg" data-act="sign-out">Sign Out</button></div>
    <div class="pf-grid"><div class="card pf-left"><div class="pf-avatar">MT</div><h3>Minh Tran</h3><div class="em">minh.tran@vivu.vn</div><span class="chip" style="height:24px;font-size:12px">Traveler · Since Aug 2026</span>
      <div class="pf-stats"><div><b>${S.trips.length}</b><small>Trips</small></div><div><b>9</b><small>Reviews</small></div><div><b>${S.saved.size}</b><small>Saved</small></div></div>
      <button class="btn btn-dark btn-block btn-lg" data-act="nav" data-view="trips">View My Trips (${S.trips.length})</button></div>
    <div class="card pf-right"><h3>Personal Information</h3><div class="row3"><div><label class="lbl">Full name</label><input class="field" value="Minh Tran"/></div><div><label class="lbl">Email address</label><input class="field" value="minh.tran@vivu.vn"/></div><div><label class="lbl">Home city</label><input class="field" value="Da Nang, Vietnam"/></div></div>
      <h4>Regional &amp; Budget Settings</h4><div class="row2"><div><label class="lbl">Default Currency</label><div class="toggle-seg">${['VND', 'USD'].map((c) => `<button class="${pf.currency === c ? 'is-on' : ''}" data-act="pf-set" data-k="currency" data-v="${c}">${c === 'VND' ? 'VND (₫)' : 'USD ($)'}</button>`).join('')}</div></div>
      <div><label class="lbl">Interface Language</label><div class="toggle-seg">${['English', 'Tiếng Việt'].map((c) => `<button class="${pf.lang === c ? 'is-on' : ''}" data-act="pf-set" data-k="lang" data-v="${c}">${c}</button>`).join('')}</div></div></div>
      <h4>Trip &amp; Group Notifications</h4>
      ${sw('exp', 'Group Expense Updates', 'Notify when a member adds a VND expense or marks a settlement.')}${sw('rem', 'Itinerary Schedule Reminders', 'Send day-of alerts 30 minutes before each scheduled stop.')}${sw('spot', 'Seasonal Destination Spotlights', 'Occasional editorial guides and curated destination highlights across Vietnam.')}${sw('retain', 'Remember my search filters', 'Off by default — allergy filters are never stored as a health profile.')}
      <div style="text-align:right;margin-top:6px"><button class="btn btn-dark btn-lg" data-act="toast" data-msg="Preferences saved">Save Preferences</button></div></div></div>
  </div></div>`;
}

/* ---------- UI STATES (A15) ---------- */
function renderStates() {
  return `<div class="page" style="padding-top:26px"><div class="container">
    <div class="page-head" style="align-items:flex-start"><div><h1 class="page-title" style="font-size:36px">Spec Kit · Core UI States &amp; Edge Flows</h1><p class="page-sub">Coverage for Loading, Empty, Error/Fallback, No-Review, Viewer Read-Only &amp; Discovery Safety Notices.</p></div><button class="btn btn-dark btn-lg" data-act="nav" data-view="explore">← Back to Explore Map</button></div>
    <div class="states-grid"><div>
      <div class="card st-card" style="margin-bottom:18px"><div class="st-card__head"><h3>1. Loading · Discovery &amp; Itinerary</h3><span class="tagx green">LOADING</span></div>
        <div class="skrow" style="padding:14px"><div class="skel" style="height:14px;width:100%"></div></div>
        ${[1, 2].map(() => `<div class="skrow"><div class="skel" style="width:60px;height:60px"></div><div style="flex:1"><div class="skel" style="height:12px;width:38%"></div><div class="skel" style="height:10px;width:86%;margin-top:9px"></div><div class="skel" style="height:8px;width:28%;margin-top:9px;background:#dcebe2"></div></div></div>`).join('')}
        <p class="muted" style="font-size:12px">Loading curated destinations, map routes &amp; review summaries...</p></div>
      <div class="card st-card"><div class="st-card__head"><h3>3. Error &amp; Manual Fallbacks</h3><span class="tagx red">ERROR</span></div>
        <div class="st-box red"><h4>Ordering service timed out — manual controls remain active</h4><p>You can retry auto-ordering or continue dragging &amp; editing stops manually without losing changes.</p><div style="display:flex;gap:8px;margin-top:8px"><button class="btn btn-red btn-sm" data-act="toast" data-msg="Retrying ordering… (prototype)">Retry Ordering</button><button class="btn btn-gray btn-sm" data-act="toast" data-msg="Keeping your manual order">Keep Manual Order</button></div></div>
        <div class="st-box red" style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div><h4>Optional upload failed: receipt_12mb.pdf (max 5MB)</h4><p>Valid rating &amp; text review can still be submitted without an attachment.</p></div><button class="btn btn-dark btn-sm" data-act="toast" data-msg="Review submitted as text only">Submit Text Only</button></div></div>
    </div><div>
      <div class="card st-card" style="margin-bottom:18px"><div class="st-card__head"><h3>2. Empty &amp; No-Review States</h3><span class="tagx">EMPTY</span></div>
        <div class="st-box"><h4>No activities planned for Day 2 yet</h4><p>Search manually or ask Trip Assistant about places to add stops. Skipping reviews never limits planning.</p><button class="btn btn-dark btn-sm" style="margin-top:8px" data-act="nav" data-view="explore">Browse Explore Map</button></div>
        <div class="st-box"><h4>Review Summary · Unavailable (0 public reviews)</h4><p>No eligible public reviews yet for this venue. Participation is optional — share rating &amp; text anytime without proof.</p></div></div>
      <div class="card st-card"><div class="st-card__head"><h3>4. Viewer Boundary &amp; Allergy Notice</h3><span class="tagx peach">ROLES &amp; SAFETY</span></div>
        <div class="st-box" style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div><h4>Viewing as Viewer (An Le · Read-Only)</h4><p>Adding stops, reordering or logging VND expenses requires Owner/Editor role.</p></div><span class="tagx" style="background:#e9e4d9">Editing Locked</span></div>
        <div class="st-box" style="border:1.5px solid #8aa89b"><h4>Dietary &amp; Cross-Contact Transparency</h4><p>Ingredient &amp; cross-contact status: Unknown (Source: Community · Updated 2d ago). ViVu cannot guarantee allergen safety — use Visit Website ↗ or Call to confirm directly.</p></div></div>
    </div></div></div></div>`;
}

/* ---------- AUTH (A5 / A6) ---------- */
function renderAuth() {
  const up = S.authMode === 'signup';
  const err = S.ui === 'error';
  const left = up
    ? {
        img: IMG.door2,
        tag: 'Start exploring Vietnam',
        h: `Discover the world,<br/><em>travel your way.</em>`,
        p: 'Create your account to build visual map itineraries and collaborate seamlessly with friends.',
        ticks: [
          'Map-first exploration with interactive Day 1–3 schedule slider',
          'Shared group trips with transparent VND expense splitting',
          'Trip Assistant for ordering the stops you choose',
        ],
        quote: `<div class="hd"><span>Traveler accounts</span></div>Every public account is a Traveler. Your role on each trip (Owner, Editor or Viewer) is set by the trip Owner.`,
      }
    : {
        img: IMG.door,
        tag: 'Vietnam travel companion',
        h: `Plan every journey,<br/><em>all in one map.</em>`,
        p: 'Pick up your shared itineraries, explore curated stops, and split group expenses effortlessly.',
        ticks: [],
        quote: `<div class="hd"><span>Sample trip · Da Nang – Hoi An</span><span>${star(12)} 4.8 community avg</span></div>"Having our map pins, daily schedule slider and group VND expenses in one calm workspace made planning Da Nang effortless."<div class="by">Minh Tran · 3-day trip with 4 friends</div>`,
      };
  const pwType = S.pwVisible ? 'text' : 'password';
  return `<div class="auth">
    <div class="auth__banner"><img src="${left.img}" alt=""/><div class="auth__top">${logo()}<button class="back" data-act="nav" data-view="home">${ic('arrowleft', 12)} Home</button></div></div>
    <div class="auth__left"><img src="${left.img}" alt=""/>
      <div class="auth__top">${logo()}<button class="back" data-act="nav" data-view="home">${ic('arrowleft', 12)} Back to Home</button></div>
      <div class="auth__copy"><span class="tag">${left.tag}</span><h2>${left.h}</h2><p>${left.p}</p>
        ${left.ticks.length ? `<ul class="auth__ticks">${left.ticks.map((t) => `<li><span class="ck">${ic('check', 12, 'stroke-width="3"')}</span>${t}</li>`).join('')}</ul>` : ''}</div>
      <div class="auth__quote">${left.quote}</div></div>
    <div class="auth__right">
      <div class="auth__toprow"><span style="display:inline-flex;gap:6px;align-items:center">${ic('globe', 16)} EN</span><span class="sep"></span><span>${up ? 'Already have an account?' : "Don't have an account?"}</span><button class="link" data-act="auth-mode" data-v="${up ? 'signin' : 'signup'}">${up ? 'Sign In' : 'Sign Up'}</button></div>
      <div class="authcard"><h1>${up ? 'Create your account' : 'Welcome back'}</h1><p class="sub">${up ? 'Join ViVu as a Traveler to plan and share trips.' : 'Sign in to access your saved places and group trips.'}</p>
        ${up ? `<div class="role-fixed"><span class="radio"></span><span><b>Traveler</b><small>Plan &amp; share trips · assigned automatically</small></span></div>` : ''}
        ${err ? `<div class="banner banner-red" style="margin-bottom:14px;font-size:12.5px"><div><strong style="font-size:13px">${up ? 'That email is already registered' : "Email or password didn't match"}</strong>Please check and try again.</div></div>` : ''}
        <button class="google" data-act="toast" data-msg="Google sign-in is a prototype placeholder">${googleG} ${up ? 'Sign up with Google' : 'Continue with Google'}</button>
        <div class="or">${up ? 'or register with email' : 'or sign in with email'}</div>
        <form data-form="auth">
          ${up ? `<label class="lbl-dark">Full name</label><input class="field" style="margin-bottom:14px" value="Minh Tran" required/>` : ''}
          <label class="lbl-dark">Email address</label><input class="field is-focus" style="margin-bottom:14px" type="email" value="minh.tran@vivu.vn" required/>
          <div class="pwrow"><label class="lbl-dark">Password</label>${up ? '' : `<a href="#" data-act="toast" data-msg="Password reset email would be sent (prototype)">Forgot password?</a>`}</div>
          <div class="pw"><input class="field" type="${pwType}" value="••••••••••••" required/><button type="button" class="eye" data-act="pw-toggle" aria-label="Show password">${ic('eye', 17)}</button></div>
          ${up ? `<div class="strength"><i></i><i></i><i class="off"></i><span>Good · 8+ chars</span></div>` : ''}
          <label class="keep"><button type="button" class="cbox" data-act="toast" data-msg="Preference noted">${ic('check', 13, 'stroke-width="3"')}</button>${up ? "I agree to ViVu's Terms of Service &amp; Privacy Policy" : 'Keep me signed in for 30 days'}</label>
          <button class="btn btn-dark btn-block btn-lg" type="submit">${up ? 'Create Account' : 'Sign In'} ${ic('right', 16)}</button>
        </form>
        <p class="foot-note">${up ? 'Already have an account?' : 'New to ViVu?'} <button data-act="auth-mode" data-v="${up ? 'signin' : 'signup'}">${up ? 'Sign In' : 'Create a free account'}</button></p></div></div></div>`;
}

/* ---------- modals ---------- */
function modalReview() {
  const p = PLACES[S.detail];
  const rv = S.review;
  const hls = ['Great night view', 'Family friendly', 'Free entry', 'Easy parking'];
  if (rv.tab === 'report') {
    return `<button class="modal__x" data-act="close-modal" aria-label="Close">${ic('x', 16)}</button><h2>${esc(p.title)}</h2><p class="sub">Report wrong information or a bug. Reports go to ViVu moderators.</p>
      <div class="mtabs"><button data-act="rv-tab" data-v="write">${star(14)} Write a Review</button><button class="is-on" data-act="rv-tab" data-v="report">${ic('alert', 14)} Report Issue / Bug</button></div>
      <form data-form="report"><label class="lbl-dark">What's wrong?</label><select class="field" style="margin-bottom:14px"><option>Incorrect information</option><option>Closed or moved</option><option>Safety or hygiene concern</option><option>App bug</option></select>
      <label class="lbl-dark">Details</label><textarea class="field" rows="4" required placeholder="Describe what you noticed…"></textarea>
      <div class="modal__foot" style="margin-top:18px"><button type="button" class="btn btn-gray" data-act="close-modal">Cancel</button><button class="btn btn-dark" type="submit">Send Report</button></div></form>`;
  }
  return `<button class="modal__x" data-act="close-modal" aria-label="Close">${ic('x', 16)}</button><h2>${esc(p.title)}</h2><p class="sub">Optional — submit a star rating with or without text, receipts, or photos.</p>
    <div class="mtabs"><button class="is-on" data-act="rv-tab" data-v="write">${star(14)} Write a Review</button><button data-act="rv-tab" data-v="report">${ic('alert', 14)} Report Issue / Bug</button></div>
    <form data-form="review"><label class="lbl-dark">Your rating</label>
    <div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="starbtn ${n <= rv.rating ? 'on' : ''}" data-act="rv-rate" data-n="${n}" aria-label="${n} stars"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></button>`).join('')}<span class="val">${rv.rating}.0 · ${['', 'Poor', 'Fair', 'Good', 'Very good', 'Outstanding'][rv.rating]}</span></div>
    <label class="lbl-dark" style="margin-bottom:0">Highlights (optional)</label><div class="hl-row">${hls.map((h) => `<button type="button" class="${rv.hl.includes(h) ? 'on' : ''}" data-act="rv-hl" data-v="${h}">${h}</button>`).join('')}</div>
    <label class="lbl-dark">Your review <span class="muted" style="font-weight:400;font-size:12.5px">(optional)</span></label><textarea class="field" id="rv-text" rows="3" placeholder="Optional — share helpful specifics (food, access, noise, service)…"></textarea>
    ${rv.failShown ? `<div class="banner banner-red" style="margin-top:12px;font-size:12.5px"><div><strong style="font-size:13px">Optional upload failed: receipt_12mb.pdf (max 5MB)</strong>Your rating &amp; text are valid — submit without the attachment.</div></div>` : ''}
    <div class="evidence"><div><b>Attach optional evidence (photo / receipt)</b><small>Optional · JPG/PNG/PDF up to 5MB · Kept private for review only</small></div><button type="button" class="btn btn-gray btn-sm" data-act="rv-file">+ Choose File</button></div>
    <label style="display:flex;gap:8px;align-items:center;font-size:12px;color:var(--muted);margin-bottom:10px;cursor:pointer"><input type="checkbox" data-change="rv-fail" ${rv.uploadFail ? 'checked' : ''}/> Simulate a failed upload (shows the text-only fallback)</label>
    <div class="privacy">Private evidence never appears publicly, never enters AI summaries, and never grants a Verified badge. Valid text submits even if upload fails.</div>
    <div class="modal__foot"><button type="button" class="btn btn-gray" data-act="close-modal">Cancel</button><button class="btn btn-dark" type="submit">${rv.failShown ? 'Submit Text Only' : 'Submit Review'}</button></div></form>`;
}
function modalExternal(kind, id) {
  const p = PLACES[id],
    web = kind === 'web';
  return `<button class="modal__x" data-act="close-modal" aria-label="Close">${ic('x', 16)}</button><h2>${web ? 'Leaving ViVu to the official website' : 'Calling the venue directly'}</h2>
    <p class="sub">You chose to contact <b>${esc(p.name)}</b> using its validated ${web ? 'https website' : 'telephone number'}:</p><div class="kv">${esc(web ? p.web : p.phone)}</div>
    <div class="banner banner-peach-soft" style="font-size:12.5px;margin-bottom:18px"><div>Opening this contact does <b>not</b> create a reservation, track a status, guarantee availability or prices, or add an expense.</div></div>
    <div class="modal__foot"><button class="btn btn-gray" data-act="close-modal">Cancel</button><button class="btn btn-dark" data-act="ext-go" data-kind="${kind}">${web ? 'Continue to website ↗' : 'Open phone app'}</button></div>`;
}
function modalEditTime(stopId) {
  const s = curDay().stops.find((x) => x.id === stopId);
  const p = PLACES[s.pid];
  return `<button class="modal__x" data-act="close-modal" aria-label="Close">${ic('x', 16)}</button><h2>Edit time · ${esc(p.name)}</h2><p class="sub">Day ${S.day} · overlaps are flagged, never silently removed.</p>
    <form data-form="edit-time" data-id="${s.id}" style="margin-top:16px"><div class="row2"><div><label class="lbl-dark">Start</label><input class="field" type="time" name="s" value="${fmtT(s.s)}" required/></div><div><label class="lbl-dark">End</label><input class="field" type="time" name="e" value="${fmtT(s.e)}" required/></div></div>
    <div id="et-err"></div><div class="modal__foot" style="margin-top:8px"><button type="button" class="btn btn-gray" data-act="close-modal">Cancel</button><button class="btn btn-dark" type="submit">Save time</button></div></form>`;
}
function modalAddExpense() {
  const ids = participants().length;
  return `<button class="modal__x" data-act="close-modal" aria-label="Close">${ic('x', 16)}</button><h2>Add Expense</h2><p class="sub">Owner-entered · split equally across ${ids} travelers in whole VND.</p>
    <form data-form="expense" style="margin-top:16px"><label class="lbl-dark">Title</label><input class="field" style="margin-bottom:14px" name="title" placeholder="e.g. Hoi An Lantern Boat" required/>
    <div class="row2"><div><label class="lbl-dark">Amount (VND)</label><input class="field" name="amount" type="number" min="1000" step="1" value="350000" required id="exp-amt"/></div><div><label class="lbl-dark">Category</label><select class="field" name="cat">${['Stay', 'Tickets', 'Dining', 'Transport', 'Other'].map((c) => `<option>${c}</option>`).join('')}</select></div></div>
    <label class="lbl-dark">Paid by</label><select class="field" name="paidBy" style="margin-bottom:12px">${participants()
      .map((m) => `<option value="${m.id}">${esc(m.name)}</option>`)
      .join('')}</select>
    <div class="privacy" id="exp-preview"></div>
    <div class="modal__foot"><button type="button" class="btn btn-gray" data-act="close-modal">Cancel</button><button class="btn btn-dark" type="submit">Add Expense</button></div></form>`;
}
function modalInvite() {
  return `<button class="modal__x" data-act="close-modal" aria-label="Close">${ic('x', 16)}</button><h2>Invite Member</h2><p class="sub">Email-bound, single-use invitation. Pending until accepted.</p>
    <form data-form="invite" style="margin-top:16px"><label class="lbl-dark">Email</label><input class="field" style="margin-bottom:14px" type="email" name="email" placeholder="friend@example.com" required/>
    <label class="lbl-dark">Role</label><select class="field" name="role" style="margin-bottom:18px"><option>Editor</option><option>Viewer</option></select>
    <div class="modal__foot"><button type="button" class="btn btn-gray" data-act="close-modal">Cancel</button><button class="btn btn-dark" type="submit">Send Invite</button></div></form>`;
}
function modalDeleteTrip(id) {
  const t = S.trips.find((x) => x.id === id);
  return `<button class="modal__x" data-act="close-modal" aria-label="Close">${ic('x', 16)}</button><h2>Delete “${esc(t.title)}”?</h2><p class="sub">This removes the trip, its itinerary and its expense ledger. Only the trip Owner can confirm this.</p>
    <div class="modal__foot" style="margin-top:22px"><button class="btn btn-gray" data-act="close-modal">Cancel</button><button class="btn btn-danger-solid" data-act="del-confirm" data-id="${id}">Delete Trip</button></div>`;
}

/* ---------- prototype dock ---------- */
function renderDock() {
  if (!S.dockOpen)
    return `<div class="dock dock--min"><button class="dock__x" data-act="dock" aria-label="Open prototype controls">${ic('gear', 16)}</button></div>`;
  const screens = [
    ['home', 'Home (A1)'],
    ['signin', 'Sign In (A5)'],
    ['signup', 'Sign Up (A6)'],
    ['destinations', 'Destinations (A10)'],
    ['ex-rec', 'Explore · Recommended (A2)'],
    ['ex-itin', 'Explore · Itinerary (A3/A14)'],
    ['ex-saved', 'Explore · Saved (A9)'],
    ['detail', 'Place Detail (A7)'],
    ['trips', 'My Trips (A8)'],
    ['create-group', 'Create Group (A13)'],
    ['group', 'Group & Expenses (A4)'],
    ['profile', 'Profile (A12)'],
    ['states', 'UI States (A15)'],
  ];
  const cur =
    S.view === 'home'
      ? 'home'
      : S.view === 'auth'
        ? S.authMode === 'signup'
          ? 'signup'
          : 'signin'
        : S.view === 'explore'
          ? { recommended: 'ex-rec', itinerary: 'ex-itin', saved: 'ex-saved' }[S.exTab]
          : S.view === 'detail'
            ? 'detail'
            : S.view;
  const seg = (items, key, val) =>
    `<span class="dock__seg">${items.map(([v, l]) => `<button class="${val === v ? 'on' : ''}" data-act="${key}" data-v="${v}">${l}</button>`).join('')}</span>`;
  return `<div class="dock"><span class="dock__grp"><span class="dock__lbl">Screen</span><select data-change="jump">${screens.map(([v, l]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${l}</option>`).join('')}</select></span>
    <span class="dock__grp"><span class="dock__lbl">State</span>${seg(
      [
        ['success', 'Success'],
        ['loading', 'Loading'],
        ['empty', 'Empty'],
        ['error', 'Error'],
        ['invalid', 'Invalid AI'],
      ],
      'ui',
      S.ui,
    )}</span>
    <span class="dock__grp"><span class="dock__lbl">Role</span>${seg(
      [
        ['Owner', 'Owner'],
        ['Editor', 'Editor'],
        ['Viewer', 'Viewer'],
      ],
      'role',
      S.role,
    )}</span>
    <label><input type="checkbox" data-change="stale" ${S.stale ? 'checked' : ''}/> Stale version</label>
    <a href="https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=279-148" target="_blank" rel="noopener noreferrer">Figma #31 ↗</a>
    <button class="dock__x" data-act="dock" aria-label="Collapse">${ic('x', 14)}</button></div>`;
}
