import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  allocationsApi,
  agentsApi,
  airlinesApi,
  blocksApi,
  getErrorMessage,
  requestsApi,
} from '../api/client';
import { useToast } from '../hooks/useToast';
import type { Agent, AgentRequest, Allocation, FlightBlock } from '../types';
import { CITIES, formatReturnRouteLine, formatRouteLine } from '../types';
import ConfirmModal from '../components/ConfirmModal';
import FulfillRequestModal from '../components/FulfillRequestModal';
import StatusBadge from '../components/StatusBadge';

type Tab = 'direct' | 'requests';

const emptyRequestForm = {
  agent_id: '',
  seats_requested: '',
  departure_city: '',
  arrival_city: '',
  outbound_date: '',
  return_date: '',
  hold_from_date: '',
  hold_until_date: '',
  notes: '',
};

export default function AllocateSeats() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: Tab = searchParams.get('tab') === 'requests' ? 'requests' : 'direct';

  const setTab = (tab: Tab) => {
    if (tab === 'direct') {
      searchParams.delete('tab');
    } else {
      searchParams.set('tab', tab);
    }
    setSearchParams(searchParams, { replace: true });
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-primary mb-6">Allocations & Requests</h2>

      <div className="flex gap-1 mb-6 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setTab('direct')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'direct'
              ? 'border-primary text-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Direct Allocation
        </button>
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'requests'
              ? 'border-primary text-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Agent Requests
        </button>
      </div>

      {activeTab === 'direct' ? <DirectAllocationTab /> : <AgentRequestsTab />}
    </div>
  );
}

