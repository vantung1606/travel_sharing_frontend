import React, { useState, useRef, useEffect } from 'react';
import { Search, X, RotateCcw, ChevronDown, Check } from 'lucide-react';

export const ExploreFilterBar = ({
  exploreLayer = 'spots',
  setExploreLayer = () => {},
  placesCount = 0,
  destinationsCount = 0,
  savedCount = 0,
  submittedCount = 0,
  isAuthenticated = false,
  searchQuery = '',
  setSearchQuery = () => {},
  categories = [],
  selectedCategory = 'Tất cả',
  setSelectedCategory = () => {},
  viewMode = 'split',
  setViewMode = () => {},
  onOpenFilterDrawer = () => {},
  activeFilterCount = 0,
  onResetFilters = () => {}
}) => {
  const [isCatOpen, setIsCatOpen] = useState(false);
  const catMenuRef = useRef(null);

  useEffect(() => {
    if (!isCatOpen) return;
    const handleClickOutside = (e) => {
      if (catMenuRef.current && !catMenuRef.current.contains(e.target)) {
        setIsCatOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setIsCatOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isCatOpen]);

  return (
    <div className="space-y-2.5">
      {/* 1. Discovery tabs + view mode */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-ink-200/70 pb-2">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            role="tab"
            data-no-lift="true"
            onClick={() => {
              setExploreLayer('spots');
              setSelectedCategory('Tất cả');
            }}
            className={`pb-2 -mb-px border-b-2 text-sm flex items-baseline gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              exploreLayer === 'spots'
                ? 'border-clay-600 text-clay-700 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <span className="hidden sm:inline">Tọa độ bản địa</span>
            <span className="inline sm:hidden">Tọa độ</span>
            <span className={`text-xs tabular-nums ${exploreLayer === 'spots' ? 'text-clay-500' : 'text-slate-400'}`}>
              {placesCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-no-lift="true"
            onClick={() => {
              setExploreLayer('destinations');
              setSelectedCategory('Tất cả');
            }}
            className={`pb-2 -mb-px border-b-2 text-sm flex items-baseline gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              exploreLayer === 'destinations'
                ? 'border-clay-600 text-clay-700 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <span className="hidden sm:inline">Cẩm nang tỉnh thành</span>
            <span className="inline sm:hidden">Tỉnh thành</span>
            <span className={`text-xs tabular-nums ${exploreLayer === 'destinations' ? 'text-clay-500' : 'text-slate-400'}`}>
              {destinationsCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-no-lift="true"
            onClick={() => {
              setExploreLayer('saved');
              setSelectedCategory('Tất cả');
            }}
            className={`pb-2 -mb-px border-b-2 text-sm flex items-baseline gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              exploreLayer === 'saved'
                ? 'border-clay-600 text-clay-700 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <span className="hidden sm:inline">Địa điểm đã lưu</span>
            <span className="inline sm:hidden">Đã lưu</span>
            <span className={`text-xs tabular-nums ${exploreLayer === 'saved' ? 'text-clay-500' : 'text-slate-400'}`}>
              {savedCount}
            </span>
          </button>

          {isAuthenticated && (
            <button
              onClick={() => {
                setExploreLayer('submitted');
                setSelectedCategory('Tất cả');
              }}
              className={`pb-2 -mb-px border-b-2 text-sm flex items-baseline gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                exploreLayer === 'submitted'
                  ? 'border-clay-600 text-clay-700 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 font-medium'
              }`}
            >
              <span className="hidden sm:inline">Đề xuất của tôi</span>
              <span className="inline sm:hidden">Đề xuất</span>
              <span className={`text-xs tabular-nums ${exploreLayer === 'submitted' ? 'text-clay-500' : 'text-slate-400'}`}>
                {submittedCount}
              </span>
            </button>
          )}
        </div>

        {/* View mode: segmented, crisp */}
        <div className="grid grid-cols-3 lg:flex items-center gap-0.5 p-0.5 rounded-lg shrink-0 border border-ink-200/80 bg-white/60 w-full lg:w-auto">
          <button
            onClick={() => setViewMode('split')}
            title="Chế độ chia đôi (Danh sách + Bản đồ)"
            className={`px-2.5 py-1 rounded-md text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              viewMode === 'split'
                ? 'bg-white text-slate-800 font-semibold shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <span>Chia đôi</span>
          </button>
          <button
            onClick={() => setViewMode('grid')}
            title="Chế độ lưới toàn cảnh"
            className={`px-2.5 py-1 rounded-md text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-white text-slate-800 font-semibold shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <span>Lưới</span>
          </button>
          <button
            onClick={() => setViewMode('map')}
            title="Bản đồ tọa độ toàn cảnh"
            className={`px-2.5 py-1 rounded-md text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              viewMode === 'map'
                ? 'bg-white text-slate-800 font-semibold shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <span>Bản đồ</span>
          </button>
        </div>
      </div>

      {/* 2. Search + Category Dropdown + Filter Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={
              exploreLayer === 'spots'
                ? 'Tìm địa điểm, quán ăn, Đà Lạt...'
                : 'Tìm tỉnh thành, điểm đến...'
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-8 pr-8 rounded-lg bg-white/90 focus:bg-white border border-ink-200/90 focus:border-clay-500 text-xs sm:text-[13px] text-slate-800 outline-none transition-colors placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
              title="Xóa từ khóa"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {categories.length > 0 && (
            <div ref={catMenuRef} className="relative flex-1 sm:flex-initial">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isCatOpen}
                onClick={() => setIsCatOpen((prev) => !prev)}
                className={`w-full sm:w-auto sm:max-w-[210px] h-9 px-3 rounded-lg text-xs flex items-center justify-between gap-2 border transition-colors cursor-pointer ${
                  selectedCategory && selectedCategory !== 'Tất cả'
                    ? 'bg-clay-50 text-clay-700 border-clay-300 font-semibold'
                    : isCatOpen
                      ? 'bg-white text-slate-800 border-clay-400 font-medium'
                      : 'bg-white/90 text-slate-700 border-ink-200/90 hover:bg-white font-medium'
                }`}
              >
                <span className="truncate">
                  {selectedCategory === 'Tất cả' ? 'Danh mục: Tất cả' : selectedCategory}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${isCatOpen ? 'rotate-180 text-clay-600' : 'text-slate-400'}`} />
              </button>

              {isCatOpen && (
                <div
                  role="listbox"
                  className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 w-60 max-w-[calc(100vw-2rem)] bg-[#FFFDF8] rounded-xl border border-ink-200/90 shadow-lg py-1.5 z-50 max-h-72 overflow-y-auto"
                >
                  {categories.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setSelectedCategory(cat);
                          setIsCatOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-clay-50 text-clay-700 font-semibold'
                            : 'text-slate-700 hover:bg-[#F8F4EC] font-medium'
                        }`}
                      >
                        <span className="truncate">{cat === 'Tất cả' ? 'Tất cả danh mục' : cat}</span>
                        {active && <Check className="w-3.5 h-3.5 text-clay-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeFilterCount > 0 && (
            <button
              onClick={onResetFilters}
              title="Đặt lại toàn bộ bộ lọc"
              className="w-9 h-9 rounded-lg text-slate-500 hover:text-clay-700 hover:bg-white border border-ink-200/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={onOpenFilterDrawer}
            className={`h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors cursor-pointer shrink-0 ${
              activeFilterCount > 0
                ? 'bg-clay-50 text-clay-700 border-clay-300 font-semibold'
                : 'bg-white/90 text-slate-700 border-ink-200/90 hover:bg-white'
            }`}
          >
            <span>Bộ lọc</span>
            {activeFilterCount > 0 && (
              <span className="min-w-4 h-4 px-1 rounded bg-clay-600 text-white text-[11px] font-semibold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
