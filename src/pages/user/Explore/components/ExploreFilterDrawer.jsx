import React from 'react';
import { X, RotateCcw, SlidersHorizontal, MapPin, Building2, DollarSign, ArrowDownUp, Star } from 'lucide-react';
import { CustomSelect } from '../../../../components/common/CustomSelect';

export const ExploreFilterDrawer = ({
  isOpen = false,
  onClose = () => {},
  regions = [],
  selectedRegion = 'Tất cả',
  setSelectedRegion = () => {},
  cities = ['Tất cả'],
  selectedCity = 'Tất cả',
  setSelectedCity = () => {},
  sortBy = 'popular',
  setSortBy = () => {},
  selectedBudget = 'all',
  setSelectedBudget = () => {},
  selectedMinRating = 'all',
  setSelectedMinRating = () => {},
  userCoords = null,
  onResetFilters = () => {}
}) => {
  if (!isOpen) return null;

  const ratingOptions = [
    { value: 'all', label: 'Tất cả đánh giá' },
    { value: '4.5', label: 'Từ 4.5 sao trở lên' },
    { value: '4.0', label: 'Từ 4.0 sao trở lên' },
    { value: '3.0', label: 'Từ 3.0 sao trở lên' }
  ];

  const budgetOptions = [
    { value: 'all', label: 'Tất cả mức giá' },
    { value: 'under50k', label: 'Dưới 50.000đ (Bình dân / Quán nước)' },
    { value: '50k-200k', label: '50.000đ - 200.000đ (Cafe view, Quán ăn)' },
    { value: '200k-1m', label: '200.000đ - 1.000.000đ (Nhà hàng, Tour)' },
    { value: 'above1m', label: 'Trên 1.000.000đ (Homestay, Khách sạn)' }
  ];

  const sortOptions = [
    { value: 'popular', label: 'Phổ biến nhất (nhiều lượt đánh giá)' },
    { value: 'rating', label: 'Điểm đánh giá cao nhất' },
    ...(userCoords ? [{ value: 'nearest', label: 'Gần vị trí GPS của bạn nhất' }] : [])
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/35 backdrop-blur-[2px] animate-fade-in">
      {/* Backdrop click to close */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Drawer panel */}
      <div className="wf-drawer-right relative w-full max-w-md h-full bg-[#FFFDF8] border-l border-ink-200 flex flex-col z-10">
        {/* Header */}
        <div className="p-5 border-b border-ink-200/70 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-clay-50 text-clay-700 border border-clay-600/20">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-ink-800">Bộ lọc khám phá</h3>
              <p className="text-xs text-ink-400">Tùy biến tiêu chí tìm kiếm theo nhu cầu của bạn</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[#F8F4EC] hover:bg-clay-50 border border-ink-200 text-ink-500 hover:text-clay-700 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 text-sm">
          {/* Region Dropdown */}
          <div className="space-y-1.5">
            <label className="font-bold text-ink-800 flex items-center gap-1.5 text-xs">
              <MapPin className="w-3.5 h-3.5 text-clay-600" />
              <span>Vùng miền du lịch</span>
            </label>
            <CustomSelect
              value={selectedRegion}
              onChange={setSelectedRegion}
              size="sm"
              buttonClassName="rounded-xl bg-[#F8F4EC] border-ink-200/90 py-2.5"
              options={regions.map((reg) => ({ value: reg, label: reg }))}
            />
          </div>

          {/* City Dropdown (searchable) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="font-bold text-ink-800 flex items-center gap-1.5 text-xs">
                <Building2 className="w-3.5 h-3.5 text-clay-600" />
                <span>Tỉnh thành</span>
              </label>
              {selectedRegion !== 'Tất cả' && (
                <span className="text-[11px] font-semibold text-clay-700 bg-clay-50 px-2 py-0.5 rounded-full border border-clay-200">
                  {selectedRegion}
                </span>
              )}
            </div>
            <CustomSelect
              value={selectedCity}
              onChange={setSelectedCity}
              size="sm"
              searchable={true}
              searchPlaceholder="Tìm nhanh tỉnh/thành..."
              buttonClassName="rounded-xl bg-[#F8F4EC] border-ink-200/90 py-2.5"
              options={cities.map((c) => ({ value: c, label: c }))}
            />
          </div>

          {/* Sort Dropdown */}
          <div className="space-y-1.5">
            <label className="font-bold text-ink-800 flex items-center gap-1.5 text-xs">
              <ArrowDownUp className="w-3.5 h-3.5 text-clay-600" />
              <span>Thứ tự sắp xếp</span>
            </label>
            <CustomSelect
              value={sortBy}
              onChange={setSortBy}
              size="sm"
              buttonClassName="rounded-xl bg-[#F8F4EC] border-ink-200/90 py-2.5"
              options={sortOptions}
            />
          </div>

          {/* Budget Dropdown */}
          <div className="space-y-1.5">
            <label className="font-bold text-ink-800 flex items-center gap-1.5 text-xs">
              <DollarSign className="w-3.5 h-3.5 text-clay-600" />
              <span>Khoảng giá dự kiến</span>
            </label>
            <CustomSelect
              value={selectedBudget}
              onChange={setSelectedBudget}
              size="sm"
              buttonClassName="rounded-xl bg-[#F8F4EC] border-ink-200/90 py-2.5"
              options={budgetOptions}
            />
          </div>

          {/* Rating Dropdown */}
          <div className="space-y-1.5">
            <label className="font-bold text-ink-800 flex items-center gap-1.5 text-xs">
              <Star className="w-3.5 h-3.5 text-amber-500" />
              <span>Đánh giá tối thiểu</span>
            </label>
            <CustomSelect
              value={selectedMinRating}
              onChange={setSelectedMinRating}
              size="sm"
              buttonClassName="rounded-xl bg-[#F8F4EC] border-ink-200/90 py-2.5"
              options={ratingOptions}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-ink-200/70 bg-[#F8F4EC] flex items-center gap-3 shrink-0">
          <button
            onClick={onResetFilters}
            className="px-4 py-2.5 rounded-xl bg-[#FFFDF8] hover:bg-ink-100 text-ink-600 font-bold text-xs flex items-center gap-1.5 transition-colors border border-ink-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại</span>
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-clay-600 hover:bg-clay-700 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            Áp dụng bộ lọc
          </button>
        </div>
      </div>
    </div>
  );
};
