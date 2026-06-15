import type { FlightBlock, RoutingType } from '../types';
import { compareTimes } from '../types';

export const emptyBlockForm = {
  airline: '',
  route: '',
  return_route: '',
  departure_city: '',
  arrival_city: '',
  outbound_date: '',
  return_date: '',
  outbound_routing: 'DIRECT' as RoutingType,
  outbound_departure_time: '',
  outbound_arrival_time: '',
  outbound_flight_no: '',
  connection_city: '',
  connection_arrival_time: '',
  connection_departure_time: '',
  outbound_flight_no_2: '',
  return_routing: 'DIRECT' as RoutingType,
  return_departure_time: '',
  return_arrival_time: '',
  return_flight_no: '',
  return_connection_city: '',
  return_connection_arrival_time: '',
  return_connection_departure_time: '',
  return_flight_no_2: '',
  minimum_selling_price: '',
  total_seats: '',
};

export type BlockFormState = typeof emptyBlockForm;

function trimTime(t?: string): string {
  if (!t) return '';
  return t.slice(0, 5);
}

export function blockToForm(block: FlightBlock): BlockFormState {
  return {
    airline: block.airline,
    route: block.route,
    return_route: block.return_route ?? '',
    departure_city: block.departure_city,
    arrival_city: block.arrival_city,
    outbound_date: block.outbound_date,
    return_date: block.return_date ?? '',
    outbound_routing: block.outbound_routing,
    outbound_departure_time: trimTime(block.outbound_departure_time),
    outbound_arrival_time: trimTime(block.outbound_arrival_time),
    outbound_flight_no: block.outbound_flight_no,
    connection_city: block.connection_city ?? '',
    connection_arrival_time: trimTime(block.connection_arrival_time),
    connection_departure_time: trimTime(block.connection_departure_time),
    outbound_flight_no_2: block.outbound_flight_no_2 ?? '',
    return_routing: block.return_routing ?? 'DIRECT',
    return_departure_time: trimTime(block.return_departure_time),
    return_arrival_time: trimTime(block.return_arrival_time),
    return_flight_no: block.return_flight_no ?? '',
    return_connection_city: block.return_connection_city ?? '',
    return_connection_arrival_time: trimTime(block.return_connection_arrival_time),
    return_connection_departure_time: trimTime(block.return_connection_departure_time),
    return_flight_no_2: block.return_flight_no_2 ?? '',
    minimum_selling_price: String(block.minimum_selling_price ?? ''),
    total_seats: String(block.total_seats),
  };
}

