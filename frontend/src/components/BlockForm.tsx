import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { blocksApi, airlinesApi, getErrorMessage } from '../api/client';
import { useToast } from '../hooks/useToast';
import {
  blockToForm,
  buildBlockPayload,
  emptyBlockForm,
  validateBlockForm,
  type BlockFormState,
} from '../lib/blockFormUtils';
import type { FlightBlock } from '../types';
import {
  CITIES,
  formatReturnRouteLine,
  formatRouteLine,
  suggestRouteCode,
  type RoutingType,
} from '../types';

function LegCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-4">
      <h4 className="text-sm font-semibold text-gray-700">{title}</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
    </div>
  );
}

function RoutePreview({ label, line }: { label: string; line: string }) {
  return (
    <div className="sm:col-span-2 rounded-lg bg-primary/5 border border-primary/10 px-3 py-2">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-sm font-medium text-primary">{line || '—'}</p>
    </div>
  );
}

interface BlockFormProps {
  mode: 'create' | 'edit';
  blockId?: string;
  initialBlock?: FlightBlock;
  onSuccess: (blockId: string) => void;
  onCancel: () => void;
}

export default function BlockForm({
  mode,
  blockId,
  initialBlock,
  onSuccess,
  onCancel,
}: BlockFormProps) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<BlockFormState>(emptyBlockForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [routeTouched, setRouteTouched] = useState(mode === 'edit');
  const [returnRouteTouched, setReturnRouteTouched] = useState(mode === 'edit');
  const [airlineOptions, setAirlineOptions] = useState<string[]>([]);

  useEffect(() => {
    airlinesApi.list().then((res) => {
      setAirlineOptions(
        res.data.filter((a) => a.status === 'ACTIVE').map((a) => a.airline_name)
      );
    });
  }, []);

  useEffect(() => {
    if (initialBlock) {
      setForm(blockToForm(initialBlock));
    }
  }, [initialBlock]);

  useEffect(() => {
    if (routeTouched) return;
    const suggested = suggestRouteCode(
      form.departure_city,
      form.arrival_city,
      form.outbound_routing,
      form.connection_city
    );
    if (suggested) {
      setForm((prev) => ({ ...prev, route: suggested }));
    }
  }, [
    form.departure_city,
    form.arrival_city,
    form.outbound_routing,
    form.connection_city,
    routeTouched,
  ]);

  useEffect(() => {
    if (!form.return_date) return;
    if (returnRouteTouched) return;
    const suggested = suggestRouteCode(
      form.arrival_city,
      form.departure_city,
      form.return_routing,
      form.return_connection_city
    );
    if (suggested) {
      setForm((prev) => ({ ...prev, return_route: suggested }));
    }
  }, [
    form.return_date,
    form.arrival_city,
    form.departure_city,
    form.return_routing,
    form.return_connection_city,
    returnRouteTouched,
  ]);

  const outboundPreview = formatRouteLine(
    form.departure_city,
    form.arrival_city,
    form.outbound_routing,
    form.connection_city,
    form.route
  );

  const returnPreview = form.return_date
    ? formatReturnRouteLine(
        form.departure_city,
        form.arrival_city,
        form.return_routing,
        form.return_connection_city,
        form.return_route
      )
    : '';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validateBlockForm(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      const payload = buildBlockPayload(form, mode === 'edit');
      if (mode === 'edit' && blockId) {
        const res = await blocksApi.update(blockId, payload);
        showToast(`Block ${res.data.block_id} updated successfully`);
        onSuccess(res.data.block_id);
      } else {
        const res = await blocksApi.add(payload);
        showToast(`Block ${res.data.block_id} created successfully`);
        onSuccess(res.data.block_id);
      }
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const set = (key: keyof BlockFormState, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'return_date' && !value) {
        next.return_route = '';
        next.return_routing = 'DIRECT';
        next.return_departure_time = '';
        next.return_arrival_time = '';
        next.return_flight_no = '';
        next.return_connection_city = '';
        next.return_connection_arrival_time = '';
        next.return_connection_departure_time = '';
        next.return_flight_no_2 = '';
        setReturnRouteTouched(false);
      }
      return next;
    });
  };

  const setRouting = (key: 'outbound_routing' | 'return_routing', value: RoutingType) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'outbound_routing') {
        if (value === 'DIRECT') {
          next.connection_city = '';
          next.connection_arrival_time = '';
          next.connection_departure_time = '';
          next.outbound_flight_no_2 = '';
        }
      } else if (value === 'DIRECT') {
        next.return_connection_city = '';
        next.return_connection_arrival_time = '';
        next.return_connection_departure_time = '';
        next.return_flight_no_2 = '';
      }
      return next;
    });
  };

  const field = (
    label: string,
    key: keyof BlockFormState,
    type = 'text',
    options?: string[]
  ) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {options ? (
        <select
          value={form[key]}
          onChange={(e) => set(key, e.target.value)}
          className={`w-full px-3 py-2.5 bg-input border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent ${
            errors[key] ? 'border-red-500' : 'border-gray-300'
          }`}
        >
          <option value="">Select...</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={type}
          value={form[key]}
          onChange={(e) => {
            if (key === 'route') setRouteTouched(true);
            if (key === 'return_route') setReturnRouteTouched(true);
            set(key, e.target.value);
          }}
          className={`w-full px-3 py-2.5 bg-input border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent ${
            errors[key] ? 'border-red-500' : 'border-gray-300'
          }`}
        />
      )}
      {errors[key] && <p className="text-red-500 text-xs mt-1">{errors[key]}</p>}
    </div>
  );

  const routingToggle = (
    label: string,
    key: 'outbound_routing' | 'return_routing'
  ) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <div className="flex gap-2">
        {(['DIRECT', 'ONE_STOP'] as RoutingType[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRouting(key, r)}
            className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium border transition-colors ${
              form[key] === r
                ? 'bg-primary text-white border-primary'
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            {r === 'DIRECT' ? 'Direct' : '1 Stop'}
          </button>
        ))}
      </div>
    </div>
  );

  const destCity = form.arrival_city || 'destination';
  const homeCity = form.departure_city || 'home';
  const outboundHub = form.connection_city || 'connection';
  const returnHub = form.return_connection_city || 'connection';

  const outboundLegs =
    form.outbound_routing === 'DIRECT' ? (
      <LegCard title={`Flight — ${form.departure_city || '…'} to ${destCity}`}>
        {field(`Depart ${form.departure_city || 'origin'}`, 'outbound_departure_time', 'time')}
        {field(`Arrive ${destCity}`, 'outbound_arrival_time', 'time')}
        {field('Flight #', 'outbound_flight_no')}
      </LegCard>
    ) : (
      <div className="space-y-4">
        <LegCard title={`Leg 1 — ${form.departure_city || '…'} to ${outboundHub}`}>
          {field(`Depart ${form.departure_city || 'origin'}`, 'outbound_departure_time', 'time')}
          {field(`Arrive ${outboundHub}`, 'connection_arrival_time', 'time')}
          {field('Flight # (Leg 1)', 'outbound_flight_no')}
        </LegCard>
        <LegCard title={`Connection — ${outboundHub}`}>
          {field('Connection City', 'connection_city', 'text', CITIES)}
          {field(`Depart ${outboundHub}`, 'connection_departure_time', 'time')}
        </LegCard>
        <LegCard title={`Leg 2 — ${outboundHub} to ${destCity}`}>
          {field(`Arrive ${destCity}`, 'outbound_arrival_time', 'time')}
          {field('Flight # (Leg 2)', 'outbound_flight_no_2')}
        </LegCard>
      </div>
    );

  const returnLegs =
    form.return_routing === 'DIRECT' ? (
      <LegCard title={`Flight — ${destCity} to ${homeCity}`}>
        {field(`Depart ${destCity}`, 'return_departure_time', 'time')}
        {field(`Arrive ${homeCity}`, 'return_arrival_time', 'time')}
        {field('Flight #', 'return_flight_no')}
      </LegCard>
    ) : (
      <div className="space-y-4">
        <LegCard title={`Leg 1 — ${destCity} to ${returnHub}`}>
          {field(`Depart ${destCity}`, 'return_departure_time', 'time')}
          {field(`Arrive ${returnHub}`, 'return_connection_arrival_time', 'time')}
          {field('Flight # (Leg 1)', 'return_flight_no')}
        </LegCard>
        <LegCard title={`Connection — ${returnHub}`}>
          {field('Connection City', 'return_connection_city', 'text', CITIES)}
          {field(`Depart ${returnHub}`, 'return_connection_departure_time', 'time')}
        </LegCard>
        <LegCard title={`Leg 2 — ${returnHub} to ${homeCity}`}>
          {field(`Arrive ${homeCity}`, 'return_arrival_time', 'time')}
          {field('Flight # (Leg 2)', 'return_flight_no_2')}
        </LegCard>
      </div>
    );

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-4 sm:p-6 space-y-6">
      <section>
        <h3 className="text-sm font-semibold text-primary uppercase tracking-wide mb-3">Route</h3>
        <div className="space-y-4">
          {field('Airline', 'airline', 'text', airlineOptions)}
          <div className="rounded-lg border border-gray-200 p-4 space-y-4">
            <h4 className="text-sm font-semibold text-gray-700">Outbound Route</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field('Departure City', 'departure_city', 'text', CITIES)}
              {field('Arrival City', 'arrival_city', 'text', CITIES)}
              {field('Outbound Route Code', 'route')}
              <RoutePreview label="Outbound preview" line={outboundPreview} />
            </div>
          </div>
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-primary uppercase tracking-wide mb-3">
          Outbound Itinerary
        </h3>
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {routingToggle('Routing', 'outbound_routing')}
            {field('Outbound Date', 'outbound_date', 'date')}
          </div>
          {outboundLegs}
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-primary uppercase tracking-wide mb-3">
          Return Itinerary (optional)
        </h3>
        <div className="space-y-4">
          {field('Return Date', 'return_date', 'date')}
          {form.return_date && (
            <>
              <div className="rounded-lg border border-gray-200 p-4 space-y-4">
                <h4 className="text-sm font-semibold text-gray-700">Return Route</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {field('Return Route Code', 'return_route')}
                  <RoutePreview label="Return preview" line={returnPreview} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {routingToggle('Return Routing', 'return_routing')}
              </div>
              {returnLegs}
            </>
          )}
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-primary uppercase tracking-wide mb-3">Pricing</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {field('Minimum Selling Price (per seat)', 'minimum_selling_price', 'number')}
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-primary uppercase tracking-wide mb-3">Capacity</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {field('Total Seats', 'total_seats', 'number')}
        </div>
      </section>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50"
        >
          {loading
            ? mode === 'edit'
              ? 'Saving...'
              : 'Creating...'
            : mode === 'edit'
              ? 'Save Changes'
              : 'Create Block'}
        </button>
      </div>
    </form>
  );
}
