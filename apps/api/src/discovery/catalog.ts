import type { DiscoveryRecord, Evidence, Knowledge } from './types.js';

const haiphongFood: Evidence = {
  sourceId: 'hai-phong-tourism-food-map',
  title: 'Hai Phong Tourism · Food tour',
  url: 'https://dulich.haiphong.gov.vn/page/tin-tuc/ban-do-mon-ngon-hai-phong-20397',
};

export const specialtyNotes: Knowledge[] = [
  {
    ...haiphongFood,
    excerpt:
      'Hai Phong Tourism features bánh đa cua, bánh mì cay and bánh đúc tàu in its food tour.',
  },
];

export const catalog: DiscoveryRecord[] = [
  {
    id: 'food-banh-da-cua',
    name: 'Bánh đa cua',
    region: 'Hải Phòng',
    kind: 'FOOD',
    cuisines: ['Hải Phòng'],
    evidence: [haiphongFood],
    knownAllergens: ['crab', 'shrimp'],
    ingredientKnowledge: 'PARTIAL',
    crossContactKnowledge: 'UNKNOWN',
  },
  {
    id: 'food-banh-mi-cay',
    name: 'Bánh mì cay',
    region: 'Hải Phòng',
    kind: 'FOOD',
    cuisines: ['Hải Phòng'],
    evidence: [haiphongFood],
    ingredientKnowledge: 'UNKNOWN',
    crossContactKnowledge: 'UNKNOWN',
  },
  {
    id: 'food-banh-duc-tau',
    name: 'Bánh đúc tàu',
    region: 'Hải Phòng',
    kind: 'FOOD',
    cuisines: ['Hải Phòng'],
    evidence: [haiphongFood],
    ingredientKnowledge: 'UNKNOWN',
    crossContactKnowledge: 'UNKNOWN',
  },
  {
    id: 'place-hai-phong-museum',
    name: 'Bảo tàng Hải Phòng',
    region: 'Hải Phòng',
    kind: 'DESTINATION',
    type: 'museum',
    address: '66 Điện Biên Phủ, Hải Phòng',
    evidence: [
      {
        sourceId: 'hai-phong-city-museum',
        title: 'Hai Phong Government · Museum',
        url: 'https://vr360dulich.haiphong.gov.vn/teracom-vr360/v3/Bao-Tang/index.htm',
      },
    ],
  },
  {
    id: 'place-cham-museum',
    name: 'Bảo tàng Điêu khắc Chăm',
    region: 'Đà Nẵng',
    kind: 'DESTINATION',
    type: 'museum',
    evidence: [
      {
        sourceId: 'danang-tourism-cham',
        title: 'Da Nang Tourism · Museum of Cham Sculpture',
        url: 'https://danangfantasticity.com/en/places-to-go/museum-of-cham-sculpture',
      },
    ],
  },
  {
    id: 'place-marble-mountains',
    name: 'Ngũ Hành Sơn',
    region: 'Đà Nẵng',
    kind: 'DESTINATION',
    type: 'historical_landmark',
    address: '81 Huyền Trân Công Chúa, Đà Nẵng',
    evidence: [
      {
        sourceId: 'danang-tourism-marble',
        title: 'Da Nang Tourism · Marble Mountains',
        url: 'https://danangfantasticity.com/en/heritage-landscape/the-marble-mountains',
      },
    ],
  },
  {
    id: 'place-my-khe',
    name: 'Bãi biển Mỹ Khê',
    region: 'Đà Nẵng',
    kind: 'DESTINATION',
    type: 'beach',
    evidence: [
      {
        sourceId: 'danang-tourism-beaches',
        title: 'Da Nang Tourism · Beaches',
        url: 'https://danangfantasticity.com/en/see-and-do/danang-beaches/da-nang-beaches-2.html',
      },
    ],
  },
];
