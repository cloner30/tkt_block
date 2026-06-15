import { describe, expect, it } from 'vitest';
import {
  blockToForm,
  buildBlockPayload,
  emptyBlockForm,
  validateBlockForm,
} from './blockFormUtils';
import type { FlightBlock } from '../types';

const sampleBlock: FlightBlock = {
  block_id: 'BLK-001',
  airline: 'Test Air',
  route: 'Mumbai-Delhi',
  departure_city: 'Mumbai',
  arrival_city: 'Delhi',
  outbound_date: '2026-12-01',
  outbound_routing: 'DIRECT',
  outbound_departure_time: '08:00:00',
  outbound_arrival_time: '10:00:00',
  outbound_flight_no: 'TA100',
  minimum_selling_price: 5000,
  total_seats: 50,
  created_date: '2026-01-01T00:00:00',
  status: 'ACTIVE',
};

describe('blockToForm', () => {
  it('maps API block fields to form state', () => {
    const form = blockToForm(sampleBlock);
    expect(form.airline).toBe('Test Air');
    expect(form.outbound_departure_time).toBe('08:00');
    expect(form.total_seats).toBe('50');
  });
});

describe('validateBlockForm', () => {
  it('requires core outbound fields', () => {
    const errors = validateBlockForm(emptyBlockForm);
    expect(errors.airline).toBeDefined();
    expect(errors.departure_city).toBeDefined();
    expect(errors.outbound_date).toBeDefined();
  });

  it('passes for a valid direct block form', () => {
    const form = blockToForm(sampleBlock);
    const errors = validateBlockForm(form);
    expect(Object.keys(errors)).toHaveLength(0);
  });

  it('rejects same departure and arrival city', () => {
    const form = {
      ...blockToForm(sampleBlock),
      arrival_city: 'Mumbai',
    };
    const errors = validateBlockForm(form);
    expect(errors.arrival_city).toContain('differ');
  });
});

describe('buildBlockPayload', () => {
  it('builds create payload from form', () => {
    const form = blockToForm(sampleBlock);
    const payload = buildBlockPayload(form);
    expect(payload.airline).toBe('Test Air');
    expect(payload.total_seats).toBe(50);
    expect(payload.minimum_selling_price).toBe(5000);
  });

  it('sends null return_date when clearing return on edit', () => {
    const form = blockToForm(sampleBlock);
    form.return_date = '';
    const payload = buildBlockPayload(form, true);
    expect(payload.return_date).toBeNull();
  });
});
