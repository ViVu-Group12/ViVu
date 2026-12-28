export type PlacePoint = { lat: number; lng: number };
export type Activity = {
  lat?: number | null;
  lng?: number | null;
  id: string;
  tripDayId: string;
  title: string;
  startAt: string;
  endAt: string;
  note: string;
  position: number;
  version: number;
};
export type TripDay = {
  id: string;
  date: string;
  itineraryVersion: number;
  activities: Activity[];
};
export type ItineraryData = {
  id: string;
  title: string;
  destination: string;
  timezone: string;
  role: 'OWNER' | 'EDITOR' | 'VIEWER';
  days: TripDay[];
};
export type OrderingPreview = {
  orderedActivityIds: string[];
  baseVersion: number;
  rationale: string;
  warnings: string[];
  routeHints?: string[];
};
export type ActivityOrderResult = {
  orderedActivityIds: string[];
  itineraryVersion: number;
};
