import React from 'react';
import { useApp } from '../../context/AppContext';
import { Home, Compass, Map, User, BookOpen } from 'lucide-react';

export const BottomNav = () => {
  const { userTab, setUserTab } = useApp();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200/90 md:hidden shadow-[0_-4px_25px_rgba(0,0,0,0.06)] select-none" style={{ paddingBottom: 'var(--wf-safe-bottom)' }}>
      <div className="flex items-center justify-around h-16 max-w-md mx-auto px-1 wf-nav-control">
        
        {/* 1. Trang chủ */}
        <button
          onClick={() => setUserTab('home')}
          className={`flex-1 flex flex-col items-center justify-center gap-1 h-full transition-colors cursor-pointer ${
            userTab === 'home' ? 'text-clay-700 font-bold' : 'text-slate-600 hover:text-slate-900 font-medium'
          }`}
        >
          <Home className={`w-5 h-5 ${userTab === 'home' ? 'stroke-[2.5px]' : 'stroke-2'}`} />
          <span className="text-[11px] font-bold tracking-tight">Trang chủ</span>
        </button>

        {/* 2. Cộng đồng — nội dung chính của Wayfare */}
        <button
          onClick={() => setUserTab('community')}
          className={`flex-1 flex flex-col items-center justify-center gap-1 h-full transition-colors cursor-pointer ${
            userTab === 'community' ? 'text-clay-700 font-bold' : 'text-slate-600 hover:text-slate-900 font-medium'
          }`}
        >
          <BookOpen className={`w-5 h-5 ${userTab === 'community' ? 'stroke-[2.5px]' : 'stroke-2'}`} />
          <span className="text-[11px] font-bold tracking-tight">Cộng đồng</span>
        </button>

        {/* 3. Khám phá */}
        <button
          onClick={() => setUserTab('explore')}
          className={`flex-1 flex flex-col items-center justify-center gap-1 h-full transition-colors cursor-pointer ${
            userTab === 'explore' ? 'text-clay-700 font-bold' : 'text-slate-600 hover:text-slate-900 font-medium'
          }`}
        >
          <Compass className={`w-5 h-5 ${userTab === 'explore' ? 'stroke-[2.5px]' : 'stroke-2'}`} />
          <span className="text-[11px] font-bold tracking-tight">Khám phá</span>
        </button>

        {/* 4. Lịch trình */}
        <button
          onClick={() => setUserTab('itineraries')}
          className={`flex-1 flex flex-col items-center justify-center gap-1 h-full transition-colors cursor-pointer ${
            userTab === 'itineraries' ? 'text-clay-700 font-bold' : 'text-slate-600 hover:text-slate-900 font-medium'
          }`}
        >
          <Map className={`w-5 h-5 ${userTab === 'itineraries' ? 'stroke-[2.5px]' : 'stroke-2'}`} />
          <span className="text-[11px] font-bold tracking-tight">Lịch trình</span>
        </button>

        {/* 5. Cá nhân */}
        <button
          onClick={() => setUserTab('profile')}
          className={`flex-1 flex flex-col items-center justify-center gap-1 h-full transition-colors cursor-pointer ${
            userTab === 'profile' ? 'text-clay-700 font-bold' : 'text-slate-600 hover:text-slate-900 font-medium'
          }`}
        >
          <User className={`w-5 h-5 ${userTab === 'profile' ? 'stroke-[2.5px]' : 'stroke-2'}`} />
          <span className="text-[11px] font-bold tracking-tight">Cá nhân</span>
        </button>

      </div>
    </nav>
  );
};
