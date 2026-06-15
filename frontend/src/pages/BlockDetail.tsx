import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { blocksApi, allocationsApi, getErrorMessage } from '../api/client';
import { useToast } from '../hooks/useToast';
import type { FlightBlock, Allocation } from '../types';
import { formatReturnRouteLine, formatRouteLine } from '../types';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import FlightItinerary from '../components/FlightItinerary';
import MinPriceBadge from '../components/MinPriceBadge';

export default function BlockDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [block, setBlock] = useState<FlightBlock | null>(null);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Allocation | null>(null);
  const [closeConfirm, setCloseConfirm] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) loadData();
  }, [id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [blockRes, allocRes] = await Promise.all([
        blocksApi.get(id!),
        allocationsApi.byBlock(id!),
      ]);
      setBlock(blockRes.data);
      setAllocations(allocRes.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await allocationsApi.delete(deleteTarget.allocation_id);
      showToast('Allocation removed');
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
    setDeleteTarget(null);
  };

  const handleCloseBlock = async () => {
    if (!block) return;
    try {
      await blocksApi.delete(block.block_id);
      showToast('Block closed');
      navigate('/');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
    setCloseConfirm(false);
  };

  const isActive = block?.status === 'ACTIVE';

  if (loading) return <p className="text-gray-500 text-center py-8">Loading...</p>;
  if (!block) return <p className="text-red-500 text-center py-8">Block not found</p>;

  const totalAllocated = allocations.reduce((s, a) => s + a.seats_allocated, 0);
  const available = block.total_seats - totalAllocated;

  return (
    <div>
      <Link to="/" className="text-accent hover:underline text-sm mb-4 inline-block">
        &larr; Back to Dashboard
      </Link>

      <div className="bg-white rounded-lg shadow p-4 sm:p-6 mb-4 sm:mb-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-bold text-primary">{block.block_id}</h2>
            <p className="text-gray-600 mt-1 text-sm sm:text-base">{block.airline}</p>
            <p className="text-sm text-gray-600 mt-1">
              <span className="text-gray-500">Outbound:</span>{' '}
              {formatRouteLine(
                block.departure_city,
                block.arrival_city,
                block.outbound_routing,
                block.connection_city,
                block.route
              )}
            </p>
            {block.return_date && (
              <p className="text-sm text-gray-600 mt-0.5">
                <span className="text-gray-500">Return:</span>{' '}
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

        {isActive && (
          <div className="flex flex-wrap gap-2 mb-4">
            <Link
              to={`/blocks/${block.block_id}/edit`}
              className="px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary/90"
            >
              Edit Block
            </Link>
            <button
              type="button"
              onClick={() => setCloseConfirm(true)}
              className="px-4 py-2 text-sm font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50"
            >
              Close Block
            </button>
          </div>
        )}

        <div className="mb-4">
          <MinPriceBadge price={block.minimum_selling_price} />
        </div>

        <div className="mb-4 pt-4 border-t">
          <h3 className="text-sm font-semibold text-primary uppercase tracking-wide mb-3">
            Flight Itinerary
          </h3>
          <FlightItinerary block={block} />
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-4 border-t">
          <div className="text-center p-2 sm:p-3 bg-gray-50 rounded-lg">
            <p className="text-xl sm:text-2xl font-bold text-primary">{block.total_seats}</p>
            <p className="text-xs text-gray-500">Total Seats</p>
          </div>
          <div className="text-center p-2 sm:p-3 bg-gray-50 rounded-lg">
            <p className="text-xl sm:text-2xl font-bold text-accent">{totalAllocated}</p>
            <p className="text-xs text-gray-500">Allocated</p>
          </div>
          <div className="text-center p-2 sm:p-3 bg-gray-50 rounded-lg">
            <p className="text-xl sm:text-2xl font-bold text-green-600">{available}</p>
            <p className="text-xs text-gray-500">Available</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <h3 className="text-base sm:text-lg font-semibold text-primary p-4 border-b">Allocations</h3>

        {allocations.length === 0 ? (
          <p className="px-4 py-8 text-center text-gray-500 text-sm">
            No allocations for this block
          </p>
        ) : (
          <>
            <div className="lg:hidden p-4 space-y-3">
              {allocations.map((alloc) => (
                <div
                  key={alloc.allocation_id}
                  className="border border-gray-200 rounded-lg p-3"
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <p className="font-medium text-primary">{alloc.agent_name}</p>
                      <p className="text-sm text-gray-500">{alloc.agent_city}</p>
                      <p className="text-sm text-gray-600 truncate">{alloc.agent_phone}</p>
                    </div>
                    <p className="text-lg font-bold text-accent shrink-0">
                      {alloc.seats_allocated}
                    </p>
                  </div>
                  <div className="flex justify-between text-sm text-gray-600 mb-3">
                    <span>From: {alloc.hold_from_date}</span>
                    <span>Until: {alloc.hold_until_date}</span>
                  </div>
                  <button
                    onClick={() => setDeleteTarget(alloc)}
                    className="w-full py-2 text-sm text-red-600 border border-red-200 rounded-lg font-medium"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left">Agent</th>
                    <th className="px-4 py-3 text-left">City</th>
                    <th className="px-4 py-3 text-left">Phone</th>
                    <th className="px-4 py-3 text-right">Seats</th>
                    <th className="px-4 py-3 text-left">Hold From</th>
                    <th className="px-4 py-3 text-left">Hold Until</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {allocations.map((alloc) => (
                    <tr key={alloc.allocation_id} className="border-t hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium">{alloc.agent_name}</td>
                      <td className="px-4 py-3">{alloc.agent_city}</td>
                      <td className="px-4 py-3">{alloc.agent_phone}</td>
                      <td className="px-4 py-3 text-right">{alloc.seats_allocated}</td>
                      <td className="px-4 py-3">{alloc.hold_from_date}</td>
                      <td className="px-4 py-3">{alloc.hold_until_date}</td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => setDeleteTarget(alloc)}
                          className="text-red-600 hover:underline text-xs"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Remove Allocation"
        message={`Remove allocation for ${deleteTarget?.agent_name}?`}
        confirmLabel="Remove"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        open={closeConfirm}
        title="Close Block"
        message={`Close block ${block.block_id}? It will no longer accept new allocations.`}
        confirmLabel="Close Block"
        onConfirm={handleCloseBlock}
        onCancel={() => setCloseConfirm(false)}
      />
    </div>
  );
}
