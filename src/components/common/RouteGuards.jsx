import React, { useEffect } from 'react';
import { useLocation, useNavigate, Navigate } from 'react-router-dom';
import { useApp, DEFAULT_MODERATOR_PERMISSIONS } from '../../context/AppContext';
import { ShieldAlert, Lock, ArrowLeft, LogIn } from 'lucide-react';
import { getStaffPageTitle, getStaffPresentation } from '../../utils/staffPresentation';

// Title dictionary mapping routes to descriptive page titles
export const PAGE_TITLES = {
  '/': 'Wayfare — Du lịch Việt Nam qua trải nghiệm thực tế | Địa điểm & lịch trình',
  '/home': 'Wayfare — Du lịch Việt Nam qua trải nghiệm thực tế | Địa điểm & lịch trình',
  '/explore': 'Khám phá địa điểm du lịch Việt Nam | Wayfare',
  '/community': 'Cộng đồng du lịch & nhật ký hành trình | Wayfare',
  '/itineraries': 'Lịch trình du lịch của tôi | Wayfare',
  '/ai-planner': 'Wayfare - Lập lịch trình thông minh cùng WanderAI',
  '/messages': 'Wayfare - Trò chuyện & Nhóm chuyến đi',
  '/profile': 'Wayfare - Hồ sơ cá nhân người dùng',
  '/notifications': 'Wayfare - Trung tâm Thông báo',
  '/admin': 'Wayfare Admin - Bảng điều khiển Quản trị',
  '/admin/dashboard': 'Wayfare Admin - Bảng điều khiển Tổng quan',
  '/admin/places': 'Wayfare Admin - Quản lý Điểm đến & Kiểm duyệt Check-in',
  '/admin/itineraries': 'Wayfare Admin - Quản lý Lịch trình Du khách',
  '/admin/users': 'Wayfare Admin - Quản lý Người dùng & Phân quyền RBAC',
  '/admin/reports': 'Wayfare Admin - Kiểm duyệt Vi phạm & Báo cáo Spam',
  '/admin/reviews': 'Wayfare Admin - Kiểm duyệt Đánh giá Du khách',
  '/admin/analytics': 'Wayfare Admin - Thống kê & Phân tích Tăng trưởng',
  '/admin/audit-logs': 'Wayfare Admin - Nhật ký Hệ thống & Hoạt động (Audit Logs)',
  '/admin/appearance': 'Wayfare Admin - Quản lý Giao diện & Nhận diện Thương hiệu',
  '/admin/moderators': 'Wayfare Admin - Phân quyền Người giám sát (RBAC)',
  '/admin/broadcast': 'Wayfare Admin - Phát Thông Báo Toàn Hệ Thống',
  '/admin/maintenance': 'Wayfare Admin - Quản Lý Chế Độ Bảo Trì'
};

// Component that dynamically syncs document.title on every URL change
export const PageTitleManager = () => {
  const location = useLocation();
  const { currentUser } = useApp();

  useEffect(() => {
    const currentTitle = PAGE_TITLES[location.pathname]
      || (location.pathname.startsWith('/places/') ? 'Wayfare - Địa điểm du lịch chi tiết & Chia sẻ Check-in' : null)
      || 'Wayfare - Authentic Travel Stories';
    document.title = location.pathname.startsWith('/admin')
      ? `Wayfare · ${getStaffPresentation(currentUser).roleLabel} · ${getStaffPageTitle(location.pathname.split('/')[2] || 'dashboard', currentUser)}`
      : currentTitle;
  }, [location.pathname, currentUser]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname]);

  return null;
};

export { DEFAULT_MODERATOR_PERMISSIONS };

// Route to Permission mapping for dynamic RBAC
export const ROUTE_PERMISSION_MAP = {
  '/admin': 'DASHBOARD_VIEW',
  '/admin/dashboard': 'DASHBOARD_VIEW',
  '/admin/places': 'PLACES_VIEW',
  '/admin/itineraries': 'ITINERARIES_VIEW',
  '/admin/reviews': 'REVIEWS_VIEW',
  '/admin/reports': 'REPORTS_VIEW',
  '/admin/users': 'USERS_VIEW',
  '/admin/moderators': 'USERS_VIEW',
  '/admin/broadcast': 'USERS_VIEW',
  '/admin/maintenance': 'USERS_VIEW',
  '/admin/analytics': 'STATISTICS_VIEW',
  '/admin/audit-logs': 'AUDIT_VIEW',
  '/admin/appearance': 'THEME_VIEW'
};

