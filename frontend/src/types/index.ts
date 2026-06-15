export interface User {
  username: string;
  role: 'ADMIN' | 'STAFF';
  is_active: boolean;
  must_change_password?: boolean;
}

export interface StaffUser {
  username: string;
  role: 'ADMIN' | 'STAFF';
  is_active: boolean;
  created_date: string;
}

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'FULFILL' | 'CANCEL';
export type AuditEntityType = 'BLOCK' | 'AGENT' | 'AIRLINE' | 'ALLOCATION' | 'REQUEST' | 'USER';

export interface AuditLog {
  id: string;
  action: AuditAction;
  entity_type: AuditEntityType;
  entity_id: string;
  username: string;
  summary: string;
  changes?: Record<string, unknown>;
  timestamp: string;
}

export type RoutingType = 'DIRECT' | 'ONE_STOP';

export interface FlightBlock {
  block_id: string;
  airline: string;
  route: string;
  departure_city: string;
  arrival_city: string;
  outbound_date: string;
  return_date?: string;
  return_route?: string;
  outbound_flight_no: string;
  return_flight_no?: string;
  outbound_routing: RoutingType;
  outbound_departure_time?: string;
  outbound_arrival_time?: string;
  connection_city?: string;
  connection_arrival_time?: string;
  connection_departure_time?: string;
  outbound_flight_no_2?: string;
  return_routing?: RoutingType;
  return_departure_time?: string;
  return_arrival_time?: string;
  return_connection_city?: string;
  return_connection_arrival_time?: string;
  return_connection_departure_time?: string;
  return_flight_no_2?: string;
  minimum_selling_price?: number;
  total_seats: number;
  created_date: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CLOSED';
}

export interface Airline {
  airline_id: string;
  airline_name: string;
  status: 'ACTIVE' | 'INACTIVE';
  created_date: string;
}

export interface Agent {
  agent_id: string;
  agent_name: string;
  city: string;
  phone: string;
  email: string;
  commission_rate?: number;
  status: 'ACTIVE' | 'INACTIVE';
  created_date: string;
}

export interface Allocation {
  allocation_id: string;
  block_id: string;
  agent_id: string;
  seats_allocated: number;
  hold_from_date: string;
  hold_until_date: string;
  status: 'ACTIVE' | 'EXPIRED';
  created_date: string;
  allocation_date: string;
  available_seats?: number;
  agent_name?: string;
  agent_city?: string;
  agent_phone?: string;
}

export interface DashboardBlock {
  block_id: string;
  airline: string;
  route: string;
  departure_city: string;
  arrival_city: string;
  departure_date: string;
  return_date?: string;
  return_route?: string;
  return_routing?: RoutingType;
  return_connection_city?: string;
  outbound_routing: RoutingType;
  outbound_departure_time?: string;
  outbound_arrival_time?: string;
  minimum_selling_price?: number;
  total_seats: number;
  total_allocated: number;
  available: number;
  status: 'ACTIVE' | 'EXPIRED' | 'CLOSED';
  agents_allocated: { agent_id: string; agent_name: string; seats: number }[];
}

export interface DashboardSummary {
  total_blocks: number;
  total_seats: number;
  total_allocated: number;
  total_available: number;
}

export interface AgentRequest {
  request_id: string;
  agent_id: string;
  seats_requested: number;
  departure_city: string;
  arrival_city: string;
  outbound_date: string;
  return_date?: string;
  hold_from_date: string;
  hold_until_date: string;
  status: 'PENDING' | 'FULFILLED' | 'CANCELLED';
  block_id?: string;
  allocation_id?: string;
  notes?: string;
  created_date: string;
  fulfilled_date?: string;
  agent_name?: string;
  agent_city?: string;
  agent_phone?: string;
}

export interface CityRequirementSummary {
  city: string;
  pending_requests: number;
  total_seats_requested: number;
}

export interface RequestSummary {
  total_pending_requests: number;
  total_seats_requested: number;
  by_agent_city: CityRequirementSummary[];
  by_departure_city: CityRequirementSummary[];
}

