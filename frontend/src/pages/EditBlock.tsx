import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { blocksApi, getErrorMessage } from '../api/client';
import BlockForm from '../components/BlockForm';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../hooks/useToast';
import type { FlightBlock } from '../types';

export default function EditBlock() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [block, setBlock] = useState<FlightBlock | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    blocksApi
      .get(id)
      .then((res) => setBlock(res.data))
      .catch((err) => showToast(getErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, [id, showToast]);

  if (loading) return <p className="text-gray-500 text-center py-8">Loading...</p>;
  if (!block) return <p className="text-red-500 text-center py-8">Block not found</p>;

  if (block.status !== 'ACTIVE') {
    return (
      <div className="max-w-lg mx-auto text-center py-12">
        <StatusBadge status={block.status} />
        <p className="text-gray-600 mt-4">Only active blocks can be edited.</p>
        <Link
          to={`/blocks/${block.block_id}`}
          className="text-accent hover:underline text-sm mt-4 inline-block"
        >
          Back to block details
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <Link
        to={`/blocks/${block.block_id}`}
        className="text-accent hover:underline text-sm mb-4 inline-block"
      >
        &larr; Back to {block.block_id}
      </Link>
      <h2 className="text-xl sm:text-2xl font-bold text-primary mb-4 sm:mb-6">
        Edit Block {block.block_id}
      </h2>
      <BlockForm
        mode="edit"
        blockId={block.block_id}
        initialBlock={block}
        onSuccess={(blockId) => navigate(`/blocks/${blockId}`)}
        onCancel={() => navigate(`/blocks/${block.block_id}`)}
      />
    </div>
  );
}
