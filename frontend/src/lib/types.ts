export interface RecordRow {
  id: number;
  name: string;
  organization_id?: number | null;
  contact_id?: number | null;
  organization_name?: string;
  industry?: string;
  website?: string;
  notes?: string;
  email?: string;
  phone?: string;
  job_title?: string;
  status?: string;
  stage?: string;
  value?: number;
  probability?: number;
  close_date?: string;
  position?: number;
  type?: string;
  description?: string;
  occurred_at?: string;
  follow_up_date?: string | null;
  completed?: boolean;
  related?: string;
  activities?: RecordRow[];
  contacts?: RecordRow[];
  deals?: RecordRow[];
  [key: string]: unknown;
}

export interface DashboardData {
  wonRevenue: number;
  wonCount: number;
  openValue: number;
  expectedRevenue: number;
  lateDeals: RecordRow[];
  monthly: Array<Record<string, string | number>>;
  stages: Array<RecordRow & { stage: string; value: number; expected: number }>;
  followUps: RecordRow[];
  activities: RecordRow[];
}
