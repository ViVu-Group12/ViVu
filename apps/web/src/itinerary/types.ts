export type Activity = {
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
