import React from 'react';
import { Navigation, PlusCircle } from 'lucide-react';

export const ExploreHeader = ({
  placesCount = 0,
  provincesCount = 0,
  userCoords = null,
  isLocating = false,
  onGetLiveLocation = () => {},
  onOpenAddPlaceModal = () => {}
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-semibold text-slate-800">
          Khám phá điểm đến
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {placesCount} địa điểm · {provincesCount} tỉnh thành trên toàn quốc
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onGetLiveLocation}
          disabled={isLocating}
          className={`h-9 px-3.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-60 ${
            userCoords
              ? 'bg-clay-50 text-clay-700 border-clay-300'
              : 'bg-white/90 hover:bg-white text-slate-700 border-ink-200/90'
          }`}
        >
          <Navigation className={`w-4 h-4 shrink-0 ${isLocating ? 'animate-spin text-clay-600' : 'text-clay-600'}`} />
          <span>{userCoords ? 'Đang dùng GPS' : 'Gần tôi'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenAddPlaceModal}
          className="h-9 px-3.5 rounded-lg bg-clay-600 hover:bg-clay-700 text-white font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <PlusCircle className="w-4 h-4 shrink-0" />
          <span>Đăng địa điểm</span>
        </button>
      </div>
    </div>
  );
};
