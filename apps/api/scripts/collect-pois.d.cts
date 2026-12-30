type MenuItem = {
  description?: string;
  name: string;
  category: string;
  price: string | null;
  originalPrice?: string;
};
type Curated = {
  id: string;
  aliases: string[];
  name: string;
  address: string;
  region: string;
  kind: 'RESTAURANT' | 'HOTEL' | 'DESTINATION';
  lat: number;
  lng: number;
  menu: MenuItem[];
  menuAllergy?: import('../src/discovery/types.js').MenuAllergy;
  sourceUrl: string;
  checkedAt: string;
  priceLabel: string | null;
  photo?: { url: string; credit: string };
};
declare const collector: { published(): Curated[] };
export = collector;
