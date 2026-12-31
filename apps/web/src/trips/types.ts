export type PlannerTrip = {
  id: string;
  ownerId: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  timezone: string;
  budget?: string | null;
  version: number;
  role?: 'OWNER' | 'EDITOR' | 'VIEWER';
  memberCount?: number;
  activityCount?: number;
};