export interface MatchingBlock {
  block_id: string;
  airline: string;
  route: string;
  departure_city: string;
  arrival_city: string;
  outbound_date: string;
  return_date?: string;
  return_route?: string;
  return_routing?: RoutingType;
  return_connection_city?: string;
  outbound_routing: RoutingType;
  outbound_departure_time?: string;
  outbound_arrival_time?: string;
  minimum_selling_price?: number;
  total_seats: number;
  available_seats: number;
  is_match: boolean;
}

export const CITIES = [
  'Mumbai',
  'Delhi',
  'Bangalore',
  'Chennai',
  'Hyderabad',
  'Kolkata',
  'Tehran',
  'Mashad',
  'Najaf',
  'Baghdad',
  'Muscat',
  'Amman',
  'Kuwait',
];

export function parseTimeToMinutes(time?: string | null): number | null {
  if (!time) return null;
  const match = String(time).match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
}

export function formatTime(time?: string | null): string {
  if (!time) return '—';
  const match = String(time).match(/(\d{1,2}):(\d{2})/);
  if (!match) return '—';
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

export function isOvernight(dep?: string | null, arr?: string | null): boolean {
  const d = parseTimeToMinutes(dep);
  const a = parseTimeToMinutes(arr);
  if (d == null || a == null) return false;
  return a <= d;
}

export function formatTimeRange(dep?: string | null, arr?: string | null): string {
  if (!dep && !arr) return '—';
  if (!dep) return formatTime(arr);
  if (!arr) return formatTime(dep);
  const overnight = isOvernight(dep, arr);
  return `${formatTime(dep)} – ${formatTime(arr)}${overnight ? ' (+1)' : ''}`;
}

export function formatLayoverDuration(arr?: string | null, dep?: string | null): string {
  const a = parseTimeToMinutes(arr);
  const d = parseTimeToMinutes(dep);
  if (a == null || d == null || d <= a) return '';
  const mins = d - a;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

export function compareTimes(a?: string, b?: string): number | null {
  const ma = parseTimeToMinutes(a);
  const mb = parseTimeToMinutes(b);
  if (ma == null || mb == null) return null;
  return ma - mb;
}

export function formatPrice(price?: number): string {
  if (price == null) return 'Not set';
  return price.toLocaleString();
}

export function routingLabel(routing: RoutingType): string {
  return routing === 'ONE_STOP' ? '1 Stop' : 'Direct';
}

export function formatRouteLine(
  departure: string,
  arrival: string,
  routing?: RoutingType,
  connection?: string,
  route?: string
): string {
  let hub = connection;
  if (!hub && routing === 'ONE_STOP' && route) {
    const parts = route.split('-');
    if (parts.length >= 3) {
      hub = parts.slice(1, -1).join('-');
    }
  }
  if (routing === 'ONE_STOP' && hub) {
    return `${departure} → ${hub} → ${arrival}`;
  }
  return `${departure} → ${arrival}`;
}

/** Return leg: starts at away city (arrival_city), ends at home city (departure_city). */
export function formatReturnRouteLine(
  homeCity: string,
  awayCity: string,
  returnRouting?: RoutingType,
  returnConnection?: string,
  returnRoute?: string
): string {
  let hub = returnConnection;
  if (!hub && returnRouting === 'ONE_STOP' && returnRoute) {
    const parts = returnRoute.split('-');
    if (parts.length >= 3) {
      hub = parts.slice(1, -1).join('-');
    }
  }
  if (returnRouting === 'ONE_STOP' && hub) {
    return `${awayCity} → ${hub} → ${homeCity}`;
  }
  return `${awayCity} → ${homeCity}`;
}

export function suggestRouteCode(
  from: string,
  to: string,
  routing: RoutingType,
  connection?: string
): string {
  if (!from || !to) return '';
  if (routing === 'ONE_STOP' && connection) {
    return `${from}-${connection}-${to}`;
  }
  return `${from}-${to}`;
}
