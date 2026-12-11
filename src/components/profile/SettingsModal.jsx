import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  X,
  ChevronRight,
  Pencil,
  KeyRound,
  Trophy,
  Compass,
  MapPin,
  Send,
  Bookmark,
  PlayCircle,
  Bell,
  MessageSquare,
  Coins,
  RefreshCw,
  Info,
  LogOut,
  Settings,
} from 'lucide-react';
import { appPreferences } from '../../services/appPreferences';
import { useApp } from '../../context/AppContext';
import { useToast } from '../common/Toast';

const ToggleSwitch = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay-600 ${
      checked ? 'bg-clay-600' : 'bg-slate-300'
    }`}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
        checked ? 'translate-x-6' : 'translate-x-1'
      }`}
    />
  </button>
);

export const SettingsModal = ({
  isOpen = false,
  onClose = () => {},
  onOpenChangePassword = null,
}) => {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    currentUser,
    logout,
    setPortalMode,
    fetchItineraries,
    refreshNotifications,
  } = useApp();

  const [prefs, setPrefs] = useState(() => appPreferences.get());

  useEffect(() => {
    if (!isOpen) return undefined;
    return appPreferences.subscribe(setPrefs);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const goTo = (path) => {
    setPortalMode?.('user');
    onClose();
    navigate(path);
  };

  const toggleAutoplay = (next) => {
    appPreferences.set('autoplayVideo', next);
    toast.showInfo(
      next
        ? 'Đã bật tự phát video khi lướt bảng tin.'
        : 'Đã tắt tự phát video để tiết kiệm dữ liệu.'
    );
  };

  const toggleNotifAlerts = (next) => {
    appPreferences.set('notifAlerts', next);
    toast.showInfo(
      next
        ? 'Đã bật thông báo tương tác & duyệt địa điểm.'
        : 'Đã tắt thông báo nổi tương tác (chuông vẫn cập nhật).'
    );
  };

  const toggleChatAlerts = (next) => {
    appPreferences.set('chatAlerts', next);
    toast.showInfo(
      next
        ? 'Đã bật thông báo khi có tin nhắn mới.'
        : 'Đã tắt thông báo nổi tin nhắn mới.'
    );
  };

  const handleRefreshCache = async () => {
    try {
      await Promise.allSettled([
        fetchItineraries?.(),
        refreshNotifications?.(),
      ]);
      toast.showSuccess('Đã đồng bộ lại dữ liệu mới nhất từ máy chủ.');
    } catch {
      toast.showInfo('Đã làm mới bộ nhớ đệm.');
    }
    onClose();
  };

  const tierLabel = currentUser?.tier
    ? String(currentUser.tier).toUpperCase()
    : 'MEMBER';

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5 bg-black/40 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <div
        className="wf-modal-panel bg-[#FFFDF8] rounded-2xl max-w-lg w-full border border-ink-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Cài Đặt & Tài Khoản"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-ink-200/70 bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-clay-50 border border-clay-200 text-clay-700 flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-800">Cài Đặt &amp; Tài Khoản</h2>
              <p className="text-xs text-slate-500">Quản lý hồ sơ, thông báo và tùy chọn trải nghiệm</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Đóng cài đặt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* User Summary */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white border border-slate-200/90">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800 truncate">
                {currentUser?.name || currentUser?.fullName || 'Nhà Lữ Hành'}
              </p>
              <p className="text-xs text-slate-500 truncate">{currentUser?.email || ''}</p>
            </div>
            <div className="shrink-0 text-right">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                {tierLabel}
              </span>
              {currentUser?.xp != null && (
                <p className="text-[11px] text-slate-500 mt-0.5">{currentUser.xp} XP</p>
              )}
            </div>
          </div>

          {/* NHÓM 1: TÀI KHOẢN & BẢO MẬT */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">
              Tài khoản &amp; Bảo mật
            </p>
            <div className="bg-white rounded-xl border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
              <button
                type="button"
                onClick={() => goTo('/profile')}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <span className="w-8 h-8 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                  <Pencil className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Chỉnh sửa hồ sơ</p>
                  <p className="text-xs text-slate-500 truncate">Họ tên, ảnh đại diện, tiểu sử, số điện thoại</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenChangePassword) onOpenChangePassword();
                  else navigate('/profile');
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <span className="w-8 h-8 rounded-full bg-[#F8F4EC] text-clay-600 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Đổi mật khẩu</p>
                  <p className="text-xs text-slate-500 truncate">Cập nhật mật khẩu mới bảo vệ tài khoản</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>

          {/* NHÓM 2: HOẠT ĐỘNG & BỘ SƯU TẬP */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">
              Hoạt động &amp; Bộ sưu tập
            </p>
            <div className="bg-white rounded-xl border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
              <button
                type="button"
                onClick={() => goTo('/profile?tab=badges')}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <span className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Hệ thống danh hiệu &amp; Cấp bậc</p>
                  <p className="text-xs text-slate-500 truncate">Xem điểm kinh nghiệm (XP) và huy hiệu đạt được</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => goTo('/profile?tab=ai-dna')}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <span className="w-8 h-8 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Compass className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Hồ sơ Travel DNA</p>
                  <p className="text-xs text-slate-500 truncate">Khám phá gu du lịch cá nhân hóa của bạn</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => goTo('/profile?tab=footprint')}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <span className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Dấu chân du lịch</p>
                  <p className="text-xs text-slate-500 truncate">Đánh dấu các tỉnh thành bạn đã ghé qua</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => goTo('/explore?layer=submitted')}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <span className="w-8 h-8 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                  <Send className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Địa điểm đã đề xuất</p>
                  <p className="text-xs text-slate-500 truncate">Theo dõi trạng thái duyệt &amp; quản lý tọa độ của bạn</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => goTo('/explore?layer=saved')}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <span className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Bookmark className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Địa điểm &amp; Bài viết đã lưu</p>
                  <p className="text-xs text-slate-500 truncate">Mở nhanh danh sách yêu thích đã đồng bộ</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>

          {/* NHÓM 3: TÙY CHỌN ỨNG DỤNG */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">
              Tùy chọn ứng dụng
            </p>
            <div className="bg-white rounded-xl border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
              <div className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <PlayCircle className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Tự động phát video</p>
                  <p className="text-xs text-slate-500 truncate">Phát video mượt trên bảng tin cộng đồng</p>
                </div>
                <ToggleSwitch
                  checked={prefs.autoplayVideo}
                  onChange={toggleAutoplay}
                  label="Tự động phát video"
                />
              </div>

              <div className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Thông báo tương tác &amp; duyệt bài</p>
                  <p className="text-xs text-slate-500 truncate">Hiển thị thông báo nổi khi có tương tác mới</p>
                </div>
                <ToggleSwitch
                  checked={prefs.notifAlerts}
                  onChange={toggleNotifAlerts}
                  label="Thông báo tương tác"
                />
              </div>

              <div className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Thông báo tin nhắn mới</p>
                  <p className="text-xs text-slate-500 truncate">Báo tin nhắn đến khi đang ở trang khác</p>
                </div>
                <ToggleSwitch
                  checked={prefs.chatAlerts}
                  onChange={toggleChatAlerts}
                  label="Thông báo tin nhắn mới"
                />
              </div>

              <div className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Đơn vị tiền tệ</p>
                  <p className="text-xs text-slate-500 truncate">Việt Nam Đồng (VND / ₫)</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                  VND
                </span>
              </div>
            </div>
          </div>

          {/* NHÓM 4: HỆ THỐNG & ĐĂNG XUẤT */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">
              Hệ thống
            </p>
            <div className="bg-white rounded-xl border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
              <button
                type="button"
                onClick={handleRefreshCache}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
              >
                <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <RefreshCw className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Làm mới bộ nhớ đệm</p>
                  <p className="text-xs text-slate-500 truncate">Đồng bộ lại dữ liệu mới nhất từ máy chủ</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <div className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <Info className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">Phiên bản ứng dụng</p>
                  <p className="text-xs text-slate-500 truncate">Wayfare Travel Web</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                  v1.0.3
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  logout?.();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-rose-50/70 transition-colors cursor-pointer text-left"
              >
                <span className="w-8 h-8 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <LogOut className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-rose-600">Đăng xuất</p>
                  <p className="text-xs text-slate-500 truncate">Thoát khỏi phiên đăng nhập trên trình duyệt này</p>
                </div>
                <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

