import { useEffect, useState } from 'react';
import { getErrorMessage, requestsApi } from '../api/client';
import { useToast } from '../hooks/useToast';
import type { AgentRequest, MatchingBlock } from '../types';
import { formatPrice, formatReturnRouteLine, formatRouteLine, formatTimeRange, routingLabel } from '../types';
import MinPriceBadge from './MinPriceBadge';

interface FulfillRequestModalProps {
  request: AgentRequest | null;
  onClose: () => void;
  onFulfilled: () => void;
}

export default function FulfillRequestModal({
  request,
  onClose,
  onFulfilled,
}: FulfillRequestModalProps) {
  const { showToast } = useToast();
  const [blocks, setBlocks] = useState<MatchingBlock[]>([]);
  const [selectedBlockId, setSelectedBlockId] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!request) {
      setBlocks([]);
      setSelectedBlockId('');
      return;
    }

    setLoading(true);
    requestsApi
      .matchingBlocks(request.request_id)
      .then((res) => {
        setBlocks(res.data);
        const firstMatch = res.data.find((b) => b.is_match && b.available_seats >= request.seats_requested);
        const firstAvailable = res.data.find((b) => b.available_seats >= request.seats_requested);
        setSelectedBlockId(firstMatch?.block_id || firstAvailable?.block_id || '');
      })
      .catch((err) => showToast(getErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, [request, showToast]);

  const selectedBlock = blocks.find((b) => b.block_id === selectedBlockId);
  const matchingBlocks = blocks.filter((b) => b.is_match);
  const otherBlocks = blocks.filter((b) => !b.is_match);
  const insufficientSeats =
    selectedBlock && selectedBlock.available_seats < (request?.seats_requested ?? 0);

  const handleFulfill = async () => {
    if (!request || !selectedBlockId) return;
    setSubmitting(true);
    try {
      await requestsApi.fulfill(request.request_id, selectedBlockId);
      showToast(`Request fulfilled — allocation created`);
      onFulfilled();
      onClose();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!request) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b">
          <h3 className="text-lg font-semibold text-primary">Assign Block</h3>
          <p className="text-sm text-gray-500 mt-1">
            Fulfill request {request.request_id} for {request.agent_name}
          </p>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm bg-gray-50 rounded-lg p-4">
            <div>
              <span className="text-gray-500">Route</span>
              <p className="font-medium">
                {request.departure_city} → {request.arrival_city}
              </p>
            </div>
            <div>
              <span className="text-gray-500">Seats Requested</span>
              <p className="font-medium">{request.seats_requested}</p>
            </div>
            <div>
              <span className="text-gray-500">Travel Date</span>
              <p className="font-medium">{request.outbound_date}</p>
            </div>
            <div>
              <span className="text-gray-500">Agent City</span>
              <p className="font-medium">{request.agent_city}</p>
            </div>
          </div>

          {loading ? (
            <p className="text-gray-500 text-center py-4">Loading blocks...</p>
          ) : blocks.length === 0 ? (
            <p className="text-yellow-700 bg-yellow-50 rounded-lg p-4 text-sm">
              No active blocks available. Create a block first, then assign it here.
            </p>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Select Block
              </label>
              <select
                value={selectedBlockId}
                onChange={(e) => setSelectedBlockId(e.target.value)}
                className="w-full px-3 py-2 bg-input border border-gray-300 rounded-lg"
              >
                <option value="">Choose a block...</option>
                {matchingBlocks.length > 0 && (
                  <optgroup label="Matching blocks (route & date)">
                    {matchingBlocks.map((b) => (
                      <option key={b.block_id} value={b.block_id}>
                        {b.block_id} —{' '}
                        {formatRouteLine(
                          b.departure_city,
                          b.arrival_city,
                          b.outbound_routing,
                          undefined,
                          b.route
                        )}{' '}
                        ({b.outbound_date}{' '}
                        {formatTimeRange(b.outbound_departure_time, b.outbound_arrival_time)}) —{' '}
                        {b.available_seats} avail
                        {b.minimum_selling_price != null
                          ? ` — min ${formatPrice(b.minimum_selling_price)}`
                          : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {otherBlocks.length > 0 && (
                  <optgroup label="Other active blocks">
                    {otherBlocks.map((b) => (
                      <option key={b.block_id} value={b.block_id}>
                        {b.block_id} —{' '}
                        {formatRouteLine(
                          b.departure_city,
                          b.arrival_city,
                          b.outbound_routing,
                          undefined,
                          b.route
                        )}{' '}
                        ({b.outbound_date}{' '}
                        {formatTimeRange(b.outbound_departure_time, b.outbound_arrival_time)}) —{' '}
                        {b.available_seats} avail
                        {b.minimum_selling_price != null
                          ? ` — min ${formatPrice(b.minimum_selling_price)}`
                          : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {selectedBlock && (
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-gray-500">Route</span>
                      <p className="font-medium">
                        {formatRouteLine(
                          selectedBlock.departure_city,
                          selectedBlock.arrival_city,
                          selectedBlock.outbound_routing,
                          undefined,
                          selectedBlock.route
                        )}
                      </p>
                      <p className="text-xs text-gray-500">
                        {routingLabel(selectedBlock.outbound_routing)} ·{' '}
                        {formatTimeRange(
                          selectedBlock.outbound_departure_time,
                          selectedBlock.outbound_arrival_time
                        )}
                      </p>
                      {selectedBlock.return_date && (
                        <p className="text-xs text-gray-500 mt-1">
                          Return:{' '}
                          {formatReturnRouteLine(
                            selectedBlock.departure_city,
                            selectedBlock.arrival_city,
                            selectedBlock.return_routing,
                            selectedBlock.return_connection_city,
                            selectedBlock.return_route
                          )}
                        </p>
                      )}
                    </div>
                    <div>
                      <span className="text-gray-500">Available seats</span>
                      <p
                        className={`font-medium ${
                          insufficientSeats ? 'text-red-600' : 'text-accent'
                        }`}
                      >
                        {selectedBlock.available_seats}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-500">Total seats</span>
                      <p className="font-medium">{selectedBlock.total_seats}</p>
                    </div>
                  </div>
                  <MinPriceBadge price={selectedBlock.minimum_selling_price} />
                </div>
              )}

              {insufficientSeats && (
                <p className="text-red-600 text-xs mt-2">
                  Block has only {selectedBlock.available_seats} seats available, but{' '}
                  {request.seats_requested} are requested.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="p-6 border-t flex gap-3 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleFulfill}
            disabled={!selectedBlockId || insufficientSeats || submitting || loading}
            className="px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            {submitting ? 'Assigning...' : 'Assign Block'}
          </button>
        </div>
      </div>
    </div>
  );
}
