import danangPhoto from '../assets/planner/danang.png';
import halongPhoto from '../assets/planner/halong.png';
import hoianPhoto from '../assets/planner/hoian.png';

// Examples from the Sprint 3 frontend preview. Keep separate from verified catalog data.
export const demoPlaces = [
  {
    id: 'rec-hoian-com-nha',
    kind: 'RESTAURANT',
    name: 'Quán Cơm Nhà Hội An',
    region: 'Hội An',
    address: '45 Trần Phú, Hội An, Quảng Nam',
    description:
      'Quán cơm gia đình miền Trung với thực đơn niêm yết giá rõ ràng, có thể gọi trực tiếp để hỏi nguyên liệu.',
    lat: 15.8772,
    lng: 108.3278,
    indicativePrice: '80.000 – 150.000 VND',
    menuItems: [
      { name: 'Cơm gà Hội An', priceVnd: 65000 },
      { name: 'Cao lầu truyền thống', priceVnd: 55000 },
      { name: 'Canh rau tập tàng', priceVnd: 45000 },
    ],
    photoUrls: [hoianPhoto],
    websiteUrl: 'https://comnhahoian.example.com',
    phone: '+84 235 386 1234',
    ingredientKnowledge: 'PARTIAL',
    crossContactKnowledge: 'UNKNOWN',
    knownIngredients: ['gạo', 'thịt gà', 'rau sống', 'nước mắm'],
    knownAllergens: ['soy'],
    provenanceKind: 'PROVIDER_SUBMITTED',
    sourceName: 'Hồ sơ nhà cung cấp đã duyệt',
    updatedAt: '2026-12-02T09:00:00Z',
  },
  {
    id: 'rec-danang-be-man',
    kind: 'RESTAURANT',
    name: 'Hải Sản Bé Mặn Đà Nẵng',
    region: 'Đà Nẵng',
    address: 'Lô 8 Võ Nguyên Giáp, Sơn Trà, Đà Nẵng',
    description:
      'Quán hải sản ven biển phục vụ món tươi sống theo mùa dọc tuyến đường Võ Nguyên Giáp.',
    lat: 16.0684,
    lng: 108.2468,
    indicativePrice: 'Theo thời giá (liên hệ quán)',
    menuItems: [
      { name: 'Tôm sú hấp bia', priceVnd: 280000 },
      { name: 'Nghêu hấp sả', priceVnd: 95000 },
    ],
    photoUrls: [danangPhoto],
    phone: '+84 236 393 7777',
    ingredientKnowledge: 'KNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownIngredients: ['tôm', 'cua', 'nghêu', 'cá biển'],
    knownAllergens: ['shrimp', 'crab', 'shellfish', 'seafood'],
    provenanceKind: 'SOURCE_CURATED',
    sourceName: 'Cổng thông tin Du lịch Đà Nẵng',
    updatedAt: '2026-12-01T10:30:00Z',
  },
  {
    id: 'rec-danang-mi-quang',
    kind: 'FOOD',
    name: 'Mì Quảng Bà Mua',
    region: 'Đà Nẵng',
    address: '19 Trần Bình Trọng, Hải Châu, Đà Nẵng',
    description:
      'Đặc sản mì Quảng truyền thống với nước dùng đậm đà, ăn kèm bánh tráng mè và đậu phộng rang.',
    lat: 16.0678,
    lng: 108.2208,
    indicativePrice: '45.000 – 70.000 VND',
    menuItems: [
      { name: 'Mì Quảng gà ta', priceVnd: 50000 },
      { name: 'Mì Quảng tôm thịt', priceVnd: 55000 },
    ],
    photoUrls: [danangPhoto],
    phone: '+84 236 382 1234',
    ingredientKnowledge: 'KNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownIngredients: ['bánh mì Quảng (bột gạo)', 'đậu phộng rang', 'bánh tráng mè', 'tôm'],
    knownAllergens: ['peanut', 'sesame', 'shrimp'],
    provenanceKind: 'SOURCE_CURATED',
    sourceName: 'Danh mục Ẩm thực địa phương',
    updatedAt: '2026-11-28T08:00:00Z',
  },
  {
    id: 'rec-danang-sala-hotel',
    kind: 'HOTEL',
    name: 'Sala Danang Beach Hotel',
    region: 'Đà Nẵng',
    address: '36–38 Lâm Hoành, Sơn Trà, Đà Nẵng',
    description:
      'Khách sạn gần bãi biển Mỹ Khê, hỗ trợ thông tin liên hệ trực tiếp qua website và điện thoại (không đặt phòng nội bộ).',
    lat: 16.0597,
    lng: 108.2453,
    indicativePrice: 'Từ 1.450.000 VND / đêm',
    indicativeNightlyPriceVnd: 1450000,
    photoUrls: [danangPhoto],
    websiteUrl: 'https://saladanangbeach.example.com',
    phone: '+84 236 365 8555',
    ingredientKnowledge: 'UNKNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownAllergens: [],
    provenanceKind: 'PROVIDER_SUBMITTED',
    sourceName: 'Hồ sơ khách sạn chính thức',
    updatedAt: '2026-12-03T07:15:00Z',
  },
  {
    id: 'rec-danang-son-tra',
    kind: 'DESTINATION',
    name: 'Bán đảo Sơn Trà',
    region: 'Đà Nẵng',
    address: 'Phường Thọ Quang, Sơn Trà, Đà Nẵng',
    description:
      'Khu bảo tồn thiên nhiên ven biển với cung đường ngắm toàn cảnh vịnh Đà Nẵng và rừng nguyên sinh.',
    lat: 16.1225,
    lng: 108.2827,
    indicativePrice: 'Miễn phí tham quan',
    photoUrls: [danangPhoto],
    ingredientKnowledge: 'UNKNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownAllergens: [],
    provenanceKind: 'SOURCE_CURATED',
    sourceName: 'Danh mục Di sản & Thiên nhiên',
    updatedAt: null,
  },
  {
    id: 'rec-halong-bay',
    kind: 'DESTINATION',
    name: 'Vịnh Hạ Long',
    region: 'Hạ Long',
    address: 'Thành phố Hạ Long, Quảng Ninh',
    description:
      'Di sản thiên nhiên thế giới với hàng nghìn đảo đá vôi và tuyến tham quan vịnh trong ngày.',
    lat: 20.9101,
    lng: 107.1839,
    indicativePrice: '290.000 VND (vé tham quan tham khảo)',
    photoUrls: [halongPhoto],
    websiteUrl: 'https://halongbay.example.com',
    ingredientKnowledge: 'UNKNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownAllergens: [],
    provenanceKind: 'SOURCE_CURATED',
    sourceName: 'Ban Quản lý Vịnh Hạ Long',
    updatedAt: '2026-11-30T06:00:00Z',
  },
] as const;

export type DemoPlace = (typeof demoPlaces)[number];

export function matchDemoPlaces(query: string) {
  const fold = (text: string) =>
    text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replaceAll('đ', 'd');
  const words = fold(query.trim()).split(/\s+/).filter(Boolean);
  return demoPlaces.filter((place) => {
    const text = fold(place.name + ' ' + place.address + ' ' + place.region + ' Vietnam Viet Nam');
    return words.every((word) => text.includes(word));
  });
}