export function validateBlockForm(form: BlockFormState): Record<string, string> {
  const errs: Record<string, string> = {};
  if (!form.airline) errs.airline = 'Required';
  if (!form.route) errs.route = 'Required';
  if (!form.departure_city) errs.departure_city = 'Required';
  if (!form.arrival_city) errs.arrival_city = 'Required';
  if (form.departure_city && form.arrival_city && form.departure_city === form.arrival_city) {
    errs.arrival_city = 'Must differ from departure city';
  }
  if (!form.outbound_date) errs.outbound_date = 'Required';
  if (!form.outbound_departure_time) errs.outbound_departure_time = 'Required';
  if (!form.outbound_flight_no) errs.outbound_flight_no = 'Required';
  if (!form.minimum_selling_price || Number(form.minimum_selling_price) <= 0) {
    errs.minimum_selling_price = 'Must be greater than 0';
  }
  if (!form.total_seats || Number(form.total_seats) <= 0) {
    errs.total_seats = 'Must be greater than 0';
  }
  if (form.return_date && form.outbound_date && form.return_date <= form.outbound_date) {
    errs.return_date = 'Must be after outbound date';
  }

  if (form.outbound_routing === 'DIRECT') {
    if (!form.outbound_arrival_time) errs.outbound_arrival_time = 'Required';
    const cmp = compareTimes(form.outbound_departure_time, form.outbound_arrival_time);
    if (cmp != null && cmp >= 0) errs.outbound_arrival_time = 'Must be after departure time';
  } else {
    if (!form.connection_arrival_time) errs.connection_arrival_time = 'Required';
    if (!form.connection_city) errs.connection_city = 'Required';
    if (!form.connection_departure_time) errs.connection_departure_time = 'Required';
    if (!form.outbound_arrival_time) errs.outbound_arrival_time = 'Required';
    if (!form.outbound_flight_no_2) errs.outbound_flight_no_2 = 'Required';

    const leg1 = compareTimes(form.outbound_departure_time, form.connection_arrival_time);
    if (leg1 != null && leg1 >= 0) errs.connection_arrival_time = 'Must be after leg 1 departure';
    const layover = compareTimes(form.connection_arrival_time, form.connection_departure_time);
    if (layover != null && layover >= 0) errs.connection_departure_time = 'Must be after connection arrival';
    const leg2 = compareTimes(form.connection_departure_time, form.outbound_arrival_time);
    if (leg2 != null && leg2 >= 0) errs.outbound_arrival_time = 'Must be after connection departure';
  }

  if (form.return_date) {
    if (!form.return_route) errs.return_route = 'Required';
    if (!form.return_departure_time) errs.return_departure_time = 'Required';
    if (!form.return_flight_no) errs.return_flight_no = 'Required';

    if (form.return_routing === 'DIRECT') {
      if (!form.return_arrival_time) errs.return_arrival_time = 'Required';
      const cmp = compareTimes(form.return_departure_time, form.return_arrival_time);
      if (cmp != null && cmp >= 0) errs.return_arrival_time = 'Must be after departure time';
    } else {
      if (!form.return_connection_arrival_time) errs.return_connection_arrival_time = 'Required';
      if (!form.return_connection_city) errs.return_connection_city = 'Required';
      if (!form.return_connection_departure_time) errs.return_connection_departure_time = 'Required';
      if (!form.return_arrival_time) errs.return_arrival_time = 'Required';
      if (!form.return_flight_no_2) errs.return_flight_no_2 = 'Required';

      const leg1 = compareTimes(form.return_departure_time, form.return_connection_arrival_time);
      if (leg1 != null && leg1 >= 0) errs.return_connection_arrival_time = 'Must be after leg 1 departure';
      const layover = compareTimes(
        form.return_connection_arrival_time,
        form.return_connection_departure_time
      );
      if (layover != null && layover >= 0) {
        errs.return_connection_departure_time = 'Must be after connection arrival';
      }
      const leg2 = compareTimes(form.return_connection_departure_time, form.return_arrival_time);
      if (leg2 != null && leg2 >= 0) errs.return_arrival_time = 'Must be after connection departure';
    }
  }

  return errs;
}

export function buildBlockPayload(form: BlockFormState, isEdit = false): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    airline: form.airline,
    route: form.route,
    departure_city: form.departure_city,
    arrival_city: form.arrival_city,
    outbound_date: form.outbound_date,
    outbound_routing: form.outbound_routing,
    outbound_departure_time: form.outbound_departure_time,
    outbound_arrival_time: form.outbound_arrival_time,
    outbound_flight_no: form.outbound_flight_no,
    minimum_selling_price: Number(form.minimum_selling_price),
    total_seats: Number(form.total_seats),
  };

  if (form.return_date) {
    payload.return_date = form.return_date;
    payload.return_route = form.return_route;
    payload.return_routing = form.return_routing;
    payload.return_departure_time = form.return_departure_time;
    payload.return_arrival_time = form.return_arrival_time;
    payload.return_flight_no = form.return_flight_no;
  } else if (isEdit) {
    payload.return_date = null;
  }

  if (form.outbound_routing === 'ONE_STOP') {
    payload.connection_city = form.connection_city;
    payload.connection_arrival_time = form.connection_arrival_time;
    payload.connection_departure_time = form.connection_departure_time;
    payload.outbound_flight_no_2 = form.outbound_flight_no_2;
  }

  if (form.return_date && form.return_routing === 'ONE_STOP') {
    payload.return_connection_city = form.return_connection_city;
    payload.return_connection_arrival_time = form.return_connection_arrival_time;
    payload.return_connection_departure_time = form.return_connection_departure_time;
    payload.return_flight_no_2 = form.return_flight_no_2;
  }

  return payload;
}
