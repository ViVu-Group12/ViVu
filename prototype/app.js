/* ==========================================================================
   ViVu prototype — interaction controller
   ========================================================================== */

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 3200);
}

const VIEWS = {
  home: renderHome,
  auth: renderAuth,
  destinations: renderDestinations,
  explore: renderExplore,
  detail: renderDetail,
  trips: renderTrips,
  'create-group': renderCreateGroup,
  group: renderGroup,
  profile: renderProfile,
  states: renderStates,
};

function render(opts = {}) {
  const pb = $('#panel-body');
  const pTop = pb ? pb.scrollTop : 0;
  const cb = $('#chat-body');
  const cTop = cb ? cb.scrollTop : 0;
  $('#nav-root').innerHTML = renderNav();
  $('#view-root').innerHTML = (VIEWS[S.view] || renderHome)();
  $('#dock-root').innerHTML = renderDock();
  const pb2 = $('#panel-body');
  if (pb2 && !opts.top) pb2.scrollTop = pTop;
  const cb2 = $('#chat-body');
  if (cb2) cb2.scrollTop = opts.chatBottom ? cb2.scrollHeight : cTop;
  if (opts.top) window.scrollTo({ top: 0 });
}
function go(view, extra = {}) {
  S.view = view;
  S.userMenu = false;
  S.mobileMenu = false;
  Object.assign(S, extra);
  render({ top: true });
}

/* ---------- modals ---------- */
let modalState = null;
function showModal(type, arg) {
  modalState = { type, arg };
  const html = {
    review: modalReview,
    external: () => modalExternal(arg.kind, arg.id),
    edit: () => modalEditTime(arg),
    expense: modalAddExpense,
    invite: modalInvite,
    del: () => modalDeleteTrip(arg),
  }[type]();
  $('#modal').innerHTML = html;
  $('#modal-bg').classList.add('is-open');
  if (type === 'expense') updateExpensePreview();
}
function closeModal() {
  $('#modal-bg').classList.remove('is-open');
  modalState = null;
}
function updateExpensePreview() {
  const el = $('#exp-preview'),
    amt = Math.round(Number($('#exp-amt')?.value) || 0);
  if (!el) return;
  const ids = participants().map((m) => m.id),
    sh = splitEqual(amt, ids);
  const base = Math.floor(amt / ids.length),
    rem = amt - base * ids.length;
  el.textContent =
    amt > 0
      ? `Exact split: ${ids.length} travelers × ${vnd(base)}${rem ? ` — the first ${rem} traveler(s) pay +1 ₫ so shares total exactly ${vnd(amt)}.` : ` = ${vnd(amt)}.`}`
      : 'Enter a whole VND amount.';
  void sh;
}

/* ---------- itinerary actions ---------- */
function addStop(pid, dayN) {
  if (!canWriteItinerary(toast)) return;
  const d = S.days.find((x) => x.n === dayN);
  const p = PLACES[pid];
  if (d.stops.some((s) => s.pid === pid)) return toast(`${p.name} is already in Day ${dayN}`);
  const id = `s${Date.now()}`;
  d.stops.push({ id, pid, s: p.slot.s, e: p.slot.e, tag: p.cat, desc: p.desc });
  S.version += 1;
  S.preview = null;
  S.selStop = id;
  toast(`Added “${p.name}” to Day ${dayN} · v${S.version}`);
  const ov = overlapsOf(d.stops).filter((o) => o.a.id === id || o.b.id === id);
  if (ov.length)
    setTimeout(
      () => toast(`Heads up: ${ov[0].min} min overlap with another stop — adjust or keep it`),
      1700,
    );
}
function setTab(tab) {
  S.exTab = tab;
  S.preview = null;
  S.assistantOpen = tab === 'recommended' && window.innerWidth >= 1320;
  const d = curDay();
  if (tab !== 'recommended' && d.stops.length) {
    S.selStop = d.stops[0].id;
    S.hl = d.stops[0].pid;
  }
  if (tab === 'recommended' && !PLACES[S.hl]) S.hl = 'dragon';
}
function startQuery(q, tab = 'recommended') {
  S.query = q;
  interpret(q);
  S.view = 'explore';
  S.exTab = tab;
  S.panelOpen = true;
  S.assistantOpen = false;
  const { list } = discover();
  S.hl = list.length ? list[0].id : S.hl;
  S.userMenu = false;
}
function chatReply(text) {
  const t = text.toLowerCase();
  if (/order|route|sequence|shorter|faster/.test(t))
    return {
      who: 'bot',
      text: 'I can preview a read-only order for the stops you select. Nothing changes until you press Apply.',
      action: true,
    };
  if (/dinner|food|eat|restaurant|lunch/.test(t))
    return {
      who: 'bot',
      text: 'Bep Que Coastal Kitchen is near My Khe. Ingredients and cross-contact are unknown, so confirm with the venue before ordering:',
      card: 'bepque',
    };
  return {
    who: 'bot',
    text: 'I can answer questions about places, timing and routes for your Da Nang – Hoi An trip. You pick the stops — I never add or remove anything for you.',
  };
}

