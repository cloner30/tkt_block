import { useEffect, useState, type FormEvent } from 'react';
import { airlinesApi, getErrorMessage } from '../api/client';
import { useToast } from '../hooks/useToast';
import type { Airline } from '../types';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';

const emptyForm: {
  airline_name: string;
  status: 'ACTIVE' | 'INACTIVE';
} = {
  airline_name: '',
  status: 'ACTIVE',
};

export default function AirlineMaster() {
  const { showToast } = useToast();
  const [airlines, setAirlines] = useState<Airline[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Airline | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadAirlines();
  }, []);

  const loadAirlines = async () => {
    const res = await airlinesApi.list();
    setAirlines(res.data);
  };

  const filtered = airlines.filter((a) => {
    const matchSearch =
      !search || a.airline_name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !statusFilter || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const selectAirline = (airline: Airline) => {
    setEditingId(airline.airline_id);
    setForm({
      airline_name: airline.airline_name,
      status: airline.status,
    });
    if (window.innerWidth < 1024) {
      document.getElementById('airline-form')?.scrollIntoView({ behavior: 'smooth' });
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
        await airlinesApi.update(editingId, form);
        showToast('Airline updated successfully');
      } else {
        await airlinesApi.add({ airline_name: form.airline_name });
        showToast('Airline added successfully');
      }
      handleNew();
      loadAirlines();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await airlinesApi.delete(deleteTarget.airline_id);
      showToast('Airline deactivated');
      if (editingId === deleteTarget.airline_id) handleNew();
      loadAirlines();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
    setDeleteTarget(null);
  };

  return (
    <div>
      <h2 className="text-xl sm:text-2xl font-bold text-primary mb-4 sm:mb-6">Airline Master</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white rounded-lg shadow p-4 order-2 lg:order-1">
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <input
              type="text"
              placeholder="Search by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="text-gray-500 text-center py-8 text-sm">No airlines found</p>
          ) : (
            <>
              <div className="lg:hidden space-y-2 max-h-[400px] overflow-y-auto">
                {filtered.map((airline) => (
                  <div
                    key={airline.airline_id}
                    onClick={() => selectAirline(airline)}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      editingId === airline.airline_id
                        ? 'border-accent bg-accent/5'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-primary truncate">{airline.airline_name}</p>
                        <p className="text-sm text-gray-500">{airline.airline_id}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <StatusBadge status={airline.status} />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(airline);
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

              <div className="hidden lg:block overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left">Name</th>
                      <th className="px-3 py-2 text-left">ID</th>
                      <th className="px-3 py-2 text-left">Status</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((airline) => (
                      <tr
                        key={airline.airline_id}
                        className={`border-t cursor-pointer hover:bg-gray-50 ${
                          editingId === airline.airline_id ? 'bg-accent/10' : ''
                        }`}
                        onClick={() => selectAirline(airline)}
                      >
                        <td className="px-3 py-2 font-medium">{airline.airline_name}</td>
                        <td className="px-3 py-2">{airline.airline_id}</td>
                        <td className="px-3 py-2">
                          <StatusBadge status={airline.status} />
                        </td>
                        <td className="px-3 py-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(airline);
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

        <div id="airline-form" className="bg-white rounded-lg shadow p-4 sm:p-6 order-1 lg:order-2">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-primary">
              {editingId ? 'Edit Airline' : 'Add New Airline'}
            </h3>
            <button
              onClick={handleNew}
              className="text-sm text-accent hover:underline font-medium"
            >
              + New
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Airline Name</label>
              <input
                type="text"
                value={form.airline_name}
                onChange={(e) => setForm({ ...form, airline_name: e.target.value })}
                className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
                required
              />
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
              {loading ? 'Saving...' : editingId ? 'Update Airline' : 'Add Airline'}
            </button>
          </form>
        </div>
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Deactivate Airline"
        message={`Are you sure you want to deactivate ${deleteTarget?.airline_name}?`}
        confirmLabel="Deactivate"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
