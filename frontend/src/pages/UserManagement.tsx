import { useEffect, useState, type FormEvent } from 'react';
import { getErrorMessage, usersApi } from '../api/client';
import ConfirmModal from '../components/ConfirmModal';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type { StaffUser } from '../types';

const emptyForm = {
  username: '',
  password: '',
  role: 'STAFF' as 'ADMIN' | 'STAFF',
  newPassword: '',
  is_active: true,
};

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingUsername, setEditingUsername] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<StaffUser | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    const res = await usersApi.list();
    setUsers(res.data);
  };

  const filtered = users.filter(
    (u) => !search || u.username.toLowerCase().includes(search.toLowerCase())
  );

  const selectUser = (u: StaffUser) => {
    setEditingUsername(u.username);
    setForm({
      username: u.username,
      password: '',
      role: u.role,
      newPassword: '',
      is_active: u.is_active,
    });
    if (window.innerWidth < 1024) {
      document.getElementById('user-form')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleNew = () => {
    setEditingUsername(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingUsername) {
        const payload: {
          role?: 'ADMIN' | 'STAFF';
          password?: string;
          is_active?: boolean;
        } = {
          role: form.role,
          is_active: form.is_active,
        };
        if (form.newPassword) {
          payload.password = form.newPassword;
        }
        await usersApi.update(editingUsername, payload);
        showToast('User updated successfully');
      } else {
        await usersApi.add({
          username: form.username,
          password: form.password,
          role: form.role,
        });
        showToast('User created successfully');
      }
      handleNew();
      loadUsers();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      await usersApi.deactivate(deactivateTarget.username);
      showToast('User deactivated');
      if (editingUsername === deactivateTarget.username) handleNew();
      loadUsers();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
    setDeactivateTarget(null);
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

  return (
    <div>
      <h2 className="text-xl sm:text-2xl font-bold text-primary mb-4 sm:mb-6">User Management</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white rounded-lg shadow p-4 order-2 lg:order-1">
          <input
            type="text"
            placeholder="Search by username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm mb-4"
          />

          {filtered.length === 0 ? (
            <p className="text-gray-500 text-center py-8 text-sm">No users found</p>
          ) : (
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left">Username</th>
                    <th className="px-3 py-2 text-left">Role</th>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-left">Created</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u) => (
                    <tr
                      key={u.username}
                      className={`border-t cursor-pointer hover:bg-gray-50 ${
                        editingUsername === u.username ? 'bg-accent/10' : ''
                      }`}
                      onClick={() => selectUser(u)}
                    >
                      <td className="px-3 py-2 font-medium">{u.username}</td>
                      <td className="px-3 py-2">
                        <StatusBadge status={u.role} />
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge status={u.is_active ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      <td className="px-3 py-2 text-gray-600">{formatDate(u.created_date)}</td>
                      <td className="px-3 py-2">
                        {u.is_active && u.username !== currentUser?.username && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeactivateTarget(u);
                            }}
                            className="text-red-600 hover:underline text-xs"
                          >
                            Deactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div id="user-form" className="bg-white rounded-lg shadow p-4 sm:p-6 order-1 lg:order-2">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-primary">
              {editingUsername ? 'Edit User' : 'Add Staff User'}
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
              <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <input
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
                required
                disabled={!!editingUsername}
                minLength={3}
              />
            </div>
            {!editingUsername ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
                  required
                  minLength={6}
                />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  New Password (optional)
                </label>
                <input
                  type="password"
                  value={form.newPassword}
                  onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                  className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
                  minLength={6}
                  placeholder="Leave blank to keep current"
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
              <select
                value={form.role}
                onChange={(e) =>
                  setForm({ ...form, role: e.target.value as 'ADMIN' | 'STAFF' })
                }
                className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
                disabled={editingUsername === currentUser?.username}
              >
                <option value="STAFF">Staff</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
            {editingUsername && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={form.is_active ? 'ACTIVE' : 'INACTIVE'}
                  onChange={(e) =>
                    setForm({ ...form, is_active: e.target.value === 'ACTIVE' })
                  }
                  className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
                  disabled={editingUsername === currentUser?.username}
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
              {loading ? 'Saving...' : editingUsername ? 'Update User' : 'Create User'}
            </button>
          </form>
        </div>
      </div>

      <ConfirmModal
        open={!!deactivateTarget}
        title="Deactivate User"
        message={`Are you sure you want to deactivate ${deactivateTarget?.username}?`}
        confirmLabel="Deactivate"
        onConfirm={handleDeactivate}
        onCancel={() => setDeactivateTarget(null)}
      />
    </div>
  );
}