/* ---------- click delegation ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (S.userMenu && !(t && t.dataset.act === 'user-menu') && !e.target.closest('.menu')) {
    S.userMenu = false;
    if (!t) render();
  }
  if (S.mobileMenu && !(t && t.dataset.act === 'mob-menu') && !e.target.closest('.mob-menu')) {
    S.mobileMenu = false;
    if (!t) render();
  }
  if (!t) return;
  const d = t.dataset;
  switch (d.act) {
    case 'nav': {
      if (d.view === 'auth') S.authMode = d.mode || 'signin';
      if (d.view === 'explore' && S.view !== 'explore') {
        S.assistantOpen = S.exTab === 'recommended' && window.innerWidth >= 1320;
      }
      go(d.view);
      break;
    }
    case 'mob-menu':
      S.mobileMenu = !S.mobileMenu;
      S.userMenu = false;
      render();
      break;
    case 'tab':
      setTab(d.tab);
      render();
      break;
    case 'hl': {
      S.hl = d.id;
      const st = stopOf(d.id);
      if (st) S.selStop = st.id;
      render();
      break;
    }
    case 'stop': {
      S.selStop = d.id;
      const s = curDay().stops.find((x) => x.id === d.id);
      if (s) S.hl = s.pid;
      render();
      break;
    }
    case 'open':
      S.detail = d.id;
      S.hl = PLACES[d.id].pos ? d.id : S.hl;
      go('detail');
      break;
    case 'open-itinerary':
      if (d.id) selectTrip(d.id);
      S.exTab = 'itinerary';
      S.assistantOpen = false;
      S.preview = null;
      {
        const ds = curDay();
        if (ds.stops.length) {
          S.selStop = ds.stops[0].id;
          S.hl = ds.stops[0].pid;
        }
      }
      go('explore');
      break;
    case 'explore-place': {
      S.chips = [];
      S.text = '';
      S.query = '';
      if (!PLACES[d.id].pos) {
        S.chips = [{ id: `c${++chipSeq}`, type: 'region', label: 'Ha Long Bay', value: 'ha long' }];
      } else S.hl = d.id;
      S.exTab = 'recommended';
      S.assistantOpen = false;
      go('explore');
      break;
    }
    case 'popular':
      startQuery(d.q);
      render({ top: true });
      break;
    case 'go-rec':
      setTab('recommended');
      S.assistantOpen = false;
      render();
      break;
    case 'add':
      addStop(d.id, S.day);
      render();
      break;
    case 'add-detail':
      addStop(S.detail, S.addDay);
      render();
      break;
    case 'add-activity':
      setTab('recommended');
      S.assistantOpen = false;
      toast(`Pick a place and press “Add to Trip” to add it to Day ${S.day}`);
      render();
      break;
    case 'save': {
      if (S.saved.has(d.id)) {
        S.saved.delete(d.id);
        toast('Removed from saved places');
      } else {
        S.saved.add(d.id);
        toast('Saved — places sync across trips');
      }
      render();
      break;
    }
    case 'chip-x':
      S.chips = S.chips.filter((c) => c.id !== d.id);
      S.page = 1;
      render();
      break;
    case 'clear-text':
      S.text = '';
      S.page = 1;
      render();
      break;
    case 'manual':
      S.showManual = !S.showManual;
      render();
      break;
    case 'page':
      S.page = Math.max(1, S.page + Number(d.d));
      render();
      break;
    case 'clarify-toggle': {
      if (!S.clarification) break;
      const v = d.v;
      const chosen = S.clarification.chosen;
      chosen.has(v) ? chosen.delete(v) : chosen.add(v);
      render();
      break;
    }
    case 'clarify-confirm': {
      if (!S.clarification) break;
      const chosen = Array.from(S.clarification.chosen);
      if (!chosen.length) {
        toast('Select at least one allergen or use manual filters — constraint not relaxed');
        break;
      }
      chosen.forEach((v) => {
        if (!S.chips.some((c) => c.type === 'allergy' && c.value === v)) {
          S.chips.push({
            id: `c${++chipSeq}`,
            type: 'allergy',
            label: `Exclude: ${v}`,
            value: v,
          });
        }
      });
      S.clarification = null;
      S.page = 1;
      toast(`Confirmed exact exclusions: ${chosen.join(', ')}`);
      render();
      break;
    }
    case 'reset-filters':
      S.chips = [];
      S.text = '';
      S.query = '';
      S.clarification = null;
      S.page = 1;
      S.ui = 'success';
      render();
      break;
    case 'day':
      S.day = Number(d.n);
      S.preview = null;
      S.orderErr = null;
      {
        const ds = curDay();
        S.pickIds = new Set(ds.stops.slice(0, 3).map((s) => s.id));
        if (ds.stops.length) {
          S.selStop = ds.stops[0].id;
          S.hl = ds.stops[0].pid;
        }
      }
      render();
      break;
    case 'mv': {
      if (!canWriteItinerary(toast)) break;
      const list = curDay().stops,
        i = list.findIndex((s) => s.id === d.id),
        j = i + Number(d.d);
      if (i >= 0 && j >= 0 && j < list.length) {
        [list[i], list[j]] = [list[j], list[i]];
        S.version += 1;
        S.preview = null;
        toast(`Reordered manually · v${S.version}`);
      }
      render();
      break;
    }
    case 'rm': {
      if (!canWriteItinerary(toast)) break;
      const dd = curDay();
      dd.stops = dd.stops.filter((s) => s.id !== d.id);
      S.version += 1;
      S.preview = null;
      S.selStop = dd.stops[0]?.id || null;
      toast(`Removed stop · v${S.version}`);
      render();
      break;
    }
    case 'edit-time':
      if (canWriteItinerary(toast)) showModal('edit', d.id);
      break;
    case 'keep-overlap':
      if (!canWriteItinerary(toast)) break;
      S.kept[d.key] = true;
      toast('Overlap kept — your decision is saved');
      render();
      break;
    case 'pick-toggle': {
      S.pickIds.has(d.id) ? S.pickIds.delete(d.id) : S.pickIds.add(d.id);
      S.orderErr = null;
      render();
      break;
    }
    case 'clear-order-err':
      S.orderErr = null;
      render();
      break;
    case 'pv-start': {
      if (!canEdit()) {
        toast('Viewer role is read-only — Owner or Editor permission required');
        break;
      }
      const ds = curDay();
      const chosen = ds.stops.filter((s) => S.pickIds.has(s.id));
      if (chosen.length < 2) {
        S.orderErr =
          'Select at least 2 existing activities from this day to preview an order. ViVu never generates new destinations or activities.';
        toast('Select at least 2 activities to preview an order');
        render();
        break;
      }
      S.orderErr = null;
      S.view = 'explore';
      S.exTab = 'itinerary';
      S.preview = { sel: new Set(chosen.map((s) => s.id)) };
      render({ top: true });
      break;
    }
    case 'pv-toggle': {
      if (!S.preview) break;
      const sel = S.preview.sel;
      sel.has(d.id) ? sel.delete(d.id) : sel.add(d.id);
      if (sel.size < 2) toast('Select at least two stops to preview an order');
      render();
      break;
    }
    case 'pv-apply': {
      const pv = S.preview;
      if (!pv || !pv.res || !pv.res.changed) break;
      if (!canWriteItinerary(toast)) break;
      curDay().stops = pv.res.merged;
      S.version += 1;
      S.preview = null;
      toast(`Applied your confirmed order · v${S.version}`);
      render();
      break;
    }
    case 'pv-edit':
      S.preview = null;
      toast('Back to manual editing — drag stops or use ↑ ↓');
      render();
      break;
    case 'pv-dismiss':
      S.preview = null;
      toast('Preview dismissed — nothing changed');
      render();
      break;
    case 'reload':
      S.stale = false;
      S.version += 1;
      toast(`Reloaded latest itinerary · v${S.version}`);
      render();
      break;
    case 'assistant':
      S.assistantOpen = !S.assistantOpen;
      render();
      break;
    case 'panel':
      S.panelOpen = !S.panelOpen;
      render();
      break;
    case 'zoom':
      S.zoom =
        Number(d.d) === 0 ? 1 : Math.min(1.6, Math.max(1, +(S.zoom + Number(d.d)).toFixed(2)));
      render();
      break;
    case 'sfilter':
      S.savedFilter = d.v;
      render();
      break;
    case 'dfilter':
      S.destFilter = d.v;
      render();
      break;
    case 'dest-reset':
      S.destFilter = 'All Regions';
      S.destQuery = '';
      S.ui = 'success';
      render();
      break;
    case 'ttab':
      S.tripsTab = d.v;
      render();
      break;
    case 'del-trip':
      showModal('del', d.id);
      break;
    case 'del-confirm': {
      S.trips = S.trips.filter((x) => x.id !== d.id);
      if (d.id === S.activeTrip && S.trips.length) selectTrip(S.trips[0].id);
      closeModal();
      toast('Trip deleted by its Owner');
      render();
      break;
    }
    case 'user-menu':
      S.userMenu = !S.userMenu;
      render();
      break;
    case 'sign-out':
      S.signedIn = false;
      S.authMode = 'signin';
      go('auth');
      break;
    case 'auth-mode':
      S.authMode = d.v;
      render();
      break;
    case 'pw-toggle':
      S.pwVisible = !S.pwVisible;
      render();
      break;
    case 'switch':
      S.profile.notif[d.k] = !S.profile.notif[d.k];
      render();
      break;
    case 'pf-set':
      S.profile[d.k] = d.v;
      render();
      break;
    case 'cg-plan':
      S.cg.plan = Number(d.i);
      render();
      break;
    case 'cg-tab':
      S.cg.tab = d.v;
      render();
      break;
    case 'cg-imp':
      S.cg.imports[Number(d.i)] = !S.cg.imports[Number(d.i)];
      render();
      break;
    case 'cg-create': {
      const pi = S.cg.plan,
        plan = PLAN_META[pi];
      const fromPlan = S.cg.tab === 'plans';
      const copyStops = fromPlan && S.cg.imports[0];
      const prefill = fromPlan && S.cg.imports[1];
      const name = ($('#cg-name')?.value || 'New Travel Group').trim() || 'New Travel Group';
      const id = `t${Date.now()}`;
      // Blank trips get an empty 3-day schedule; imports deep-copy the selected plan (the template stays untouched).
      const dates = fromPlan ? NEW_TRIP_DATES.slice(0, PLAN_DAYS[pi].length) : NEW_TRIP_DATES;
      const days = buildDays(fromPlan ? pi : 0, dates, id, copyStops);
      const members = cloneMembers().concat(
        S.cg.invited.map((e, i) => ({
          id: `${id}-m${i}`,
          name: e.split('@')[0],
          email: e,
          role: S.cg.role,
          status: 'Pending',
          part: false,
          ini: e.slice(0, 2).toUpperCase(),
          tone: 'avatar--muted',
        })),
      );
      const expenses = prefill
        ? [
            {
              id: `${id}-e1`,
              title: `Imported estimate · ${plan.title}`,
              date: 'Nov 21',
              cat: 'Other',
              paidBy: 'm1',
              amount: plan.est,
            },
          ]
        : [];
      S.trips.unshift({
        id,
        title: name,
        dates: `Nov 21 – Nov ${20 + days.length}, 2026 · ${days.length} Days`,
        img: plan.img,
        badge: 'Upcoming',
        status: 'Upcoming',
        people: members.length,
        role: 'Owner',
        budget: prefill ? plan.est : 0,
        data: { days, members, expenses, settled: new Set(), version: 1, kept: {} },
      });
      selectTrip(id);
      S.tripsTab = 'Upcoming';
      S.cg.invited = [];
      toast(`Created “${name}” — you're the Owner`);
      go('trips');
      break;
    }
    case 'open-group':
      if (d.id) selectTrip(d.id);
      go('group');
      break;
    case 'invite':
      if (isOwner()) showModal('invite');
      break;
    case 'add-expense':
      if (isOwner()) showModal('expense');
      break;
    case 'settle': {
      S.settled.add(Number(d.i));
      toast('Settlement recorded by Owner');
      render();
      break;
    }
    case 'review':
      S.review = {
        tab: 'write',
        rating: 5,
        hl: ['Great night view', 'Family friendly'],
        uploadFail: false,
        failShown: false,
      };
      showModal('review');
      break;
    case 'report':
      S.review = { tab: 'report', rating: 5, hl: [], uploadFail: false, failShown: false };
      showModal('review');
      break;
    case 'rv-tab':
      S.review.tab = d.v;
      showModal('review');
      break;
    case 'rv-rate':
      S.review.rating = Number(d.n);
      {
        const txt = $('#rv-text')?.value;
        showModal('review');
        if (txt != null && $('#rv-text')) $('#rv-text').value = txt;
      }
      break;
    case 'rv-hl': {
      const h = S.review.hl,
        i = h.indexOf(d.v);
      i >= 0 ? h.splice(i, 1) : h.push(d.v);
      const txt = $('#rv-text')?.value;
      showModal('review');
      if (txt != null && $('#rv-text')) $('#rv-text').value = txt;
      break;
    }
    case 'rv-file':
      toast('File chooser is simulated in this prototype');
      break;
    case 'external':
      showModal('external', { kind: d.kind, id: d.id });
      break;
    case 'ext-go':
      closeModal();
      toast(`Opened externally — no reservation, status or expense was created`);
      break;
    case 'close-modal':
      closeModal();
      break;
    case 'copy':
      navigator.clipboard?.writeText(d.v).catch(() => {});
      toast('Copied to clipboard');
      break;
    case 'toast':
      toast(d.msg);
      break;
    case 'reset-ui':
    case 'dismiss-ui':
      S.ui = 'success';
      if (d.act === 'dismiss-ui') toast('Keeping your manual order');
      render();
      break;
    case 'dock':
      S.dockOpen = !S.dockOpen;
      render();
      break;
    case 'ui':
      S.ui = d.v;
      toast(`UI state: ${d.v.toUpperCase()}`);
      render();
      break;
    case 'role':
      S.role = d.v;
      toast(`Trip role: ${d.v}`);
      render();
      break;
    default:
      break;
  }
});

/* ---------- change / input ---------- */
document.addEventListener('change', (e) => {
  const el = e.target,
    k = el.dataset.change;
  if (!k) return;
  if (k === 'add-chip' && el.value) {
    const [type, value, label] = el.value.split('|');
    if (!S.chips.some((c) => c.type === type && c.value === value))
      S.chips.push({ id: `c${++chipSeq}`, type, label, value });
    S.page = 1;
    render();
  } else if (k === 'add-allergy' && el.value) {
    const v = el.value;
    if (!S.chips.some((c) => c.type === 'allergy' && c.value === v))
      S.chips.push({
        id: `c${++chipSeq}`,
        type: 'allergy',
        label: `Exclude: ${v}`,
        value: v,
      });
    S.page = 1;
    render();
  } else if (k === 'addday') {
    S.addDay = Number(el.value);
    render();
  } else if (k === 'stale') {
    S.stale = el.checked;
    if (el.checked) {
      S.view = 'explore';
      S.exTab = 'itinerary';
      S.assistantOpen = false;
      S.preview = null;
    }
    render();
  } else if (k === 'rv-fail') S.review.uploadFail = el.checked;
  else if (k === 'jump') jump(el.value);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'exp-amt') updateExpensePreview();
});

