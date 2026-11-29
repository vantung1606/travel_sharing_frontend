import React, { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { Compass, Sparkles, MapPin, Users, Calendar, MessageSquare, User, Shield, Bell, Menu, X, ChevronRight, LogOut, Heart } from 'lucide-react';
import { NotificationDropdown } from './NotificationDropdown';
import { UserAvatar } from './UserAvatar';
import { TopAnnouncementRibbon } from './TopAnnouncementRibbon';


export const Navbar = () => {
  const { branding } = useTheme();
  const location = useLocation();
  const isHomePage = location.pathname === '/' || location.pathname === '/home';
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOverHero, setIsOverHero] = useState(isHomePage);
  const [isHeroReady, setIsHeroReady] = useState(false);

  useEffect(() => {
    const onHeroReady = () => setIsHeroReady(true);
    const onHeroGone = () => setIsHeroReady(false);
    window.addEventListener('wayfare:hero-ready', onHeroReady);
    window.addEventListener('wayfare:hero-gone', onHeroGone);
    return () => {
      window.removeEventListener('wayfare:hero-ready', onHeroReady);
      window.removeEventListener('wayfare:hero-gone', onHeroGone);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const scrollPos = window.scrollY || document.documentElement?.scrollTop || document.body?.scrollTop || 0;
      setIsScrolled(scrollPos > 20);
      // Trang chủ: navbar nằm trong suốt trên ảnh hero, chỉ chuyển nền trắng sau khi cuộn qua ảnh.
      setIsOverHero(isHomePage && scrollPos < Math.max(360, window.innerHeight - 72));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('wheel', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    document.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', handleScroll);
      window.removeEventListener('resize', handleScroll);
      document.removeEventListener('scroll', handleScroll);
    };
  }, [isHomePage]);

  // Navbar trong suốt khi còn nằm trên ảnh hero của trang chủ.
  const isDarkHero = isHomePage && isHeroReady && isOverHero;

  const {
    portalMode,
    setPortalMode,
    userTab,
    setUserTab,
    setIsAIGeneratorOpen,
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
  const profileDropdownRef = useRef(null);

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

  // Modern navigation aligned with Stitch M01 / M05
  const navItems = [
    { id: 'home', label: 'Trang chủ', shortLabel: 'Trang chủ', icon: Compass },
    { id: 'explore', label: 'Khám phá', shortLabel: 'Khám phá', icon: MapPin },
    { id: 'community', label: 'Cộng đồng', shortLabel: 'Cộng đồng', icon: Users, badge: 'HOT' },
    ...(isLoggedIn ? [
      { id: 'itineraries', label: 'Lịch trình', shortLabel: 'Lịch trình', icon: Calendar },
      {
        id: 'messages',
        label: 'Trò chuyện',
        shortLabel: 'Trò chuyện',
        icon: MessageSquare,
        badge: unreadMessagesCount > 0 ? (unreadMessagesCount > 9 ? '9+' : String(unreadMessagesCount)) : null
      }
    ] : [])
  ];

  const handleNavClick = (tabId) => {
    setPortalMode('user');
    setUserTab(tabId);
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <header
        className={`${isHomePage ? 'fixed' : 'sticky'} top-0 z-40 w-full select-none transition-all duration-300 border-0 border-b-0 ${
          isDarkHero
            ? 'bg-transparent shadow-none text-white'
            : 'bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.06),0_4px_16px_-6px_rgba(15,23,42,0.08)] text-slate-900'
        }`}
      >
        <TopAnnouncementRibbon />
        <div className={`w-full ${isHomePage ? 'max-w-[1700px]' : 'max-w-[1560px]'} mx-auto px-4 sm:px-6 lg:px-8 xl:px-12`}>
          <div className="flex items-center justify-between h-16 gap-2 sm:gap-3">
            
            {/* 1. Brand Logo */}
            <div className="flex items-center gap-3 shrink-0">
              <div
                onClick={() => { setPortalMode('user'); setUserTab('home'); }}
                className="flex items-center cursor-pointer group py-1"
                title="Wayfare - Trang chủ"
              >
                <img
                  src={isDarkHero ? (branding?.logoWhiteUrl || '/wayfare-logo-white.png') : (branding?.logoUrl || '/wayfare-logo.png')}
                  alt={branding?.siteTitle || "Wayfare"}
                  onError={(e) => { e.currentTarget.src = isDarkHero ? '/wayfare-logo-white.png' : '/wayfare-logo.png'; }}
                  className="h-9 sm:h-10 w-auto object-contain transition-all duration-300 group-drop-shadow-sm"
                />
              </div>
            </div>

            {/* 2. Clean Borderless Navigation Bar */}
            {portalMode === 'user' && (
              <nav className="hidden lg:flex items-center gap-1 xl:gap-1.5 shrink-0">
                {navItems.map(tab => {
                  const active = userTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => handleNavClick(tab.id)}
                      title={tab.label}
                      className={`relative flex items-center gap-1.5 px-3.5 py-1.5 xl:px-4 xl:py-2 text-xs font-semibold rounded-full transition-all cursor-pointer whitespace-nowrap border-0 z-10 ${
                        active
                          ? isDarkHero
                            ? 'text-white font-bold drop-shadow-sm'
                            : 'text-clay-700 font-bold'
                          : isDarkHero
                            ? 'text-white/80 hover:text-white hover:bg-white/10'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                      }`}
                    >
                      {/* Active Gliding Pill with Fluid Spring */}
                      {active && (
                        <motion.div
                          layoutId="activeNavPill"
                          transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                          className={`absolute inset-0 rounded-full -z-10 ${
                            isDarkHero
                              ? 'bg-white/20 backdrop-blur-md shadow-sm ring-1 ring-white/25'
                              : isScrolled
                                ? 'bg-clay-50 ring-1 ring-clay-100'
                                : 'bg-white shadow-sm ring-1 ring-slate-900/10'
                          }`}
                        />
                      )}

                      {tab.isAi ? (
                        <Sparkles className={`w-3.5 h-3.5 shrink-0 ${active ? (isDarkHero ? 'text-amber-200' : 'text-amber-500') : isDarkHero ? 'text-amber-300' : 'text-amber-500'}`} />
                      ) : (
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? (isDarkHero ? 'text-white' : 'text-clay-600') : isDarkHero ? 'text-white/70' : 'text-slate-500'}`} />
                      )}
                      
                      {/* Responsive adaptive label */}
                      <span className="hidden 2xl:inline">{tab.label}</span>
                      <span className="inline 2xl:hidden">{tab.shortLabel}</span>

                      {/* Smart Tag for AI Planner */}
                      {tab.isAi && (
                        <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold hidden xl:inline-flex items-center gap-0.5 border-0 ${
                          active
                            ? 'bg-amber-400/20 text-amber-300'
                            : isDarkHero
                              ? 'bg-white/20 text-clay-200'
                              : 'bg-amber-100 text-amber-800'
                        }`}>
                          Smart
                        </span>
                      )}

                      {/* Notification badge */}
                      {tab.badge && !active && (
                        <span className={`px-1.5 py-0.5 rounded-full text-[8px] font-bold border-0 ${
                          tab.badge === 'HOT'
                            ? isDarkHero ? 'bg-amber-400/20 text-amber-200 hidden xl:inline-block' : 'bg-amber-100 text-amber-800 hidden xl:inline-block'
                            : 'bg-rose-500 text-white'
                        }`}>
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            )}

            {/* 3. Right Action Bar */}
            <div className="flex items-center gap-2.5 shrink-0">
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
                    className="relative flex items-center justify-center p-0.5 rounded-full transition-all cursor-pointer shrink-0 focus:outline-hidden active:scale-95"
                    aria-label={`Tài khoản: ${currentUser.name}`}
                  >
                    <UserAvatar user={currentUser} size="sm" showBadge={true} />
                  </button>

                  {/* Floating Tooltip on Hover (ẩn khi dropdown mở) */}
                  {!isProfileDropdownOpen && (
                    <div className="absolute right-0 top-full pt-2 pointer-events-none opacity-0 group-hover:opacity-100 transition-all duration-200 z-40 hidden sm:block">
                      <div className="bg-slate-900/95 text-white backdrop-blur-md px-3 py-1.5 rounded-xl shadow-xl border border-slate-700/60 flex flex-col items-end whitespace-nowrap">
                        <span className="text-xs font-bold text-slate-100">{currentUser.name}</span>
                        <span className="text-[10px] text-slate-400 font-normal">Bấm để mở menu tài khoản</span>
                        {/* Tooltip pointer triangle */}
                        <div className="w-2 h-2 bg-slate-900/95 rotate-45 absolute -top-1 right-3.5 border-t border-l border-slate-700/60"></div>
                      </div>
                    </div>
                  )}

                  {/* Profile Dropdown Menu */}
                  {isProfileDropdownOpen && (
                    <div className="absolute -right-12 sm:right-0 mt-2 w-72 sm:w-64 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-2xl border border-slate-200/90 py-2.5 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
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
                          setUserTab('explore');
                          window.history.pushState({}, '', '/explore?layer=saved');
                          window.dispatchEvent(new CustomEvent('wayfare-switch-explore-layer', { detail: 'saved' }));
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

                      <button
                        onClick={() => { setIsAIGeneratorOpen(true); setIsProfileDropdownOpen(false); }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Compass className="w-4 h-4 text-clay-600" />
                        <span>Lập lịch trình chuyến đi</span>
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
                <div
                  onClick={() => { setPortalMode('user'); setUserTab('home'); setIsMobileMenuOpen(false); }}
                  className="cursor-pointer"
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
                </div>

                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Mobile CTA */}
              <div className="space-y-2">
                {!isLoggedIn ? (
                  <button
                    onClick={() => { setAuthMode('login'); setIsAuthModalOpen(true); }}
                    className="w-full py-3 rounded-2xl bg-clay-600 hover:bg-clay-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    <User className="w-4 h-4 text-white" />
                    <span>Đăng nhập / Đăng ký</span>
                  </button>
                ) : (
                  <button
                    onClick={() => { setIsAIGeneratorOpen(true); setIsMobileMenuOpen(false); }}
                    className="w-full bg-clay-600 hover:bg-clay-700 text-white py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    <Compass className="w-4 h-4 text-clay-200" />
                    <span>Lập Lịch Trình Mới</span>
                  </button>
                )}
              </div>

              {/* Mobile Navigation List */}
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block px-2 mb-2">
                  Danh mục trang
                </span>
                {navItems.map(tab => {
                  const Icon = tab.icon;
                  const active = userTab === tab.id && portalMode === 'user';
                  return (
                    <button
                      key={tab.id}
                      onClick={() => handleNavClick(tab.id)}
                      className={`w-full flex items-center justify-between p-3 rounded-2xl text-xs font-bold transition-all ${
                        active
                          ? 'bg-clay-50 text-clay-800 shadow-xs border border-clay-100 font-extrabold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                          active ? 'bg-clay-600 text-white' : 'bg-slate-100 text-slate-500'
                        }`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span>{tab.label}</span>
                      </div>

                      {tab.isAi ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          Smart
                        </span>
                      ) : tab.badge ? (
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
                          tab.badge === 'HOT' ? 'bg-amber-100 text-amber-800' : 'bg-rose-500 text-white'
                        }`}>
                          {tab.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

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
    </>
  );
};

export default Navbar;
