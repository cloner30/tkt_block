import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi, getErrorMessage } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

export default function ChangePassword() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.new_password.length < 8) {
      showToast('New password must be at least 8 characters', 'error');
      return;
    }
    if (form.new_password !== form.confirm_password) {
      showToast('Passwords do not match', 'error');
      return;
    }

    setLoading(true);
    try {
      await authApi.changePassword(form.current_password, form.new_password);
      await refreshUser();
      showToast('Password changed successfully');
      navigate('/');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <h2 className="text-xl sm:text-2xl font-bold text-primary mb-2">Change Password</h2>
      {user?.must_change_password && (
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-4">
          You must change your password before continuing.
        </p>
      )}
      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-4 sm:p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
          <input
            type="password"
            value={form.current_password}
            onChange={(e) => setForm({ ...form, current_password: e.target.value })}
            required
            className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
          <input
            type="password"
            value={form.new_password}
            onChange={(e) => setForm({ ...form, new_password: e.target.value })}
            required
            minLength={8}
            className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
          <input
            type="password"
            value={form.confirm_password}
            onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
            required
            minLength={8}
            className="w-full px-3 py-2.5 bg-input border border-gray-300 rounded-lg"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
