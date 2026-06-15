import { useEffect, useState, type FormEvent } from 'react';
import { agentsApi, getErrorMessage } from '../api/client';
import { useToast } from '../hooks/useToast';
import type { Agent } from '../types';
import { CITIES } from '../types';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';

const emptyForm: {
  agent_name: string;
  city: string;
  phone: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE';
} = {
  agent_name: '',
  city: '',
  phone: '',
  email: '',
  status: 'ACTIVE',
};

export default function AgentMaster() {
  const { showToast } = useToast();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Agent | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadAgents();
  }, []);

  const loadAgents = async () => {
    const res = await agentsApi.list();
    setAgents(res.data);
  };

  const filtered = agents.filter((a) => {
    const matchSearch =
      !search ||
      a.agent_name.toLowerCase().includes(search.toLowerCase()) ||
      a.city.toLowerCase().includes(search.toLowerCase());
    const matchCity = !cityFilter || a.city === cityFilter;
    return matchSearch && matchCity;
  });

  const selectAgent = (agent: Agent) => {
    setEditingId(agent.agent_id);
    setForm({
      agent_name: agent.agent_name,
      city: agent.city,
      phone: agent.phone,
      email: agent.email,
      status: agent.status,
    });
    if (window.innerWidth < 1024) {
      document.getElementById('agent-form')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleNew = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingId) {
        await agentsApi.update(editingId, form);
        showToast('Agent updated successfully');
      } else {
        await agentsApi.add(form);
        showToast('Agent added successfully');
      }
      handleNew();
      loadAgents();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await agentsApi.delete(deleteTarget.agent_id);
      showToast('Agent deactivated');
      if (editingId === deleteTarget.agent_id) handleNew();
      loadAgents();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
    setDeleteTarget(null);
  };

  return (
    <div>
      <h2 className="text-xl sm:text-2xl font-bold text-primary mb-4 sm:mb-6">Agent Master</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white rounded-lg shadow p-4 order-2 lg:order-1">
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <input
              type="text"
              placeholder="Search by name or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
            />
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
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

          {filtered.length === 0 ? (
            <p className="text-gray-500 text-center py-8 text-sm">No agents found</p>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="lg:hidden space-y-2 max-h-[400px] overflow-y-auto">
                {filtered.map((agent) => (
                  <div
                    key={agent.agent_id}
                    onClick={() => selectAgent(agent)}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      editingId === agent.agent_id
                        ? 'border-accent bg-accent/5'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-primary truncate">{agent.agent_name}</p>
                        <p className="text-sm text-gray-500">{agent.city}</p>
                        <p className="text-sm text-gray-600 truncate">{agent.phone}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <StatusBadge status={agent.status} />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(agent);
                          }}
                          className="text-red-600 text-xs font-medium"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden lg:block overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left">Name</th>
                      <th className="px-3 py-2 text-left">City</th>
                      <th className="px-3 py-2 text-left">Phone</th>
                      <th className="px-3 py-2 text-left">Status</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((agent) => (
                      <tr
                        key={agent.agent_id}
                        className={`border-t cursor-pointer hover:bg-gray-50 ${
                          editingId === agent.agent_id ? 'bg-accent/10' : ''
                        }`}
                        onClick={() => selectAgent(agent)}
                      >
                        <td className="px-3 py-2 font-medium">{agent.agent_name}</td>
                        <td className="px-3 py-2">{agent.city}</td>
                        <td className="px-3 py-2">{agent.phone}</td>
                        <td className="px-3 py-2">
                          <StatusBadge status={agent.status} />
                        </td>
                        <td className="px-3 py-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(agent);
                            }}
                            className="text-red-600 hover:underline text-xs"
                          >
                            Delete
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

        <div id="agent-form" className="bg-white rounded-lg shadow p-4 sm:p-6 order-1 lg:order-2">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-primary">
              {editingId ? 'Edit Agent' : 'Add New Agent'}
            </h3>
            <button
              onClick={handleNew}
              className="text-sm text-accent hover:underline font-medium"
            >
              + New
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            {(['agent_name', 'phone', 'email'] as const).map((key) => (
              <div key={key}>
                <label className="block text-sm font-medium text-gray-700 mb-1 capitalize">
                  {key.replace('_', ' ')}
                </label>
                <input
                  type={key === 'email' ? 'email' : 'text'}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
                  required
                />
              </div>
            ))}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
              <select
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
                required
              >
                <option value="">Select...</option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            {editingId && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })
                  }
                  className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? 'Saving...' : editingId ? 'Update Agent' : 'Add Agent'}
            </button>
          </form>
        </div>
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Deactivate Agent"
        message={`Are you sure you want to deactivate ${deleteTarget?.agent_name}?`}
        confirmLabel="Deactivate"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
