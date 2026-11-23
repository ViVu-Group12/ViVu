/* ==========================================================================
   ViVu Clickable Traveler Prototype — Interactive Controller
   Aligned with specs/_shared/design/ui-sketches.md, scope-update.md,
   business-rules.md, and GitHub Issue #2 (Concept A — Nature Green).
   ========================================================================== */

(function () {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. Seed Data (Source-backed Discovery Records, Trip, Members, Expenses)
  // --------------------------------------------------------------------------
  const PLACES = [
    {
      id: "rec-bep-que",
      kind: "restaurant",
      name: "Bep Que Coastal Kitchen",
      region: "Da Nang",
      area: "My Khe Beach, Son Tra",
      priceVnd: 280000,
      priceLabel: "280,000 ₫ avg / person",
      image: "./assets/card-danang.jpg",
      mapPos: { x: 64, y: 34 },
      rating: 4.7,
      reviewCount: 18,
      dietaryTags: ["Seafood", "Local Specialty", "Vegetarian options"],
      knownAllergens: ["Shellfish"],
      ingredientState: "Partially listed by venue",
      crossContactState: "Unknown — confirm preparation with establishment",
      source: "ViVu Curated Catalog",
      updatedAt: "18 Nov 2026",
      websiteUrl: "https://bepque-danang.example.com",
      phone: "+84 236 394 1188",
      description:
        "Family-run coastal kitchen near My Khe serving grilled mackerel, herb rolls, and clay-pot dishes with transparent pricing in VND.",
      summary: {
        analyzedCount: 18,
        totalEligibleCount: 18,
        updatedAt: "20 Nov 2026",
        overview:
          "Travelers consistently praise fresh morning seafood, clear VND menus, and attentive staff. Reviewers note peak dinner waits and mixed feedback on alley-side seating.",
        pros: [
          "Freshly grilled Central Coast dishes with transparent VND pricing",
          "Staff willing to explain sauces when asked directly",
          "Step-free front entrance and ground-floor seating available",
        ],
        cons: [
          "20–30 minute wait between 18:30 and 20:00 without calling ahead",
          "Street noise near open-air tables facing Vo Nguyen Giap",
        ],
        notableDetails: [
          {
            direction: "concern",
            category: "Hygiene Report (Minority · Preserved)",
            text: "A reviewer who rated the broth and seafood 4★ reported seeing a rodent near the outdoor alley bin during late dinner.",
            attribution: "Minh P. · 14 Oct 2026 · 4★ mixed review",
            disclaimer: "Single reviewer report — not independently verified; does not establish recurrence.",
          },
          {
            direction: "positive",
            category: "Accessibility Strength (In Critical Review)",
            text: "A 2★ review criticizing dinner street noise highlighted a smooth step-free ramp and staff quickly rearranging tables for a wheelchair user.",
            attribution: "Lan N. · 29 Sep 2026 · 2★ mixed review",
            disclaimer: "Preserved for practical decision value without erasing the noise criticism.",
          },
        ],
      },
      reviews: [
        {
          id: "rev-1",
          author: "Minh P.",
          date: "14 Oct 2026",
          rating: 4,
          text: "Grilled mackerel and tamarind broth were delicious and fairly priced. However, I spotted a rat near the back alley trash area around 20:30, so I recommend indoor seating.",
        },
        {
          id: "rev-2",
          author: "Lan N.",
          date: "29 Sep 2026",
          rating: 2,
          text: "Way too loud for a quiet dinner near the street. That said, the step-free entrance ramp was genuinely helpful for my father's wheelchair and staff cleared space right away.",
        },
        {
          id: "rev-3",
          author: "Huy V.",
          date: "08 Nov 2026",
          rating: 5,
          text: "Asked about peanut oil before ordering; staff checked with the kitchen and confirmed sesame oil only, though they noted the kitchen handles nuts in other dishes.",
        },
      ],
    },
    {
      id: "rec-mi-quang-ba-mua",
      kind: "food",
      name: "Mi Quang Ba Mua (Turmeric Noodle Specialty)",
      region: "Da Nang",
      area: "Hai Chau District",
      priceVnd: 65000,
      priceLabel: "65,000 ₫ / bowl",
      image: "./assets/card-danang.jpg",
      mapPos: { x: 43, y: 28 },
      rating: 4.6,
      reviewCount: 12,
      dietaryTags: ["Local Specialty"],
      knownAllergens: ["Peanuts", "Shellfish"],
      ingredientState: "Contains crushed roasted peanuts & shrimp broth",
      crossContactState: "Shared prep surfaces for peanuts and shellfish",
      source: "Regional Food Registry",
      updatedAt: "16 Nov 2026",
      websiteUrl: "https://miquang-bamua.example.com",
      phone: "+84 236 382 4421",
      description:
        "Signature Quang Nam turmeric rice noodles topped with braised pork, shrimp, rice crackers, and roasted peanuts.",
      summary: {
        analyzedCount: 12,
        totalEligibleCount: 12,
        updatedAt: "19 Nov 2026",
        overview:
          "Well-regarded for traditional broth depth and fast morning service. Contains peanuts and shrimp as standard recipe ingredients.",
        pros: [
          "Authentic Central Vietnam turmeric noodles at budget-friendly VND prices",
          "Fast table turnover for breakfast stops",
        ],
        cons: [
          "Roasted peanuts and shrimp stock are standard; unsuitable for peanut/shellfish allergies",
          "Limited parking for 7-seat vans",
        ],
        notableDetails: [
          {
            direction: "concern",
            category: "Allergen Notice (Confirmed Ingredient)",
            text: "Multiple reviewers note roasted peanuts are pre-portioned over bowls unless explicitly omitted, and bowls share prep counters.",
            attribution: "Thu H. · 03 Nov 2026 · 5★ review",
            disclaimer: "Never assume allergen-free preparation from positive ratings; confirm directly with venue.",
          },
        ],
      },
      reviews: [
        {
          id: "rev-4",
          author: "Thu H.",
          date: "03 Nov 2026",
          rating: 5,
          text: "Rich flavor and crisp rice crackers. Note that roasted peanuts are added by default at the counter.",
        },
      ],
    },
    {
      id: "rec-an-bang-villa",
      kind: "hotel",
      name: "An Bang Garden Boutique Hotel",
      region: "Hoi An",
      area: "An Bang Beach, Hoi An",
      priceVnd: 1650000,
      priceLabel: "1,650,000 ₫ indicative / night",
      image: "./assets/card-hoian.jpg",
      mapPos: { x: 70, y: 74 },
      rating: 4.8,
      reviewCount: 24,
      dietaryTags: ["Vegetarian breakfast", "Boutique stay"],
      knownAllergens: [],
      ingredientState: "Breakfast menu ingredients not fully itemized",
      crossContactState: "Unknown — confirm kitchen prep with hotel",
      source: "ViVu Curated Catalog",
      updatedAt: "20 Nov 2026",
      websiteUrl: "https://anbang-garden.example.com",
      phone: "+84 235 391 7740",
      description:
        "Quiet 18-room courtyard hotel 250 m from An Bang Beach with complimentary bicycles and shaded garden terraces.",
      summary: {
        analyzedCount: 24,
        totalEligibleCount: 24,
        updatedAt: "21 Nov 2026",
        overview:
          "Highly rated for tranquil gardens, clean rooms, and proximity to An Bang Beach. Occasional early-morning construction noise nearby was mentioned in October.",
        pros: [
          "Shaded garden courtyard with quick 3-minute walk to An Bang Beach",
          "Responsive front desk offering honest local taxi fare guidance",
        ],
        cons: [
          "Neighboring renovation noise reported between 08:00 and 10:00 in Oct 2026",
          "Indicative room rates vary on holidays — confirm on hotel website",
        ],
        notableDetails: [
          {
            direction: "positive",
            category: "Practical Assistance (In Mixed Review)",
            text: "A 3★ review noting morning renovation noise praised the host for promptly moving the guest to a quiet garden-wing room at no extra charge.",
            attribution: "Quang D. · 19 Oct 2026 · 3★ review",
            disclaimer: "Attributed to original review without hiding the noise report.",
          },
        ],
      },
      reviews: [
        {
          id: "rev-5",
          author: "Quang D.",
          date: "19 Oct 2026",
          rating: 3,
          text: "Construction next door woke us up at 8am, which was frustrating. However, reception moved us to the far garden wing within an hour with zero hassle.",
        },
        {
          id: "rev-6",
          author: "Mai A.",
          date: "11 Nov 2026",
          rating: 5,
          text: "Peaceful greenery and spotless rooms. We emailed directly via their website to verify dates and VND rate.",
        },
      ],
    },
    {
      id: "rec-cao-lau-hem",
      kind: "restaurant",
      name: "Hem 18 Heritage Cao Lau Stall",
      region: "Hoi An",
      area: "Old Town Alley 18, Hoi An",
      priceVnd: 55000,
      priceLabel: "55,000 ₫ / bowl",
      image: "./assets/card-hoian.jpg",
      mapPos: { x: 56, y: 80 },
      rating: null,
      reviewCount: 0,
      dietaryTags: ["Local Specialty", "Vegetarian options"],
      knownAllergens: ["Soy", "Gluten"],
      ingredientState: "Soy sauce & wheat-ash noodles listed; garnish list incomplete",
      crossContactState: "Unknown — street stall with shared utensils",
      source: "Community Field Note",
      updatedAt: "10 Nov 2026",
      websiteUrl: null,
      phone: null,
      description:
        "Small alleyway stall serving traditional Hoi An Cao Lau noodles in the afternoon. Demonstrates unavailable external contacts and unrated review state.",
      summary: null,
      reviews: [],
    },
    {
      id: "rec-marble-mountains",
      kind: "destination",
      name: "Marble Mountains (Ngu Hanh Son)",
      region: "Da Nang",
      area: "Hoa Hai, Ngu Hanh Son",
      priceVnd: 40000,
      priceLabel: "40,000 ₫ indicative entry",
      image: "./assets/card-danang.jpg",
      mapPos: { x: 60, y: 54 },
      rating: 4.7,
      reviewCount: 31,
      dietaryTags: ["Nature", "Culture"],
      knownAllergens: [],
      ingredientState: "Not a food venue",
      crossContactState: "Not applicable",
      source: "Da Nang Tourism Directory",
      updatedAt: "15 Nov 2026",
      websiteUrl: "https://nguhanhson-danang.example.com",
      phone: null,
      description:
        "Five limestone and marble hills featuring Buddhist sanctuaries, cave pagodas, and panoramic views of Non Nuoc coastline.",
      summary: {
        analyzedCount: 31,
        totalEligibleCount: 31,
        updatedAt: "18 Nov 2026",
        overview:
          "Travelers recommend visiting before 09:00 to avoid heat and tour buses. Elevator access covers the main Thuy Son level, though cave steps remain steep and slippery after rain.",
        pros: [
          "Atmospheric cave shrines and sweeping coastal viewpoints",
          "Optional glass elevator bypasses the first 150 stone steps",
        ],
        cons: [
          "Marble stairs inside Huyen Khong cave become slick in wet weather",
          "Midday humidity can be intense between 11:00 and 14:30",
        ],
        notableDetails: [
          {
            direction: "concern",
            category: "Slippery Steps Safety Note",
            text: "Several reviewers warn that polished stone steps near Am Phu Cave lack dry grip after brief coastal showers.",
            attribution: "Kien P. · 05 Nov 2026 · 4★ review",
            disclaimer: "Reviewer-reported condition; check weather before climbing.",
          },
        ],
      },
      reviews: [
        {
          id: "rev-7",
          author: "Kien P.",
          date: "05 Nov 2026",
          rating: 4,
          text: "Stunning morning light inside Huyen Khong Cave. Wear grippy shoes because the marble steps get slick right after rain.",
        },
      ],
    },
    {
      id: "rec-halong-heritage",
      kind: "destination",
      name: "Bai Tu Long Quiet Cove Overlook",
      region: "Ha Long Bay",
      area: "Quang Ninh Coast",
      priceVnd: 290000,
      priceLabel: "290,000 ₫ indicative pass",
      image: "./assets/card-halong.jpg",
      mapPos: { x: 24, y: 20 },
      rating: 4.9,
      reviewCount: 15,
      dietaryTags: ["Nature", "Photography"],
      knownAllergens: [],
      ingredientState: "Not a food venue",
      crossContactState: "Not applicable",
      source: "Quang Ninh Visitor Guide",
      updatedAt: "19 Nov 2026",
      websiteUrl: "https://baitulong-guide.example.com",
      phone: "+84 203 384 6120",
      description:
        "Less-crowded limestone karst bay adjacent to Ha Long, ideal for peaceful sunrise viewpoints and coastal kayaking.",
      summary: {
        analyzedCount: 15,
        totalEligibleCount: 15,
        updatedAt: "20 Nov 2026",
        overview:
          "Praised for calm emerald waters and far fewer boats than central Ha Long piers.",
        pros: [
          "Clear limestone vistas without heavy boat traffic",
          "Well-marked coastal trail access at sunrise",
        ],
        cons: [
          "Limited café options near the pier — bring drinking water",
        ],
        notableDetails: [],
      },
      reviews: [
        {
          id: "rev-8",
          author: "Trang L.",
          date: "12 Nov 2026",
          rating: 5,
          text: "Worth the extra drive east of Ha Long for peaceful karst views at sunrise.",
        },
      ],
    },
  ];

  const DESTINATIONS = [
    {
      region: "Da Nang",
      tagline: "Coastal bridges, limestone caves & Quang Nam cuisine",
      image: "./assets/card-danang.jpg",
      specialties: ["Mi Quang", "Grilled Mackerel", "Banh Trang Cuon Thit Heo"],
      indicativeBudget: "900,000 – 1,800,000 ₫ / day",
      updatedAt: "18 Nov 2026",
    },
    {
      region: "Hoi An",
      tagline: "Lantern-lit heritage alleys, An Bang coast & craft cafés",
      image: "./assets/card-hoian.jpg",
      specialties: ["Cao Lau", "White Rose Dumplings", "Mot Herbal Tea"],
      indicativeBudget: "800,000 – 2,000,000 ₫ / day",
      updatedAt: "20 Nov 2026",
    },
    {
      region: "Ha Long Bay",
      tagline: "Emerald limestone karsts & tranquil northern coves",
      image: "./assets/card-halong.jpg",
      specialties: ["Cha Muc Ha Long", "Steamed Clams", "Coastal Coffee"],
      indicativeBudget: "1,100,000 – 2,500,000 ₫ / day",
      updatedAt: "19 Nov 2026",
    },
  ];

  // --------------------------------------------------------------------------
  // 2. Application State
  // --------------------------------------------------------------------------
  const state = {
    view: "home", // home | destinations | explore | place-detail | trips | group | auth | profile
    uiState: "success", // success | loading | empty | error
    role: "Owner", // Owner | Editor | Viewer
    exploreTab: "recommended", // recommended | itinerary | saved
    selectedPlaceId: "rec-bep-que",
    highlightedPlaceId: "rec-bep-que",
    savedIds: new Set(["rec-bep-que", "rec-an-bang-villa"]),
    authMode: "signin", // signin | signup

    // Discovery filters (FR28 / BR33 / BR34)
    nlQuery: "Da Nang coastal dinner & boutique stay under 2,000,000 VND, no peanuts",
    manualOnlyMode: false,
    filters: {
      region: "All",
      kind: "All",
      maxBudgetVnd: 2000000,
      dietary: "",
      allergyExclusions: ["Peanuts"],
    },

    // Active Trip & Itinerary (US003–US007)
    trips: [
      {
        id: "trip-dn-ha",
        title: "Da Nang & Hoi An Escape",
        dates: "12–14 Dec 2026",
        budgetVnd: 6000000,
        version: 4,
        members: 3,
        cover: "./assets/card-danang.jpg",
      },
      {
        id: "trip-hl",
        title: "Ha Long Bay Weekend",
        dates: "16–18 Jan 2027",
        budgetVnd: 4500000,
        version: 2,
        members: 2,
        cover: "./assets/card-halong.jpg",
      },
    ],
    activeDay: 1,
    tripVersion: 4,
    simulateStaleVersion: false,
    allowOverlapConfirmed: false,
    assistantExpanded: true,
    orderPreview: null, // null or array of activity IDs in suggested order
    selectedActivityIds: new Set(["act-1", "act-2", "act-3"]),

    itinerary: {
      1: [
        {
          id: "act-1",
          placeId: "rec-marble-mountains",
          title: "Marble Mountains (Ngu Hanh Son)",
          area: "Ngu Hanh Son · South Da Nang",
          startMin: 540, // 09:00
          endMin: 690, // 11:30
          geoOrder: 2,
        },
        {
          id: "act-2",
          placeId: "rec-bep-que",
          title: "Bep Que Coastal Kitchen",
          area: "My Khe Beach · North-East Da Nang",
          startMin: 720, // 12:00
          endMin: 810, // 13:30
          geoOrder: 1,
        },
        {
          id: "act-3",
          placeId: "rec-an-bang-villa",
          title: "An Bang Garden Boutique Check-in",
          area: "An Bang Beach · Hoi An",
          startMin: 780, // 13:00 (overlaps 12:00–13:30 intentionally for US006 demo!)
          endMin: 900, // 15:00
          geoOrder: 3,
        },
      ],
      2: [
        {
          id: "act-4",
          placeId: "rec-cao-lau-hem",
          title: "Hem 18 Heritage Cao Lau Stall",
          area: "Hoi An Old Town",
          startMin: 660, // 11:00
          endMin: 750, // 12:30
          geoOrder: 1,
        },
        {
          id: "act-5",
          placeId: "rec-an-bang-villa",
          title: "An Bang Sunset Walk & Bicycles",
          area: "An Bang Beach",
          startMin: 990, // 16:30
          endMin: 1110, // 18:30
          geoOrder: 2,
        },
      ],
      3: [
        {
          id: "act-6",
          placeId: "rec-bep-que",
          title: "My Khe Farewell Coastal Lunch",
          area: "Son Tra, Da Nang",
          startMin: 705, // 11:45
          endMin: 810, // 13:30
          geoOrder: 1,
        },
      ],
    },

    // Collaboration & VND Expenses (US013–US016 / BR19–BR24)
    members: [
      { id: "m-minh", name: "Minh Tran", email: "minh.tran@example.com", role: "Owner", status: "Joined" },
      { id: "m-lan", name: "Lan Nguyen", email: "lan.nguyen@example.com", role: "Editor", status: "Joined" },
      { id: "m-huy", name: "Huy Vo", email: "huy.vo@example.com", role: "Viewer", status: "Joined" },
      { id: "m-anh", name: "Anh Le", email: "anh.le@example.com", role: "Editor", status: "Pending" },
    ],
    expenses: [
      {
        id: "exp-1",
        title: "Bep Que Coastal Dinner",
        paidBy: "m-minh",
        amountVnd: 1000000, // 333,334 + 333,333 + 333,333 = 1,000,000 exact!
        participants: ["m-minh", "m-lan", "m-huy"],
        date: "12 Dec 2026",
      },
      {
        id: "exp-2",
        title: "An Bang Boutique Deposit (Paid directly to hotel)",
        paidBy: "m-lan",
        amountVnd: 1650000, // 550,000 each
        participants: ["m-minh", "m-lan", "m-huy"],
        date: "12 Dec 2026",
      },
      {
        id: "exp-3",
        title: "Airport Transfer Van (Da Nang → Hoi An)",
        paidBy: "m-minh",
        amountVnd: 450000, // 150,000 each
        participants: ["m-minh", "m-lan", "m-huy"],
        date: "13 Dec 2026",
      },
    ],

    // Privacy preferences (scope-update.md)
    retainSearchPreferences: false,
  };

  // --------------------------------------------------------------------------
  // 3. Helper Utilities
  // --------------------------------------------------------------------------
  function formatVnd(amount) {
    const n = Math.round(Number(amount) || 0);
    return `${n.toLocaleString("en-US")} ₫`;
  }

  function formatMinutes(totalMin) {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 3200);
  }

  function canEditItinerary() {
    return state.role === "Owner" || state.role === "Editor";
  }

  function isOwner() {
    return state.role === "Owner";
  }

  // Exact integer-VND equal split with deterministic remainder (BR21–BR24)
  function computeExactEqualShares(amountVnd, participantIds) {
    const n = participantIds.length;
    if (n === 0) return {};
    const base = Math.floor(amountVnd / n);
    let remainder = amountVnd % n;
    const shares = {};
    participantIds.forEach((id) => {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      shares[id] = base + extra;
    });
    return shares;
  }

  function computeReconciledBalances() {
    const joined = state.members.filter((m) => m.status === "Joined");
    const balances = {};
    joined.forEach((m) => {
      balances[m.id] = { member: m, paid: 0, owed: 0, net: 0 };
    });

    state.expenses.forEach((exp) => {
      const shares = computeExactEqualShares(exp.amountVnd, exp.participants);
      if (balances[exp.paidBy]) {
        balances[exp.paidBy].paid += exp.amountVnd;
      }
      Object.entries(shares).forEach(([memberId, share]) => {
        if (balances[memberId]) {
          balances[memberId].owed += share;
        }
      });
    });

    let netSum = 0;
    Object.values(balances).forEach((entry) => {
      entry.net = entry.paid - entry.owed;
      netSum += entry.net;
    });

    return { rows: Object.values(balances), netSum };
  }

  function detectOverlaps(activities) {
    const overlaps = new Set();
    const pairs = [];
    for (let i = 0; i < activities.length; i++) {
      for (let j = i + 1; j < activities.length; j++) {
        const a = activities[i];
        const b = activities[j];
        if (a.startMin < b.endMin && b.startMin < a.endMin) {
          overlaps.add(a.id);
          overlaps.add(b.id);
          pairs.push([a, b]);
        }
      }
    }
    return { overlappingIds: overlaps, pairs };
  }

  // Deterministic query interpreter + hard allergen filter (FR28 / BR33 / BR34)
  function interpretNaturalLanguageQuery(query) {
    const q = query.toLowerCase();
    const next = {
      region: "All",
      kind: "All",
      maxBudgetVnd: 3000000,
      dietary: "",
      allergyExclusions: [],
    };

    if (q.includes("da nang")) next.region = "Da Nang";
    else if (q.includes("hoi an")) next.region = "Hoi An";
    else if (q.includes("ha long")) next.region = "Ha Long Bay";

    if (q.includes("hotel") || q.includes("stay") || q.includes("villa")) {
      if (!q.includes("dinner") && !q.includes("food") && !q.includes("seafood")) {
        next.kind = "hotel";
      }
    } else if (q.includes("restaurant") || q.includes("dinner")) {
      next.kind = "restaurant";
    } else if (q.includes("noodle") || q.includes("street food") || q.includes("specialty")) {
      next.kind = "food";
    } else if (q.includes("mountain") || q.includes("destination") || q.includes("overlook")) {
      next.kind = "destination";
    }

    const budgetMatch = q.match(/(?:under|below|<)\s*([\d,.]+)\s*(k|m|vnd|₫)?/);
    if (budgetMatch) {
      let num = Number(budgetMatch[1].replace(/,/g, ""));
      const unit = budgetMatch[2];
      if (unit === "k") num *= 1000;
      if (unit === "m") num *= 1000000;
      if (!Number.isNaN(num) && num > 0) next.maxBudgetVnd = num;
    }

    if (q.includes("vegetarian")) next.dietary = "Vegetarian options";
    else if (q.includes("seafood")) next.dietary = "Seafood";

    if (q.includes("no peanut") || q.includes("peanut-free") || q.includes("without peanut")) {
      next.allergyExclusions.push("Peanuts");
    }
    if (q.includes("no shellfish") || q.includes("shellfish-free") || q.includes("no shrimp")) {
      next.allergyExclusions.push("Shellfish");
    }
    if (q.includes("no gluten") || q.includes("gluten-free")) {
      next.allergyExclusions.push("Gluten");
    }

    state.filters = next;
  }

  function getFilteredPlaces() {
    const f = state.filters;
    const excludedForAllergens = [];
    const results = PLACES.filter((p) => {
      if (f.region !== "All" && p.region !== f.region) return false;
      if (f.kind !== "All" && p.kind !== f.kind) return false;
      if (f.maxBudgetVnd && p.priceVnd > f.maxBudgetVnd) return false;
      if (f.dietary && !p.dietaryTags.some((t) => t.toLowerCase().includes(f.dietary.toLowerCase()))) {
        return false;
      }
      // Deterministic hard allergy exclusion outside any LLM (BR33 / BR34)
      const conflict = f.allergyExclusions.find((allergen) =>
        p.knownAllergens.some((ka) => ka.toLowerCase() === allergen.toLowerCase())
      );
      if (conflict) {
        excludedForAllergens.push({ place: p, allergen: conflict });
        return false;
      }
      return true;
    });

    return { results, excludedForAllergens };
  }

  // --------------------------------------------------------------------------
  // 4. Shared Loading / Empty / Error Renderers (Mandatory 4 UI States)
  // --------------------------------------------------------------------------
  function renderLoadingSkeleton(title) {
    return `
      <div class="page-header">
        <div>
          <span class="badge badge-info">UI State: Loading</span>
          <h1 class="section-heading" style="margin-top:8px;">${escapeHtml(title)}</h1>
        </div>
      </div>
      <div class="grid-3">
        ${[1, 2, 3]
          .map(
            () => `
          <div class="card card-pad">
            <div class="skeleton" style="height:150px;margin-bottom:14px;"></div>
            <div class="skeleton" style="height:20px;width:72%;margin-bottom:10px;"></div>
            <div class="skeleton" style="height:14px;width:92%;margin-bottom:8px;"></div>
            <div class="skeleton" style="height:14px;width:54%;"></div>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  function renderEmptyPanel(title, body, ctaLabel, ctaAction) {
    return `
      <div class="card state-panel">
        <span class="badge badge-neutral">UI State: Empty</span>
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(body)}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" data-action="${escapeHtml(ctaAction)}">${escapeHtml(ctaLabel)}</button>
          <button type="button" class="btn btn-outline" data-action="reset-ui-state">Switch to Success State</button>
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 5. Screen Renderers
  // --------------------------------------------------------------------------
  function renderHome() {
    if (state.uiState === "loading") return renderLoadingSkeleton("Loading Vietnam Destinations & Active Trips...");
    if (state.uiState === "empty") {
      return renderEmptyPanel(
        "No Featured Destinations Loaded Yet",
        "Start by exploring curated Vietnam regions or creating your first private itinerary.",
        "Create a Trip",
        "open-create-trip"
      );
    }

    const errorBanner =
      state.uiState === "error"
        ? `
        <div class="alert alert-error" style="margin-bottom:18px;">
          <div>
            <strong>Natural-language search assistant is temporarily unavailable.</strong>
            <div>You can still browse destinations and use deterministic manual filters in Explore Map without an LLM (BR34).</div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-action="open-manual-explore">Use Manual Filters</button>
        </div>`
        : "";

    return `
      ${errorBanner}
      <section class="hero">
        <img class="hero__img" src="./assets/hero-halong.jpg" alt="Vietnam limestone bay at golden hour" />
        <div class="hero__scrim"></div>
        <div class="hero__content">
          <span class="badge badge-brand" style="background:rgba(255,255,255,0.18);color:#fff;">
            Vietnam Traveler Platform · Source-Backed Discovery
          </span>
          <h1 class="hero__title">Plan Vietnam trips with transparent evidence and full control.</h1>
          <p class="hero__subtitle">
            Search destinations, regional dishes, restaurants, and hotels in plain English or manual filters.
            ViVu keeps your itinerary manual-first, opens official venue contacts externally, and splits shared VND expenses accurately.
          </p>

          <form class="nl-search-bar" id="home-nl-form">
            <input
              type="text"
              id="home-nl-input"
              value="${escapeHtml(state.nlQuery)}"
              placeholder="Try: Hoi An boutique hotel under 2,000,000 VND, no peanuts"
              aria-label="Natural language travel search"
            />
            <button type="submit" class="btn btn-primary">Search &amp; Show Filters</button>
          </form>

          <div class="quick-prompts">
            <button type="button" class="prompt-pill" data-quick-query="Da Nang coastal dinner under 500k, no peanuts">
              Da Nang dinner &lt; 500k, no peanuts
            </button>
            <button type="button" class="prompt-pill" data-quick-query="Hoi An boutique hotel under 2,000,000 VND">
              Hoi An boutique stay &lt; 2M ₫
            </button>
            <button type="button" class="prompt-pill" data-quick-query="Ha Long Bay nature destination">
              Ha Long Bay nature views
            </button>
          </div>
        </div>
      </section>

      <div class="page-header">
        <div>
          <h2 class="section-heading">Featured Vietnam Regions</h2>
          <p class="section-sub">Curated destinations with regional specialties, indicative VND ranges, and source freshness.</p>
        </div>
        <button type="button" class="btn btn-secondary" data-nav="destinations">View All Destinations</button>
      </div>

      <section class="grid-3">
        ${DESTINATIONS.map(
          (d) => `
          <article class="card dest-card">
            <div class="dest-card__media">
              <img src="${d.image}" alt="${escapeHtml(d.region)}" />
              <span class="dest-card__tag">${escapeHtml(d.region)}</span>
            </div>
            <div class="dest-card__body">
              <h3 class="dest-card__title">${escapeHtml(d.region)}</h3>
              <p class="dest-card__meta">${escapeHtml(d.tagline)}</p>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0;">
                ${d.specialties.map((s) => `<span class="badge badge-neutral">${escapeHtml(s)}</span>`).join("")}
              </div>
              <div style="margin-top:auto;padding-top:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-size:12.5px;font-weight:700;color:var(--brand-primary);">${escapeHtml(d.indicativeBudget)}</span>
                <button type="button" class="btn btn-secondary btn-sm" data-explore-region="${escapeHtml(d.region)}">Explore →</button>
              </div>
            </div>
          </article>`
        ).join("")}
      </section>

      <section class="card card-pad" style="margin-top:26px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;">
        <div>
          <span class="badge badge-brand">Active Trip · ${escapeHtml(state.role)}</span>
          <h3 style="margin:8px 0 4px;font-family:var(--font-display);font-size:22px;color:var(--brand-primary);">
            Da Nang &amp; Hoi An Escape · 12–14 Dec 2026
          </h3>
          <p class="section-sub">
            3 days · 6 user-chosen activities · Budget 6,000,000 ₫ · Exact VND split reconciled to 0 ₫
          </p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" data-action="open-itinerary">Open Itinerary &amp; Ordering</button>
          <button type="button" class="btn btn-outline" data-nav="group">Group &amp; VND Expenses</button>
        </div>
      </section>

      <section class="pillars-grid">
        <div class="card pillar">
          <span class="badge badge-brand">FR28 · BR33–34</span>
          <h3>Visible Filters &amp; Allergy Honesty</h3>
          <p>Natural-language queries become editable filters. Missing cross-contact info is explicitly labeled unknown — never "verified safe".</p>
        </div>
        <div class="card pillar">
          <span class="badge badge-brand">US007 · BR31–32</span>
          <h3>Manual-First Itinerary Control</h3>
          <p>Ordering preview operates strictly on your selected activities with explicit version check and confirmation.</p>
        </div>
        <div class="card pillar">
          <span class="badge badge-brand">FR29 · BR35</span>
          <h3>Direct External Contacts</h3>
          <p>Validated official websites and phone numbers open externally. No internal booking, checkout, or payment lock-in.</p>
        </div>
        <div class="card pillar">
          <span class="badge badge-brand">FR30 · BR36–40</span>
          <h3>Evidence-Backed Reviews</h3>
          <p>Optional reviews without receipts, private attachments, and balanced summaries that preserve notable minority reports.</p>
        </div>
      </section>
    `;
  }

  function renderDestinations() {
    if (state.uiState === "loading") return renderLoadingSkeleton("Loading Destinations Directory...");
    if (state.uiState === "empty") {
      return renderEmptyPanel(
        "No Destinations Match Your Region Filter",
        "Try resetting region filters to inspect Da Nang, Hoi An, and Ha Long Bay.",
        "Explore All Places",
        "reset-ui-state"
      );
    }

    const errorBanner =
      state.uiState === "error"
        ? `<div class="alert alert-error" style="margin-bottom:18px;">
             <div><strong>Catalog freshness check timed out.</strong> Showing last cached regional records with timestamps.</div>
             <button type="button" class="btn btn-outline btn-sm" data-action="reset-ui-state">Retry</button>
           </div>`
        : "";

    return `
      ${errorBanner}
      <div class="page-header">
        <div>
          <span class="badge badge-brand">A10 · Regional Discovery</span>
          <h1 class="section-heading" style="margin-top:6px;">Vietnam Destinations &amp; Regional Specialties</h1>
          <p class="section-sub">Select a destination to open source-backed restaurants, local dishes, and hotels on the Explore Map.</p>
        </div>
        <button type="button" class="btn btn-primary" data-nav="explore">Open Explore Map</button>
      </div>

      <div class="grid-3">
        ${DESTINATIONS.map(
          (d) => `
          <article class="card dest-card">
            <div class="dest-card__media">
              <img src="${d.image}" alt="${escapeHtml(d.region)}" />
              <span class="dest-card__tag">Updated ${escapeHtml(d.updatedAt)}</span>
            </div>
            <div class="dest-card__body">
              <h2 class="dest-card__title">${escapeHtml(d.region)}</h2>
              <p class="dest-card__meta">${escapeHtml(d.tagline)}</p>
              <div style="font-size:12.5px;color:var(--text-secondary);margin-top:4px;">
                <strong>Signature dishes:</strong> ${escapeHtml(d.specialties.join(" · "))}
              </div>
              <div style="font-size:12.5px;color:var(--text-muted);">
                Indicative daily budget: <strong>${escapeHtml(d.indicativeBudget)}</strong>
              </div>
              <div style="margin-top:auto;padding-top:12px;">
                <button type="button" class="btn btn-primary btn-sm" data-explore-region="${escapeHtml(d.region)}" style="width:100%;">
                  Discover ${escapeHtml(d.region)} on Map
                </button>
              </div>
            </div>
          </article>`
        ).join("")}
      </div>
    `;
  }

  function renderExplore() {
    if (state.uiState === "loading") return renderLoadingSkeleton("Loading Explore Map & Workspace...");

    const { results, excludedForAllergens } = getFilteredPlaces();
    const dayActivities = state.itinerary[state.activeDay] || [];
    const savedPlaces = PLACES.filter((p) => state.savedIds.has(p.id));

    let mapPinsData = results;
    if (state.exploreTab === "itinerary") {
      mapPinsData = dayActivities
        .map((act, idx) => {
          const p = PLACES.find((pl) => pl.id === act.placeId);
          return p ? { ...p, pinLabel: `${idx + 1}. ${act.title.split(" ")[0]}` } : null;
        })
        .filter(Boolean);
    } else if (state.exploreTab === "saved") {
      mapPinsData = savedPlaces;
    }

    return `
      <div class="page-header">
        <div>
          <span class="badge badge-brand">A2 / A3 / A9 / A14 · Explore Workspace</span>
          <h1 class="section-heading" style="margin-top:6px;">Discover &amp; Plan — Central Vietnam</h1>
          <p class="section-sub">Discovery never modifies your itinerary automatically. You explicitly add, reorder, or remove every activity.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="badge ${state.role === "Viewer" ? "badge-warning" : "badge-success"}">
            Active Role: ${escapeHtml(state.role)} ${state.role === "Viewer" ? "(Read-Only)" : "(Can Edit Itinerary)"}
          </span>
        </div>
      </div>

      <div class="workspace">
        <div>
          <div class="workspace-tabs" role="tablist">
            <button type="button" class="tab-btn ${state.exploreTab === "recommended" ? "is-active" : ""}" data-explore-tab="recommended">
              Recommended (${results.length})
            </button>
            <button type="button" class="tab-btn ${state.exploreTab === "itinerary" ? "is-active" : ""}" data-explore-tab="itinerary">
              Itinerary · Day ${state.activeDay} (${dayActivities.length})
            </button>
            <button type="button" class="tab-btn ${state.exploreTab === "saved" ? "is-active" : ""}" data-explore-tab="saved">
              Saved (${savedPlaces.length})
            </button>
          </div>

          ${
            state.exploreTab === "recommended"
              ? renderExploreRecommended(results, excludedForAllergens)
              : state.exploreTab === "itinerary"
              ? renderExploreItinerary(dayActivities)
              : renderExploreSaved(savedPlaces)
          }
        </div>

        <!-- Right Map Panel -->
        <aside class="card map-panel" aria-label="Interactive Vietnam Coastal Map">
          <div class="map-canvas">
            <svg class="map-svg" viewBox="0 0 500 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
              <!-- Stylized Coastal Landmass (Da Nang -> Hoi An) -->
              <rect width="500" height="520" fill="#d7ece8" />
              <path d="M0,0 L300,0 C285,80 355,140 330,220 C310,290 365,360 390,450 L360,520 L0,520 Z" fill="#edf5ef" />
              <path d="M270,130 C325,110 380,145 355,190 C320,210 275,180 270,130 Z" fill="#cde5d6" />
              <path d="M180,250 C250,245 305,295 290,355 C230,365 165,320 180,250 Z" fill="#cde5d6" />
              <!-- Coastal Road -->
              <path d="M195,20 C225,110 265,175 295,260 C315,320 335,385 350,470" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />
              <path d="M110,105 C180,125 235,155 295,180" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" />
              ${
                state.exploreTab === "itinerary" && mapPinsData.length >= 2
                  ? `<polyline
                      points="${mapPinsData.map((p) => `${p.mapPos.x * 5},${p.mapPos.y * 5.2}`).join(" ")}"
                      fill="none"
                      stroke="#053b30"
                      stroke-width="3"
                      stroke-dasharray="7 5"
                    />`
                  : ""
              }
              <text x="385" y="90" fill="#467268" font-size="13" font-weight="700">East Sea</text>
              <text x="115" y="160" fill="#355d53" font-size="13" font-weight="700">Da Nang</text>
              <text x="235" y="425" fill="#355d53" font-size="13" font-weight="700">Hoi An</text>
            </svg>

            ${mapPinsData
              .map(
                (p, idx) => `
              <button
                type="button"
                class="map-pin ${state.highlightedPlaceId === p.id ? "is-active" : ""}"
                style="left:${p.mapPos.x}%;top:${p.mapPos.y}%;"
                data-pin-place="${p.id}"
                title="${escapeHtml(p.name)}"
              >
                ${escapeHtml(p.pinLabel || `${idx + 1}. ${p.name.split(" ")[0]}`)}
              </button>`
              )
              .join("")}
          </div>

          <div class="map-legend">
            <span>
              ${
                state.exploreTab === "itinerary"
                  ? `Showing Day ${state.activeDay} route (${mapPinsData.length} user-selected stops)`
                  : `Click any pin to highlight or inspect place details`
              }
            </span>
            <button type="button" class="btn btn-secondary btn-sm" data-open-place="${escapeHtml(state.highlightedPlaceId)}">
              Inspect Highlighted Place →
            </button>
          </div>
        </aside>
      </div>
    `;
  }

  function renderExploreRecommended(results, excludedForAllergens) {
    const f = state.filters;
    const isError = state.uiState === "error";
    const isEmpty = state.uiState === "empty" || results.length === 0;

    return `
      <div class="filter-box">
        ${
          isError
            ? `<div class="alert alert-error" style="margin-bottom:12px;">
                 <div>
                   <strong>LLM Query Interpreter Unavailable (Fallback Active).</strong>
                   <div>Natural-language parsing is offline, so deterministic manual filters remain fully active below (BR34).</div>
                 </div>
               </div>`
            : ""
        }

        <form id="explore-nl-form" style="display:flex;gap:8px;flex-wrap:wrap;">
          <input
            type="text"
            class="input"
            id="explore-nl-input"
            style="flex:1 1 260px;"
            value="${escapeHtml(state.nlQuery)}"
            placeholder="Describe region, specialty, budget, and allergy exclusions..."
            ${isError ? "disabled" : ""}
          />
          <button type="submit" class="btn btn-primary btn-sm" ${isError ? "disabled" : ""}>Interpret Query</button>
          <button type="button" class="btn btn-outline btn-sm" data-action="reset-filters">Reset Filters</button>
        </form>

        <!-- Manual Structured Filters (Always usable without LLM) -->
        <div class="filter-row">
          <select class="select" id="filter-region" aria-label="Region">
            ${["All", "Da Nang", "Hoi An", "Ha Long Bay"]
              .map((r) => `<option value="${r}" ${f.region === r ? "selected" : ""}>Region: ${r}</option>`)
              .join("")}
          </select>

          <select class="select" id="filter-kind" aria-label="Record Kind">
            ${[
              ["All", "All Types"],
              ["destination", "Destination"],
              ["food", "Regional Food"],
              ["restaurant", "Restaurant"],
              ["hotel", "Hotel"],
            ]
              .map(([val, lbl]) => `<option value="${val}" ${f.kind === val ? "selected" : ""}>${lbl}</option>`)
              .join("")}
          </select>

          <select class="select" id="filter-budget" aria-label="Max Indicative Budget">
            ${[
              [3000000, "Any Budget (VND)"],
              [100000, "Under 100,000 ₫"],
              [500000, "Under 500,000 ₫"],
              [2000000, "Under 2,000,000 ₫"],
            ]
              .map(([val, lbl]) => `<option value="${val}" ${Number(f.maxBudgetVnd) === val ? "selected" : ""}>${lbl}</option>`)
              .join("")}
          </select>

          <select class="select" id="filter-add-allergy" aria-label="Add Hard Allergy Exclusion">
            <option value="">+ Add Allergy Exclusion...</option>
            <option value="Peanuts">Exclude: Peanuts</option>
            <option value="Shellfish">Exclude: Shellfish</option>
            <option value="Gluten">Exclude: Gluten</option>
            <option value="Soy">Exclude: Soy</option>
          </select>
        </div>

        <!-- Visible, Editable Interpreted Filter Chips (FR28) -->
        <div class="chips-wrap" aria-label="Active Editable Filters">
          ${f.region !== "All" ? `<span class="chip">Region: ${escapeHtml(f.region)} <button type="button" data-clear-filter="region" aria-label="Remove region filter">×</button></span>` : ""}
          ${f.kind !== "All" ? `<span class="chip">Type: ${escapeHtml(f.kind)} <button type="button" data-clear-filter="kind" aria-label="Remove type filter">×</button></span>` : ""}
          ${f.maxBudgetVnd < 3000000 ? `<span class="chip">Max: ${formatVnd(f.maxBudgetVnd)} <button type="button" data-clear-filter="budget" aria-label="Remove budget filter">×</button></span>` : ""}
          ${f.dietary ? `<span class="chip">Dietary Preference: ${escapeHtml(f.dietary)} <button type="button" data-clear-filter="dietary" aria-label="Remove dietary preference">×</button></span>` : ""}
          ${f.allergyExclusions
            .map(
              (a) =>
                `<span class="chip chip--allergy">Hard Exclusion: No ${escapeHtml(a)} <button type="button" data-remove-allergy="${escapeHtml(a)}" aria-label="Remove ${escapeHtml(a)} exclusion">×</button></span>`
            )
            .join("")}
        </div>
      </div>

      <!-- Allergy Honesty & Deterministic Exclusion Banner (BR33 / BR34) -->
      <div class="alert alert-warning" style="margin-bottom:14px;">
        <div>
          <strong>Allergy &amp; Ingredient Uncertainty Notice (BR33):</strong>
          Known allergen conflicts are excluded deterministically${
            excludedForAllergens.length
              ? ` (${excludedForAllergens.length} record hidden: ${excludedForAllergens
                  .map((e) => `${e.place.name} — contains ${e.allergen}`)
                  .join("; ")})`
              : ""
          }. Missing ingredient or cross-contact details are labeled <strong>Unknown</strong> — never "verified safe". Always confirm preparation with the establishment.
        </div>
      </div>

      ${
        isEmpty
          ? renderEmptyPanel(
              "No Source-Backed Matches Under Current Exclusions",
              "ViVu never silently relaxes your allergy exclusions. Adjust budget/region filters or inspect another destination.",
              "Reset Non-Allergy Filters",
              "reset-non-allergy-filters"
            )
          : `
        <div class="place-list">
          ${results
            .map((p) => {
              const isSaved = state.savedIds.has(p.id);
              return `
              <article class="card place-card ${state.highlightedPlaceId === p.id ? "is-highlighted" : ""}" data-card-place="${p.id}">
                <img class="place-card__thumb" src="${p.image}" alt="${escapeHtml(p.name)}" />
                <div>
                  <div class="place-card__top">
                    <div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
                        <span class="badge badge-brand">${escapeHtml(p.kind.toUpperCase())}</span>
                        <span class="badge badge-neutral">${escapeHtml(p.region)}</span>
                        ${
                          p.rating !== null
                            ? `<span class="badge badge-success">★ ${p.rating.toFixed(1)} (${p.reviewCount} reviews)</span>`
                            : `<span class="badge badge-neutral">Unrated (0 reviews)</span>`
                        }
                      </div>
                      <h3 class="place-card__title">${escapeHtml(p.name)}</h3>
                    </div>
                    <strong style="font-size:13.5px;color:var(--brand-primary);white-space:nowrap;">${escapeHtml(p.priceLabel)}</strong>
                  </div>

                  <div class="place-card__sub">${escapeHtml(p.area)} · Source: ${escapeHtml(p.source)} · Updated ${escapeHtml(p.updatedAt)}</div>
                  <p style="margin:0 0 8px;font-size:13.5px;color:var(--text-secondary);">${escapeHtml(p.description)}</p>

                  <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    <span class="badge badge-warning">Cross-contact: ${escapeHtml(p.crossContactState)}</span>
                    ${
                      !p.websiteUrl && !p.phone
                        ? `<span class="badge badge-neutral">External contact unavailable</span>`
                        : `<span class="badge badge-info">Direct external contact</span>`
                    }
                  </div>

                  <div class="place-card__actions">
                    <button type="button" class="btn btn-primary btn-sm" data-open-place="${p.id}">View Details &amp; Reviews</button>
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm"
                      data-add-to-day="${p.id}"
                      ${canEditItinerary() ? "" : "disabled title='Viewer role is read-only'"}
                    >
                      + Add to Day ${state.activeDay}
                    </button>
                    <button type="button" class="btn btn-outline btn-sm" data-toggle-save="${p.id}">
                      ${isSaved ? "♥ Saved" : "♡ Save"}
                    </button>
                  </div>
                </div>
              </article>`;
            })
            .join("")}
        </div>`
      }
    `;
  }

  function renderExploreItinerary(activities) {
    const { overlappingIds, pairs } = detectOverlaps(activities);
    const editable = canEditItinerary();
    const isEmpty = state.uiState === "empty" || activities.length === 0;
    const isError = state.uiState === "error";

    return `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <div class="day-pills" style="margin-bottom:0;">
          ${[1, 2, 3]
            .map(
              (d) => `
            <button type="button" class="tab-btn ${state.activeDay === d ? "is-active" : ""}" data-day="${d}">
              Day ${d}
            </button>`
            )
            .join("")}
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="badge badge-neutral">Trip Version: v${state.tripVersion}</span>
          <label style="font-size:12.5px;display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
            <input type="checkbox" id="toggle-stale-version" ${state.simulateStaleVersion ? "checked" : ""} />
            Simulate stale version (v${state.tripVersion - 1})
          </label>
        </div>
      </div>

      ${
        !editable
          ? `<div class="alert alert-info" style="margin-bottom:12px;">
               <div><strong>Viewer Read-Only Boundary (BR19–20):</strong> You can inspect the schedule and map, but cannot add, reorder, or remove activities. Switch Trip Role to Owner or Editor above to edit.</div>
             </div>`
          : ""
      }

      ${
        state.simulateStaleVersion
          ? `<div class="alert alert-error" style="margin-bottom:12px;">
               <div>
                 <strong>Stale Itinerary Version Detected (Viewing v${state.tripVersion - 1}, Latest is v${state.tripVersion}).</strong>
                 <div>Another collaborator saved edits. Applying an order preview is blocked until you reload to prevent silent data loss (BR08 / BR32).</div>
               </div>
               <button type="button" class="btn btn-primary btn-sm" data-action="reload-latest-version">Reload Latest (v${state.tripVersion})</button>
             </div>`
          : ""
      }

      ${
        pairs.length > 0 && !isEmpty
          ? `<div class="alert alert-warning" style="margin-bottom:12px;">
               <div>
                 <strong>Time Overlap Detected (US006 · BR07):</strong>
                 ${pairs
                   .map(
                     ([a, b]) =>
                       `<div><em>${escapeHtml(a.title)}</em> (${formatMinutes(a.startMin)}–${formatMinutes(a.endMin)}) overlaps <em>${escapeHtml(b.title)}</em> (${formatMinutes(b.startMin)}–${formatMinutes(b.endMin)}).</div>`
                   )
                   .join("")}
                 ${
                   state.allowOverlapConfirmed
                     ? `<div style="margin-top:4px;font-weight:700;">Overlap acknowledged by traveler — preserved without silent removal.</div>`
                     : ""
                 }
               </div>
               <div style="display:flex;gap:6px;flex-wrap:wrap;">
                 <button type="button" class="btn btn-outline btn-sm" data-action="fix-overlap" ${editable ? "" : "disabled"}>Auto-Shift +45m</button>
                 <button type="button" class="btn btn-secondary btn-sm" data-action="confirm-overlap" ${editable ? "" : "disabled"}>Keep Overlap</button>
               </div>
             </div>`
          : ""
      }

      ${
        isEmpty
          ? renderEmptyPanel(
              `No Activities Chosen for Day ${state.activeDay}`,
              "ViVu never auto-populates an itinerary without your selection. Pick places from Recommended or Saved to start Day " + state.activeDay + ".",
              "Browse Recommended Places",
              "go-recommended"
            )
          : `
        <div>
          ${activities
            .map((act, idx) => {
              const hasOverlap = overlappingIds.has(act.id);
              const checked = state.selectedActivityIds.has(act.id);
              return `
              <div class="card activity-item ${hasOverlap ? "has-overlap" : ""}">
                <input
                  type="checkbox"
                  data-select-activity="${act.id}"
                  ${checked ? "checked" : ""}
                  aria-label="Select ${escapeHtml(act.title)} for ordering preview"
                  style="margin-top:6px;"
                />
                <div class="activity-time">
                  ${formatMinutes(act.startMin)}–${formatMinutes(act.endMin)}
                </div>
                <div style="flex:1;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <strong>${idx + 1}. ${escapeHtml(act.title)}</strong>
                    ${hasOverlap ? `<span class="badge badge-warning">Overlap</span>` : ""}
                  </div>
                  <div style="font-size:12.5px;color:var(--text-muted);margin:2px 0 8px;">${escapeHtml(act.area)}</div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                    <button type="button" class="btn btn-outline btn-sm" data-move-act="${act.id}" data-dir="-1" ${!editable || idx === 0 ? "disabled" : ""}>↑ Up</button>
                    <button type="button" class="btn btn-outline btn-sm" data-move-act="${act.id}" data-dir="1" ${!editable || idx === activities.length - 1 ? "disabled" : ""}>↓ Down</button>
                    <button type="button" class="btn btn-outline btn-sm" data-shift-act="${act.id}" data-delta="30" ${editable ? "" : "disabled"}>+30m</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-open-place="${act.placeId}">Details</button>
                    <button type="button" class="btn btn-ghost btn-sm" style="color:var(--status-error);" data-remove-act="${act.id}" ${editable ? "" : "disabled"}>Remove</button>
                  </div>
                </div>
              </div>`;
            })
            .join("")}
        </div>

        <!-- Collapsed/Expandable Trip Ordering Assistant (US007 · BR31–BR32) -->
        <section class="assistant-drawer" aria-label="Exact-Selection Ordering Preview">
          <div class="assistant-drawer__head">
            <div>
              <strong>Trip Ordering Assistant (US007)</strong>
              <div style="font-size:12px;color:var(--text-secondary);">
                Read-only ordering preview strictly over your exact checked activities — never adds, removes, or generates a trip.
              </div>
            </div>
            <button type="button" class="btn btn-outline btn-sm" data-action="toggle-assistant">
              ${state.assistantExpanded ? "Collapse" : "Expand"}
            </button>
          </div>

          ${
            state.assistantExpanded
              ? `
            <div class="assistant-drawer__body">
              ${
                isError
                  ? `<div class="alert alert-error" style="margin-bottom:12px;">
                       <div>
                         <strong>Ordering Preview Service Unavailable.</strong>
                         <div>Manual reordering (↑ / ↓) and time adjustments above remain completely functional (BR32).</div>
                       </div>
                     </div>`
                  : ""
              }

              <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
                <span style="font-size:13px;color:var(--text-secondary);">
                  Selected for preview: <strong>${activities.filter((a) => state.selectedActivityIds.has(a.id)).length}</strong> of ${activities.length} Day ${state.activeDay} activities
                </span>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-action="preview-order"
                  ${isError || activities.filter((a) => state.selectedActivityIds.has(a.id)).length < 2 ? "disabled" : ""}
                >
                  Preview Suggested Order
                </button>
              </div>

              ${
                state.orderPreview
                  ? renderOrderPreviewCompare(activities)
                  : `<p style="margin:10px 0 0;font-size:12.5px;color:var(--text-muted);">
                       Step 1: Check at least 2 activities above. Step 2: Click <strong>Preview Suggested Order</strong> to inspect a geographic route preview before explicitly applying or dismissing.
                     </p>`
              }
            </div>`
              : ""
          }
        </section>`
      }
    `;
  }

  function renderOrderPreviewCompare(activities) {
    const currentSelected = activities.filter((a) => state.selectedActivityIds.has(a.id));
    const proposed = state.orderPreview
      .map((id) => activities.find((a) => a.id === id))
      .filter(Boolean);

    return `
      <div class="order-compare">
        <div class="order-col">
          <strong>Current Selected Order (${currentSelected.length} exact IDs)</strong>
          <ol>
            ${currentSelected.map((a) => `<li>${escapeHtml(a.title)} <span style="color:var(--text-muted);">(${escapeHtml(a.area.split("·")[0].trim())})</span></li>`).join("")}
          </ol>
        </div>
        <div class="order-col" style="border-color:var(--brand-secondary);background:#f3fbf7;">
          <strong>Proposed Coastal Corridor Order (Read-Only Preview)</strong>
          <ol>
            ${proposed.map((a) => `<li>${escapeHtml(a.title)} <span style="color:var(--brand-secondary);">(${escapeHtml(a.area.split("·")[0].trim())})</span></li>`).join("")}
          </ol>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button
          type="button"
          class="btn btn-primary btn-sm"
          data-action="apply-order"
          ${!canEditItinerary() ? "disabled title='Viewer cannot modify itinerary'" : ""}
        >
          Apply Order (v${state.tripVersion})
        </button>
        <button type="button" class="btn btn-outline btn-sm" data-action="dismiss-order">Keep Editing / Dismiss</button>
        <span style="font-size:12px;color:var(--text-muted);">Exact-selection invariant verified: 0 activities added or removed.</span>
      </div>
    `;
  }

  function renderExploreSaved(savedPlaces) {
    if (state.uiState === "empty" || savedPlaces.length === 0) {
      return renderEmptyPanel(
        "No Saved Places Yet",
        "Bookmark restaurants, regional foods, or hotels from Recommended to compare them before adding to a day.",
        "Explore Recommended",
        "go-recommended"
      );
    }
    return `
      <div class="place-list">
        ${savedPlaces
          .map(
            (p) => `
          <article class="card place-card">
            <img class="place-card__thumb" src="${p.image}" alt="${escapeHtml(p.name)}" />
            <div>
              <div class="place-card__top">
                <h3 class="place-card__title">${escapeHtml(p.name)}</h3>
                <strong style="font-size:13px;color:var(--brand-primary);">${escapeHtml(p.priceLabel)}</strong>
              </div>
              <div class="place-card__sub">${escapeHtml(p.region)} · ${escapeHtml(p.area)}</div>
              <div class="place-card__actions">
                <button type="button" class="btn btn-primary btn-sm" data-open-place="${p.id}">View Details</button>
                <button type="button" class="btn btn-secondary btn-sm" data-add-to-day="${p.id}" ${canEditItinerary() ? "" : "disabled"}>
                  + Add to Day ${state.activeDay}
                </button>
                <button type="button" class="btn btn-ghost btn-sm" data-toggle-save="${p.id}">Remove Saved</button>
              </div>
            </div>
          </article>`
          )
          .join("")}
      </div>
    `;
  }

  function renderPlaceDetail() {
    if (state.uiState === "loading") return renderLoadingSkeleton("Loading Establishment Details & Review Evidence...");

    const place = PLACES.find((p) => p.id === state.selectedPlaceId) || PLACES[0];
    const isEmpty = state.uiState === "empty" || place.reviews.length === 0;
    const isError = state.uiState === "error";

    return `
      <div class="page-header">
        <div>
          <span class="badge badge-brand">A7 &amp; A11 · Establishment Detail, External Contact &amp; Review Summary</span>
          <h1 class="section-heading" style="margin-top:6px;">${escapeHtml(place.name)}</h1>
          <p class="section-sub">${escapeHtml(place.region)} · ${escapeHtml(place.area)} · Source: ${escapeHtml(place.source)} (Updated ${escapeHtml(place.updatedAt)})</p>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <label for="place-switcher" style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">Demo Record:</label>
          <select class="select" id="place-switcher">
            ${PLACES.map(
              (p) =>
                `<option value="${p.id}" ${p.id === place.id ? "selected" : ""}>${escapeHtml(p.name)}${
                  !p.websiteUrl && !p.phone ? " (Missing Contacts / Unrated)" : ""
                }</option>`
            ).join("")}
          </select>
        </div>
      </div>

      <div class="detail-layout">
        <!-- Main Column -->
        <div>
          <div class="detail-hero">
            <img src="${place.image}" alt="${escapeHtml(place.name)}" />
          </div>

          <div class="card card-pad">
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
              <span class="badge badge-brand">${escapeHtml(place.kind.toUpperCase())}</span>
              <span class="badge badge-neutral">${escapeHtml(place.priceLabel)}</span>
              ${
                !isEmpty && place.rating !== null
                  ? `<span class="badge badge-success">★ ${place.rating.toFixed(1)} · ${place.reviewCount} eligible public reviews</span>`
                  : `<span class="badge badge-neutral">Unrated · No eligible public reviews</span>`
              }
            </div>
            <p style="margin:0 0 14px;font-size:14.5px;color:var(--text-secondary);">${escapeHtml(place.description)}</p>

            <!-- Allergy & Provenance Box (BR33) -->
            <div class="alert alert-warning">
              <div>
                <strong>Allergen &amp; Ingredient Provenance (BR33):</strong>
                <div>Known listed allergens: <strong>${place.knownAllergens.length ? escapeHtml(place.knownAllergens.join(", ")) : "None listed (not verified allergen-free)"}</strong></div>
                <div>Ingredient record: ${escapeHtml(place.ingredientState)}</div>
                <div>Cross-contact status: <strong>${escapeHtml(place.crossContactState)}</strong></div>
              </div>
            </div>
          </div>

          <!-- AI Review Summary (FR30 / US021 / BR36–BR38) -->
          <section class="summary-box" aria-label="AI Review Summary">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
              <div>
                <span class="badge badge-brand">US021 · Source-Validated Review Summary</span>
                <h2 style="margin:6px 0 0;font-family:var(--font-display);font-size:22px;color:var(--brand-primary);">
                  Traveler Review Summary &amp; Notable Reports
                </h2>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-action="open-review-modal">
                Write Optional Review
              </button>
            </div>

            ${
              isEmpty
                ? `<div class="alert alert-info">
                     <div>
                       <strong>Unrated — No Eligible Public Reviews Yet (BR26 / BR38).</strong>
                       <div>Review participation is optional. Be the first traveler to share a rating and note without needing a receipt or booking.</div>
                     </div>
                   </div>`
                : isError
                ? `<div class="alert alert-error">
                     <div>
                       <strong>Review Summary Temporarily Unavailable (BR38).</strong>
                       <div>The summary could not be validated against source excerpts right now. All ${place.reviews.length} original public reviews remain directly readable below.</div>
                     </div>
                   </div>`
                : place.summary
                ? `
                  <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:10px;">
                    Coverage: Analyzed <strong>${place.summary.analyzedCount} of ${place.summary.totalEligibleCount}</strong> distinct eligible public reviews (100%) · Updated ${escapeHtml(place.summary.updatedAt)} · Private attachments excluded from summary.
                  </div>
                  <p style="margin:0 0 12px;font-size:14px;">${escapeHtml(place.summary.overview)}</p>

                  <div class="pros-cons">
                    <div class="card card-pad" style="padding:14px;">
                      <strong style="color:var(--status-success);">Common Pros</strong>
                      <ul>${place.summary.pros.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
                    </div>
                    <div class="card card-pad" style="padding:14px;">
                      <strong style="color:var(--status-error);">Common Cons</strong>
                      <ul>${place.summary.cons.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
                    </div>
                  </div>

                  ${
                    place.summary.notableDetails.length
                      ? `
                    <div style="margin-top:14px;">
                      <strong style="font-size:14px;color:var(--brand-primary);">Notable Details — Preserved in Both Directions (BR36–BR37)</strong>
                      <div class="notable-list">
                        ${place.summary.notableDetails
                          .map(
                            (n) => `
                          <div class="notable-item notable-item--${n.direction}">
                            <div style="font-weight:700;margin-bottom:3px;">${escapeHtml(n.category)}</div>
                            <div>${escapeHtml(n.text)}</div>
                            <div style="font-size:12px;color:var(--text-secondary);margin-top:5px;">
                              <strong>Source:</strong> ${escapeHtml(n.attribution)} · <em>${escapeHtml(n.disclaimer)}</em>
                            </div>
                          </div>`
                          )
                          .join("")}
                      </div>
                    </div>`
                      : ""
                  }`
                : ""
            }
          </section>

          <!-- Original Public Reviews List (Always preserved on summary failure!) -->
          <section class="card" style="margin-top:18px;">
            <div class="card-pad" style="border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
              <div>
                <h3 style="margin:0;font-size:17px;color:var(--brand-primary);">Original Public Reviews (${isEmpty ? 0 : place.reviews.length})</h3>
                <span style="font-size:12.5px;color:var(--text-muted);">No Verified-Purchase badge is implied; private evidence attachments are never exposed publicly (BR39–BR40).</span>
              </div>
              <button type="button" class="btn btn-outline btn-sm" data-action="open-review-modal">+ Add Review (Optional)</button>
            </div>

            ${
              isEmpty
                ? `<div class="card-pad" style="color:var(--text-secondary);font-size:13.5px;">No eligible public reviews yet. Reviewing is optional and never blocks planning.</div>`
                : place.reviews
                    .map(
                      (r) => `
                  <article class="review-card">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                      <strong>${escapeHtml(r.author)}</strong>
                      <span class="badge badge-neutral">★ ${r.rating}.0 · ${escapeHtml(r.date)}</span>
                    </div>
                    <p style="margin:0;font-size:13.5px;color:var(--text-secondary);">${escapeHtml(r.text)}</p>
                  </article>`
                    )
                    .join("")
            }
          </section>
        </div>

        <!-- Right Sidebar: External Contact Only (US020 / BR35) -->
        <aside class="card card-pad" style="position:sticky;top:114px;">
          <span class="badge badge-info">US020 · Direct External Contact</span>
          <h3 style="margin:8px 0 6px;font-family:var(--font-display);font-size:21px;color:var(--brand-primary);">
            Contact Establishment Directly
          </h3>
          <p style="margin:0 0 16px;font-size:13px;color:var(--text-secondary);">
            ViVu connects you to validated official contacts. Opening a website or calling happens outside ViVu and does <strong>not</strong> create a reservation, checkout, or expense.
          </p>

          <div style="display:flex;flex-direction:column;gap:10px;">
            ${
              place.websiteUrl
                ? `<button type="button" class="btn btn-primary" data-external-contact="website" data-place-id="${place.id}">
                     Visit Official Website ↗
                   </button>`
                : `<div class="alert alert-info" style="padding:10px 12px;font-size:12.5px;">
                     <span><strong>Website unavailable:</strong> No validated http(s) URL is on file. ViVu does not fabricate venue links.</span>
                   </div>`
            }

            ${
              place.phone
                ? `<button type="button" class="btn btn-secondary" data-external-contact="phone" data-place-id="${place.id}">
                     Call ${escapeHtml(place.phone)}
                   </button>`
                : `<div class="alert alert-info" style="padding:10px 12px;font-size:12.5px;">
                     <span><strong>Phone unavailable:</strong> No validated telephone number is on file.</span>
                   </div>`
            }
          </div>

          <hr style="border:none;border-top:1px solid var(--border-subtle);margin:18px 0;" />

          <div style="display:flex;flex-direction:column;gap:8px;">
            <button
              type="button"
              class="btn btn-outline"
              data-add-to-day="${place.id}"
              ${canEditItinerary() ? "" : "disabled title='Viewer role is read-only'"}
            >
              + Add to Day ${state.activeDay} Itinerary
            </button>
            <button type="button" class="btn btn-ghost" data-nav="explore">← Back to Explore Map</button>
          </div>
        </aside>
      </div>
    `;
  }

  function renderTrips() {
    if (state.uiState === "loading") return renderLoadingSkeleton("Loading Your Trips...");
    if (state.uiState === "empty" || state.trips.length === 0) {
      return renderEmptyPanel(
        "You Have No Trips Yet",
        "Create a private trip or import a starter plan to organize user-chosen activities and shared VND expenses.",
        "+ Create Trip / Import Plan",
        "open-create-trip"
      );
    }

    const errorBanner =
      state.uiState === "error"
        ? `<div class="alert alert-error" style="margin-bottom:18px;">
             <div><strong>Unable to sync trip list with server.</strong> Showing cached trips; destructive actions are paused until connection recovers.</div>
             <button type="button" class="btn btn-outline btn-sm" data-action="reset-ui-state">Retry</button>
           </div>`
        : "";

    return `
      ${errorBanner}
      <div class="page-header">
        <div>
          <span class="badge badge-brand">A8 &amp; A13 · Trip Management (US003)</span>
          <h1 class="section-heading" style="margin-top:6px;">My Trips</h1>
          <p class="section-sub">Each trip has one active Owner. Deleting a trip requires explicit Owner confirmation (BR05 / BR30).</p>
        </div>
        <button type="button" class="btn btn-primary" data-action="open-create-trip">+ Create Trip / Import Plan</button>
      </div>

      <div class="grid-2">
        ${state.trips
          .map(
            (t) => `
          <article class="card dest-card">
            <div class="dest-card__media">
              <img src="${t.cover}" alt="${escapeHtml(t.title)}" />
              <span class="dest-card__tag">${escapeHtml(state.role)} · v${t.version}</span>
            </div>
            <div class="dest-card__body">
              <h2 class="dest-card__title">${escapeHtml(t.title)}</h2>
              <div class="dest-card__meta">${escapeHtml(t.dates)} · ${t.members} members · Budget ${formatVnd(t.budgetVnd)}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
                <button type="button" class="btn btn-primary btn-sm" data-action="open-itinerary">Open Itinerary</button>
                <button type="button" class="btn btn-secondary btn-sm" data-nav="group">Group &amp; Expenses</button>
                <button
                  type="button"
                  class="btn btn-outline btn-sm"
                  style="color:var(--status-error);"
                  data-delete-trip="${t.id}"
                  ${isOwner() && state.uiState !== "error" ? "" : "disabled title='Only the Trip Owner can delete a trip'"}
                >
                  Delete Trip
                </button>
              </div>
            </div>
          </article>`
          )
          .join("")}
      </div>
    `;
  }

  function renderGroup() {
    if (state.uiState === "loading") return renderLoadingSkeleton("Loading Group Collaboration & VND Reconciliation...");

    const totalBudget = 6000000;
    const totalSpent = state.expenses.reduce((sum, e) => sum + e.amountVnd, 0);
    const pct = Math.min(100, Math.round((totalSpent / totalBudget) * 100));
    const { rows: balanceRows, netSum } = computeReconciledBalances();
    const ownerCanWrite = isOwner();
    const isEmpty = state.uiState === "empty";
    const isError = state.uiState === "error";

    return `
      <div class="page-header">
        <div>
          <span class="badge badge-brand">A4 · Collaboration &amp; Shared VND Expenses (US013–US016)</span>
          <h1 class="section-heading" style="margin-top:6px;">Da Nang &amp; Hoi An Escape — Group &amp; Budget</h1>
          <p class="section-sub">Owner enters shared expenses manually (no contact-triggered charges). Equal integer-VND shares reconcile to exact zero.</p>
        </div>
        <span class="badge ${ownerCanWrite ? "badge-success" : "badge-warning"}">
          Current Role: ${escapeHtml(state.role)} ${ownerCanWrite ? "(Owner Financial & Invite Writes Enabled)" : "(Financial & Invite Writes Locked)"}
        </span>
      </div>

      ${
        !ownerCanWrite
          ? `<div class="alert alert-warning" style="margin-bottom:18px;">
               <div>
                 <strong>Role Permission Boundary (BR19–BR24):</strong>
                 Only the Trip <strong>Owner</strong> can invite collaborators or add/edit shared expenses.
                 ${state.role === "Editor" ? "As an Editor, you may still edit the Itinerary on Explore Map." : "As a Viewer, all write actions are read-only."}
               </div>
             </div>`
          : ""
      }

      ${
        isError
          ? `<div class="alert alert-error" style="margin-bottom:18px;">
               <div><strong>Expense reconciliation check failed to save.</strong> Please verify integer VND input and retry; existing balances remain untouched.</div>
               <button type="button" class="btn btn-outline btn-sm" data-action="reset-ui-state">Retry</button>
             </div>`
          : ""
      }

      <section class="stats-row">
        <div class="card stat-card">
          <div class="stat-card__label">Trip Budget (VND)</div>
          <div class="stat-card__value">${formatVnd(totalBudget)}</div>
          <div class="progress-track"><div class="progress-fill" style="width:${isEmpty ? 0 : pct}%;"></div></div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:6px;">${isEmpty ? "0%" : pct + "%"} allocated</div>
        </div>
        <div class="card stat-card">
          <div class="stat-card__label">Total Shared Expenses</div>
          <div class="stat-card__value">${isEmpty ? formatVnd(0) : formatVnd(totalSpent)}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:8px;">${isEmpty ? 0 : state.expenses.length} owner-entered items</div>
        </div>
        <div class="card stat-card">
          <div class="stat-card__label">Balance Reconciliation</div>
          <div class="stat-card__value" style="color:var(--status-success);">${formatVnd(isEmpty ? 0 : netSum)}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:8px;">BR24 invariant: member net balances sum to 0 ₫</div>
        </div>
      </section>

      <div class="grid-2" style="align-items:start;">
        <!-- Members & Single-Use Invites -->
        <section class="card card-pad">
          <h2 style="margin:0 0 10px;font-size:18px;color:var(--brand-primary);">Members &amp; Invitations (US013–US014)</h2>
          <table class="data-table">
            <thead>
              <tr>
                <th>Traveler</th>
                <th>Role</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${state.members
                .map(
                  (m) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(m.name)}</strong>
                    <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(m.email)}</div>
                  </td>
                  <td><span class="badge badge-brand">${escapeHtml(m.role)}</span></td>
                  <td>
                    <span class="badge ${m.status === "Joined" ? "badge-success" : "badge-warning"}">
                      ${escapeHtml(m.status)}
                    </span>
                  </td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>

          <form id="invite-form" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border-subtle);">
            <strong style="display:block;font-size:13.5px;margin-bottom:8px;">Send Email-Bound Single-Use Invite (Owner Only)</strong>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input type="email" class="input" id="invite-email" placeholder="traveler@example.com" style="flex:1 1 180px;" ${ownerCanWrite ? "" : "disabled"} required />
              <select class="select" id="invite-role" ${ownerCanWrite ? "" : "disabled"}>
                <option value="Editor">Editor</option>
                <option value="Viewer">Viewer</option>
              </select>
              <button type="submit" class="btn btn-primary btn-sm" ${ownerCanWrite ? "" : "disabled"}>Send Invite</button>
            </div>
          </form>
        </section>

        <!-- Reconciled Member Balances -->
        <section class="card card-pad">
          <h2 style="margin:0 0 10px;font-size:18px;color:var(--brand-primary);">Reconciled Member Balances (VND)</h2>
          ${
            isEmpty
              ? `<p style="font-size:13.5px;color:var(--text-secondary);">No shared expenses recorded yet. All member balances are 0 ₫.</p>`
              : `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Paid</th>
                  <th>Equal Share</th>
                  <th>Net Balance</th>
                </tr>
              </thead>
              <tbody>
                ${balanceRows
                  .map(
                    (r) => `
                  <tr>
                    <td><strong>${escapeHtml(r.member.name)}</strong></td>
                    <td>${formatVnd(r.paid)}</td>
                    <td>${formatVnd(r.owed)}</td>
                    <td class="${r.net >= 0 ? "amount-pos" : "amount-neg"}">
                      ${r.net >= 0 ? "+" : ""}${formatVnd(r.net)}
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`
          }

          <form id="expense-form" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border-subtle);">
            <strong style="display:block;font-size:13.5px;margin-bottom:8px;">Add Shared VND Expense (Owner Only · Exact Equal Split)</strong>
            <div style="display:grid;grid-template-columns:1fr 140px;gap:8px;margin-bottom:8px;">
              <input type="text" class="input" id="exp-title" placeholder="Expense title (e.g., Hoi An Lantern Boat)" ${ownerCanWrite ? "" : "disabled"} required />
              <input type="number" min="1000" step="1000" class="input" id="exp-amount" placeholder="VND amount" value="350000" ${ownerCanWrite ? "" : "disabled"} required />
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
              <select class="select" id="exp-payer" ${ownerCanWrite ? "" : "disabled"}>
                ${state.members
                  .filter((m) => m.status === "Joined")
                  .map((m) => `<option value="${m.id}">Paid by: ${escapeHtml(m.name)}</option>`)
                  .join("")}
              </select>
              <button type="submit" class="btn btn-primary btn-sm" ${ownerCanWrite ? "" : "disabled"}>Add Expense</button>
            </div>
          </form>
        </section>
      </div>

      <!-- Expense Ledger -->
      <section class="card card-pad" style="margin-top:20px;">
        <h2 style="margin:0 0 12px;font-size:18px;color:var(--brand-primary);">Shared Expense Ledger</h2>
        ${
          isEmpty
            ? `<p style="margin:0;font-size:13.5px;color:var(--text-secondary);">No expenses entered yet. External website or phone clicks never create expenses automatically.</p>`
            : `
          <table class="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Date</th>
                <th>Paid By</th>
                <th>Amount (VND)</th>
                <th>Exact Equal Split Breakdown</th>
              </tr>
            </thead>
            <tbody>
              ${state.expenses
                .map((e) => {
                  const payer = state.members.find((m) => m.id === e.paidBy);
                  const shares = computeExactEqualShares(e.amountVnd, e.participants);
                  const breakdown = Object.entries(shares)
                    .map(([id, amt]) => {
                      const mem = state.members.find((m) => m.id === id);
                      return `${mem ? mem.name.split(" ")[0] : id}: ${formatVnd(amt)}`;
                    })
                    .join(" · ");
                  return `
                  <tr>
                    <td><strong>${escapeHtml(e.title)}</strong></td>
                    <td>${escapeHtml(e.date)}</td>
                    <td>${escapeHtml(payer ? payer.name : e.paidBy)}</td>
                    <td><strong>${formatVnd(e.amountVnd)}</strong></td>
                    <td style="font-size:12.5px;color:var(--text-secondary);">${escapeHtml(breakdown)}</td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>`
        }
      </section>
    `;
  }

  function renderAuth() {
    if (state.uiState === "loading") return renderLoadingSkeleton("Checking Traveler Session...");

    const isSignup = state.authMode === "signup";
    return `
      <div class="card auth-shell">
        <div class="auth-media">
          <img src="./assets/anhdoc1.jpg" alt="Vietnam mountain landscape" />
          <div class="auth-media__caption">
            <span class="badge badge-brand" style="background:rgba(255,255,255,0.2);color:#fff;">A5 &amp; A6 · Traveler Authentication</span>
            <h2 style="font-family:var(--font-display);margin:10px 0 6px;font-size:26px;">Welcome to ViVu</h2>
            <p style="margin:0;font-size:13.5px;opacity:0.92;">
              Public accounts are assigned the <strong>Traveler</strong> role server-side (BR01–BR04). There is no Provider or Admin role selector on registration.
            </p>
          </div>
        </div>

        <div class="auth-form-pane">
          <div class="workspace-tabs">
            <button type="button" class="tab-btn ${!isSignup ? "is-active" : ""}" data-auth-mode="signin">Sign In (A5)</button>
            <button type="button" class="tab-btn ${isSignup ? "is-active" : ""}" data-auth-mode="signup">Create Traveler Account (A6)</button>
          </div>

          ${
            state.uiState === "error"
              ? `<div class="alert alert-error" style="margin-bottom:14px;">
                   <div><strong>Authentication failed.</strong> Email or password did not match, or the email is already registered (BR03).</div>
                 </div>`
              : ""
          }

          <form id="auth-form">
            ${
              isSignup
                ? `
              <div class="form-field">
                <label for="auth-name">Full Name</label>
                <input class="input" id="auth-name" type="text" placeholder="Minh Tran" value="Minh Tran" required />
              </div>`
                : ""
            }

            <div class="form-field">
              <label for="auth-email">Email Address</label>
              <input class="input" id="auth-email" type="email" placeholder="minh.tran@example.com" value="minh.tran@example.com" required />
            </div>

            <div class="form-field">
              <label for="auth-password">Password</label>
              <input class="input" id="auth-password" type="password" value="••••••••••••" required />
            </div>

            ${
              isSignup
                ? `<div class="alert alert-info" style="margin-bottom:16px;font-size:12.5px;">
                     <span>Account type: <strong>Traveler</strong> (assigned automatically server-side; Provider registration has been retired per scope amendment).</span>
                   </div>`
                : ""
            }

            <button type="submit" class="btn btn-primary" style="width:100%;">
              ${isSignup ? "Create Traveler Account" : "Sign In as Traveler"}
            </button>
          </form>
        </div>
      </div>
    `;
  }

  function renderProfile() {
    if (state.uiState === "loading") return renderLoadingSkeleton("Loading Profile & Privacy Settings...");
    return `
      <div class="page-header">
        <div>
          <span class="badge badge-brand">A12 · Account &amp; Privacy Settings</span>
          <h1 class="section-heading" style="margin-top:6px;">Minh Tran · Traveler Profile</h1>
          <p class="section-sub">Manage display settings and explicit search-preference retention boundaries.</p>
        </div>
        <button type="button" class="btn btn-outline" data-nav="auth">Sign Out</button>
      </div>

      <div class="grid-2">
        <div class="card card-pad">
          <h2 style="margin:0 0 12px;font-size:18px;color:var(--brand-primary);">Account Identity</h2>
          <p style="margin:0 0 8px;font-size:14px;"><strong>Name:</strong> Minh Tran</p>
          <p style="margin:0 0 8px;font-size:14px;"><strong>Email:</strong> minh.tran@example.com</p>
          <p style="margin:0 0 8px;font-size:14px;"><strong>Account Role:</strong> <span class="badge badge-brand">Traveler</span></p>
          <p style="margin:0;font-size:14px;"><strong>Display Currency:</strong> Vietnamese Dong (VND · ₫)</p>
        </div>

        <div class="card card-pad">
          <h2 style="margin:0 0 12px;font-size:18px;color:var(--brand-primary);">Search &amp; Allergy Data Privacy</h2>
          <p style="margin:0 0 12px;font-size:13.5px;color:var(--text-secondary);">
            Per ViVu Scope Amendment, allergy exclusions entered in natural-language search are <strong>not</strong> saved into a persistent health profile as an incidental side effect.
          </p>
          <label style="display:flex;align-items:flex-start;gap:10px;font-size:13.5px;cursor:pointer;">
            <input type="checkbox" id="toggle-retain-prefs" ${state.retainSearchPreferences ? "checked" : ""} style="margin-top:3px;" />
            <span>
              <strong>Session-only search preferences (Recommended OFF)</strong><br />
              <span style="font-size:12.5px;color:var(--text-muted);">Keep unchecked to clear dietary/allergy query filters automatically at session end.</span>
            </span>
          </label>
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 6. Modals (External Contact, Optional Review + Evidence, Create Trip, Delete Trip)
  // --------------------------------------------------------------------------
  function openModal(html) {
    const backdrop = document.getElementById("modal-backdrop");
    const dialog = document.getElementById("modal-dialog");
    dialog.innerHTML = html;
    backdrop.classList.add("is-open");
  }

  function closeModal() {
    document.getElementById("modal-backdrop").classList.remove("is-open");
  }

  function openExternalContactModal(kind, placeId) {
    const place = PLACES.find((p) => p.id === placeId);
    if (!place) return;
    const isWeb = kind === "website";
    const target = isWeb ? place.websiteUrl : place.phone;

    openModal(`
      <div class="modal-head">
        <div>
          <span class="badge badge-info">US020 · External Navigation Notice</span>
          <h3 id="modal-title" style="margin-top:6px;">${isWeb ? "Leaving ViVu to Official Website" : "Direct Telephone Action"}</h3>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button>
      </div>
      <p style="font-size:14px;color:var(--text-secondary);margin-top:0;">
        You chose to contact <strong>${escapeHtml(place.name)}</strong> directly via validated ${isWeb ? "HTTPS URL" : "telephone number"}:
      </p>
      <div class="card card-pad" style="padding:12px 14px;background:var(--surface-subtle);font-family:monospace;font-size:13px;margin-bottom:14px;">
        ${escapeHtml(target)}
      </div>
      <div class="alert alert-warning" style="margin-bottom:16px;font-size:13px;">
        <div>
          <strong>Important (BR35):</strong> Clicking this external contact does <strong>not</strong> create a reservation, track booking status, guarantee availability/prices, or record a trip expense.
        </div>
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
        <button type="button" class="btn btn-outline" data-close-modal>Cancel</button>
        <button type="button" class="btn btn-primary" data-confirm-external="${escapeHtml(target)}">
          ${isWeb ? "Continue to External Website ↗" : "Initiate Phone Call"}
        </button>
      </div>
    `);
  }

  function openReviewModal() {
    const place = PLACES.find((p) => p.id === state.selectedPlaceId) || PLACES[0];
    openModal(`
      <div class="modal-head">
        <div>
          <span class="badge badge-brand">A11 · US017 Optional Review &amp; Private Evidence</span>
          <h3 id="modal-title" style="margin-top:6px;">Review ${escapeHtml(place.name)}</h3>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button>
      </div>
      <p style="margin:0 0 14px;font-size:13px;color:var(--text-secondary);">
        Reviewing is optional — skipping never blocks discovery or planning. No receipt, photo, booking, or itinerary Activity is required (BR25 revised).
      </p>

      <form id="review-submit-form">
        <div class="form-field">
          <label for="rev-rating">Rating (1–5 Stars)</label>
          <select class="select" id="rev-rating">
            <option value="5">★★★★★ (5 — Excellent)</option>
            <option value="4" selected>★★★★☆ (4 — Good)</option>
            <option value="3">★★★☆☆ (3 — Mixed)</option>
            <option value="2">★★☆☆☆ (2 — Poor)</option>
            <option value="1">★☆☆☆☆ (1 — Very Poor)</option>
          </select>
        </div>

        <div class="form-field">
          <label for="rev-text">Public Review Text</label>
          <textarea class="textarea" id="rev-text" rows="3" placeholder="Share helpful specifics (food, access, noise, service)..." required></textarea>
        </div>

        <div class="form-field">
          <label for="rev-file">Optional Private Supporting Attachment (Receipt / Photo)</label>
          <input class="input" id="rev-file" type="file" accept=".jpg,.jpeg,.png,.pdf" />
          <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--status-error);margin-top:4px;cursor:pointer;">
            <input type="checkbox" id="sim-upload-error" />
            Simulate attachment validation failure (demonstrates text-only fallback)
          </label>
        </div>

        <div id="rev-upload-error-box"></div>

        <div class="alert alert-info" style="font-size:12.5px;margin-bottom:16px;">
          <div>
            <strong>Privacy &amp; Non-Verified Rules (BR39–BR40):</strong> Optional attachments stay private to you and authorized evidence reviewers. They are excluded from public display and AI summaries, and <strong>never</strong> grant an automatic "Verified" badge.
          </div>
        </div>

        <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
          <button type="button" class="btn btn-ghost" data-close-modal>Skip &amp; Return</button>
          <button type="submit" class="btn btn-primary">Submit Review</button>
        </div>
      </form>
    `);
  }

  function openCreateTripModal() {
    openModal(`
      <div class="modal-head">
        <div>
          <span class="badge badge-brand">A13 · US003 Create Trip / Import Plan</span>
          <h3 id="modal-title" style="margin-top:6px;">Create a Private Trip</h3>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button>
      </div>
      <form id="create-trip-form">
        <div class="form-field">
          <label for="trip-title-input">Trip Title</label>
          <input class="input" id="trip-title-input" type="text" placeholder="e.g., Hue & Hoi An Culinary Loop" required />
        </div>
        <div class="form-field">
          <label for="trip-dates-input">Date Range</label>
          <input class="input" id="trip-dates-input" type="text" value="20–23 Jan 2027" required />
        </div>
        <div class="form-field">
          <label for="trip-budget-input">Planned Budget (VND)</label>
          <input class="input" id="trip-budget-input" type="number" min="500000" step="100000" value="5000000" required />
        </div>
        <div class="form-field">
          <label for="trip-import-select">Optional Plan Template</label>
          <select class="select" id="trip-import-select">
            <option value="blank">Start blank (add activities manually)</option>
            <option value="central">Import starter notes: Central Coast 3-Day Outline</option>
          </select>
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button type="button" class="btn btn-outline" data-close-modal>Cancel</button>
          <button type="submit" class="btn btn-primary">Create Trip</button>
        </div>
      </form>
    `);
  }

  function openDeleteTripModal(tripId) {
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return;
    openModal(`
      <div class="modal-head">
        <div>
          <span class="badge badge-error">BR30 · Owner-Confirmed Deletion</span>
          <h3 id="modal-title" style="margin-top:6px;">Delete "${escapeHtml(trip.title)}"?</h3>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button>
      </div>
      <p style="font-size:14px;color:var(--text-secondary);">
        This permanently removes the trip, its itinerary items, and its group expense ledger. Only the active Trip Owner can confirm this action.
      </p>
      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-close-modal>Cancel</button>
        <button type="button" class="btn btn-danger" data-confirm-delete-trip="${trip.id}">Confirm Delete Trip</button>
      </div>
    `);
  }

  // --------------------------------------------------------------------------
  // 7. Render & Event Delegation
  // --------------------------------------------------------------------------
  function render() {
    // Sync header nav & prototype controls
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.nav === state.view);
    });
    document.querySelectorAll("[data-ui-state]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.uiState === state.uiState);
    });
    document.querySelectorAll("[data-role]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.role === state.role);
    });
    const roleBadge = document.getElementById("header-role-badge");
    if (roleBadge) roleBadge.textContent = state.role;

    const root = document.getElementById("app-root");
    switch (state.view) {
      case "home":
        root.innerHTML = renderHome();
        break;
      case "destinations":
        root.innerHTML = renderDestinations();
        break;
      case "explore":
        root.innerHTML = renderExplore();
        break;
      case "place-detail":
        root.innerHTML = renderPlaceDetail();
        break;
      case "trips":
        root.innerHTML = renderTrips();
        break;
      case "group":
        root.innerHTML = renderGroup();
        break;
      case "auth":
        root.innerHTML = renderAuth();
        break;
      case "profile":
        root.innerHTML = renderProfile();
        break;
      default:
        root.innerHTML = renderHome();
    }
  }

  // Click delegation
  document.addEventListener("click", (e) => {
    const target = e.target.closest("button, [data-card-place]");
    if (!target) return;

    if (target.dataset.nav) {
      state.view = target.dataset.nav;
      window.scrollTo({ top: 0, behavior: "smooth" });
      render();
      return;
    }

    if (target.dataset.uiState) {
      state.uiState = target.dataset.uiState;
      showToast(`Switched UI state to: ${state.uiState.toUpperCase()}`);
      render();
      return;
    }

    if (target.dataset.role) {
      state.role = target.dataset.role;
      showToast(`Switched active Trip Role to: ${state.role}`);
      render();
      return;
    }

    if (target.dataset.quickQuery) {
      state.nlQuery = target.dataset.quickQuery;
      interpretNaturalLanguageQuery(state.nlQuery);
      state.view = "explore";
      state.exploreTab = "recommended";
      showToast("Interpreted query into visible editable filters");
      render();
      return;
    }

    if (target.dataset.exploreRegion) {
      state.filters.region = target.dataset.exploreRegion;
      state.view = "explore";
      state.exploreTab = "recommended";
      render();
      return;
    }

    if (target.dataset.exploreTab) {
      state.exploreTab = target.dataset.exploreTab;
      state.orderPreview = null;
      render();
      return;
    }

    if (target.dataset.openPlace) {
      state.selectedPlaceId = target.dataset.openPlace;
      state.highlightedPlaceId = target.dataset.openPlace;
      state.view = "place-detail";
      window.scrollTo({ top: 0, behavior: "smooth" });
      render();
      return;
    }

    if (target.dataset.pinPlace) {
      state.highlightedPlaceId = target.dataset.pinPlace;
      render();
      return;
    }

    if (target.dataset.toggleSave) {
      const id = target.dataset.toggleSave;
      if (state.savedIds.has(id)) {
        state.savedIds.delete(id);
        showToast("Removed from Saved places");
      } else {
        state.savedIds.add(id);
        showToast("Saved place for comparison");
      }
      render();
      return;
    }

    if (target.dataset.addToDay) {
      if (!canEditItinerary()) return;
      const place = PLACES.find((p) => p.id === target.dataset.addToDay);
      if (!place) return;
      const list = state.itinerary[state.activeDay] || [];
      const lastEnd = list.length ? list[list.length - 1].endMin : 540;
      const newAct = {
        id: `act-${Date.now()}`,
        placeId: place.id,
        title: place.name,
        area: place.area,
        startMin: lastEnd + 30,
        endMin: lastEnd + 120,
        geoOrder: list.length + 1,
      };
      list.push(newAct);
      state.itinerary[state.activeDay] = list;
      state.selectedActivityIds.add(newAct.id);
      state.tripVersion += 1;
      showToast(`Added "${place.name}" to Day ${state.activeDay} (v${state.tripVersion})`);
      render();
      return;
    }

    if (target.dataset.clearFilter) {
      const key = target.dataset.clearFilter;
      if (key === "region") state.filters.region = "All";
      if (key === "kind") state.filters.kind = "All";
      if (key === "budget") state.filters.maxBudgetVnd = 3000000;
      if (key === "dietary") state.filters.dietary = "";
      render();
      return;
    }

    if (target.dataset.removeAllergy) {
      state.filters.allergyExclusions = state.filters.allergyExclusions.filter(
        (a) => a !== target.dataset.removeAllergy
      );
      showToast(`Removed allergy exclusion: ${target.dataset.removeAllergy}`);
      render();
      return;
    }

    if (target.dataset.day) {
      state.activeDay = Number(target.dataset.day);
      state.orderPreview = null;
      const acts = state.itinerary[state.activeDay] || [];
      state.selectedActivityIds = new Set(acts.map((a) => a.id));
      render();
      return;
    }

    if (target.dataset.moveAct) {
      if (!canEditItinerary()) return;
      const id = target.dataset.moveAct;
      const dir = Number(target.dataset.dir);
      const list = state.itinerary[state.activeDay] || [];
      const idx = list.findIndex((a) => a.id === id);
      const swapIdx = idx + dir;
      if (idx >= 0 && swapIdx >= 0 && swapIdx < list.length) {
        [list[idx], list[swapIdx]] = [list[swapIdx], list[idx]];
        state.tripVersion += 1;
        state.orderPreview = null;
        showToast(`Manually reordered itinerary (v${state.tripVersion})`);
        render();
      }
      return;
    }

    if (target.dataset.shiftAct) {
      if (!canEditItinerary()) return;
      const list = state.itinerary[state.activeDay] || [];
      const act = list.find((a) => a.id === target.dataset.shiftAct);
      if (act) {
        act.startMin += Number(target.dataset.delta);
        act.endMin += Number(target.dataset.delta);
        state.tripVersion += 1;
        showToast(`Shifted "${act.title}" by +30 min`);
        render();
      }
      return;
    }

    if (target.dataset.removeAct) {
      if (!canEditItinerary()) return;
      state.itinerary[state.activeDay] = (state.itinerary[state.activeDay] || []).filter(
        (a) => a.id !== target.dataset.removeAct
      );
      state.selectedActivityIds.delete(target.dataset.removeAct);
      state.orderPreview = null;
      state.tripVersion += 1;
      showToast("Removed activity from day");
      render();
      return;
    }

    if (target.dataset.externalContact) {
      openExternalContactModal(target.dataset.externalContact, target.dataset.placeId);
      return;
    }

    if (target.dataset.confirmExternal) {
      closeModal();
      showToast(`External action opened (${target.dataset.confirmExternal}) — no booking created`);
      return;
    }

    if (target.dataset.authMode) {
      state.authMode = target.dataset.authMode;
      render();
      return;
    }

    if (target.dataset.deleteTrip) {
      openDeleteTripModal(target.dataset.deleteTrip);
      return;
    }

    if (target.dataset.confirmDeleteTrip) {
      state.trips = state.trips.filter((t) => t.id !== target.dataset.confirmDeleteTrip);
      closeModal();
      showToast("Trip deleted by Owner");
      render();
      return;
    }

    if (target.hasAttribute("data-close-modal")) {
      closeModal();
      return;
    }

    // Named actions
    switch (target.dataset.action) {
      case "reset-ui-state":
        state.uiState = "success";
        render();
        break;
      case "open-manual-explore":
        state.view = "explore";
        state.exploreTab = "recommended";
        render();
        break;
      case "open-itinerary":
        state.view = "explore";
        state.exploreTab = "itinerary";
        render();
        break;
      case "go-recommended":
        state.exploreTab = "recommended";
        render();
        break;
      case "reset-filters":
        state.filters = { region: "All", kind: "All", maxBudgetVnd: 3000000, dietary: "", allergyExclusions: [] };
        render();
        break;
      case "reset-non-allergy-filters":
        state.filters.region = "All";
        state.filters.kind = "All";
        state.filters.maxBudgetVnd = 3000000;
        state.filters.dietary = "";
        state.uiState = "success";
        showToast("Reset region/budget filters while keeping hard allergy exclusions");
        render();
        break;
      case "reload-latest-version":
        state.simulateStaleVersion = false;
        showToast(`Reloaded latest itinerary version (v${state.tripVersion})`);
        render();
        break;
      case "fix-overlap": {
        const list = state.itinerary[state.activeDay] || [];
        for (let i = 1; i < list.length; i++) {
          if (list[i].startMin < list[i - 1].endMin) {
            const dur = list[i].endMin - list[i].startMin;
            list[i].startMin = list[i - 1].endMin + 15;
            list[i].endMin = list[i].startMin + dur;
          }
        }
        state.allowOverlapConfirmed = false;
        state.tripVersion += 1;
        showToast("Adjusted overlapping activity times");
        render();
        break;
      }
      case "confirm-overlap":
        state.allowOverlapConfirmed = true;
        showToast("Overlap consciously confirmed — kept as planned");
        render();
        break;
      case "toggle-assistant":
        state.assistantExpanded = !state.assistantExpanded;
        render();
        break;
      case "preview-order": {
        const list = state.itinerary[state.activeDay] || [];
        const selected = list.filter((a) => state.selectedActivityIds.has(a.id));
        const sorted = [...selected].sort((a, b) => a.geoOrder - b.geoOrder);
        state.orderPreview = sorted.map((a) => a.id);
        showToast("Generated read-only ordering preview over exact selected activities");
        render();
        break;
      }
      case "apply-order": {
        if (!canEditItinerary()) return;
        if (state.simulateStaleVersion) {
          showToast(`Blocked: stale version v${state.tripVersion - 1}. Click Reload Latest first!`);
          return;
        }
        if (!state.orderPreview) return;
        const list = state.itinerary[state.activeDay] || [];
        const selectedSet = new Set(state.orderPreview);
        const orderedQueue = state.orderPreview.map((id) => list.find((a) => a.id === id)).filter(Boolean);
        let qIdx = 0;
        state.itinerary[state.activeDay] = list.map((item) =>
          selectedSet.has(item.id) ? orderedQueue[qIdx++] : item
        );
        state.orderPreview = null;
        state.tripVersion += 1;
        showToast(`Applied confirmed order (v${state.tripVersion})`);
        render();
        break;
      }
      case "dismiss-order":
        state.orderPreview = null;
        showToast("Dismissed preview — itinerary unchanged");
        render();
        break;
      case "open-review-modal":
        openReviewModal();
        break;
      case "open-create-trip":
        openCreateTripModal();
        break;
      default:
        break;
    }
  });

  // Change events (dropdowns & checkboxes)
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.id === "filter-region") {
      state.filters.region = el.value;
      render();
    } else if (el.id === "filter-kind") {
      state.filters.kind = el.value;
      render();
    } else if (el.id === "filter-budget") {
      state.filters.maxBudgetVnd = Number(el.value);
      render();
    } else if (el.id === "filter-add-allergy" && el.value) {
      if (!state.filters.allergyExclusions.includes(el.value)) {
        state.filters.allergyExclusions.push(el.value);
        showToast(`Added hard allergy exclusion: No ${el.value}`);
      }
      render();
    } else if (el.id === "toggle-stale-version") {
      state.simulateStaleVersion = el.checked;
      render();
    } else if (el.dataset.selectActivity) {
      if (el.checked) state.selectedActivityIds.add(el.dataset.selectActivity);
      else state.selectedActivityIds.delete(el.dataset.selectActivity);
      state.orderPreview = null;
      render();
    } else if (el.id === "place-switcher") {
      state.selectedPlaceId = el.value;
      state.highlightedPlaceId = el.value;
      render();
    } else if (el.id === "toggle-retain-prefs") {
      state.retainSearchPreferences = el.checked;
      showToast(el.checked ? "Preference retention enabled explicitly" : "Session-only mode active");
      render();
    }
  });

  // Form submissions
  document.addEventListener("submit", (e) => {
    const form = e.target;
    e.preventDefault();

    if (form.id === "home-nl-form") {
      const input = document.getElementById("home-nl-input");
      state.nlQuery = input.value.trim();
      interpretNaturalLanguageQuery(state.nlQuery);
      state.view = "explore";
      state.exploreTab = "recommended";
      showToast("Converted natural-language query into editable filters");
      render();
      return;
    }

    if (form.id === "explore-nl-form") {
      const input = document.getElementById("explore-nl-input");
      state.nlQuery = input.value.trim();
      interpretNaturalLanguageQuery(state.nlQuery);
      showToast("Updated visible filters from query");
      render();
      return;
    }

    if (form.id === "review-submit-form") {
      const simError = document.getElementById("sim-upload-error")?.checked;
      const errBox = document.getElementById("rev-upload-error-box");
      if (simError && errBox && !form.dataset.fallbackConfirmed) {
        form.dataset.fallbackConfirmed = "true";
        errBox.innerHTML = `
          <div class="alert alert-error" style="margin-bottom:12px;font-size:12.5px;">
            <div>
              <strong>Optional attachment rejected (unsupported format or size limit).</strong>
              <div>Your text review and star rating are still valid — click <strong>Submit Review</strong> again to publish without the attachment (BR39).</div>
            </div>
          </div>`;
        return;
      }

      const place = PLACES.find((p) => p.id === state.selectedPlaceId);
      const rating = Number(document.getElementById("rev-rating").value);
      const text = document.getElementById("rev-text").value.trim();
      if (place && text) {
        place.reviews.unshift({
          id: `rev-${Date.now()}`,
          author: "Minh Tran",
          date: "23 Nov 2026",
          rating,
          text,
        });
        place.reviewCount = place.reviews.length;
        const avg = place.reviews.reduce((s, r) => s + r.rating, 0) / place.reviews.length;
        place.rating = Number(avg.toFixed(1));
        state.uiState = "success";
      }
      closeModal();
      showToast("Review submitted (public rating refreshed; any private attachment kept out of public view)");
      render();
      return;
    }

    if (form.id === "invite-form") {
      if (!isOwner()) return;
      const email = document.getElementById("invite-email").value.trim();
      const role = document.getElementById("invite-role").value;
      if (!email) return;
      state.members.push({
        id: `m-${Date.now()}`,
        name: email.split("@")[0],
        email,
        role,
        status: "Pending",
      });
      showToast(`Sent single-use ${role} invite to ${email}`);
      render();
      return;
    }

    if (form.id === "expense-form") {
      if (!isOwner()) return;
      const title = document.getElementById("exp-title").value.trim();
      const amountVnd = Math.round(Number(document.getElementById("exp-amount").value));
      const paidBy = document.getElementById("exp-payer").value;
      if (!title || !amountVnd || amountVnd <= 0) return;
      const activeIds = state.members.filter((m) => m.status === "Joined").map((m) => m.id);
      state.expenses.unshift({
        id: `exp-${Date.now()}`,
        title,
        paidBy,
        amountVnd,
        participants: activeIds,
        date: "23 Nov 2026",
      });
      showToast(`Recorded ${formatVnd(amountVnd)} — equal integer-VND split reconciled`);
      render();
      return;
    }

    if (form.id === "create-trip-form") {
      const title = document.getElementById("trip-title-input").value.trim();
      const dates = document.getElementById("trip-dates-input").value.trim();
      const budgetVnd = Math.round(Number(document.getElementById("trip-budget-input").value)) || 5000000;
      state.trips.unshift({
        id: `trip-${Date.now()}`,
        title,
        dates,
        budgetVnd,
        version: 1,
        members: 1,
        cover: "./assets/card-hoian.jpg",
      });
      state.uiState = "success";
      closeModal();
      showToast(`Created trip "${title}" as Owner`);
      render();
      return;
    }

    if (form.id === "auth-form") {
      if (state.uiState === "error") {
        showToast("Auth error simulated — switch UI State to Success to sign in");
        return;
      }
      state.view = "home";
      showToast(
        state.authMode === "signup"
          ? "Created Traveler account (role assigned server-side)"
          : "Signed in as Minh Tran (Traveler)"
      );
      render();
    }
  });

  // Close modal when clicking backdrop
  document.getElementById("modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });

  // Initial render
  render();
})();