function jump(v) {
  S.userMenu = false;
  const ex = (tab) => {
    S.view = 'explore';
    setTab(tab);
    S.panelOpen = true;
  };
  if (v === 'signin' || v === 'signup') {
    S.authMode = v;
    S.view = 'auth';
  } else if (v === 'ex-rec') ex('recommended');
  else if (v === 'ex-itin') ex('itinerary');
  else if (v === 'ex-saved') ex('saved');
  else S.view = v;
  render({ top: true });
}

/* ---------- forms ---------- */
document.addEventListener('submit', (e) => {
  const f = e.target,
    kind = f.dataset.form;
  if (!kind) return;
  e.preventDefault();
  const fd = new FormData(f);
  switch (kind) {
    case 'home-search': {
      const q = (fd.get('q') || '').toString().trim();
      startQuery(q);
      S.query = q;
      render({ top: true });
      break;
    }
    case 'explore-search': {
      const q = (fd.get('q') || '').toString().trim();
      S.query = q;
      interpret(q);
      const { list } = discover();
      if (list.length) S.hl = list[0].id;
      toast(q ? 'Filters interpreted — edit or remove any chip' : 'Filters cleared');
      render();
      break;
    }
    case 'dest-search':
      S.destQuery = (fd.get('q') || '').toString().trim();
      render();
      break;
    case 'chat': {
      const m = (fd.get('m') || '').toString().trim();
      if (!m) break;
      S.chat.push({ who: 'me', text: m }, chatReply(m));
      render({ chatBottom: true });
      break;
    }
    case 'auth':
      if (S.ui === 'error') {
        toast('Error state is on — switch State to Success to continue');
        break;
      }
      S.signedIn = true;
      toast(
        S.authMode === 'signup'
          ? 'Traveler account created — role assigned automatically'
          : 'Signed in as Minh Tran',
      );
      go('home');
      break;
    case 'cg-invite': {
      const email = (fd.get('email') || '').toString().trim();
      if (!email) break;
      S.cg.invited.push(email);
      S.cg.role = fd.get('role');
      toast(`Invite prepared for ${email}`);
      render();
      break;
    }
    case 'edit-time': {
      if (
        !canWriteItinerary((m) => {
          closeModal();
          toast(m);
        })
      )
        break;
      const s = curDay().stops.find((x) => x.id === f.dataset.id);
      const a = toMin(fd.get('s')),
        b = toMin(fd.get('e'));
      if (!(b > a)) {
        $('#et-err').innerHTML =
          `<div class="banner banner-red" style="margin:6px 0 8px;font-size:12.5px"><div>End time must be after the start time.</div></div>`;
        break;
      }
      s.s = a;
      s.e = b;
      S.version += 1;
      S.preview = null;
      closeModal();
      const ov = overlapsOf(curDay().stops).filter((o) => o.a.id === s.id || o.b.id === s.id);
      toast(
        ov.length
          ? `Saved · ${ov[0].min} min overlap flagged — adjust or keep it`
          : `Time updated · v${S.version}`,
      );
      render();
      break;
    }
    case 'review': {
      const rv = S.review;
      if (rv.uploadFail && !rv.failShown) {
        rv.failShown = true;
        const txt = $('#rv-text').value;
        showModal('review');
        $('#rv-text').value = txt;
        break;
      }
      const p = PLACES[S.detail],
        text = ($('#rv-text')?.value || '').trim();
      p.reviews.unshift({ a: 'Minh Tran', d: 'Nov 23, 2026', r: rv.rating, t: text });
      p.count += 1;
      const avg = p.reviews.reduce((sum, r) => sum + r.r, 0) / p.reviews.length;
      p.rating = Number(avg.toFixed(1));
      S.ui = 'success';
      closeModal();
      toast(
        rv.failShown
          ? 'Review submitted without attachment'
          : text
            ? 'Review submitted · private evidence is never shown publicly'
            : 'Rating submitted (no written text required)',
      );
      render();
      break;
    }
    case 'report':
      closeModal();
      toast('Report sent to ViVu moderators — thank you');
      break;
    case 'expense': {
      const amount = Math.round(Number(fd.get('amount')));
      const title = (fd.get('title') || '').toString().trim();
      if (!title || !(amount > 0)) break;
      S.expenses.unshift({
        id: `e${Date.now()}`,
        title,
        date: 'Nov 23',
        cat: fd.get('cat'),
        paidBy: fd.get('paidBy'),
        amount,
      });
      S.settled = new Set();
      S.ui = 'success';
      closeModal();
      toast(`Added ${vnd(amount)} · split exactly across ${participants().length} travelers`);
      render();
      break;
    }
    case 'invite': {
      const email = (fd.get('email') || '').toString().trim();
      S.members.push({
        id: `m${Date.now()}`,
        name: email.split('@')[0],
        email,
        role: fd.get('role'),
        status: 'Pending',
        part: false,
        ini: email.slice(0, 2).toUpperCase(),
        tone: 'avatar--muted',
      });
      closeModal();
      toast(`Single-use ${fd.get('role')} invite sent to ${email}`);
      render();
      break;
    }
    default:
      break;
  }
});