function DirectAllocationTab() {
  const { showToast } = useToast();
  const [blocks, setBlocks] = useState<FlightBlock[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [airlineFilter, setAirlineFilter] = useState('');
  const [airlineOptions, setAirlineOptions] = useState<string[]>([]);
  const [selectedBlockId, setSelectedBlockId] = useState('');
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [form, setForm] = useState({
    agent_id: '',
    seats_allocated: '',
    hold_from_date: '',
    hold_until_date: '',
  });
  const [editingAlloc, setEditingAlloc] = useState<Allocation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Allocation | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedBlock = blocks.find((b) => b.block_id === selectedBlockId);
  const totalAllocated = allocations.reduce((sum, a) => sum + a.seats_allocated, 0);
  const remaining = selectedBlock ? selectedBlock.total_seats - totalAllocated : 0;
  const isBlockFull = selectedBlock && remaining <= 0;

  useEffect(() => {
    airlinesApi.list().then((res) => {
      setAirlineOptions(
        res.data.filter((a) => a.status === 'ACTIVE').map((a) => a.airline_name)
      );
    });
    agentsApi.list().then((res) => {
      setAgents(res.data.filter((a) => a.status === 'ACTIVE'));
    });
  }, []);

  useEffect(() => {
    loadBlocks();
  }, [airlineFilter]);

  const loadBlocks = async () => {
    const res = await blocksApi.list({
      airline: airlineFilter || undefined,
    });
    setBlocks(res.data.filter((b) => b.status === 'ACTIVE'));
  };

  useEffect(() => {
    if (selectedBlockId) {
      loadAllocations();
    } else {
      setAllocations([]);
    }
  }, [selectedBlockId]);

  const loadAllocations = async () => {
    const res = await allocationsApi.byBlock(selectedBlockId);
    setAllocations(res.data);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedBlockId) {
      showToast('Please select a block', 'warning');
      return;
    }

    const seats = Number(form.seats_allocated);
    if (seats <= 0) {
      showToast('Seats must be greater than 0', 'error');
      return;
    }

    const maxAllowed = editingAlloc
      ? remaining + editingAlloc.seats_allocated
      : remaining;

    if (seats > maxAllowed) {
      showToast(`Only ${maxAllowed} seats available`, 'warning');
      return;
    }

    setLoading(true);
    try {
      if (editingAlloc) {
        await allocationsApi.update(editingAlloc.allocation_id, {
          seats_allocated: seats,
          hold_from_date: form.hold_from_date,
          hold_until_date: form.hold_until_date,
        });
        showToast('Allocation updated');
      } else {
        await allocationsApi.add({
          block_id: selectedBlockId,
          agent_id: form.agent_id,
          seats_allocated: seats,
          hold_from_date: form.hold_from_date,
          hold_until_date: form.hold_until_date,
        });
        showToast('Seats allocated successfully');
      }
      setForm({ agent_id: '', seats_allocated: '', hold_from_date: '', hold_until_date: '' });
      setEditingAlloc(null);
      loadAllocations();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (alloc: Allocation) => {
    setEditingAlloc(alloc);
    setForm({
      agent_id: alloc.agent_id,
      seats_allocated: String(alloc.seats_allocated),
      hold_from_date: alloc.hold_from_date,
      hold_until_date: alloc.hold_until_date,
    });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await allocationsApi.delete(deleteTarget.allocation_id);
      showToast('Allocation removed');
      if (editingAlloc?.allocation_id === deleteTarget.allocation_id) {
        setEditingAlloc(null);
        setForm({ agent_id: '', seats_allocated: '', hold_from_date: '', hold_until_date: '' });
      }
      loadAllocations();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
    setDeleteTarget(null);
  };

  const allocatedAgentIds = allocations.map((a) => a.agent_id);

  return (
    <>
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h3 className="text-lg font-semibold text-primary mb-3">Select Block</h3>
        <select
          value={airlineFilter}
          onChange={(e) => {
            setAirlineFilter(e.target.value);
            setSelectedBlockId('');
            setEditingAlloc(null);
            setForm({ agent_id: '', seats_allocated: '', hold_from_date: '', hold_until_date: '' });
          }}
          className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg mb-4 text-sm"
        >
          <option value="">All Airlines</option>
          {airlineOptions.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select
          value={selectedBlockId}
          onChange={(e) => {
            setSelectedBlockId(e.target.value);
            setEditingAlloc(null);
            setForm({ agent_id: '', seats_allocated: '', hold_from_date: '', hold_until_date: '' });
          }}
          className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg mb-4"
        >
          <option value="">Choose a block...</option>
          {blocks.map((b) => (
            <option key={b.block_id} value={b.block_id}>
              {b.block_id} — {formatRouteLine(
                b.departure_city,
                b.arrival_city,
                b.outbound_routing,
                b.connection_city,
                b.route
              )}
              {b.return_date
                ? ` / ${formatReturnRouteLine(
                    b.departure_city,
                    b.arrival_city,
                    b.return_routing,
                    b.return_connection_city,
                    b.return_route
                  )}`
                : ''}{' '}
              ({b.outbound_date})
            </option>
          ))}
        </select>

        {selectedBlock && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-gray-500">Airline</span>
              <p className="font-medium">{selectedBlock.airline}</p>
            </div>
            <div className="sm:col-span-2">
              <span className="text-gray-500">Outbound Route</span>
              <p className="font-medium">
                {formatRouteLine(
                  selectedBlock.departure_city,
                  selectedBlock.arrival_city,
                  selectedBlock.outbound_routing,
                  selectedBlock.connection_city,
                  selectedBlock.route
                )}
              </p>
              {selectedBlock.return_date && (
                <>
                  <span className="text-gray-500 text-xs mt-2 block">Return Route</span>
                  <p className="font-medium text-sm">
                    {formatReturnRouteLine(
                      selectedBlock.departure_city,
                      selectedBlock.arrival_city,
                      selectedBlock.return_routing,
                      selectedBlock.return_connection_city,
                      selectedBlock.return_route
                    )}
                  </p>
                </>
              )}
            </div>
            <div>
              <span className="text-gray-500">Total Seats</span>
              <p className="font-medium">{selectedBlock.total_seats}</p>
            </div>
            <div>
              <span className="text-gray-500">Remaining</span>
              <p className={`font-medium ${remaining <= 5 ? 'text-red-600' : 'text-accent'}`}>
                {remaining}
              </p>
            </div>
          </div>
        )}

        {isBlockFull && (
          <div className="mt-4 px-4 py-2 bg-yellow-100 text-yellow-800 rounded-lg text-sm font-medium">
            Block Full — 100% allocated
          </div>
        )}
      </div>

      {selectedBlockId && !isBlockFull && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h3 className="text-lg font-semibold text-primary mb-3">
            {editingAlloc ? 'Edit Allocation' : 'Add Allocation'}
          </h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Agent</label>
              <select
                value={form.agent_id}
                onChange={(e) => setForm({ ...form, agent_id: e.target.value })}
                disabled={!!editingAlloc}
                className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg disabled:opacity-60"
                required
              >
                <option value="">Select agent...</option>
                {agents
                  .filter(
                    (a) =>
                      editingAlloc?.agent_id === a.agent_id ||
                      !allocatedAgentIds.includes(a.agent_id)
                  )
                  .map((a) => (
                    <option key={a.agent_id} value={a.agent_id}>
                      {a.agent_name} ({a.city})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Seats to Allocate
              </label>
              <input
                type="number"
                value={form.seats_allocated}
                onChange={(e) => setForm({ ...form, seats_allocated: e.target.value })}
                className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
                required
                min={1}
                max={editingAlloc ? remaining + editingAlloc.seats_allocated : remaining}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hold From</label>
              <input
                type="date"
                value={form.hold_from_date}
                onChange={(e) => setForm({ ...form, hold_from_date: e.target.value })}
                className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hold Until</label>
              <input
                type="date"
                value={form.hold_until_date}
                onChange={(e) => setForm({ ...form, hold_until_date: e.target.value })}
                className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
                required
              />
            </div>
            <div className="sm:col-span-2 flex gap-3">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50"
              >
                {loading ? 'Saving...' : editingAlloc ? 'Update' : 'Add Allocation'}
              </button>
              {editingAlloc && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAlloc(null);
                    setForm({ agent_id: '', seats_allocated: '', hold_from_date: '', hold_until_date: '' });
                  }}
                  className="px-4 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {selectedBlockId && (
        <div className="bg-white rounded-lg shadow overflow-x-auto">
          <h3 className="text-lg font-semibold text-primary p-4 border-b">Current Allocations</h3>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left">Agent</th>
                <th className="px-4 py-3 text-left">City</th>
                <th className="px-4 py-3 text-right">Seats</th>
                <th className="px-4 py-3 text-left">Hold Until</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {allocations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                    No allocations yet
                  </td>
                </tr>
              ) : (
                allocations.map((alloc) => (
                  <tr key={alloc.allocation_id} className="border-t hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{alloc.agent_name}</td>
                    <td className="px-4 py-3">{alloc.agent_city}</td>
                    <td className="px-4 py-3 text-right">{alloc.seats_allocated}</td>
                    <td className="px-4 py-3">{alloc.hold_until_date}</td>
                    <td className="px-4 py-3 text-center space-x-2">
                      <button
                        onClick={() => startEdit(alloc)}
                        className="text-accent hover:underline text-xs"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => setDeleteTarget(alloc)}
                        className="text-red-600 hover:underline text-xs"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        title="Remove Allocation"
        message={`Remove allocation for ${deleteTarget?.agent_name}?`}
        confirmLabel="Remove"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

function AgentRequestsTab() {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [requests, setRequests] = useState<AgentRequest[]>([]);
  const [form, setForm] = useState(emptyRequestForm);
  const [editingRequest, setEditingRequest] = useState<AgentRequest | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AgentRequest | null>(null);
  const [fulfillTarget, setFulfillTarget] = useState<AgentRequest | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [agentCityFilter, setAgentCityFilter] = useState(searchParams.get('city') || '');
  const [departureCityFilter, setDepartureCityFilter] = useState('');
  const [airlineFilter, setAirlineFilter] = useState('');
  const [airlineOptions, setAirlineOptions] = useState<string[]>([]);

  useEffect(() => {
    agentsApi.list().then((res) => {
      setAgents(res.data.filter((a) => a.status === 'ACTIVE'));
    });
    airlinesApi.list().then((res) => {
      setAirlineOptions(
        res.data.filter((a) => a.status === 'ACTIVE').map((a) => a.airline_name)
      );
    });
  }, []);

  useEffect(() => {
    loadRequests();
  }, [statusFilter, agentCityFilter, departureCityFilter, airlineFilter]);

  const loadRequests = async () => {
    const res = await requestsApi.list({
      status: statusFilter || undefined,
      agent_city: agentCityFilter || undefined,
      departure_city: departureCityFilter || undefined,
      airline: airlineFilter || undefined,
    });
    setRequests(res.data);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const seats = Number(form.seats_requested);
    if (seats <= 0) {
      showToast('Seats must be greater than 0', 'error');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        agent_id: form.agent_id,
        seats_requested: seats,
        departure_city: form.departure_city,
        arrival_city: form.arrival_city,
        outbound_date: form.outbound_date,
        return_date: form.return_date || undefined,
        hold_from_date: form.hold_from_date,
        hold_until_date: form.hold_until_date,
        notes: form.notes || undefined,
      };

      if (editingRequest) {
        await requestsApi.update(editingRequest.request_id, payload);
        showToast('Request updated');
      } else {
        await requestsApi.add(payload);
        showToast('Agent request created');
      }
      setForm(emptyRequestForm);
      setEditingRequest(null);
      loadRequests();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (req: AgentRequest) => {
    setEditingRequest(req);
    setForm({
      agent_id: req.agent_id,
      seats_requested: String(req.seats_requested),
      departure_city: req.departure_city,
      arrival_city: req.arrival_city,
      outbound_date: req.outbound_date,
      return_date: req.return_date || '',
      hold_from_date: req.hold_from_date,
      hold_until_date: req.hold_until_date,
      notes: req.notes || '',
    });
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    try {
      await requestsApi.cancel(cancelTarget.request_id);
      showToast('Request cancelled');
      if (editingRequest?.request_id === cancelTarget.request_id) {
        setEditingRequest(null);
        setForm(emptyRequestForm);
      }
      loadRequests();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
    setCancelTarget(null);
  };

  return (
    <>
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h3 className="text-lg font-semibold text-primary mb-3">
          {editingRequest ? 'Edit Agent Request' : 'Create Agent Request'}
        </h3>
        <p className="text-sm text-gray-500 mb-4">
          Record seat requirements without selecting a block. Assign a block when available.
        </p>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Agent</label>
            <select
              value={form.agent_id}
              onChange={(e) => setForm({ ...form, agent_id: e.target.value })}
              disabled={!!editingRequest}
              className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg disabled:opacity-60"
              required
            >
              <option value="">Select agent...</option>
              {agents.map((a) => (
                <option key={a.agent_id} value={a.agent_id}>
                  {a.agent_name} ({a.city})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Seats Requested</label>
            <input
              type="number"
              value={form.seats_requested}
              onChange={(e) => setForm({ ...form, seats_requested: e.target.value })}
              className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
              required
              min={1}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Departure City</label>
            <select
              value={form.departure_city}
              onChange={(e) => setForm({ ...form, departure_city: e.target.value })}
              className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
              required
            >
              <option value="">Select city...</option>
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Arrival City</label>
            <select
              value={form.arrival_city}
              onChange={(e) => setForm({ ...form, arrival_city: e.target.value })}
              className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
              required
            >
              <option value="">Select city...</option>
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Outbound Date</label>
            <input
              type="date"
              value={form.outbound_date}
              onChange={(e) => setForm({ ...form, outbound_date: e.target.value })}
              className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Return Date (optional)
            </label>
            <input
              type="date"
              value={form.return_date}
              onChange={(e) => setForm({ ...form, return_date: e.target.value })}
              className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Hold From</label>
            <input
              type="date"
              value={form.hold_from_date}
              onChange={(e) => setForm({ ...form, hold_from_date: e.target.value })}
              className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Hold Until</label>
            <input
              type="date"
              value={form.hold_until_date}
              onChange={(e) => setForm({ ...form, hold_until_date: e.target.value })}
              className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
              placeholder="Any special requirements..."
            />
          </div>
          <div className="sm:col-span-2 flex gap-3">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? 'Saving...' : editingRequest ? 'Update Request' : 'Create Request'}
            </button>
            {editingRequest && (
              <button
                type="button"
                onClick={() => {
                  setEditingRequest(null);
                  setForm(emptyRequestForm);
                }}
                className="px-4 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <div className="p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-primary">Agent Requests</h3>
          <div className="flex flex-wrap gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 bg-input border border-gray-300 rounded-lg text-sm"
            >
              <option value="PENDING">Pending</option>
              <option value="FULFILLED">Fulfilled</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="">All</option>
            </select>
            <select
              value={agentCityFilter}
              onChange={(e) => setAgentCityFilter(e.target.value)}
              className="px-3 py-1.5 bg-input border border-gray-300 rounded-lg text-sm"
            >
              <option value="">All Agent Cities</option>
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={departureCityFilter}
              onChange={(e) => setDepartureCityFilter(e.target.value)}
              className="px-3 py-1.5 bg-input border border-gray-300 rounded-lg text-sm"
            >
              <option value="">All Departure Cities</option>
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={airlineFilter}
              onChange={(e) => setAirlineFilter(e.target.value)}
              className="px-3 py-1.5 bg-input border border-gray-300 rounded-lg text-sm"
            >
              <option value="">All Airlines</option>
              {airlineOptions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left">Request ID</th>
              <th className="px-4 py-3 text-left">Agent</th>
              <th className="px-4 py-3 text-left">Agent City</th>
              <th className="px-4 py-3 text-left">Route</th>
              <th className="px-4 py-3 text-right">Seats</th>
              <th className="px-4 py-3 text-left">Travel Date</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {requests.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                  No requests found
                </td>
              </tr>
            ) : (
              requests.map((req) => (
                <tr key={req.request_id} className="border-t hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{req.request_id}</td>
                  <td className="px-4 py-3">{req.agent_name}</td>
                  <td className="px-4 py-3">{req.agent_city}</td>
                  <td className="px-4 py-3">
                    {req.departure_city} → {req.arrival_city}
                  </td>
                  <td className="px-4 py-3 text-right">{req.seats_requested}</td>
                  <td className="px-4 py-3">{req.outbound_date}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={req.status} />
                  </td>
                  <td className="px-4 py-3 text-center space-x-2">
                    {req.status === 'PENDING' && (
                      <>
                        <button
                          onClick={() => startEdit(req)}
                          className="text-accent hover:underline text-xs"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setFulfillTarget(req)}
                          className="text-primary hover:underline text-xs font-medium"
                        >
                          Assign Block
                        </button>
                        <button
                          onClick={() => setCancelTarget(req)}
                          className="text-red-600 hover:underline text-xs"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {req.status === 'FULFILLED' && req.block_id && (
                      <span className="text-xs text-gray-500">
                        {req.block_id}
                        {req.allocation_id && ` / ${req.allocation_id}`}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        open={!!cancelTarget}
        title="Cancel Request"
        message={`Cancel request ${cancelTarget?.request_id} for ${cancelTarget?.agent_name}?`}
        confirmLabel="Cancel Request"
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />

      <FulfillRequestModal
        request={fulfillTarget}
        onClose={() => setFulfillTarget(null)}
        onFulfilled={loadRequests}
      />
    </>
  );
}
