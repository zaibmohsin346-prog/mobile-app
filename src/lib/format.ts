export const aed = (n: number | null | undefined) => 'AED ' + Math.round(Number(n) || 0).toLocaleString('en-US');
// Projects posted without a budget: agreed at the site visit instead.
export const SITE_VISIT_BUDGET = 100;
export const SITE_VISIT_DAYS = 999;
export const budgetText = (n: number | null | undefined) => (Number(n) <= SITE_VISIT_BUDGET ? 'At site visit' : aed(n));
export const daysText = (d: number) => (d >= SITE_VISIT_DAYS ? 'At site visit' : `${d} days`);
export const STAGES = ['Site visit', 'Materials', 'Work in progress', 'Snagging', 'Handover'];
export const SERVICES = [
  'Kitchen renovation', 'Bathroom renovation', 'Full home renovation', 'Interior design & lighting', 'Office & commercial fit-out',
  'Joinery & carpentry', 'Smart home upgrades', 'AC / MEP', 'Plumbing', 'Electrical', 'Painting', 'Annual maintenance',
  'Landscaping', 'Swimming pools', 'Pergolas & shades', 'Facade & cladding',
];
export const AREAS = ['Dubai Marina', 'Jumeirah', 'Palm Jumeirah', 'Business Bay', 'Downtown', 'Al Barsha', 'JVC', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah'];
export const PROP_TYPES = ['Villa', 'Apartment', 'Office', 'Hotel', 'Retail'];
export const TRADES = ['Renovation', 'Fit-out', 'Kitchens', 'Bathrooms', 'Joinery', 'AC & MEP', 'Electrical', 'Plumbing', 'Painting', 'Tiling', 'Landscaping', 'Pools'];
export const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain'];
export const UAE_MOBILE = /^(\+9715|05)\d{8}$/;

export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
export const time = (iso: string) => new Date(iso).toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' });
/** WhatsApp link for a UAE number, or null. */
export const waLink = (m?: string | null) => (m && UAE_MOBILE.test(m) ? 'https://wa.me/' + m.replace(/^\+/, '').replace(/^0/, '971') : null);
