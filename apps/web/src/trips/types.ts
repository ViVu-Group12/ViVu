export type PlannerTrip = {
  id: string;
  ownerId: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  timezone: string;
  version: number;
  role?: 'OWNER' | 'EDITOR' | 'VIEWER';
  budget?: string | null;
  memberCount?: number;
  activityCount?: number;
};
