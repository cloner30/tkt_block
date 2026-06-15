import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { blocksApi, dashboardApi, getErrorMessage, requestsApi, airlinesApi } from '../api/client';
import { useToast } from '../hooks/useToast';
import type { DashboardBlock, DashboardSummary, RequestSummary } from '../types';
import { CITIES, formatPrice, formatReturnRouteLine, formatRouteLine, formatTimeRange, routingLabel } from '../types';
import StatusBadge from '../components/StatusBadge';
import MinPriceBadge from '../components/MinPriceBadge';
import ConfirmModal from '../components/ConfirmModal';

export default function Dashboard() {
  const { showToast } = useToast();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [requestSummary, setRequestSummary] = useState<RequestSummary | null>(null);
  const [blocks, setBlocks] = useState<DashboardBlock[]>([]);
  const [city, setCity] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [airline, setAirline] = useState('');
  const [airlineOptions, setAirlineOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [closeTarget, setCloseTarget] = useState<string | null>(null);

  useEffect(() => {
    airlinesApi.list().then((res) => {
      setAirlineOptions(
        res.data.filter((a) => a.status === 'ACTIVE').map((a) => a.airline_name)
      );
    });
  }, []);

  useEffect(() => {
    loadData();
  }, [city, status, airline]);

  const loadData = async () => {
    setLoading(true);
    try {
      const cityParam = city || undefined;
      const statusParam = status || undefined;
      const airlineParam = airline || undefined;
      const [summaryRes, blocksRes, reqSummaryRes] = await Promise.all([
        dashboardApi.summary(cityParam, statusParam, airlineParam),
        dashboardApi.blocks(cityParam, statusParam, airlineParam),
        requestsApi.summary(cityParam),
      ]);
      setSummary(summaryRes.data);
      setBlocks(blocksRes.data);
      setRequestSummary(reqSummaryRes.data);
    } finally {
      setLoading(false);
    }
  };

  const handleCloseBlock = async () => {
    if (!closeTarget) return;
    try {
      await blocksApi.delete(closeTarget);
      showToast('Block closed');
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
    setCloseTarget(null);
  };

  const metrics = [
    { label: 'Total Blocks', value: summary?.total_blocks ?? 0 },
    { label: 'Total Seats', value: summary?.total_seats ?? 0 },
    { label: 'Seats Allocated', value: summary?.total_allocated ?? 0 },
    { label: 'Seats Available', value: summary?.total_available ?? 0 },
  ];

  const requestMetrics = [
    { label: 'Pending Requests', value: requestSummary?.total_pending_requests ?? 0 },
    { label: 'Seats Requested', value: requestSummary?.total_seats_requested ?? 0 },
  ];

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-primary">Dashboard</h2>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full sm:w-auto px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
          >
            <option value="ACTIVE">Active Blocks</option>
            <option value="EXPIRED">Expired Blocks</option>
            <option value="CLOSED">Closed Blocks</option>
            <option value="ALL">All Blocks</option>
          </select>
          <select
            value={airline}
            onChange={(e) => setAirline(e.target.value)}
            className="w-full sm:w-auto px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
          >
            <option value="">All Airlines</option>
            {airlineOptions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full sm:w-auto px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
          >
            <option value="">All Cities</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="bg-white rounded-lg shadow p-3 sm:p-4 border-l-4 border-accent"
          >
            <p className="text-xs sm:text-sm text-gray-500 leading-tight">{m.label}</p>
            <p className="text-xl sm:text-2xl font-bold text-primary mt-1">{m.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-6 sm:mb-8">
        {requestMetrics.map((m) => (
          <div
            key={m.label}
            className="bg-white rounded-lg shadow p-3 sm:p-4 border-l-4 border-yellow-500"
          >
            <p className="text-xs sm:text-sm text-gray-500 leading-tight">{m.label}</p>
            <p className="text-xl sm:text-2xl font-bold text-primary mt-1">{m.value}</p>
          </div>
        ))}
      </div>

      {(requestSummary?.by_agent_city.length ?? 0) > 0 ||
      (requestSummary?.by_departure_city.length ?? 0) > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6 sm:mb-8">
          <RequirementPanel
            title="Pending Requirements by Agent City"
            data={requestSummary?.by_agent_city ?? []}
            cityFilter={city}
            linkTab="requests"
          />
          <RequirementPanel
            title="Pending Requirements by Departure City"
            data={requestSummary?.by_departure_city ?? []}
            cityFilter={city}
            linkTab="requests"
          />
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow p-4 mb-6 sm:mb-8 text-center text-gray-500 text-sm">
          No pending agent requests.{' '}
          <Link to="/allocations?tab=requests" className="text-accent hover:underline">
            Create a request
          </Link>
        </div>
      )}

      {loading ? (
        <p className="text-gray-500 text-center py-8">Loading blocks...</p>
      ) : blocks.length === 0 ? (
        <p className="text-gray-500 text-center py-8 bg-white rounded-lg shadow">
          No blocks found
        </p>
      ) : (
        <>
          <div className="lg:hidden space-y-3">
            {blocks.map((block) => (
              <div
                key={block.block_id}
                className="bg-white rounded-lg shadow p-4 border border-gray-100"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-primary">{block.block_id}</p>
                    <p className="text-sm text-gray-600 truncate">
                      {block.airline} &middot;{' '}
                      {formatRouteLine(
                        block.departure_city,
                        block.arrival_city,
                        block.outbound_routing,
                        undefined,
                        block.route
                      )}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {routingLabel(block.outbound_routing)} ·{' '}
                      {formatTimeRange(
                        block.outbound_departure_time,
                        block.outbound_arrival_time
                      )}
                    </p>
                    {block.return_date && (
                      <p className="text-xs text-gray-500 mt-0.5">
                        Return:{' '}
                        {formatReturnRouteLine(
                          block.departure_city,
                          block.arrival_city,
                          block.return_routing,
                          block.return_connection_city,
                          block.return_route
                        )}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={block.status} />
                </div>
                <div className="mb-2">
                  <MinPriceBadge price={block.minimum_selling_price} />
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-sm mb-3">
                  <div className="bg-gray-50 rounded p-2">
                    <p className="font-bold text-primary">{block.total_seats}</p>
                    <p className="text-xs text-gray-500">Total</p>
                  </div>
                  <div className="bg-gray-50 rounded p-2">
                    <p className="font-bold text-accent">{block.total_allocated}</p>
                    <p className="text-xs text-gray-500">Allocated</p>
                  </div>
                  <div className="bg-gray-50 rounded p-2">
                    <p className="font-bold text-green-600">{block.available}</p>
                    <p className="text-xs text-gray-500">Available</p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm gap-2">
                  <span className="text-gray-500">{block.departure_date}</span>
                  <div className="flex items-center gap-2">
                    {block.status === 'ACTIVE' && (
                      <>
                        <Link
                          to={`/blocks/${block.block_id}/edit`}
                          className="text-primary hover:underline font-medium"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => setCloseTarget(block.block_id)}
                          className="text-red-600 hover:underline font-medium"
                        >
                          Close
                        </button>
                      </>
                    )}
                    <Link
                      to={`/blocks/${block.block_id}`}
                      className="text-accent font-medium hover:underline"
                    >
                      Details
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden lg:block bg-white rounded-lg shadow overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-primary text-white">
                <tr>
                  <th className="px-4 py-3 text-left">Block ID</th>
                  <th className="px-4 py-3 text-left">Route</th>
                  <th className="px-4 py-3 text-left">Date / Time</th>
                  <th className="px-4 py-3 text-left">Min Price</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Allocated</th>
                  <th className="px-4 py-3 text-right">Available</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {blocks.map((block) => (
                  <tr key={block.block_id} className="border-t hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{block.block_id}</td>
                    <td className="px-4 py-3">
                      <p>
                        {formatRouteLine(
                          block.departure_city,
                          block.arrival_city,
                          block.outbound_routing,
                          undefined,
                          block.route
                        )}
                      </p>
                      <p className="text-xs text-gray-500">
                        {block.airline} · {routingLabel(block.outbound_routing)}
                      </p>
                      {block.return_date && (
                        <p className="text-xs text-gray-400">
                          Return:{' '}
                          {formatReturnRouteLine(
                            block.departure_city,
                            block.arrival_city,
                            block.return_routing,
                            block.return_connection_city,
                            block.return_route
                          )}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p>{block.departure_date}</p>
                      <p className="text-xs text-gray-500">
                        {formatTimeRange(
                          block.outbound_departure_time,
                          block.outbound_arrival_time
                        )}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {block.minimum_selling_price != null
                        ? formatPrice(block.minimum_selling_price)
                        : 'Not set'}
                    </td>
                    <td className="px-4 py-3 text-right">{block.total_seats}</td>
                    <td className="px-4 py-3 text-right">{block.total_allocated}</td>
                    <td className="px-4 py-3 text-right font-medium text-accent">
                      {block.available}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={block.status} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-2 flex-wrap">
                        {block.status === 'ACTIVE' && (
                          <>
                            <Link
                              to={`/blocks/${block.block_id}/edit`}
                              className="text-primary hover:underline text-sm font-medium"
                            >
                              Edit
                            </Link>
                            <button
                              type="button"
                              onClick={() => setCloseTarget(block.block_id)}
                              className="text-red-600 hover:underline text-sm font-medium"
                            >
                              Close
                            </button>
                          </>
                        )}
                        <Link
                          to={`/blocks/${block.block_id}`}
                          className="text-accent hover:underline text-sm font-medium"
                        >
                          Details
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ConfirmModal
        open={!!closeTarget}
        title="Close Block"
        message={`Close block ${closeTarget}? It will no longer accept new allocations.`}
        confirmLabel="Close Block"
        onConfirm={handleCloseBlock}
        onCancel={() => setCloseTarget(null)}
      />
    </div>
  );
}

function RequirementPanel({
  title,
  data,
  cityFilter,
  linkTab,
}: {
  title: string;
  data: { city: string; pending_requests: number; total_seats_requested: number }[];
  cityFilter: string;
  linkTab: string;
}) {
  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <div className="p-4 border-b flex items-center justify-between">
        <h3 className="text-sm font-semibold text-primary">{title}</h3>
        <Link
          to={`/allocations?tab=${linkTab}${cityFilter ? `&city=${cityFilter}` : ''}`}
          className="text-xs text-accent hover:underline"
        >
          View Requests
        </Link>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-2 text-left">City</th>
            <th className="px-4 py-2 text-right">Requests</th>
            <th className="px-4 py-2 text-right">Seats</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr
              key={row.city}
              className={`border-t ${
                cityFilter && row.city === cityFilter ? 'bg-yellow-50' : 'hover:bg-gray-50'
              }`}
            >
              <td className="px-4 py-2 font-medium">{row.city}</td>
              <td className="px-4 py-2 text-right">{row.pending_requests}</td>
              <td className="px-4 py-2 text-right text-accent font-medium">
                {row.total_seats_requested}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
