import danang from '../assets/planner/danang.png';
import hoian from '../assets/planner/hoian.png';
import halong from '../assets/planner/halong.png';
import bana from '../assets/traveler/21c80.png';
import coast from '../assets/itinerary/HeaderTopBar.png';
export type DesignPlace = {
  id: string;
  title: string;
  subtitle: string;
  region: string;
  catalog: { name: string; region: string };
  category: string;
  photo: string;
  rating: string;
  price: string;
  description: string;
  duration: string;
};
/** Figma illustration data only. No live catalog, availability or safety claims. */
export const designPlaces: DesignPlace[] = [
  {
    id: 'dragon-bridge',
    catalog: { name: 'Cầu Rồng', region: 'Đà Nẵng' },
    title: 'Da Nang · Dragon Bridge',
    subtitle: 'Dragon Bridge · Han River',
    region: 'Central Coast',
    category: 'Landmark',
    photo: danang,
    rating: '4.7',
    price: 'From 1.200.000 ₫/day',
    description: 'Golden beaches, Han River skyline & weekend fire shows.',
    duration: '45–60 min',
  },
  {
    id: 'hoi-an',
    catalog: { name: 'Phố cổ Hội An', region: 'Hội An' },
    title: 'Hoi An Ancient Town',
    subtitle: 'Hoi An Ancient Town',
    region: 'Heritage Towns',
    category: 'Heritage',
    photo: hoian,
    rating: '4.8',
    price: 'From 950.000 ₫/day',
    description: 'Lantern-lit riverside lanes, tailors and historic shophouses.',
    duration: '2–3 hours',
  },
  {
    id: 'ha-long',
    catalog: { name: 'Vịnh Hạ Long', region: 'Hạ Long' },
    title: 'Ha Long Bay',
    subtitle: 'Ha Long Bay',
    region: 'Northern Bay',
    category: 'Nature',
    photo: halong,
    rating: '4.8',
    price: 'From 2.400.000 ₫/day',
    description: 'Emerald waters dotted with thousands of limestone karsts.',
    duration: 'Full day',
  },
  {
    id: 'ba-na',
    catalog: { name: 'Bà Nà Hills', region: 'Đà Nẵng' },
    title: 'Ba Na Hills · Golden Bridge',
    subtitle: 'Ba Na Hills',
    region: 'Highlands',
    category: 'Attraction',
    photo: bana,
    rating: '4.5',
    price: 'From 900.000 ₫/ticket',
    description: 'Misty mountain resort connected by iconic stone-hand bridge.',
    duration: 'Full day',
  },
  {
    id: 'my-khe',
    catalog: { name: 'Bãi biển Mỹ Khê', region: 'Đà Nẵng' },
    title: 'My Khe & Son Tra Coast',
    subtitle: 'My Khe Beach',
    region: 'Central Coast',
    category: 'Beach',
    photo: coast,
    rating: '4.7',
    price: 'Free public access',
    description: 'Powder-white sunrise sands and panoramic peninsula drives.',
    duration: '1–2 hours',
  },
  {
    id: 'marble-mountains',
    catalog: { name: 'Ngũ Hành Sơn', region: 'Đà Nẵng' },
    title: 'Marble Mountains',
    subtitle: 'Marble Mountains',
    region: 'Central Coast',
    category: 'Culture',
    photo: danang,
    rating: '4.6',
    price: 'From 40.000 ₫/entry',
    description: 'Five marble and limestone peaks with hidden cave pagodas.',
    duration: '1–2 hours',
  },
];
