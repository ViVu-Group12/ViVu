// Offline by default. Only --lookup sends public names and addresses to Goong.
const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { join, basename } = require('node:path');
const { pathToFileURL } = require('node:url');
const { analyze } = require('./menu-allergens.cjs');
const decisions = require('./poi/allergen-decisions.json');
const suggestions = require('./poi/allergen-suggestions.json');
const sources = [
  'https://github.com/user-attachments/files/36173953/danh_sach_quan_an.json',
  'https://github.com/user-attachments/files/36814622/shopeefood_hanoi_page1.json',
];
const clean = (s) => (typeof s === 'string' ? s.normalize('NFC').trim() : '');
const fold = (s) =>
  clean(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9/]+/g, ' ')
    .trim();
const street = (s) =>
  fold(s)
    .replace(/\b(pho|p|duong|d|so)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
function normalize(raw, sourceUrl, sourceRow, checkedAt) {
  const name = clean(raw.name || raw.ten_quan),
    address = clean(raw.address || raw.dia_chi);
  const kind = raw.kind || 'RESTAURANT',
    region = clean(raw.region || 'Hà Nội');
  if (
    !name ||
    !address ||
    !region ||
    !['RESTAURANT', 'DESTINATION', 'HOTEL'].includes(kind) ||
    !/^https:\/\//.test(sourceUrl)
  )
    throw Error('Invalid source row ' + sourceRow);
  const key = createHash('sha256')
    .update([kind, fold(name), fold(address)].join('|'))
    .digest('hex')
    .slice(0, 24);
  const menu = raw.thuc_don
    ? raw.thuc_don.flatMap((group) =>
        group.mon_an.map((item) => ({
          category: group.danh_muc,
          name: item.ten_mon,
          description: item.mo_ta,
          price: item.gia_giam || item.gia || item.gia_goc,
          originalPrice: item.gia_giam ? item.gia_goc : undefined,
        })),
      )
    : raw.menu || [];
  const items = new Map();
  for (const item of menu) {
    const entry = {
      category: clean(item.category),
      name: clean(item.name),
      description: clean(item.description || item.note) || undefined,
      price: clean(item.price_reference || item.price) || null,
      originalPrice: clean(item.originalPrice) || undefined,
    };
    if (!entry.name) throw Error('Missing menu item name at row ' + sourceRow);
    items.set(JSON.stringify(entry), entry);
  }
  return {
    key,
    kind,
    name,
    address,
    region,
    sourceUrl,
    sourceRow,
    checkedAt,
    imageRights: raw.imageRights === 'permitted' && raw.photo?.credit ? 'permitted' : 'unverified',
    ...(raw.photo?.credit ? { photo: raw.photo } : {}),
    priceLabel: clean(raw.priceLabel) || null,
    menu: [...items.values()],
  };
}
function validPoint(p) {
  return (
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lng) &&
    p.lat >= 8 &&
    p.lat <= 24 &&
    p.lng >= 102 &&
    p.lng <= 118
  );
}
function reconcile(row, items, detail) {
  const review = (reason) => ({
    status: 'review',
    reason,
    candidates: items.map(({ id, name, address }) => ({ id, name, address })),
  });
  if (items.length !== 1) return review(items.length ? 'Multiple candidates' : 'No match');
  const p = items[0];
  if (
    !detail ||
    p.id !== detail.id ||
    !validPoint(detail) ||
    (fold(row.region) === 'ha noi' && Math.hypot(detail.lat - 21.0285, detail.lng - 105.8542) > 0.8)
  )
    return review('Missing or conflicting detail');
  const parts = row.address.split(',');
  const first = street(parts[0]);
  const prefix =
    parts.length > 2 && /^(nha|toa|tang) /.test(first) ? [first, street(parts[1])] : [first];
  const sameName = (n) =>
    fold(n) === fold(row.name) || fold(row.name) === fold(n) + ' ' + fold(parts[0]);
  const sameAddress = (address) => {
    const segments = address.split(',').map(street);
    return prefix.every((s, i) => s === segments[i]) && segments.includes(street(row.region));
  };
  const address = detail.address.startsWith(detail.name + ',')
    ? detail.address.slice(detail.name.length + 1)
    : detail.address;
  if (
    !sameName(p.name) ||
    !sameName(detail.name) ||
    !/\d/.test(first) ||
    !sameAddress(p.address) ||
    !sameAddress(address)
  )
    return review('Verify establishment and street address');
  return {
    status: 'linked',
    id: p.id,
    lat: detail.lat,
    lng: detail.lng,
    matchedName: detail.name,
    matchedAddress: address.trim(),
  };
}
function publish(rows, decisions) {
  const groups = new Map(),
    keys = new Set();
  for (const row of rows) {
    const d = decisions[row.key];
    if (!d || !validPoint(d) || !['independent', 'linked'].includes(d.status)) continue;
    if (!clean(d.evidence)) {
      if (d.status === 'independent' || !d.matchedName || !d.matchedAddress) continue;
      const candidate = {
        id: d.id,
        name: d.matchedName,
        address: d.matchedAddress,
        lat: d.lat,
        lng: d.lng,
      };
      if (reconcile(row, [candidate], candidate).status !== 'linked') continue;
    }
    const id = d.status === 'linked' ? d.id : 'vivu:' + row.key;
    if (!id || !/^[!-~]{1,1024}$/.test(id) || (d.status === 'linked' && id.startsWith('vivu:')))
      continue;
    if (groups.has(id) || keys.has(row.key)) {
      groups.set(id, null);
      continue;
    }
    keys.add(row.key);
    const aliases = (d.aliases ?? [])
      .filter(
        (a) =>
          d.status === 'linked' &&
          clean(a.evidence) &&
          /^[!-~]{1,1024}$/.test(a.id) &&
          !a.id.startsWith('vivu:'),
      )
      .map((a) => a.id);
    const { photo, ...rest } = row;
    const permitted =
      row.imageRights === 'permitted' && photo?.url?.startsWith('https://') && clean(photo.credit);
    groups.set(id, {
      ...rest,
      id,
      aliases,
      lat: d.lat,
      lng: d.lng,
      ...(permitted ? { photo } : {}),
    });
  }
  // Conflicting aliases never grant one business another business's identity.
  const places = [...groups.values()].filter(Boolean);
  const owners = new Map();
  for (const place of places) {
    for (const id of [place.id, ...place.aliases]) owners.set(id, (owners.get(id) ?? 0) + 1);
  }
  return places.filter((place) => [place.id, ...place.aliases].every((id) => owners.get(id) === 1));
}
async function collect(rows, maps) {
  const decisions = {};
  for (const row of rows) {
    const q = [row.name.split(/ [-–] /)[0], row.address.split(',')[0], row.region]
      .join(', ')
      .slice(0, 120);
    let items = [];
    try {
      ({ items } = await maps.search({ q, lat: '21.0285', lng: '105.8542' }));
      const detail = items.length === 1 ? await maps.detail(items[0].id) : null;
      decisions[row.key] = reconcile(row, items, detail);
    } catch {
      decisions[row.key] = { status: 'review', reason: 'Lookup failed', candidates: items };
    }
  }
  for (const [key, d] of Object.entries(decisions)) {
    if (d.id && Object.values(decisions).some((other) => other !== d && other.id === d.id)) {
      decisions[key] = { ...d, status: 'review', reason: 'Conflicting Goong ID' };
    }
  }
  return decisions;
}
async function main() {
  const { root } = require('./environment.cjs');
  const directory = join(__dirname, 'poi');
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const save = (name, value) =>
    writeFileSync(join(directory, name + '.json'), JSON.stringify(value, null, 2) + '\n');
  const action = process.argv[2];
  if (action === '--import' || action === '--append') {
    const date = new Date().toISOString().slice(0, 10);
    const rows =
      action === '--append'
        ? [
            ...read(join(directory, 'records.json')),
            ...read(process.argv[3]).map((r, i) => {
              if (!r.region || !r.kind) throw Error('Specify kind and region for each new place');
              return normalize(r, process.argv[4], i + 1, date);
            }),
          ]
        : sources.flatMap((url) =>
            read(join(root, '.local', basename(url))).map((r, i) => normalize(r, url, i + 1, date)),
          );
    if (new Set(rows.map((r) => r.key)).size !== rows.length)
      throw Error('Review duplicate source identities before import');
    const locations = read(join(directory, 'locations.json'));
    for (const row of rows)
      locations[row.key] ??= { status: 'review', reason: 'Not yet checked', candidates: [] };
    const active = Object.fromEntries(rows.map((r) => [r.key, locations[r.key]]));
    if (Object.keys(active).length !== Object.keys(locations).length)
      throw Error('Import would drop existing records. Reconcile the source changes first.');
    save('records', rows);
    save('locations', active);
    writeReview(rows, root);
  } else if (action === '--lookup') {
    const { MapsService } = await import(
      pathToFileURL(join(__dirname, '../dist/maps/maps.service.js'))
    );
    const maps = new MapsService();
    const rows = read(join(directory, 'records.json'));
    const results = await collect(rows, {
      search: (q) => maps.search(q, true),
      detail: (id) => maps.detail(id, true),
    });
    mkdirSync(join(root, '.local'), { recursive: true });
    const output = join(root, '.local', 'poi-candidates.json');
    writeFileSync(output, JSON.stringify(results, null, 2) + '\n');
    console.log('Review .local/poi-candidates.json before updating locations.json');
  } else if (action === '--check') {
    const rows = read(join(directory, 'records.json')),
      locations = read(join(directory, 'locations.json'));
    if (new Set(rows.map((r) => r.key)).size !== rows.length) throw Error('Duplicate import key');
    const places = publish(rows, locations);
    const pending = rows.filter((r) => locations[r.key]?.status === 'review');
    if (
      places.length + pending.length !== rows.length ||
      Object.keys(locations).length !== rows.length
    )
      throw Error('Invalid or duplicate locations');
    writeReview(rows, root);
    const report = pending.map((row) => ({
      key: row.key,
      name: row.name,
      address: row.address,
      source: row.sourceUrl,
      row: row.sourceRow,
      ...locations[row.key],
    }));
    mkdirSync(join(root, '.local'), { recursive: true });
    writeFileSync(join(root, '.local', 'poi-review.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(
      rows.length,
      'records,',
      places.length,
      'published,',
      pending.length,
      'need review',
    );
  } else throw Error('Choose --import, --append, --lookup or --check');
}
function inspect(row) {
  return analyze(row, decisions, suggestions[row.key] ?? []);
}
function writeReview(rows, root) {
  const review = rows.flatMap((r) => inspect(r).review);
  mkdirSync(join(root, '.local'), { recursive: true });
  writeFileSync(
    join(root, '.local', 'allergen-review.json'),
    JSON.stringify(review, null, 2) + '\n',
  );
  console.log(review.length, 'menu mentions need review');
}
function analyzed() {
  return require('./poi/records.json').map((row) =>
    row.kind === 'RESTAURANT' ? { ...row, menuAllergy: inspect(row).profile } : row,
  );
}
function published() {
  return publish(analyzed(), require('./poi/locations.json'));
}
module.exports = { analyzed, published, normalize, reconcile, publish, collect };
if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
