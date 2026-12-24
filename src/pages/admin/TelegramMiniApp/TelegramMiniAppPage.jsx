import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  MapPin,
  Flag,
  FileText,
  Users,
  RefreshCw,
  Check,
  X,
  Lock,
  Unlock,
  Search,
  ScrollText,
  ShieldAlert,
} from 'lucide-react';
import { useToast } from '../../../components/common/Toast';

const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  'https://travelsharingbackend-production.up.railway.app';

const TABS = [
  { id: 'overview', label: 'Tổng quan', icon: BarChart3 },
  { id: 'places', label: 'Địa điểm', icon: MapPin },
  { id: 'moderation', label: 'Kiểm duyệt', icon: Flag },
  { id: 'users', label: 'Người dùng', icon: Users },
];

export const TelegramMiniAppPage = () => {
  const toast = useToast();
  const [initData, setInitData] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [modSubTab, setModSubTab] = useState('reports'); // 'reports' | 'posts'
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [stats, setStats] = useState(null);
  const [places, setPlaces] = useState([]);
  const [reports, setReports] = useState([]);
  const [posts, setPosts] = useState([]);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [userQuery, setUserQuery] = useState('');

  useEffect(() => {
    let attempts = 0;
    const maxAttempts = 20; // đợi tối đa 2 giây nếu SDK telegram-web-app.js tải chậm
    let timer = null;

    const initTelegram = () => {
      const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null;
      if (tg) {
        tg.ready();
        tg.expand();
        if (tg.initData) {
          setInitData(tg.initData);
          setAuthError('');
          return;
        }
        setAuthError('Hãy mở trang này từ nút "Mở Bảng Quản Trị" (/app) trong Bot Telegram của Admin.');
        setLoading(false);
        return;
      }
      attempts += 1;
      if (attempts < maxAttempts) {
        timer = setTimeout(initTelegram, 100);
      } else {
        setAuthError('Không phát hiện Telegram WebApp. Vui lòng mở từ nút /app trong Bot Telegram của Admin (không mở bằng trình duyệt thường).');
        setLoading(false);
      }
    };

    initTelegram();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  const requestApi = useCallback(
    async (path, options = {}) => {
      const res = await fetch(`${API_BASE}/api/webhooks/telegram/miniapp${path}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': initData,
          ...(options.headers || {}),
        },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = json?.message || `Lỗi HTTP ${res.status}`;
        if (res.status === 401) {
          setAuthError(msg);
        }
        throw new Error(msg);
      }
      return json?.data;
    },
    [initData]
  );

  const loadAll = useCallback(async () => {
    if (!initData) return;
    setLoading(true);
    try {
      const [s, pl, rp, ps, lg] = await Promise.all([
        requestApi('/stats'),
        requestApi('/places/pending'),
        requestApi('/reports/pending'),
        requestApi('/posts/pending'),
        requestApi('/logs'),
      ]);
      setStats(s);
      setPlaces(pl || []);
      setReports(rp || []);
      setPosts(ps || []);
      setLogs(lg || []);
      setAuthError('');
    } catch (err) {
      toast?.error?.(err.message || 'Không tải được dữ liệu');
    } finally {
      setLoading(false);
    }
  }, [initData, requestApi, toast]);

  const loadUsers = useCallback(
    async (q = '') => {
      if (!initData) return;
      try {
        const data = await requestApi(`/users?q=${encodeURIComponent(q)}`);
        setUsers(data || []);
      } catch (err) {
        toast?.error?.(err.message || 'Không tải được danh sách người dùng');
      }
    },
    [initData, requestApi, toast]
  );

  useEffect(() => {
    if (initData) {
      loadAll();
      loadUsers('');
    }
  }, [initData, loadAll, loadUsers]);

  const runAction = async (key, fn, successText) => {
    setBusyId(key);
    try {
      await fn();
      toast?.success?.(successText);
      await loadAll();
      if (activeTab === 'users') {
        await loadUsers(userQuery);
      }
    } catch (err) {
      toast?.error?.(err.message || 'Thao tác thất bại');
    } finally {
      setBusyId(null);
    }
  };

  if (authError && !stats) {
    return (
      <div className="min-h-screen bg-[#1C1917] text-[#FFF7ED] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-orange-600/20 border border-orange-500/40 flex items-center justify-center mb-4">
          <ShieldAlert className="w-8 h-8 text-orange-400" />
        </div>
        <h1 className="text-lg font-bold mb-2">Wayfare Admin Mini App</h1>
        <p className="text-sm text-stone-300 max-w-xs leading-relaxed">{authError}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF7F2] text-stone-900 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-[#1C1917] text-white px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/wayfare-logo-white.png"
            alt="Wayfare"
            className="h-6 w-auto object-contain shrink-0"
          />
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-600 text-white shrink-0">
            Admin
          </span>
        </div>
        <button
          onClick={() => {
            loadAll();
            if (activeTab === 'users') loadUsers(userQuery);
          }}
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 transition"
          aria-label="Làm mới"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </header>

      <main className="px-3.5 py-4 max-w-xl mx-auto space-y-3.5">
        {activeTab === 'overview' && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: 'Người dùng', value: stats?.users ?? '—', color: 'text-stone-900' },
                { label: 'Địa điểm hoạt động', value: stats?.activePlaces ?? '—', color: 'text-emerald-700' },
                { label: 'Địa điểm chờ duyệt', value: stats?.pendingPlaces ?? '—', color: 'text-orange-600', tab: 'places' },
                { label: 'Báo cáo chờ xử lý', value: stats?.pendingReports ?? '—', color: 'text-rose-600', tab: 'moderation', subTab: 'reports' },
                { label: 'Bài viết chờ duyệt', value: stats?.pendingPosts ?? '—', color: 'text-amber-600', tab: 'moderation', subTab: 'posts' },
                { label: 'Lịch trình công khai', value: stats?.publicItineraries ?? '—', color: 'text-sky-700' },
              ].map((card) => (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => {
                    if (card.subTab) setModSubTab(card.subTab);
                    if (card.tab) setActiveTab(card.tab);
                  }}
                  className={`text-left bg-white rounded-2xl p-3.5 border border-stone-200/80 shadow-sm ${card.tab ? 'active:scale-[0.98] transition' : ''}`}
                >
                  <div className="text-[11px] font-medium text-stone-500">{card.label}</div>
                  <div className={`text-2xl font-bold mt-1 ${card.color}`}>{card.value}</div>
                </button>
              ))}
            </div>

            <div className="bg-white rounded-2xl p-3.5 border border-stone-200/80 shadow-sm">
              <div className="flex items-center gap-2 mb-2.5">
                <ScrollText className="w-4 h-4 text-orange-600" />
                <h2 className="text-sm font-bold">Audit Log mới nhất</h2>
              </div>
              {logs.length === 0 ? (
                <p className="text-xs text-stone-400">Chưa có log nào.</p>
              ) : (
                <div className="space-y-2.5">
                  {logs.slice(0, 6).map((l) => (
                    <div key={l.id} className="border-b border-stone-100 last:border-0 pb-2 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-orange-700 truncate">{l.action}</span>
                        <span className="text-[10px] text-stone-400 shrink-0">
                          {l.createdAt ? new Date(l.createdAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : ''}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 mt-0.5 line-clamp-2">{l.details}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'places' && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold px-0.5">Địa điểm chờ duyệt ({places.length})</h2>
            {places.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center text-sm text-stone-500 border border-stone-200/80">
                Hiện không có địa điểm nào chờ duyệt.
              </div>
            ) : (
              places.map((p) => (
                <div key={p.id} className="bg-white rounded-2xl overflow-hidden border border-stone-200/80 shadow-sm">
                  {p.coverImageUrl && (
                    <img src={p.coverImageUrl} alt={p.name} className="w-full h-36 object-cover bg-stone-100" />
                  )}
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold leading-snug">{p.name}</h3>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 shrink-0">
                        #{p.id}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500">
                      {p.address}{p.city ? `, ${p.city}` : ''}
                    </p>
                    {p.aiModerationNote && (
                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200/70 rounded-xl p-2">
                        {p.aiModerationNote}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        disabled={busyId === `place-${p.id}`}
                        onClick={() => runAction(`place-${p.id}`, () => requestApi(`/places/${p.id}/approve`, { method: 'POST' }), `Đã duyệt #${p.id}`)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold active:scale-95 transition disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" /> Duyệt
                      </button>
                      <button
                        disabled={busyId === `place-${p.id}`}
                        onClick={() => runAction(`place-${p.id}`, () => requestApi(`/places/${p.id}/reject`, { method: 'POST', body: '{}' }), `Đã từ chối #${p.id}`)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold active:scale-95 transition disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" /> Từ chối
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'moderation' && (
          <div className="space-y-3">
            {/* Đồng bộ cách gom nhóm "Bài viết & Báo cáo" của Web Admin */}
            <div className="grid grid-cols-2 gap-1.5 bg-stone-200/70 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setModSubTab('reports')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  modSubTab === 'reports' ? 'bg-white text-rose-700 shadow-sm' : 'text-stone-600'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                Báo cáo ({reports.length})
              </button>
              <button
                type="button"
                onClick={() => setModSubTab('posts')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  modSubTab === 'posts' ? 'bg-white text-orange-700 shadow-sm' : 'text-stone-600'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Bài viết ({posts.length})
              </button>
            </div>

            {modSubTab === 'reports' && (
              <div className="space-y-3">
                {reports.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 text-center text-sm text-stone-500 border border-stone-200/80">
                    Hiện không có báo cáo nào chờ xử lý.
                  </div>
                ) : (
                  reports.map((r) => (
                    <div key={r.id} className="bg-white rounded-2xl p-3.5 border border-stone-200/80 shadow-sm space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                          {r.targetType} #{r.targetId}
                        </span>
                        <span className="text-[11px] text-stone-400">#{r.id}</span>
                      </div>
                      <h3 className="text-sm font-bold">{r.targetTitle}</h3>
                      <p className="text-xs text-stone-600">
                        <b>{r.category}:</b> {r.reason}
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          disabled={busyId === `report-${r.id}`}
                          onClick={() => runAction(`report-${r.id}`, () => requestApi(`/reports/${r.id}/resolve`, { method: 'POST' }), `Đã xử lý #${r.id}`)}
                          className="py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold active:scale-95 transition disabled:opacity-50"
                        >
                          Xử lý (Ẩn/Xóa)
                        </button>
                        <button
                          disabled={busyId === `report-${r.id}`}
                          onClick={() => runAction(`report-${r.id}`, () => requestApi(`/reports/${r.id}/dismiss`, { method: 'POST' }), `Đã bác bỏ #${r.id}`)}
                          className="py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-semibold active:scale-95 transition disabled:opacity-50"
                        >
                          Bác bỏ
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {modSubTab === 'posts' && (
              <div className="space-y-3">
                {posts.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 text-center text-sm text-stone-500 border border-stone-200/80">
                    Hiện không có bài viết nào chờ kiểm duyệt.
                  </div>
                ) : (
                  posts.map((p) => (
                    <div key={p.id} className="bg-white rounded-2xl overflow-hidden border border-stone-200/80 shadow-sm">
                      {p.imageUrl && (
                        <img src={p.imageUrl} alt={p.title} className="w-full h-36 object-cover bg-stone-100" />
                      )}
                      <div className="p-3.5 space-y-2">
                        <h3 className="text-sm font-bold">{p.title || `Bài viết #${p.id}`}</h3>
                        <p className="text-xs text-stone-500">Tác giả: {p.authorName}</p>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            disabled={busyId === `post-${p.id}`}
                            onClick={() => runAction(`post-${p.id}`, () => requestApi(`/posts/${p.id}/approve`, { method: 'POST' }), `Đã duyệt bài #${p.id}`)}
                            className="py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold active:scale-95 transition disabled:opacity-50"
                          >
                            Duyệt hiện
                          </button>
                          <button
                            disabled={busyId === `post-${p.id}`}
                            onClick={() => runAction(`post-${p.id}`, () => requestApi(`/posts/${p.id}/hide`, { method: 'POST' }), `Đã ẩn bài #${p.id}`)}
                            className="py-2 rounded-xl bg-stone-800 text-white text-xs font-semibold active:scale-95 transition disabled:opacity-50"
                          >
                            Ẩn bài
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'users' && (
          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadUsers(userQuery);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Tìm theo tên, email, @handle..."
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 bg-[#1C1917] text-white text-xs font-semibold rounded-xl shrink-0"
              >
                Tìm
              </button>
            </form>

            <div className="space-y-2.5">
              {users.map((u) => {
                const isAdminRole = (u.roles || []).includes('ROLE_ADMIN');
                return (
                  <div key={u.id} className="bg-white rounded-2xl p-3.5 border border-stone-200/80 shadow-sm flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate flex items-center gap-1.5">
                        <span className="truncate">{u.fullName || u.email}</span>
                        {u.isLocked && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 shrink-0">Khóa</span>
                        )}
                      </div>
                      <div className="text-xs text-stone-500 truncate">{u.email}</div>
                    </div>
                    {!isAdminRole && (
                      <button
                        disabled={busyId === `user-${u.id}`}
                        onClick={() =>
                          runAction(
                            `user-${u.id}`,
                            () => requestApi(`/users/${u.id}/${u.isLocked ? 'unlock' : 'lock'}`, { method: 'POST' }),
                            u.isLocked ? `Đã mở khóa ${u.email}` : `Đã khóa ${u.email}`
                          )
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 active:scale-95 transition ${
                          u.isLocked ? 'bg-emerald-600 text-white' : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {u.isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        {u.isLocked ? 'Mở' : 'Khóa'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Tab Bar */}
      <nav className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-stone-200 px-1.5 py-2 flex items-center justify-around z-30">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          const badge =
            t.id === 'places' ? places.length : t.id === 'moderation' ? reports.length + posts.length : 0;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`relative flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold transition ${
                active ? 'text-orange-600 bg-orange-50' : 'text-stone-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              {badge > 0 && (
                <span className="absolute -top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default TelegramMiniAppPage;