export const AdminRouteGuard = ({ children }) => {
  const { isLoggedIn, currentUser, setIsAuthModalOpen, setAuthMode } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const roles = Array.isArray(currentUser?.roles) ? currentUser.roles : [];
  const isAdmin = isLoggedIn && roles.includes('ROLE_ADMIN');
  const isModerator = isLoggedIn && !isAdmin && roles.includes('ROLE_MODERATOR');

  const permissions = Array.isArray(currentUser?.permissions)
    ? currentUser.permissions
    : (isModerator ? DEFAULT_MODERATOR_PERMISSIONS : []);

  const requiredPermission = ROUTE_PERMISSION_MAP[location.pathname];
  const isSuperAdminOnlyRoute = location.pathname === '/admin/moderators' 
    || location.pathname === '/admin/broadcast' 
    || location.pathname === '/admin/maintenance'
    || location.pathname === '/admin/system';

  // Dynamic permission verification: SuperAdmin has full bypass; Moderator needs required permission
  const hasAccess = isAdmin || (!isSuperAdminOnlyRoute && isModerator && (!requiredPermission || permissions.includes(requiredPermission)));
  const restrictedForModerator = isModerator && !hasAccess;

  const allowedModeratorPaths = Object.entries(ROUTE_PERMISSION_MAP)
    .filter(([path, perm]) => !['/admin/moderators', '/admin/broadcast', '/admin/maintenance', '/admin/system'].includes(path) && permissions.includes(perm))
    .map(([path]) => path);
  const moderatorFallbackPath = allowedModeratorPaths.length > 0 ? allowedModeratorPaths[0] : '/';

  useEffect(() => {
    if (restrictedForModerator && location.pathname !== moderatorFallbackPath) {
      navigate(moderatorFallbackPath, { replace: true });
    }
  }, [restrictedForModerator, moderatorFallbackPath, location.pathname, navigate]);

  // 1. Not Logged In -> Require Admin Login
  if (!isLoggedIn) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#FFFDF8] rounded-[6px] p-8 border border-ink-200 shadow-xs text-center space-y-5 animate-in fade-in zoom-in-95">
          <div className="w-14 h-14 rounded-[5px] bg-clay-100 text-clay-700 flex items-center justify-center mx-auto border border-clay-200">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-ink-800 font-display">Khu vực quản trị & giám sát</h2>
            <p className="text-xs text-ink-400 mt-2 leading-relaxed">
              Vui lòng đăng nhập bằng tài khoản quản trị viên hoặc giám sát viên được cấp quyền.
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2.5">
            <button
              onClick={() => {
                setAuthMode('login');
                setIsAuthModalOpen(true);
              }}
              className="w-full h-10 rounded-[5px] bg-clay-600 hover:bg-clay-700 text-[#FFFDF8] font-bold text-xs border border-clay-600 transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" /> Đăng nhập tài khoản được cấp quyền
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full h-9 rounded-[5px] bg-[#F8F4EC] border border-ink-200 text-ink-600 hover:text-ink-800 hover:bg-[#F5F0E6] font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Quay về Trang chủ Người dùng
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Logged In but No Admin/Moderator Role -> 403 Forbidden
  if (!isAdmin && !isModerator) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-rose-200 shadow-xl text-center space-y-5 animate-in fade-in zoom-in-95">
          <div className="w-16 h-16 rounded-3xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div>
            <div className="inline-block px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] font-extrabold uppercase tracking-wider mb-2">
              403 Forbidden • Quyền truy cập bị từ chối
            </div>
            <h2 className="text-xl font-bold text-slate-900 font-display">Tài khoản không đủ thẩm quyền</h2>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Tài khoản <strong className="text-slate-800">{currentUser?.email}</strong> chưa được cấp vai trò quản trị viên hoặc giám sát viên để truy cập khu vực này.
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2.5">
            <button
              onClick={() => {
                setAuthMode('login');
                setIsAuthModalOpen(true);
              }}
              className="w-full py-3 rounded-full bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              Đăng nhập bằng tài khoản được cấp quyền
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" /> Về lại Trang chủ An toàn
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Unauthorized Moderator — Chuyển về trang đầu tiên được cấp phép (tránh vòng lặp vô hạn)
  if (restrictedForModerator) {
    return <Navigate to={moderatorFallbackPath} replace />;
  }

  // 4. Authorized (Admin full / Moderator moderation-only)
  return children;
};

// Protected Route Guard for Private User Pages (/profile, /messages, /notifications)
export const UserAuthGuard = ({ children, title = 'Nội dung cá nhân' }) => {
  const { isLoggedIn, setIsAuthModalOpen, setAuthMode } = useApp();
  const navigate = useNavigate();

  if (!isLoggedIn) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-white rounded-3xl p-6 border border-slate-200/80 shadow-lg text-center space-y-4 animate-in fade-in">
          <div className="w-14 h-14 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 font-display">Yêu cầu Đăng nhập</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Vui lòng đăng nhập tài khoản Wayfare của bạn để truy cập {title}.
            </p>
          </div>
          <div className="pt-1 flex flex-col gap-2">
            <button
              onClick={() => {
                setAuthMode('login');
                setIsAuthModalOpen(true);
              }}
              className="w-full py-2.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <LogIn className="w-4 h-4" /> Đăng nhập ngay
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold text-xs transition-colors cursor-pointer"
            >
              Về Trang chủ
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
};

