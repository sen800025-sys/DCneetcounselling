import { useState, useEffect } from 'react';
import {
  X,
  Eye,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Search,
  Building2,
  Calendar,
  Clock,
  Phone,
  AlertTriangle,
  Check,
  Loader2
} from 'lucide-react';

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function PreferenceListModal({
  mode, // 'view' | 'edit' | 'delete' | null
  list,
  user,
  onClose,
  onSwitchMode,
  onSave,
  onDelete
}) {
  const [listName, setListName] = useState('');
  const [colleges, setColleges] = useState([]);
  const [collegeSearch, setCollegeSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (list) {
      setListName(list.list_name || '');
      setColleges(Array.isArray(list.colleges) ? list.colleges : []);
      setCollegeSearch('');
      setErrorMsg('');
    }
  }, [list, mode]);

  if (!mode || !list) return null;

  const filteredColleges = colleges
    .map((c, idx) => ({ ...c, _origIndex: idx }))
    .filter((c) => {
      if (!collegeSearch.trim()) return true;
      const q = collegeSearch.toLowerCase();
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.state || '').toLowerCase().includes(q)
      );
    });

  const moveCollege = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= colleges.length) return;
    const next = [...colleges];
    [next[index], next[target]] = [next[target], next[index]];
    setColleges(next);
  };

  const removeCollege = (index) => {
    setColleges((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = listName.trim();
    if (!trimmed) {
      setErrorMsg('List name cannot be empty.');
      return;
    }
    try {
      setSubmitting(true);
      setErrorMsg('');
      await onSave(list.id, { list_name: trimmed, colleges });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save changes.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    try {
      setSubmitting(true);
      setErrorMsg('');
      await onDelete(list.id);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to delete list.');
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(4px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#ffffff',
          borderRadius: '20px',
          width: '100%',
          maxWidth: mode === 'delete' ? '460px' : '860px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)',
          border: '1px solid #e2e8f0'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            background: '#f8fafc'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                background:
                  mode === 'delete'
                    ? '#fef2f2'
                    : mode === 'edit'
                    ? '#eff6ff'
                    : '#f5f3ff',
                color:
                  mode === 'delete'
                    ? '#dc2626'
                    : mode === 'edit'
                    ? '#2563eb'
                    : '#7c3aed'
              }}
            >
              {mode === 'delete' ? (
                <AlertTriangle size={18} />
              ) : mode === 'edit' ? (
                <Pencil size={18} />
              ) : (
                <Eye size={18} />
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <h3
                style={{
                  fontSize: '16px',
                  fontWeight: '700',
                  color: '#0f172a',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {mode === 'delete'
                  ? 'Delete Preference List'
                  : mode === 'edit'
                  ? 'Edit Preference List'
                  : list.list_name || 'Preference List Details'}
              </h3>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  fontSize: '12px',
                  color: '#64748b',
                  marginTop: '2px',
                  flexWrap: 'wrap'
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Phone size={12} /> {user?.mobile || list.mobile}
                </span>
                {user?.name && <span>• {user.name}</span>}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {mode === 'view' && (
              <button
                type="button"
                onClick={() => onSwitchMode('edit')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  background: '#eff6ff',
                  color: '#2563eb',
                  fontSize: '13px',
                  fontWeight: '600'
                }}
              >
                <Pencil size={14} /> Edit
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: '#fff',
                border: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#64748b'
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        {mode === 'delete' ? (
          <div style={{ padding: '24px' }}>
            <p style={{ fontSize: '14px', color: '#334155', lineHeight: '1.6' }}>
              Are you sure you want to permanently delete{' '}
              <strong style={{ color: '#0f172a' }}>"{list.list_name}"</strong> for mobile{' '}
              <strong style={{ color: '#0f172a' }}>{user?.mobile || list.mobile}</strong>?
            </p>
            <div
              style={{
                marginTop: '14px',
                padding: '12px 14px',
                borderRadius: '12px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                fontSize: '13px',
                color: '#991b1b'
              }}
            >
              This list contains <strong>{colleges.length}</strong> saved{' '}
              {colleges.length === 1 ? 'college' : 'colleges'}. This action cannot be undone.
            </div>
            {errorMsg && (
              <div style={{ marginTop: '12px', color: '#dc2626', fontSize: '13px', fontWeight: '500' }}>
                {errorMsg}
              </div>
            )}
            <div
              style={{
                marginTop: '24px',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px'
              }}
            >
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                style={{
                  padding: '10px 16px',
                  borderRadius: '10px',
                  background: '#f1f5f9',
                  color: '#334155',
                  fontSize: '13px',
                  fontWeight: '600'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={submitting}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '10px 16px',
                  borderRadius: '10px',
                  background: '#dc2626',
                  color: '#fff',
                  fontSize: '13px',
                  fontWeight: '600',
                  opacity: submitting ? 0.7 : 1
                }}
              >
                {submitting ? <Loader2 size={14} style={{ animation: 'spin 0.8s linear infinite' }} /> : <Trash2 size={14} />}
                {submitting ? 'Deleting…' : 'Delete List'}
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSave}
            style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
          >
            <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
              {/* Metadata bar */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: '12px',
                  marginBottom: '18px'
                }}
              >
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '12px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Building2 size={12} /> COLLEGES SAVED
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', marginTop: '4px' }}>
                    {colleges.length}
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '12px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Calendar size={12} /> CREATED ON
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#1e293b', marginTop: '4px' }}>
                    {formatDateTime(list.created_at)}
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '12px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Clock size={12} /> LAST UPDATED
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#1e293b', marginTop: '4px' }}>
                    {formatDateTime(list.updated_at)}
                  </div>
                </div>
              </div>

              {/* List Name input in Edit mode */}
              {mode === 'edit' && (
                <div style={{ marginBottom: '18px' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '12px',
                      fontWeight: '600',
                      color: '#475569',
                      marginBottom: '6px'
                    }}
                  >
                    Preference List Name
                  </label>
                  <input
                    type="text"
                    value={listName}
                    onChange={(e) => setListName(e.target.value)}
                    placeholder="Enter list name"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      fontSize: '14px',
                      color: '#0f172a',
                      outline: 'none'
                    }}
                  />
                </div>
              )}

              {/* Search inside colleges */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#f1f5f9',
                  padding: '8px 14px',
                  borderRadius: '10px',
                  marginBottom: '12px'
                }}
              >
                <Search size={15} color="#64748b" />
                <input
                  type="text"
                  value={collegeSearch}
                  onChange={(e) => setCollegeSearch(e.target.value)}
                  placeholder="Filter colleges in this list by name or state..."
                  style={{
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    width: '100%',
                    fontSize: '13px',
                    color: '#0f172a'
                  }}
                />
              </div>

              {/* Colleges Table */}
              <div
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  overflowX: 'auto'
                }}
              >
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '580px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '10px 14px', fontSize: '12px', color: '#475569', fontWeight: '600', width: '56px' }}>
                        #
                      </th>
                      <th style={{ padding: '10px 14px', fontSize: '12px', color: '#475569', fontWeight: '600' }}>
                        College Name
                      </th>
                      <th style={{ padding: '10px 14px', fontSize: '12px', color: '#475569', fontWeight: '600', width: '130px' }}>
                        State
                      </th>
                      <th style={{ padding: '10px 14px', fontSize: '12px', color: '#475569', fontWeight: '600', width: '110px' }}>
                        Fees (₹)
                      </th>
                      <th style={{ padding: '10px 14px', fontSize: '12px', color: '#475569', fontWeight: '600' }}>
                        Bond
                      </th>
                      {mode === 'edit' && (
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: '#475569', fontWeight: '600', width: '110px', textAlign: 'right' }}>
                          Actions
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredColleges.length > 0 ? (
                      filteredColleges.map((c) => (
                        <tr key={`${c.id || c.name}-${c._origIndex}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '10px 14px', fontSize: '12px', color: '#64748b', fontWeight: '700' }}>
                            {c._origIndex + 1}
                          </td>
                          <td style={{ padding: '10px 14px', fontSize: '13px', color: '#0f172a', fontWeight: '500' }}>
                            {c.name || 'Unnamed College'}
                          </td>
                          <td style={{ padding: '10px 14px', fontSize: '12px', color: '#475569' }}>
                            <span
                              style={{
                                background: '#f1f5f9',
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontWeight: '500'
                              }}
                            >
                              {c.state || '—'}
                            </span>
                          </td>
                          <td style={{ padding: '10px 14px', fontSize: '13px', color: '#0f172a', fontWeight: '500' }}>
                            {c.fees !== undefined && c.fees !== null
                              ? `₹${Number(c.fees).toLocaleString('en-IN')}`
                              : '—'}
                          </td>
                          <td style={{ padding: '10px 14px', fontSize: '12px', color: '#64748b' }}>
                            {c.bond || '—'}
                          </td>
                          {mode === 'edit' && (
                            <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                              <div style={{ display: 'inline-flex', gap: '4px' }}>
                                <button
                                  type="button"
                                  disabled={c._origIndex === 0 || !!collegeSearch.trim()}
                                  onClick={() => moveCollege(c._origIndex, -1)}
                                  title="Move Up"
                                  style={{
                                    padding: '5px',
                                    borderRadius: '6px',
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    color: '#475569',
                                    opacity: c._origIndex === 0 || collegeSearch.trim() ? 0.35 : 1
                                  }}
                                >
                                  <ArrowUp size={13} />
                                </button>
                                <button
                                  type="button"
                                  disabled={c._origIndex === colleges.length - 1 || !!collegeSearch.trim()}
                                  onClick={() => moveCollege(c._origIndex, 1)}
                                  title="Move Down"
                                  style={{
                                    padding: '5px',
                                    borderRadius: '6px',
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    color: '#475569',
                                    opacity: c._origIndex === colleges.length - 1 || collegeSearch.trim() ? 0.35 : 1
                                  }}
                                >
                                  <ArrowDown size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeCollege(c._origIndex)}
                                  title="Remove College"
                                  style={{
                                    padding: '5px',
                                    borderRadius: '6px',
                                    background: '#fef2f2',
                                    border: '1px solid #fecaca',
                                    color: '#dc2626'
                                  }}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={mode === 'edit' ? 6 : 5}
                          style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}
                        >
                          {colleges.length === 0
                            ? 'No colleges saved in this preference list.'
                            : 'No colleges match your filter.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {errorMsg && (
                <div style={{ marginTop: '12px', color: '#dc2626', fontSize: '13px', fontWeight: '500' }}>
                  {errorMsg}
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              style={{
                padding: '16px 24px',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px'
              }}
            >
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                style={{
                  padding: '10px 18px',
                  borderRadius: '10px',
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  color: '#334155',
                  fontSize: '13px',
                  fontWeight: '600'
                }}
              >
                {mode === 'view' ? 'Close' : 'Cancel'}
              </button>
              {mode === 'edit' && (
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '10px 18px',
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, #3b82f6, #6366f1)',
                    color: '#fff',
                    fontSize: '13px',
                    fontWeight: '600',
                    opacity: submitting ? 0.7 : 1
                  }}
                >
                  {submitting ? (
                    <Loader2 size={14} style={{ animation: 'spin 0.8s linear infinite' }} />
                  ) : (
                    <Check size={14} />
                  )}
                  {submitting ? 'Saving…' : 'Save Changes'}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