/* ---------- drag & drop reorder (manual planning always available) ---------- */
let dragId = null;
document.addEventListener('dragstart', (e) => {
  const s = e.target.closest?.('[data-stop]');
  if (s) {
    dragId = s.dataset.stop;
    e.dataTransfer.effectAllowed = 'move';
  }
});
document.addEventListener('dragover', (e) => {
  const s = e.target.closest?.('[data-stop]');
  if (s && dragId) {
    e.preventDefault();
    $$('.stop__card.drag-over').forEach((x) => x.classList.remove('drag-over'));
    s.querySelector('.stop__card')?.classList.add('drag-over');
  }
});
document.addEventListener('drop', (e) => {
  const s = e.target.closest?.('[data-stop]');
  if (!s || !dragId) {
    dragId = null;
    return;
  }
  e.preventDefault();
  if (!canWriteItinerary(toast)) {
    dragId = null;
    render();
    return;
  }
  const list = curDay().stops,
    from = list.findIndex((x) => x.id === dragId),
    to = list.findIndex((x) => x.id === s.dataset.stop);
  if (from >= 0 && to >= 0 && from !== to) {
    const [it] = list.splice(from, 1);
    list.splice(to, 0, it);
    S.version += 1;
    S.preview = null;
    toast(`Reordered by drag · v${S.version}`);
  }
  dragId = null;
  render();
});
document.addEventListener('dragend', () => {
  dragId = null;
  $$('.stop__card.drag-over').forEach((x) => x.classList.remove('drag-over'));
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalState) closeModal();
});
$('#modal-bg').addEventListener('click', (e) => {
  if (e.target.id === 'modal-bg') closeModal();
});

render();
