import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { Compass, Calendar, User, Shield, Bell, MessageSquare, Menu, X, ChevronRight, LogOut, Heart, Settings } from 'lucide-react';
import { NotificationDropdown } from './NotificationDropdown';
import { UserAvatar } from './UserAvatar';
import { TopAnnouncementRibbon } from './TopAnnouncementRibbon';
import { CoreNavigation } from './CoreNavigation';
import { SettingsModal } from '../profile/SettingsModal';
import { ChangePasswordModal } from '../profile/ChangePasswordModal';
import './CoreNavigation.css';


export const Navbar = () => {
  const { branding } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const isDarkHero = false;
  const isCommunityPage = location.pathname.startsWith('/community');
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const lastScrollYRef = useRef(0);

  const {
    portalMode,
    setPortalMode,
    setUserTab,
    setIsAuthModalOpen,
    setAuthMode,
    currentUser,
    isLoggedIn,
    logout,
    unreadNotificationsCount,
    unreadMessagesCount,
    savedPlaces = []
  } = useApp();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const profileDropdownRef = useRef(null);

  const goToHome = () => {
    setPortalMode('user');
    setUserTab('home');
    setIsMobileMenuOpen(false);
    navigate('/');
  };

  // RBAC checks for Navbar
  const userRoles = Array.isArray(currentUser?.roles) ? currentUser.roles : [];
  const isAdmin = isLoggedIn && userRoles.includes('ROLE_ADMIN');
  const isModerator = isLoggedIn && !isAdmin && userRoles.includes('ROLE_MODERATOR');
  const isStaff = isAdmin || isModerator;

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
        setIsProfileDropdownOpen(false);
      }
    };
    if (isProfileDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isProfileDropdownOpen]);

  // Auto-hide Navbar khi lướt xuống ở trang Cộng đồng, hiện lại khi lướt lên
  useEffect(() => {
    if (!isCommunityPage) {
      setIsHeaderHidden(false);
      lastScrollYRef.current = window.scrollY || 0;
      return undefined;
    }

    lastScrollYRef.current = window.scrollY || 0;
    const handleScroll = () => {
      const currentY = window.scrollY || 0;
      if (isMobileMenuOpen || isProfileDropdownOpen || isNotificationOpen) {
        setIsHeaderHidden(false);
        lastScrollYRef.current = currentY;
        return;
      }
      if (currentY <= 40) {
        setIsHeaderHidden(false);
      } else if (currentY > lastScrollYRef.current + 8 && currentY > 80) {
        setIsHeaderHidden(true);
      } else if (currentY < lastScrollYRef.current - 8) {
        setIsHeaderHidden(false);
      }
      lastScrollYRef.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isCommunityPage, isMobileMenuOpen, isProfileDropdownOpen, isNotificationOpen]);

  return (
    <>
      <header
        className={`sticky top-0 z-30 w-full select-none border-b border-[#E5DED2] bg-white text-slate-900 transition-all duration-300 ease-out ${
          isHeaderHidden ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
        }`}
      >
        <TopAnnouncementRibbon />
        <div className="w-full max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-12">
          <div className="flex items-center justify-between h-16 gap-2 sm:gap-3">
            
            <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
              {/* Brand and primary pages share the left side of the header. */}
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  onClick={goToHome}
                  className="flex cursor-pointer items-center border-0 bg-transparent p-0 group py-1"
                  title="Wayfare - Trang chủ"
                  aria-label="Wayfare - Trang chủ"
                >
                  <img
                    src={isDarkHero ? (branding?.logoWhiteUrl || '/wayfare-logo-white.png') : (branding?.logoUrl || '/wayfare-logo.png')}
                    alt={branding?.siteTitle || "Wayfare"}
                    onError={(e) => { e.currentTarget.src = isDarkHero ? '/wayfare-logo-white.png' : '/wayfare-logo.png'; }}
                    className="h-9 sm:h-10 w-auto object-contain transition-all duration-300 group-drop-shadow-sm"
                  />
                </button>
              </div>

              {portalMode === 'user' && (
                <CoreNavigation isLoggedIn={isLoggedIn} unreadMessagesCount={unreadMessagesCount} />
              )}
            </div>

            {/* Chat, notifications and account actions stay grouped on the right. */}
            <div className="flex items-center gap-2.5 shrink-0">
              {portalMode === 'user' && isLoggedIn && (
                <button
                  type="button"
                  onClick={() => {
                    setPortalMode('user');
                    setIsNotificationOpen(false);
                    setIsProfileDropdownOpen(false);
                    navigate('/messages');
                  }}
                  className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-slate-200/50 text-slate-700 shadow-none transition-colors hover:bg-slate-200/80 hover:text-slate-900"
                  title="Trò chuyện"
                  aria-label={`Trò chuyện${unreadMessagesCount > 0 ? `, ${unreadMessagesCount} tin nhắn chưa đọc` : ''}`}
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  {unreadMessagesCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white shadow-2xs">
                      {unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}
                    </span>
                  )}
                </button>
              )}

              {portalMode === 'user' && isLoggedIn && (
                /* Notification Bell */
              <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotificationOpen(!isNotificationOpen);
                      setIsProfileDropdownOpen(false);
                    }}
                    className={`w-9 h-9 rounded-full flex items-center justify-center border-0 shadow-none transition-colors relative cursor-pointer ${
                      isDarkHero
                        ? 'bg-white/10 hover:bg-white/20 text-white'
                        : 'bg-slate-200/50 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900'
                    }`}
                    title="Thông báo"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadNotificationsCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 bg-amber-600 text-white font-bold text-[10px] rounded-full flex items-center justify-center ring-2 ring-white shadow-2xs">
                        {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                      </span>
                    )}
                  </button>
                  <NotificationDropdown
                    isOpen={isNotificationOpen}
                    onClose={() => setIsNotificationOpen(false)}
                  />
                </div>
              )}

              {/* User Profile / Auth Toggle */}
              {!isLoggedIn ? (
                <button
                  onClick={() => { setAuthMode('login'); setIsAuthModalOpen(true); }}
                  className="flex items-center gap-1.5 px-2.5 py-2 sm:px-4 rounded-full bg-clay-600 hover:bg-clay-700 text-white text-xs font-bold shadow-xs hover:shadow-clay-600/30 transition-all cursor-pointer shrink-0"
                  aria-label="Đăng nhập"
                >
                  <User className="w-3.5 h-3.5 text-white" />
                  <span className="hidden sm:inline">Đăng nhập</span>
                </button>
              ) : (
                <div ref={profileDropdownRef} className="relative group ml-1">
                  <button
                    onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                    className="relative flex items-center justify-center p-1 rounded-full overflow-visible transition-all cursor-pointer shrink-0 focus:outline-hidden active:scale-95"
                    aria-label={`Tài khoản: ${currentUser.name}`}
                  >
                    <UserAvatar user={currentUser} size="sm" showBadge={true} />
                  </button>

                  {/* Floating Tooltip on Hover (ẩn khi dropdown mở) */}
                  {!isProfileDropdownOpen && (
                    <div className="absolute right-0 top-full pt-2 pointer-events-none opacity-0 group-hover:opacity-100 transition-all duration-200 z-40 hidden sm:block">
                      <div className="relative bg-white/95 text-slate-800 backdrop-blur-md px-3.5 py-2 rounded-xl shadow-lg border border-slate-200/90 flex flex-col items-end whitespace-nowrap">
                        <span className="text-xs font-bold text-slate-900">{currentUser.name}</span>
                        <span className="text-[10px] text-slate-500 font-normal">Bấm để mở menu tài khoản</span>
                        {/* Tooltip pointer triangle */}
                        <div className="w-2 h-2 bg-white rotate-45 absolute -top-1 right-3.5 border-t border-l border-slate-200/90"></div>
                      </div>
                    </div>
                  )}

                  {/* Profile Dropdown Menu */}
                  {isProfileDropdownOpen && (
                    <div className="origin-top-right wf-modal-panel absolute -right-12 sm:right-0 mt-2 w-72 sm:w-64 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-2xl border border-slate-200/90 py-2.5 z-50">
                      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center gap-3">
                        <UserAvatar user={currentUser} size="md" showBadge={true} />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-900 truncate">{currentUser.name}</p>
                          <p className="text-[11px] text-slate-400 truncate">{currentUser.handle || currentUser.email}</p>
                          <span className="inline-block mt-0.5 px-2 py-0.5 text-[9px] font-bold rounded-full bg-clay-100 text-clay-800">
                            {isAdmin ? 'Quản trị viên' : (isModerator ? 'Kiểm duyệt viên' : 'Thành viên Wayfare')}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => { setPortalMode('user'); setUserTab('notifications'); setIsProfileDropdownOpen(false); }}
                        className="w-full flex items-center justify-between px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Bell className="w-4 h-4 text-clay-600" />
                          <span>Thông báo</span>
                        </div>
                        {unreadNotificationsCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-600 text-white font-bold text-[9px]">
                            {unreadNotificationsCount}
                          </span>
                        )}
                      </button>

                      <button
                        onClick={() => { setPortalMode('user'); setUserTab('profile'); setIsProfileDropdownOpen(false); }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <User className="w-4 h-4 text-clay-600" />
                        <span>Trang cá nhân</span>
                      </button>

                      <button
                        onClick={() => { setPortalMode('user'); setUserTab('itineraries'); setIsProfileDropdownOpen(false); }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Calendar className="w-4 h-4 text-clay-600" />
                        <span>Lịch trình của tôi</span>
                      </button>

                      <button
                        onClick={() => {
                          setPortalMode('user');
                          navigate('/explore?layer=saved');
                          setIsProfileDropdownOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50/50 hover:text-rose-700 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <Heart className="w-4 h-4 text-rose-500" />
                          <span>Địa điểm đã lưu</span>
                        </div>
                        {savedPlaces.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-bold text-[9px]">
                            {savedPlaces.length}
                          </span>
                        )}
                      </button>

                      {/* Admin / Moderator Portal Toggle */}
                      {isLoggedIn && isStaff && (
                        <button
                          onClick={() => { setPortalMode(portalMode === 'admin' ? 'user' : 'admin'); setIsProfileDropdownOpen(false); }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <Shield className="w-4 h-4 text-clay-600" />
                          <span>
                            {portalMode === 'admin' 
                              ? 'Về giao diện Người dùng' 
                              : (isAdmin ? 'Trang chủ Quản trị' : 'Trang chủ Kiểm duyệt')}
                          </span>
                        </button>
                      )}

                      <button
                        onClick={() => { setIsProfileDropdownOpen(false); setIsSettingsOpen(true); }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-clay-600" />
                        <span>Cài đặt</span>
                      </button>

                      <div className="my-1 border-t border-slate-100"></div>

                      <button
                        onClick={() => { logout(); setIsProfileDropdownOpen(false); }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Hamburger Button (< lg) */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className={`p-2 rounded-xl lg:hidden transition-colors cursor-pointer shrink-0 border-0 ${
                  isDarkHero
                    ? 'bg-white/10 hover:bg-white/20 text-white'
                    : 'bg-slate-200/50 hover:bg-slate-200/80 text-slate-700'
                }`}
                aria-label="Toggle navigation menu"
              >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* ========================================================= */}
      {/* MOBILE DRAWER (< lg)                                      */}
      {/* ========================================================= */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px] transition-opacity"
          />

          <div className="relative z-10 w-[310px] max-w-[85vw] bg-white h-full shadow-2xl flex flex-col justify-between p-6 overflow-y-auto animate-in slide-in-from-right duration-300">
            <div className="space-y-6">
              
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <button
                  type="button"
                  onClick={goToHome}
                  className="cursor-pointer border-0 bg-transparent p-0 text-left"
                  aria-label="Wayfare - Trang chủ"
                >
                  <img
                    src={branding?.logoUrl || "/wayfare-logo.png"}
                    alt={branding?.siteTitle || "Wayfare"}
                    onError={(e) => { e.currentTarget.src = '/wayfare-logo.png'; }}
                    className="h-9 w-auto object-contain drop-shadow-xs"
                  />
                  <span className="block text-[9px] uppercase tracking-wider font-semibold text-slate-400 mt-1">
                    Điều hướng hệ thống
                  </span>
                </button>

                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {portalMode === 'user' && (
                <CoreNavigation
                  mobile
                  isLoggedIn={isLoggedIn}
                  unreadMessagesCount={unreadMessagesCount}
                  onSelect={() => setIsMobileMenuOpen(false)}
                />
              )}

              {!isLoggedIn && (
                <button
                  onClick={() => { setAuthMode('login'); setIsAuthModalOpen(true); setIsMobileMenuOpen(false); }}
                  className="w-full py-3 rounded-lg bg-clay-600 hover:bg-clay-700 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <User className="w-4 h-4" />
                  <span>Đăng nhập / Đăng ký</span>
                </button>
              )}

            </div>

            {/* Drawer Footer Profile */}
            {isLoggedIn && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div
                  onClick={() => { setPortalMode('user'); setUserTab('profile'); setIsMobileMenuOpen(false); }}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200/80 cursor-pointer hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <UserAvatar user={currentUser} size="md" showBadge={true} />
                    <div>
                      <h4 className="font-bold text-xs text-slate-900">{currentUser.name}</h4>
                      <p className="text-[10px] text-slate-400">{currentUser.handle}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>

                {isStaff && (
                  <button
                    onClick={() => {
                      setPortalMode(portalMode === 'admin' ? 'user' : 'admin');
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Shield className="w-4 h-4 text-clay-600" />
                    <span>
                      {portalMode === 'admin'
                        ? 'Về giao diện Người dùng'
                        : (isAdmin ? 'Trang chủ Quản trị' : 'Trang chủ Kiểm duyệt')}
                    </span>
                  </button>
                )}

                <button
                  onClick={() => { logout(); setIsMobileMenuOpen(false); }}
                  className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onOpenChangePassword={() => setIsChangePasswordOpen(true)}
      />

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </>
  );
};

export default Navbar;
