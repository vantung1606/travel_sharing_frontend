import React, { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { flushSync } from 'react-dom';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { PermissionProvider } from './context/PermissionContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider, useToast } from './components/common/Toast';
import { ConfirmProvider } from './components/common/ConfirmModal';
import { chatSocket } from './services/chatSocket';
import { appPreferences } from './services/appPreferences';
import { Navbar } from './components/common/Navbar';
import { BottomNav } from './components/common/BottomNav';
import { AdminSidebar } from './components/common/AdminSidebar';
import { AdminHeader } from './components/common/AdminHeader';
import { Footer } from './components/common/Footer';
import { AITripGeneratorModal } from './components/ai/AITripGeneratorModal';
import { AuthModal } from './components/auth/AuthModal';
import { FloatingChatWidget } from './components/common/FloatingChatWidget';
import { PageTitleManager, AdminRouteGuard, UserAuthGuard } from './components/common/RouteGuards';
import { TravelLoading } from './components/common/TravelLoading';
import { Wrench } from 'lucide-react';

// Resilient lazy import: tự động reload trang 1 lần nếu phát hiện chunk cũ bị 404 sau khi deploy
const lazyRetry = (componentImport) => {
  return lazy(async () => {
    try {
      return await componentImport();
    } catch (error) {
      const errorMsg = error?.message || '';
      const isChunkError =
        errorMsg.includes('dynamically imported module') ||
        errorMsg.includes('Loading chunk') ||
        errorMsg.includes('Failed to fetch');

      const hasReloaded = typeof window !== 'undefined' && sessionStorage.getItem('chunk_reload_attempted');
      if (isChunkError && !hasReloaded && typeof window !== 'undefined') {
        sessionStorage.setItem('chunk_reload_attempted', 'true');
        console.warn('[Vite Lazy] Stale chunk detected. Auto-reloading to fetch newest version...');
        window.location.reload();
        return new Promise(() => {});
      }
      throw error;
    }
  });
};

// User Pages - lazy loaded để tách bundle theo route (giảm thời gian tải trang đầu)
const HomePage = lazyRetry(() => import('./pages/user/Home/HomePage').then(m => ({ default: m.HomePage })));
const ExplorePage = lazyRetry(() => import('./pages/user/Explore/ExplorePage').then(m => ({ default: m.ExplorePage })));
const PlaceDetailPage = lazyRetry(() => import('./pages/user/Explore/PlaceDetailPage'));
const CommunityPage = lazyRetry(() => import('./pages/user/Community/CommunityPage').then(m => ({ default: m.CommunityPage })));
const ItineraryManagerPage = lazyRetry(() => import('./pages/user/Itineraries/ItineraryManagerPage').then(m => ({ default: m.ItineraryManagerPage })));
const MessagesPage = lazyRetry(() => import('./pages/user/Messages/MessagesPage').then(m => ({ default: m.MessagesPage })));
const ProfilePage = lazyRetry(() => import('./pages/user/Profile/ProfilePage').then(m => ({ default: m.ProfilePage })));
const NotificationsPage = lazyRetry(() => import('./pages/user/Notifications/NotificationsPage').then(m => ({ default: m.NotificationsPage })));
const NotFoundPage = lazyRetry(() => import('./pages/NotFoundPage'));

// Admin Pages - lazy loaded, chỉ tải khi vào khu vực /admin
const AdminDashboardPage = lazyRetry(() => import('./pages/admin/Dashboard/AdminDashboardPage').then(m => ({ default: m.AdminDashboardPage })));
const AdminPlacesPage = lazyRetry(() => import('./pages/admin/Places/AdminPlacesPage').then(m => ({ default: m.AdminPlacesPage })));
const AdminItinerariesPage = lazyRetry(() => import('./pages/admin/Itineraries/AdminItinerariesPage').then(m => ({ default: m.AdminItinerariesPage })));
const AdminUsersPage = lazyRetry(() => import('./pages/admin/Users/AdminUsersPage').then(m => ({ default: m.AdminUsersPage })));
const AdminReportsPage = lazyRetry(() => import('./pages/admin/Reports/AdminReportsPage').then(m => ({ default: m.AdminReportsPage })));
const AdminReviewsPage = lazyRetry(() => import('./pages/admin/Reviews/AdminReviewsPage').then(m => ({ default: m.AdminReviewsPage })));
const AdminStatisticsPage = lazyRetry(() => import('./pages/admin/Statistics/AdminStatisticsPage').then(m => ({ default: m.AdminStatisticsPage })));
const AdminAppearancePage = lazyRetry(() => import('./pages/admin/Appearance/AdminAppearancePage').then(m => ({ default: m.AdminAppearancePage })));
const AdminModeratorsPage = lazyRetry(() => import('./pages/admin/Moderators/AdminModeratorsPage').then(m => ({ default: m.AdminModeratorsPage })));
const AdminBroadcastPage = lazyRetry(() => import('./pages/admin/Broadcast/AdminBroadcastPage').then(m => ({ default: m.AdminBroadcastPage })));
const AdminMaintenancePage = lazyRetry(() => import('./pages/admin/Maintenance/AdminMaintenancePage').then(m => ({ default: m.AdminMaintenancePage })));
const AdminSystemMonitoringPage = lazyRetry(() => import('./pages/admin/SystemMonitoring/AdminSystemMonitoringPage').then(m => ({ default: m.AdminSystemMonitoringPage })));
const AdminAuditLogsPage = lazyRetry(() => import('./pages/admin/AuditLogs/AdminAuditLogsPage').then(m => ({ default: m.AdminAuditLogsPage })));
const TelegramMiniAppPage = lazyRetry(() => import('./pages/admin/TelegramMiniApp/TelegramMiniAppPage').then(m => ({ default: m.TelegramMiniAppPage })));

import { MaintenanceScreen } from './components/common/MaintenanceScreen';
import { publicConfigApi } from './services/api';

// Fallback hiển thị khi mở trang cần tải route chunk.
const RouteLoadingFallback = () => <TravelLoading />;

const AppContent = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdminPath = location.pathname.startsWith('/admin');
  const isTgAdminPath = location.pathname.startsWith('/tg-admin');
  const isMessagesPath = location.pathname.startsWith('/messages');
  const { isLoggedIn, currentUser, addNewNotification } = useApp();
  const toast = useToast();
  const recentNotifKeysRef = useRef(new Set());
  const userPortalRef = useRef(null);
  const addNewNotificationRef = useRef(addNewNotification);
  const toastRef = useRef(toast);

  useEffect(() => {
    addNewNotificationRef.current = addNewNotification;
    toastRef.current = toast;
  }, [addNewNotification, toast]);

  // Đăng ký nhận thông báo Real-time qua STOMP WebSocket
  useEffect(() => {
    if (!isLoggedIn || !currentUser?.email) return;

    const unsubscribe = chatSocket.subscribeToNotifications(
      currentUser.id,
      currentUser.email,
      (notification) => {
        if (!notification) return;

        // 1. Chống trùng lặp thông báo (Deduplication trong 4 giây)
        const notifKey = notification.id
          ? String(notification.id)
          : `${notification.type}_${notification.message}`;
        if (recentNotifKeysRef.current.has(notifKey)) return;
        recentNotifKeysRef.current.add(notifKey);
        setTimeout(() => recentNotifKeysRef.current.delete(notifKey), 4000);

        addNewNotificationRef.current?.(notification);

        // 2. Tôn trọng cài đặt thông báo nổi của người dùng (chuông thông báo vẫn cập nhật ở trên)
        const prefs = appPreferences.get();
        const isChatNotification = notification.type === 'CHAT_MESSAGE';
        if (isChatNotification && !prefs.chatAlerts) {
          return;
        }
        if (!isChatNotification && !prefs.notifAlerts) {
          return;
        }

        // 3. Không làm phiền người dùng bằng Toast nếu đang ở màn hình chat (/messages)
        const isOnMessagesPage = window.location.pathname.startsWith('/messages');
        if (isChatNotification && isOnMessagesPage) {
          return;
        }

        // 4. Không hiển thị Toast nếu thông báo do chính người dùng hiện tại thực hiện (Self-action)
        const isSelfActor = (notification.actorId && notification.actorId === currentUser.id) ||
                            (notification.actorEmail && currentUser.email && notification.actorEmail.toLowerCase() === currentUser.email.toLowerCase());
        if (isSelfActor) {
          return;
        }

        // 5. Không bắn Toast đè nếu đang thao tác tạo/cập nhật ở /explore, /messages, /itineraries
        const path = window.location.pathname;
        if (path.startsWith('/explore') && (
          notification.type === 'PLACE_MODERATION' ||
          notification.type === 'PLACE_PENDING' ||
          notification.type === 'SYSTEM' ||
          notification.type === 'AI_READY'
        )) {
          return;
        }
        if ((path.startsWith('/messages') || path.startsWith('/itineraries')) && (notification.type === 'AI_READY' || notification.type === 'SYSTEM')) {
          return;
        }

        // Hiển thị Toast nổi thông báo tức thời
        const title = notification.title || 'Thông báo';
        const msg = notification.message || 'Bạn có thông báo mới';
        toastRef.current?.showInfo(`${title}: ${msg}`, 3500);
      }
    );

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isLoggedIn, currentUser?.id, currentUser?.email]);

  const [maintenanceConfig, setMaintenanceConfig] = useState(null);

  // Fetch site configuration (including maintenance mode)
  useEffect(() => {
    let isMounted = true;
    const fetchSiteConfig = async () => {
      try {
        const res = await publicConfigApi.getSiteConfig();
        const data = res?.data || res;
        if (isMounted && data?.maintenance) {
          setMaintenanceConfig(data.maintenance);
        }
      } catch (err) {
        console.warn('[SiteConfig] Failed to fetch maintenance config:', err);
      }
    };
    fetchSiteConfig();
    const interval = setInterval(fetchSiteConfig, 30000); // Check every 30s
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const roles = Array.isArray(currentUser?.roles) ? currentUser.roles : [];
  const isAdminUser = isLoggedIn && roles.includes('ROLE_ADMIN');
  const isMaintenanceActive = maintenanceConfig?.enabled === true;

  // Tự động cuộn mượt lên đầu trang mỗi khi chuyển đổi giữa các trang
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  useEffect(() => {
    if (isAdminPath || !userPortalRef.current) return undefined;

    const portal = userPortalRef.current;
    const handleUserRouteClick = event => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        !document.startViewTransition
      ) return;

      const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!target || target.target === '_blank' || target.hasAttribute('download')) return;

      const destination = new URL(target.href, window.location.href);
      if (destination.origin !== window.location.origin) return;
      if (
        destination.pathname === location.pathname &&
        destination.search === location.search &&
        destination.hash
      ) return;

      event.preventDefault();
      document.startViewTransition(() => {
        flushSync(() => navigate(`${destination.pathname}${destination.search}${destination.hash}`));
      });
    };

    portal.addEventListener('click', handleUserRouteClick, true);
    return () => portal.removeEventListener('click', handleUserRouteClick, true);
  }, [isAdminPath, location.pathname, location.search, navigate]);

  // Reveal only user portal sections/cards as they enter the viewport.
  useEffect(() => {
    if (isAdminPath) return undefined;

    const main = document.querySelector('.user-portal main');
    if (!main) return undefined;

    const selector = 'section:not(.wf-reveal), article:not(.wf-reveal), [data-motion-card]';
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const observed = new WeakSet();
    let revealOrder = 0;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      main.querySelectorAll(selector).forEach(element => element.classList.add('wf-motion-visible'));
      return undefined;
    }

    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('wf-motion-visible');
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });

    const observeNode = node => {
      if (!(node instanceof Element)) return;
      if (node.matches(selector) && !observed.has(node)) {
        observed.add(node);
        node.style.setProperty('--wf-route-reveal-delay', `${Math.min(revealOrder++, 6) * 55}ms`);
        revealObserver.observe(node);
      }
      node.querySelectorAll?.(selector).forEach(element => {
        if (observed.has(element)) return;
        observed.add(element);
        element.style.setProperty('--wf-route-reveal-delay', `${Math.min(revealOrder++, 6) * 55}ms`);
        revealObserver.observe(element);
      });
    };

    main.querySelectorAll(selector).forEach(observeNode);
    const contentObserver = new MutationObserver(records => {
      records.forEach(record => record.addedNodes.forEach(observeNode));
    });
    contentObserver.observe(main, { childList: true, subtree: true });

    return () => {
      contentObserver.disconnect();
      revealObserver.disconnect();
    };
  }, [location.pathname, isAdminPath]);

  const canAdminBypass = isAdminUser && maintenanceConfig?.allowAdminBypass !== false;

  // Nếu hệ thống đang bật chế độ bảo trì và không phải Admin được phép vượt qua
  if (!isAdminPath && isMaintenanceActive && !canAdminBypass) {
    return (
      <div className="min-h-screen bg-[#F8F4EC] font-sans text-ink-900">
        <PageTitleManager />
        <MaintenanceScreen 
          maintenanceData={maintenanceConfig} 
          onAdminBypass={() => {
            window.location.href = '/admin';
          }} 
        />
        <AuthModal />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] font-sans text-slate-900 selection:bg-sky-600 selection:text-white">
      {/* Dynamic Title Manager for Browser Tab */}
      <PageTitleManager />

      {/* Top Page Progress Indicator khi bấm chuyển qua lại giữa các trang */}
      <div
        key={`page-progress-${location.pathname}`}
        className="fixed top-0 left-0 right-0 h-[2.5px] z-[9999] pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        <div className="h-full bg-gradient-to-r from-clay-500 via-amber-500 to-clay-600 animate-top-progress shadow-xs" />
      </div>

      {isTgAdminPath ? (
        <Suspense fallback={<RouteLoadingFallback />}>
          <TelegramMiniAppPage />
        </Suspense>
      ) : !isAdminPath ? (
        /* USER PORTAL LAYOUT */
        <div ref={userPortalRef} className={`user-portal min-h-screen flex flex-col ${isMessagesPath ? '' : 'pb-[calc(5rem+var(--wf-safe-bottom))] md:pb-0'}`}>
          <Navbar />

          <main className={`flex-1 ${isMessagesPath ? 'flex flex-col min-h-0' : ''}`}>
            {/* Page Transition Wrapper: Kích hoạt hiệu ứng animation chuyển cảnh mượt mà giữa các trang */}
            <div
              key={location.pathname}
              className={`wf-user-route-page animate-page-enter flex-1 w-full ${isMessagesPath ? 'flex flex-col min-h-0 h-full' : ''}`}
            >
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes location={location}>
                <Route path="/" element={<HomePage />} />
                <Route path="/home" element={<Navigate to="/" replace />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/map" element={<ExplorePage />} />
                <Route
                  path="/saved"
                  element={
                    <UserAuthGuard title="Địa điểm đã lưu">
                      <ExplorePage />
                    </UserAuthGuard>
                  }
                />
                <Route path="/places/:placeId" element={<PlaceDetailPage />} />
                <Route path="/community" element={<CommunityPage />} />
                <Route path="/ai-planner" element={<Navigate to="/itineraries" replace />} />
                
                {/* Protected User Routes */}
                <Route 
                  path="/itineraries" 
                  element={
                    <UserAuthGuard title="Lịch trình của tôi">
                      <ItineraryManagerPage />
                    </UserAuthGuard>
                  } 
                />
                <Route 
                  path="/messages" 
                  element={
                    <UserAuthGuard title="Hộp thư & Trò chuyện chuyến đi">
                      <MessagesPage />
                    </UserAuthGuard>
                  } 
                />
                <Route 
                  path="/profile" 
                  element={
                    <UserAuthGuard title="Trang Hồ sơ cá nhân">
                      <ProfilePage />
                    </UserAuthGuard>
                  } 
                />
                <Route 
                  path="/profile/:userId" 
                  element={
                    <UserAuthGuard title="Trang Hồ sơ người dùng">
                      <ProfilePage />
                    </UserAuthGuard>
                  } 
                />
                <Route 
                  path="/notifications" 
                  element={
                    <UserAuthGuard title="Trung tâm Thông báo">
                      <NotificationsPage />
                    </UserAuthGuard>
                  } 
                />

                {/* Catch-all 404 page */}
                <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </div>
          </main>

          {!isMessagesPath && <BottomNav />}
          {!isMessagesPath && <Footer />}
        </div>
      ) : (
        /* ADMIN PORTAL SECURED LAYOUT */
        <AdminRouteGuard>
          <div className="admin-workspace min-h-screen bg-[#F7F5EE]">
            {/* Fixed Sidebar */}
            <div className="hidden md:block">
              <AdminSidebar />
            </div>

            {/* Fixed Top Header */}
            <AdminHeader />

            {/* Admin Workspace Content */}
            <div className="min-w-0 md:pl-[260px] pt-16 min-h-screen">
              {isMaintenanceActive && (
                <div className="bg-amber-500 text-stone-900 px-4 sm:px-6 py-2.5 text-xs font-bold flex items-center gap-2.5 border-b border-amber-600 shadow-xs">
                  <Wrench className="w-4 h-4 text-stone-900 shrink-0 animate-spin" />
                  <span>⚠️ CHẾ ĐỘ BẢO TRÌ ĐANG BẬT: Khách du lịch đang bị chặn truy cập và đếm ngược. Bạn đang quản trị với tư cách Quản Trị Viên.</span>
                </div>
              )}
              <main className="min-w-0 p-4 sm:p-6 lg:p-8 bg-[#F7F5EE] min-h-[calc(100vh-64px)]">
                {/* Admin Page Transition Wrapper */}
                <div key={location.pathname} className="animate-page-enter min-w-0">
                  <Suspense fallback={<RouteLoadingFallback />}>
                    <Routes location={location}>
                      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                      <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                      <Route path="/admin/places" element={<AdminPlacesPage />} />
                      <Route path="/admin/itineraries" element={<AdminItinerariesPage />} />
                      <Route path="/admin/users" element={<AdminUsersPage />} />
                      <Route path="/admin/moderators" element={<AdminModeratorsPage />} />
                      <Route path="/admin/broadcast" element={<AdminBroadcastPage />} />
                      <Route path="/admin/maintenance" element={<AdminMaintenancePage />} />
                      <Route path="/admin/system" element={<AdminSystemMonitoringPage />} />
                      <Route path="/admin/reports" element={<AdminReportsPage />} />
                      <Route path="/admin/reviews" element={<AdminReviewsPage />} />
                      <Route path="/admin/analytics" element={<AdminStatisticsPage />} />
                      <Route path="/admin/appearance" element={<AdminAppearancePage />} />
                      <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
                      <Route path="/admin/*" element={<Navigate to="/admin/dashboard" replace />} />
                    </Routes>
                  </Suspense>
                </div>
              </main>
            </div>
          </div>
        </AdminRouteGuard>
      )}

      {/* Global Overlays & Modals */}
      <AITripGeneratorModal />
      <AuthModal />
      {!isAdminPath && <FloatingChatWidget />}
    </div>
  );
};

class GlobalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[GlobalErrorBoundary] Caught render error:', error, errorInfo);
    const errorMsg = error?.message || '';
    const isChunkError =
      errorMsg.includes('dynamically imported module') ||
      errorMsg.includes('Loading chunk') ||
      errorMsg.includes('Failed to fetch') ||
      error?.name === 'ChunkLoadError';

    if (isChunkError && typeof window !== 'undefined') {
      const hasReloaded = sessionStorage.getItem('chunk_reload_attempted');
      if (!hasReloaded) {
        sessionStorage.setItem('chunk_reload_attempted', 'true');
        console.warn('[GlobalErrorBoundary] Stale chunk 404 detected. Auto-reloading page once...');
        window.location.reload();
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4 text-2xl font-bold shadow-sm">
            ⚠️
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Hệ thống đang tự phục hồi hiển thị</h2>
          <p className="text-sm text-slate-500 max-w-md mb-6 leading-relaxed">
            Một thành phần vừa gặp sự cố tải dữ liệu tạm thời. Bạn có thể nhấn tải lại hoặc quay về trang chủ.
          </p>
          <div className="flex items-center gap-3 justify-center">
            <button
              onClick={() => {
                this.setState({ hasError: false });
                window.location.href = '/';
              }}
              className="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-medium text-sm rounded-xl transition-all shadow-sm"
            >
              Về Trang chủ
            </button>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium text-sm rounded-xl transition-all"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  return (
    <GlobalErrorBoundary>
      <AppProvider>
        <PermissionProvider>
          <ThemeProvider>
            <ToastProvider>
              <ConfirmProvider>
                <AppContent />
              </ConfirmProvider>
            </ToastProvider>
          </ThemeProvider>
        </PermissionProvider>
      </AppProvider>
    </GlobalErrorBoundary>
  );
}

export default App;
