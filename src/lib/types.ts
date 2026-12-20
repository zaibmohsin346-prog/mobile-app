export type Role = 'client' | 'contractor' | 'admin';
export type Profile = {
  id: string; role: Role; name: string; mobile: string; company: string | null; licence: string | null;
  trades: string[]; areas: string[]; work_photos: string[]; stripe_account_id: string | null; payouts_enabled: boolean; push_token: string | null; notify: boolean;
};
export type Verification = {
  contractor_id: string; company: string; licence: string; mobile: string; trades: string[]; areas: string[];
  docs: Record<string, string>; status: 'pending' | 'verified' | 'rejected'; note: string | null; submitted_at: string;
};
export type Project = {
  id: string; owner_id: string; title: string; service: string; area: string; prop_type: string; budget: number; days: number;
  permit: string | null; design: boolean; description: string; photos: string[]; status: 'open' | 'closed' | 'awarded' | 'done';
  awarded_quote: string | null; awarded_to: string | null; award_price: number | null; stage: number; dispute_open: boolean;
  created_at: string; awarded_at: string | null;
};
export type Quote = {
  id: string; project_id: string; contractor_id: string; price: number; days: number; warranty: string;
  start_note: string | null; note: string; created_at: string; updated_at: string;
};
export type Milestone = {
  id: string; project_id: string; idx: number; title: string; pct: number; amount: number; unlock_stage: number;
  status: 'unfunded' | 'processing' | 'funded' | 'released' | 'refunded';
  funded_at?: string | null; released_at?: string | null;
};
export type Message = { id: string; project_id: string; contractor_id: string; sender_id: string; body: string; created_at: string };
export type Dispute = {
  id: string; project_id: string; raised_by: string; side: 'client' | 'contractor'; reason: string; held: number;
  status: 'open' | 'resolved'; resolution: 'refund' | 'rework' | 'release' | null; created_at: string;
};
