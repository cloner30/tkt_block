import { useNavigate } from 'react-router-dom';
import BlockForm from '../components/BlockForm';

export default function AddBlock() {
  const navigate = useNavigate();

  return (
    <div className="w-full max-w-2xl mx-auto">
      <h2 className="text-xl sm:text-2xl font-bold text-primary mb-4 sm:mb-6">Add Flight Block</h2>
      <BlockForm
        mode="create"
        onSuccess={() => navigate('/allocations')}
        onCancel={() => navigate('/')}
      />
    </div>
  );
}
