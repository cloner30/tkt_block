import { Fragment, useEffect, useState } from 'react';
import { auditApi } from '../api/client';
import StatusBadge from '../components/StatusBadge';
import type { AuditAction, AuditEntityType, AuditLog } from '../types';

const ACTION_OPTIONS: AuditAction[] = ['CREATE', 'UPDATE', 'DELETE', 'FULFILL', 'CANCEL'];
const ENTITY_OPTIONS: AuditEntityType[] = ['BLOCK', 'AGENT', 'AIRLINE', 'ALLOCATION', 'REQUEST', 'USER'];

export default function AuditTrail() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    entity_type: '',
    action: '',
    username: '',
    entity_id: '',
    from_date: '',
    to_date: '',
  });

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { limit: 200 };
      if (filters.entity_type) params.entity_type = filters.entity_type;
      if (filters.action) params.action = filters.action;
      if (filters.username) params.username = filters.username;
      if (filters.entity_id) params.entity_id = filters.entity_id;
      if (filters.from_date) params.from_date = new Date(filters.from_date).toISOString();
      if (filters.to_date) {
        const end = new Date(filters.to_date);
        end.setHours(23, 59, 59, 999);
        params.to_date = end.toISOString();
      }
      const res = await auditApi.list(params);
      setLogs(res.data);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

  const renderChanges = (changes: Record<string, unknown>) => {
    if ('snapshot' in changes && Object.keys(changes).length === 1) {
      const snapshot = changes.snapshot as Record<string, unknown>;
      return (
        <div className="space-y-1 text-xs">
          {Object.entries(snapshot).map(([key, value]) => (
            <div key={key}>
              <span className="font-medium text-gray-700">{key}:</span>{' '}
              <span className="text-gray-600">{String(value ?? '—')}</span>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="space-y-2 text-xs">
        {Object.entries(changes).map(([key, value]) => {
          if (key === 'snapshot' && typeof value === 'object' && value) {
            return (
              <div key={key}>
                <p className="font-medium text-gray-700 mb-1">Snapshot</p>
                {Object.entries(value as Record<string, unknown>).map(([k, v]) => (
                  <div key={k} className="ml-2">
                    <span className="font-medium">{k}:</span> {String(v ?? '—')}
                  </div>
                ))}
              </div>
            );
          }
          if (
            typeof value === 'object' &&
            value &&
            'old' in value &&
            'new' in value
          ) {
            const diff = value as { old: unknown; new: unknown };
            return (
              <div key={key} className="border-l-2 border-accent/30 pl-2">
                <span className="font-medium text-gray-700">{key}</span>
                <div className="text-red-600">Old: {String(diff.old ?? '—')}</div>
                <div className="text-green-700">New: {String(diff.new ?? '—')}</div>
              </div>
            );
          }
          return (
            <div key={key}>
              <span className="font-medium text-gray-700">{key}:</span>{' '}
              <span className="text-gray-600">{String(value ?? '—')}</span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div>
      <h2 className="text-xl sm:text-2xl font-bold text-primary mb-4 sm:mb-6">Audit Trail</h2>

      <div className="bg-white rounded-lg shadow p-4 mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <select
            value={filters.entity_type}
            onChange={(e) => setFilters({ ...filters, entity_type: e.target.value })}
            className="px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
          >
            <option value="">All Entity Types</option>
            {ENTITY_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={filters.action}
            onChange={(e) => setFilters({ ...filters, action: e.target.value })}
            className="px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
          >
            <option value="">All Actions</option>
            {ACTION_OPTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Username"
            value={filters.username}
            onChange={(e) => setFilters({ ...filters, username: e.target.value })}
            className="px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
          />
          <input
            type="text"
            placeholder="Entity ID"
            value={filters.entity_id}
            onChange={(e) => setFilters({ ...filters, entity_id: e.target.value })}
            className="px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
          />
          <input
            type="date"
            value={filters.from_date}
            onChange={(e) => setFilters({ ...filters, from_date: e.target.value })}
            className="px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
          />
          <input
            type="date"
            value={filters.to_date}
            onChange={(e) => setFilters({ ...filters, to_date: e.target.value })}
            className="px-3 py-2.5 bg-input border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <button
          onClick={loadLogs}
          disabled={loading}
          className="mt-3 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? 'Loading...' : 'Apply Filters'}
        </button>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        {logs.length === 0 ? (
          <p className="text-gray-500 text-center py-8 text-sm">No audit logs found</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left">Time</th>
                  <th className="px-3 py-2 text-left">User</th>
                  <th className="px-3 py-2 text-left">Action</th>
                  <th className="px-3 py-2 text-left">Type</th>
                  <th className="px-3 py-2 text-left">Entity ID</th>
                  <th className="px-3 py-2 text-left">Summary</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <Fragment key={log.id}>
                    <tr className="border-t hover:bg-gray-50">
                      <td className="px-3 py-2 whitespace-nowrap text-gray-600">
                        {formatDate(log.timestamp)}
                      </td>
                      <td className="px-3 py-2 font-medium">{log.username}</td>
                      <td className="px-3 py-2">
                        <StatusBadge status={log.action} />
                      </td>
                      <td className="px-3 py-2">{log.entity_type}</td>
                      <td className="px-3 py-2 font-mono text-xs">{log.entity_id}</td>
                      <td className="px-3 py-2 max-w-xs truncate">{log.summary}</td>
                      <td className="px-3 py-2">
                        {log.changes && (
                          <button
                            onClick={() =>
                              setExpandedId(expandedId === log.id ? null : log.id)
                            }
                            className="text-accent text-xs font-medium hover:underline"
                          >
                            {expandedId === log.id ? 'Hide' : 'Details'}
                          </button>
                        )}
                      </td>
                    </tr>
                    {expandedId === log.id && log.changes && (
                      <tr className="border-t bg-gray-50">
                        <td colSpan={7} className="px-4 py-3">
                          {renderChanges(log.changes)}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
