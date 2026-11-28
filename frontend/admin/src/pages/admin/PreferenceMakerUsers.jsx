import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../../supabaseClient';
import Sidebar from '../../components/admin/Sidebar';
import Header from '../../components/admin/Header';
import PreferenceListModal from '../../components/admin/PreferenceListModal';
import {
  Search,
  Filter,
  RefreshCw,
  Users,
  ListChecks,
  Building2,
  Crown,
  ChevronDown,
  ChevronRight,
  ArrowUpDown,
  Eye,
  Pencil,
  Trash2,
  ChevronLeft,
  Phone,
  Clock,
  Calendar,
  Copy
} from 'lucide-react';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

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

function toMs(iso) {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export default function PreferenceMakerUsers() {
  const [users, setUsers] = useState([]);
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState('all'); // 'all' | 'free' | 'premium'
  const [sortBy, setSortBy] = useState('latest_desc'); // 'latest_desc' | 'latest_asc' | 'lists_desc' | 'lists_asc' | 'colleges_desc'

  const [expandedKeys, setExpandedKeys] = useState(() => new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalState, setModalState] = useState({ mode: null, list: null, user: null });
  const [toast, setToast] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const fetchData = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const [usersRes, listsRes] = await Promise.all([
        supabase
          .from('preference_maker_users')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('preference_maker_lists')
          .select('*')
          .order('updated_at', { ascending: false })
      ]);

      if (usersRes.error) throw usersRes.error;
      if (listsRes.error) throw listsRes.error;

      setUsers(usersRes.data || []);
      setLists(listsRes.data || []);
    } catch (err) {
      console.error('Error fetching preference maker data:', err);
      setToast({ type: 'error', text: err?.message || 'Failed to load preference maker data.' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Group preference_maker_lists by user_id (fallback to mobile) so every user appears once
  const groupedUsers = useMemo(() => {
    const userById = new Map();
    const userByMobile = new Map();
    const groups = new Map();

    users.forEach((u) => {
      const key = u.id !== undefined && u.id !== null ? `id:${u.id}` : `mobile:${u.mobile}`;
      if (u.id !== undefined && u.id !== null) userById.set(u.id, key);
      if (u.mobile) userByMobile.set(u.mobile, key);

      groups.set(key, {
        ...u,
        _groupKey: key,
        lists: []
      });
    });

    lists.forEach((l) => {
      const normalizedColleges = Array.isArray(l.colleges) ? l.colleges : [];
      const normalizedList = { ...l, colleges: normalizedColleges };

      let key =
        (l.user_id !== undefined && l.user_id !== null && userById.get(l.user_id)) ||
        (l.mobile && userByMobile.get(l.mobile));

      if (!key) {
        // Defensive fallback if a list exists without a matching preference_maker_users row
        key = `mobile:${l.mobile || `unknown-${l.id}`}`;
        if (!groups.has(key)) {
          groups.set(key, {
            id: null,
            name: 'Candidate',
            email: '',
            mobile: l.mobile || 'Unknown',
            plan_type: 'free',
            payment_status: 'unpaid',
            created_at: l.created_at,
            updated_at: l.updated_at,
            _groupKey: key,
            lists: []
          });
        }
      }

      groups.get(key).lists.push(normalizedList);
    });

    return Array.from(groups.values()).map((g) => {
      const sortedLists = [...g.lists].sort((a, b) => {
        const aTime = Math.max(toMs(a.updated_at), toMs(a.created_at));
        const bTime = Math.max(toMs(b.updated_at), toMs(b.created_at));
        return bTime - aTime;
      });

      const totalLists = sortedLists.length;
      const totalColleges = sortedLists.reduce((sum, l) => sum + l.colleges.length, 0);

      let latestMs = Math.max(toMs(g.updated_at), toMs(g.created_at));
      sortedLists.forEach((l) => {
        latestMs = Math.max(latestMs, toMs(l.updated_at), toMs(l.created_at));
      });

      return {
        ...g,
        lists: sortedLists,
        totalLists,
        totalColleges,
        latestActivityMs: latestMs,
        latestActivityIso: latestMs ? new Date(latestMs).toISOString() : null
      };
    });
  }, [users, lists]);

  // Summary metrics across all unique users & lists
  const stats = useMemo(() => {
    const totalUsers = groupedUsers.length;
    const totalListsCount = groupedUsers.reduce((acc, u) => acc + u.totalLists, 0);
    const totalCollegesCount = groupedUsers.reduce((acc, u) => acc + u.totalColleges, 0);
    const premiumUsersCount = groupedUsers.filter((u) => u.plan_type === 'premium').length;
    return { totalUsers, totalListsCount, totalCollegesCount, premiumUsersCount };
  }, [groupedUsers]);

  // Filter by search (mobile, list name, candidate name, email) and plan
  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groupedUsers.filter((u) => {
      const matchPlan =
        planFilter === 'all' ||
        (planFilter === 'free' && u.plan_type !== 'premium') ||
        (planFilter === 'premium' && u.plan_type === 'premium');

      if (!matchPlan) return false;
      if (!q) return true;

      const matchUserFields =
        (u.mobile || '').toLowerCase().includes(q) ||
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q);

      const matchListName = u.lists.some((l) => (l.list_name || '').toLowerCase().includes(q));
      return matchUserFields || matchListName;
    });
  }, [groupedUsers, searchQuery, planFilter]);

  // Sort filtered users
  const sortedUsers = useMemo(() => {
    const arr = [...filteredUsers];
    arr.sort((a, b) => {
      switch (sortBy) {
        case 'latest_asc':
          return a.latestActivityMs - b.latestActivityMs;
        case 'lists_desc':
          return b.totalLists - a.totalLists || b.latestActivityMs - a.latestActivityMs;
        case 'lists_asc':
          return a.totalLists - b.totalLists || b.latestActivityMs - a.latestActivityMs;
        case 'colleges_desc':
          return b.totalColleges - a.totalColleges || b.latestActivityMs - a.latestActivityMs;
        case 'latest_desc':
        default:
          return b.latestActivityMs - a.latestActivityMs;
      }
    });
    return arr;
  }, [filteredUsers, sortBy]);

  // Reset to page 1 when filters/search/sort/pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, planFilter, sortBy, pageSize]);

  const totalPages = Math.max(1, Math.ceil(sortedUsers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedUsers.slice(start, start + pageSize);
  }, [sortedUsers, safePage, pageSize]);

  const toggleExpand = (groupKey) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

  const handleSaveList = async (listId, payload) => {
    const updatedAt = new Date().toISOString();
    const { data, error } = await supabase
      .from('preference_maker_lists')
      .update({
        list_name: payload.list_name,
        colleges: payload.colleges,
        updated_at: updatedAt
      })
      .eq('id', listId)
      .select('*')
      .single();

    if (error) throw error;

    setLists((prev) => prev.map((l) => (l.id === listId ? data : l)));
    setModalState({ mode: null, list: null, user: null });
    setToast({ type: 'success', text: `Updated "${payload.list_name}" successfully.` });
  };

  const handleDeleteList = async (listId) => {
    const targetName = modalState.list?.list_name || 'Preference list';
    const { error } = await supabase
      .from('preference_maker_lists')
      .delete()
      .eq('id', listId);

    if (error) throw error;

    setLists((prev) => prev.filter((l) => l.id !== listId));
    setModalState({ mode: null, list: null, user: null });
    setToast({ type: 'success', text: `Deleted "${targetName}".` });
  };

  const handleDuplicateList = async (user, list) => {
    try {
      const copyName = `${list.list_name || 'Preference List'} (Copy)`;
      const payload = {
        mobile: user?.mobile || list.mobile,
        list_name: copyName,
        colleges: Array.isArray(list.colleges) ? list.colleges : []
      };
      if (user?.id || list.user_id) {
        payload.user_id = user?.id || list.user_id;
      }

      const { data, error } = await supabase
        .from('preference_maker_lists')
        .insert(payload)
        .select('*')
        .single();

      if (error) throw error;

      setLists((prev) => [data, ...prev]);
      setToast({ type: 'success', text: `Duplicated as "${copyName}".` });
    } catch (err) {
      console.error('Error duplicating preference list:', err);
      setToast({ type: 'error', text: err?.message || 'Failed to duplicate list.' });
    }
  };

  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safePage > 3) pages.push('...');
      const start = Math.max(2, safePage - 1);
      const end = Math.min(totalPages - 1, safePage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (safePage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc' }}>
      <Sidebar />

      <div className="pm-admin-main">
        <Header
          title="Preference Maker Management"
          subtitle="User-wise grouped preference lists, activity & candidate profiles"
        />

        {/* Toast Notification */}
        {toast && (
          <div
            style={{
              position: 'fixed',
              bottom: '24px',
              right: '24px',
              zIndex: 1100,
              padding: '12px 18px',
              borderRadius: '12px',
              background: toast.type === 'error' ? '#fef2f2' : '#0f172a',
              color: toast.type === 'error' ? '#b91c1c' : '#ffffff',
              border: toast.type === 'error' ? '1px solid #fecaca' : '1px solid #1e293b',
              boxShadow: '0 10px 25px rgba(15,23,42,0.18)',
              fontSize: '13px',
              fontWeight: '600'
            }}
          >
            {toast.text}
          </div>
        )}

        {/* Summary KPI Cards */}
        <div className="pm-stats-grid">
          <div className="stat-card pm-stat-card">
            <div className="pm-stat-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
              <Users size={20} />
            </div>
            <div>
              <div className="pm-stat-label">Unique Users</div>
              <div className="pm-stat-value">{stats.totalUsers}</div>
            </div>
          </div>

          <div className="stat-card pm-stat-card">
            <div className="pm-stat-icon" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
              <ListChecks size={20} />
            </div>
            <div>
              <div className="pm-stat-label">Preference Lists</div>
              <div className="pm-stat-value">{stats.totalListsCount}</div>
            </div>
          </div>

          <div className="stat-card pm-stat-card">
            <div className="pm-stat-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
              <Building2 size={20} />
            </div>
            <div>
              <div className="pm-stat-label">Total Colleges Saved</div>
              <div className="pm-stat-value">{stats.totalCollegesCount.toLocaleString('en-IN')}</div>
            </div>
          </div>

          <div className="stat-card pm-stat-card">
            <div className="pm-stat-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
              <Crown size={20} />
            </div>
            <div>
              <div className="pm-stat-label">Premium Users</div>
              <div className="pm-stat-value">{stats.premiumUsersCount}</div>
            </div>
          </div>
        </div>

        {/* Main Card */}
        <div
          style={{
            background: '#fff',
            borderRadius: '20px',
            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
            overflow: 'hidden',
            border: '1px solid #e2e8f0',
            marginTop: '24px'
          }}
        >
          {/* Controls Bar */}
          <div className="pm-controls-bar">
            <div style={{ flex: '1 1 100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <h2 style={{ fontSize: '17px', fontWeight: '700', color: '#0f172a' }}>
                  User-wise Preference Lists
                </h2>
                <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Click any user row to expand and manage their saved preference lists
                </p>
              </div>
              <button
                onClick={() => fetchData(true)}
                disabled={refreshing}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  padding: '9px 14px',
                  borderRadius: '10px',
                  color: '#475569',
                  fontSize: '13px',
                  fontWeight: '600'
                }}
              >
                <RefreshCw size={14} style={{ animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }} />
                {refreshing ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>

            {/* Search */}
            <div className="pm-search-box">
              <Search size={17} color="#64748b" />
              <input
                type="text"
                placeholder="Search by mobile number, list name, name, or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  width: '100%',
                  fontSize: '13.5px',
                  color: '#0f172a'
                }}
              />
            </div>

            {/* Plan Filter */}
            <div className="pm-select-box">
              <Filter size={15} color="#64748b" />
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                aria-label="Filter by plan"
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontSize: '13.5px',
                  color: '#1e293b',
                  fontWeight: '500',
                  cursor: 'pointer'
                }}
              >
                <option value="all">All Plans</option>
                <option value="free">Free Users</option>
                <option value="premium">Premium Users</option>
              </select>
            </div>

            {/* Sort By */}
            <div className="pm-select-box">
              <ArrowUpDown size={15} color="#64748b" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort users"
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontSize: '13.5px',
                  color: '#1e293b',
                  fontWeight: '500',
                  cursor: 'pointer'
                }}
              >
                <option value="latest_desc">Latest Activity (Newest)</option>
                <option value="latest_asc">Latest Activity (Oldest)</option>
                <option value="lists_desc">Total Lists (High to Low)</option>
                <option value="lists_asc">Total Lists (Low to High)</option>
                <option value="colleges_desc">Total Colleges (High to Low)</option>
              </select>
            </div>
          </div>

          {/* Desktop Grouped Table */}
          <div className="pm-desktop-table">
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '880px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '14px 16px', width: '48px' }} />
                    <th style={{ padding: '14px 16px', fontSize: '12px', color: '#475569', fontWeight: '600', width: '64px' }}>
                      S.No.
                    </th>
                    <th style={{ padding: '14px 16px', fontSize: '12px', color: '#475569', fontWeight: '600' }}>
                      Candidate
                    </th>
                    <th style={{ padding: '14px 16px', fontSize: '12px', color: '#475569', fontWeight: '600' }}>
                      Mobile Number
                    </th>
                    <th style={{ padding: '14px 16px', fontSize: '12px', color: '#475569', fontWeight: '600' }}>
                      Total Lists
                    </th>
                    <th style={{ padding: '14px 16px', fontSize: '12px', color: '#475569', fontWeight: '600' }}>
                      Total Colleges Saved
                    </th>
                    <th style={{ padding: '14px 16px', fontSize: '12px', color: '#475569', fontWeight: '600' }}>
                      Latest Activity
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.length > 0 ? (
                    paginatedUsers.map((u, idx) => {
                      const isExpanded = expandedKeys.has(u._groupKey);
                      const serialNo = (safePage - 1) * pageSize + idx + 1;

                      return (
                        <FragmentRow
                          key={u._groupKey}
                          user={u}
                          serialNo={serialNo}
                          isExpanded={isExpanded}
                          trimmedQuery={trimmedQuery}
                          onToggle={() => toggleExpand(u._groupKey)}
                          onOpenModal={(mode, list) => setModalState({ mode, list, user: u })}
                          onDuplicate={(list) => handleDuplicateList(u, list)}
                        />
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} style={{ padding: '40px 24px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                        {loading ? 'Loading users and preference lists…' : 'No matching users or preference lists found.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Responsive Accordion Cards */}
          <div className="pm-mobile-cards">
            {paginatedUsers.length > 0 ? (
              paginatedUsers.map((u, idx) => {
                const isExpanded = expandedKeys.has(u._groupKey);
                const serialNo = (safePage - 1) * pageSize + idx + 1;

                return (
                  <div
                    key={u._groupKey}
                    style={{
                      borderBottom: '1px solid #e2e8f0',
                      background: isExpanded ? '#f8fafc' : '#fff'
                    }}
                  >
                    <div
                      onClick={() => toggleExpand(u._groupKey)}
                      style={{ padding: '16px', cursor: 'pointer' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ color: '#64748b' }}>
                            {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                          </span>
                          <div>
                            <div style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span>#{serialNo} • {u.mobile}</span>
                              <span
                                style={{
                                  background: u.plan_type === 'premium' ? '#ecfdf5' : '#f1f5f9',
                                  color: u.plan_type === 'premium' ? '#059669' : '#475569',
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  textTransform: 'uppercase'
                                }}
                              >
                                {u.plan_type || 'free'}
                              </span>
                            </div>
                            <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '2px' }}>
                              {u.name || 'Candidate'} {u.email ? `• ${u.email}` : ''}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, 1fr)',
                          gap: '8px',
                          marginTop: '12px',
                          paddingLeft: '28px'
                        }}
                      >
                        <div style={{ background: '#f1f5f9', padding: '8px 10px', borderRadius: '8px' }}>
                          <div style={{ fontSize: '10px', color: '#64748b', fontWeight: '600' }}>LISTS</div>
                          <div style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>{u.totalLists}</div>
                        </div>
                        <div style={{ background: '#f1f5f9', padding: '8px 10px', borderRadius: '8px' }}>
                          <div style={{ fontSize: '10px', color: '#64748b', fontWeight: '600' }}>COLLEGES</div>
                          <div style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>{u.totalColleges}</div>
                        </div>
                        <div style={{ background: '#f1f5f9', padding: '8px 10px', borderRadius: '8px' }}>
                          <div style={{ fontSize: '10px', color: '#64748b', fontWeight: '600' }}>LAST ACTIVE</div>
                          <div style={{ fontSize: '11.5px', fontWeight: '600', color: '#0f172a', marginTop: '2px' }}>
                            {formatDate(u.latestActivityIso)}
                          </div>
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div style={{ padding: '0 16px 16px 16px' }}>
                        <ExpandedListsPanel
                          lists={u.lists}
                          userCourse={u.course}
                          trimmedQuery={trimmedQuery}
                          onOpenModal={(mode, list) => setModalState({ mode, list, user: u })}
                          onDuplicate={(list) => handleDuplicateList(u, list)}
                        />
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div style={{ padding: '32px 16px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                {loading ? 'Loading users and preference lists…' : 'No matching users or preference lists found.'}
              </div>
            )}
          </div>

          {/* Pagination Footer (User-level) */}
          <div className="pm-pagination-bar">
            <div style={{ fontSize: '13px', color: '#64748b' }}>
              {sortedUsers.length > 0 ? (
                <>
                  Showing <strong style={{ color: '#0f172a' }}>{(safePage - 1) * pageSize + 1}</strong>–
                  <strong style={{ color: '#0f172a' }}>
                    {Math.min(safePage * pageSize, sortedUsers.length)}
                  </strong>{' '}
                  of <strong style={{ color: '#0f172a' }}>{sortedUsers.length}</strong> users
                </>
              ) : (
                '0 users'
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#64748b' }}>
                <span>Per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    background: '#fff',
                    fontSize: '13px',
                    color: '#0f172a',
                    cursor: 'pointer'
                  }}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="pm-page-btn"
                  style={{ opacity: safePage <= 1 ? 0.45 : 1 }}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={15} />
                </button>

                {getPageNumbers().map((p, i) =>
                  p === '...' ? (
                    <span key={`ellipsis-${i}`} style={{ padding: '0 6px', color: '#94a3b8', fontSize: '13px' }}>
                      …
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCurrentPage(p)}
                      className="pm-page-btn"
                      style={{
                        background: p === safePage ? '#4f46e5' : '#fff',
                        color: p === safePage ? '#fff' : '#334155',
                        borderColor: p === safePage ? '#4f46e5' : '#e2e8f0',
                        fontWeight: p === safePage ? '700' : '500'
                      }}
                    >
                      {p}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="pm-page-btn"
                  style={{ opacity: safePage >= totalPages ? 0.45 : 1 }}
                  aria-label="Next page"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* View / Edit / Delete Modal */}
      <PreferenceListModal
        mode={modalState.mode}
        list={modalState.list}
        user={modalState.user}
        onClose={() => setModalState({ mode: null, list: null, user: null })}
        onSwitchMode={(nextMode) => setModalState((prev) => ({ ...prev, mode: nextMode }))}
        onSave={handleSaveList}
        onDelete={handleDeleteList}
      />

      <style>{`
        .pm-admin-main {
          flex: 1;
          margin-left: 240px;
          padding: 24px 32px 48px;
          min-width: 0;
        }
        .pm-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin-top: 24px;
        }
        .pm-stat-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 18px 20px;
          display: flex;
          align-items: center;
          gap: 14px;
          box-shadow: 0 2px 4px rgba(15,23,42,0.03);
        }
        .pm-stat-icon {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .pm-stat-label {
          font-size: 12px;
          color: #64748b;
          font-weight: 600;
        }
        .pm-stat-value {
          font-size: 22px;
          font-weight: 800;
          color: #0f172a;
          margin-top: 2px;
        }
        .pm-controls-bar {
          padding: 20px 24px;
          border-bottom: 1px solid #f1f5f9;
          display: flex;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }
        .pm-search-box {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #f1f5f9;
          padding: 9px 14px;
          border-radius: 10px;
          flex: 1 1 280px;
          min-width: 220px;
        }
        .pm-select-box {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #f1f5f9;
          padding: 9px 14px;
          border-radius: 10px;
        }
        .pm-pagination-bar {
          padding: 16px 24px;
          border-top: 1px solid #e2e8f0;
          background: #f8fafc;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
        }
        .pm-page-btn {
          min-width: 32px;
          height: 32px;
          padding: 0 8px;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          background: #fff;
          color: #334155;
          font-size: 13px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .pm-mobile-cards {
          display: none;
        }
        .pm-desktop-table {
          display: block;
        }
        @media (max-width: 1100px) {
          .pm-stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 900px) {
          .pm-admin-main {
            margin-left: 0;
            padding: 16px;
          }
        }
        @media (max-width: 768px) {
          .pm-desktop-table {
            display: none;
          }
          .pm-mobile-cards {
            display: block;
          }
          .pm-stats-grid {
            grid-template-columns: 1fr 1fr;
            gap: 12px;
          }
          .pm-controls-bar {
            padding: 16px;
          }
          .pm-pagination-bar {
            padding: 14px 16px;
          }
        }
        @media (max-width: 480px) {
          .pm-stats-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}

function FragmentRow({ user, serialNo, isExpanded, trimmedQuery, onToggle, onOpenModal, onDuplicate }) {
  return (
    <>
      <tr
        onClick={onToggle}
        className="data-row"
        style={{
          borderBottom: isExpanded ? 'none' : '1px solid #f1f5f9',
          background: isExpanded ? '#f8fafc' : '#fff',
          cursor: 'pointer'
        }}
      >
        <td style={{ padding: '16px', textAlign: 'center', color: '#64748b' }}>
          <button
            type="button"
            aria-label={isExpanded ? 'Collapse user lists' : 'Expand user lists'}
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '8px',
              background: isExpanded ? '#e0e7ff' : '#f1f5f9',
              color: isExpanded ? '#4338ca' : '#475569',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
        </td>
        <td style={{ padding: '16px', fontSize: '13px', color: '#64748b', fontWeight: '600' }}>
          {serialNo}
        </td>
        <td style={{ padding: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a' }}>
              {user.name || 'Candidate'}
            </span>
            <span
              style={{
                background: user.plan_type === 'premium' ? '#ecfdf5' : '#f1f5f9',
                color: user.plan_type === 'premium' ? '#059669' : '#475569',
                padding: '2px 8px',
                borderRadius: '6px',
                fontWeight: '700',
                fontSize: '10.5px',
                textTransform: 'uppercase'
              }}
            >
              {user.plan_type || 'free'}
            </span>
          </div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
            {user.email || 'No Email'}
            {user.course ? ` • ${user.course}` : ''}
            {user.score ? ` • Score: ${user.score}` : ''}
          </div>
        </td>
        <td style={{ padding: '16px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13.5px',
              fontWeight: '600',
              color: '#1e293b',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace'
            }}
          >
            <Phone size={13} color="#64748b" />
            {user.mobile}
          </span>
        </td>
        <td style={{ padding: '16px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '999px',
              background: user.totalLists > 0 ? '#eef2ff' : '#f1f5f9',
              color: user.totalLists > 0 ? '#4338ca' : '#64748b',
              fontSize: '12.5px',
              fontWeight: '700'
            }}
          >
            {user.totalLists} {user.totalLists === 1 ? 'List' : 'Lists'}
          </span>
        </td>
        <td style={{ padding: '16px', fontSize: '14px', fontWeight: '600', color: '#0f172a' }}>
          {user.totalColleges.toLocaleString('en-IN')}
        </td>
        <td style={{ padding: '16px', fontSize: '12.5px', color: '#475569' }}>
          {formatDateTime(user.latestActivityIso)}
        </td>
      </tr>

      {isExpanded && (
        <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
          <td colSpan={7} style={{ padding: '4px 24px 20px 64px' }}>
            <ExpandedListsPanel
              lists={user.lists}
              userCourse={user.course}
              trimmedQuery={trimmedQuery}
              onOpenModal={onOpenModal}
              onDuplicate={onDuplicate}
            />
          </td>
        </tr>
      )}
    </>
  );
}

function ExpandedListsPanel({ lists, userCourse, trimmedQuery, onOpenModal, onDuplicate }) {
  if (!lists || lists.length === 0) {
    return (
      <div
        style={{
          background: '#ffffff',
          border: '1px dashed #cbd5e1',
          borderRadius: '12px',
          padding: '20px',
          textAlign: 'center',
          color: '#64748b',
          fontSize: '13px'
        }}
      >
        This user has not saved any preference lists yet.
      </div>
    );
  }

  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '14px',
        overflow: 'hidden',
        boxShadow: '0 2px 6px rgba(15,23,42,0.04)'
      }}
    >
      <div
        style={{
          padding: '10px 16px',
          background: '#f1f5f9',
          borderBottom: '1px solid #e2e8f0',
          fontSize: '11.5px',
          fontWeight: '700',
          color: '#475569',
          textTransform: 'uppercase',
          letterSpacing: '0.4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px'
        }}
      >
        <span>Saved Preference Lists ({lists.length})</span>
        {userCourse && (
          <span
            style={{
              background: '#eef2ff',
              color: '#4338ca',
              padding: '2px 8px',
              borderRadius: '6px',
              fontSize: '11px',
              fontWeight: '700'
            }}
          >
            Course: {userCourse}
          </span>
        )}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '680px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #f1f5f9', background: '#fafbfc' }}>
              <th style={{ padding: '10px 16px', fontSize: '11.5px', color: '#64748b', fontWeight: '600' }}>
                List Name
              </th>
              <th style={{ padding: '10px 16px', fontSize: '11.5px', color: '#64748b', fontWeight: '600', width: '130px' }}>
                Colleges
              </th>
              <th style={{ padding: '10px 16px', fontSize: '11.5px', color: '#64748b', fontWeight: '600', width: '185px' }}>
                Created
              </th>
              <th style={{ padding: '10px 16px', fontSize: '11.5px', color: '#64748b', fontWeight: '600', width: '185px' }}>
                Last Updated
              </th>
              <th style={{ padding: '10px 16px', fontSize: '11.5px', color: '#64748b', fontWeight: '600', width: '230px', textAlign: 'right' }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {lists.map((list) => {
              const collegeCount = Array.isArray(list.colleges) ? list.colleges.length : 0;
              const isDefault = (list.list_name || '').trim().toLowerCase() === 'default list';
              const isMatch =
                trimmedQuery && (list.list_name || '').toLowerCase().includes(trimmedQuery);

              return (
                <tr key={list.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '12px 16px', fontSize: '13.5px', fontWeight: '600', color: '#0f172a' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span>{list.list_name || 'Untitled List'}</span>
                      {isDefault && (
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: '700',
                            background: '#eef2ff',
                            color: '#4338ca',
                            padding: '2px 7px',
                            borderRadius: '4px'
                          }}
                        >
                          Default
                        </span>
                      )}
                      {isMatch && (
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: '700',
                            background: '#fef3c7',
                            color: '#b45309',
                            padding: '2px 6px',
                            borderRadius: '4px'
                          }}
                        >
                          Match
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '3px 9px',
                        borderRadius: '6px',
                        background: '#ecfdf5',
                        color: '#047857',
                        fontSize: '12px',
                        fontWeight: '600'
                      }}
                    >
                      <Building2 size={12} /> {collegeCount}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '12.5px', color: '#475569' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Calendar size={12} color="#94a3b8" />
                      {formatDateTime(list.created_at)}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '12.5px', color: '#475569' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Clock size={12} color="#94a3b8" />
                      {list.updated_at ? formatDateTime(list.updated_at) : '—'}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => onOpenModal('view', list)}
                        title="View List"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          background: '#f5f3ff',
                          color: '#6d28d9',
                          fontSize: '12px',
                          fontWeight: '600'
                        }}
                      >
                        <Eye size={13} /> View
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenModal('edit', list)}
                        title="Rename or Edit List"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          background: '#eff6ff',
                          color: '#2563eb',
                          fontSize: '12px',
                          fontWeight: '600'
                        }}
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicate && onDuplicate(list)}
                        title="Duplicate List"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          background: '#f0fdf4',
                          color: '#15803d',
                          fontSize: '12px',
                          fontWeight: '600'
                        }}
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenModal('delete', list)}
                        title="Delete List"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          background: '#fef2f2',
                          color: '#dc2626',
                          fontSize: '12px',
                          fontWeight: '600'
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
