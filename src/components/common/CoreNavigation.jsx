import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { BookOpen, CalendarDays, ChevronDown, Home, MapPin, MessageSquare } from 'lucide-react';

const groups = [
  {
    id: 'explore',
    label: 'Khám phá',
    icon: MapPin,
    to: '/explore',
    links: [
      { label: 'Địa điểm', description: 'Tìm điểm đến và tiện ích', to: '/explore' },
      { label: 'Tỉnh thành', description: 'Xem cẩm nang theo nơi chốn', to: '/explore?layer=destinations' },
      { label: 'Địa điểm đã lưu', description: 'Mở danh sách muốn đi', to: '/explore?layer=saved' },
    ],
  },
  {
    id: 'community',
    label: 'Cộng đồng',
    icon: BookOpen,
    to: '/community',
    links: [
      { label: 'Dành cho bạn', description: 'Bài viết công khai mới nhất', to: '/community?feed=all' },
      { label: 'Đang theo dõi', description: 'Chuyện từ người bạn theo dõi', to: '/community?feed=following' },
      { label: 'Bài viết đã lưu', description: 'Bộ sưu tập cộng đồng', to: '/community?feed=saved' },
      { label: 'Chia sẻ chuyến đi', description: 'Đăng câu chuyện của bạn', to: '/community?compose=1' },
    ],
  },
  {
    id: 'itineraries',
    label: 'Lịch trình',
    icon: CalendarDays,
    to: '/itineraries',
    links: [
      { label: 'Sắp tới', description: 'Chuyến đi đang chuẩn bị', to: '/itineraries?tab=upcoming' },
      { label: 'Đã hoàn thành', description: 'Những chuyến đã đi', to: '/itineraries?tab=completed' },
      { label: 'Bản nháp', description: 'Kế hoạch đang chỉnh sửa', to: '/itineraries?tab=drafts' },
      { label: 'Đã hủy', description: 'Chuyến đi đã hủy', to: '/itineraries?tab=cancelled' },
    ],
  },
];

function routeActive(pathname, groupId) {
  if (groupId === 'home') return pathname === '/' || pathname === '/home';
  if (groupId === 'explore') return pathname.startsWith('/explore') || pathname.startsWith('/places/');
  return pathname.startsWith(`/${groupId}`);
}

function CoreNavigationLink({ to, children, onSelect = () => {}, className = '' }) {
  const location = useLocation();
  const [targetPath, targetSearch] = to.split('?');
  const queryMatches = targetSearch
    ? [...new URLSearchParams(targetSearch)].every(([key, value]) => new URLSearchParams(location.search).get(key) === value)
    : true;
  const routeMatches = location.pathname === targetPath && queryMatches;
  return (
    <NavLink
      to={to}
      end
      onClick={() => {
        onSelect();
        document.querySelectorAll('.wf-core-nav-group[open]').forEach(item => { item.open = false; });
      }}
      className={({ isActive }) => `${className} ${isActive || routeMatches ? 'is-active' : ''}`.trim()}
    >
      {children}
    </NavLink>
  );
}

export function CoreNavigation({ mobile = false, onSelect = () => {}, unreadMessagesCount = 0, isLoggedIn = false }) {
  const { pathname } = useLocation();

  if (mobile) {
    return (
      <nav className="wf-core-nav-mobile" aria-label="Điều hướng chính">
        <CoreNavigationLink to="/" onSelect={onSelect} className="wf-core-nav-mobile-home">
          <Home size={19} aria-hidden="true" /><span>Trang chủ</span>
        </CoreNavigationLink>
        {groups.map(group => {
          const Icon = group.icon;
          const active = routeActive(pathname, group.id);
          return (
            <details className={`wf-core-nav-mobile-group ${active ? 'is-active' : ''}`} key={group.id} name="wf-mobile-primary-nav">
              <summary>
                <Icon size={19} aria-hidden="true" />
                <span>{group.label}</span>
                <ChevronDown className="wf-core-nav-chevron" size={17} aria-hidden="true" />
              </summary>
              <div className="wf-core-nav-mobile-submenu">
                {group.links.map(item => (
                  <CoreNavigationLink to={item.to} key={item.to} onSelect={onSelect} className="wf-core-nav-mobile-subitem">
                    {item.label}
                  </CoreNavigationLink>
                ))}
              </div>
            </details>
          );
        })}
        {isLoggedIn && (
          <CoreNavigationLink to="/messages" onSelect={onSelect} className="wf-core-nav-mobile-home">
            <MessageSquare size={19} aria-hidden="true" /><span>Trò chuyện</span>
            {unreadMessagesCount > 0 && <span className="wf-nav-unread">{unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}</span>}
          </CoreNavigationLink>
        )}
      </nav>
    );
  }

  return (
    <nav className="wf-core-nav-desktop" aria-label="Điều hướng chính">
      <CoreNavigationLink to="/" className="wf-core-nav-home">
        <Home size={16} aria-hidden="true" /><span>Trang chủ</span>
      </CoreNavigationLink>
      {groups.map(group => {
        const Icon = group.icon;
        const active = routeActive(pathname, group.id);
        return (
          <details
            className={`wf-core-nav-group ${active ? 'is-active' : ''}`}
            key={group.id}
            name="wf-desktop-primary-nav"
            onMouseEnter={event => {
              if (window.matchMedia('(hover: hover) and (min-width: 1024px)').matches) {
                event.currentTarget.open = true;
              }
            }}
            onMouseLeave={event => {
              if (window.matchMedia('(hover: hover) and (min-width: 1024px)').matches) {
                event.currentTarget.open = false;
              }
            }}
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.currentTarget.open = false;
                event.currentTarget.querySelector('summary')?.focus();
              }
            }}
          >
            <summary aria-label={`${group.label}, mở mục con`}>
              <Icon size={16} aria-hidden="true" /><span>{group.label}</span>
              <ChevronDown className="wf-core-nav-chevron" size={14} aria-hidden="true" />
            </summary>
            <div className="wf-core-nav-menu">
              {group.links.map(item => (
                <CoreNavigationLink to={item.to} key={item.to} className="wf-core-nav-menu-link">
                  <span>{item.label}</span><small>{item.description}</small>
                </CoreNavigationLink>
              ))}
            </div>
          </details>
        );
      })}
      {isLoggedIn && (
        <CoreNavigationLink to="/messages" className="wf-core-nav-home">
          <MessageSquare size={16} aria-hidden="true" /><span>Trò chuyện</span>
          {unreadMessagesCount > 0 && <span className="wf-nav-unread">{unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}</span>}
        </CoreNavigationLink>
      )}
    </nav>
  );
}
