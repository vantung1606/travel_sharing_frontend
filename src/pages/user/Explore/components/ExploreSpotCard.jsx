import React from 'react';
import { Star, MapPin, Navigation, Heart, Plus, Compass, BadgeCheck, Trash2 } from 'lucide-react';
import { pickFallbackImage, SHARED_PLACEHOLDER_IMAGE } from '../../../../utils/placeImages';

// Ảnh lỗi (404 do sai mã hoá '%') tự đổi sang ảnh thật dự phòng từ kho Wayfare
const handleImageError = (e, item) => {
  const img = e.currentTarget;
  const fallback = pickFallbackImage(item?.rawId ?? 0);
  if (img.src !== fallback) {
    img.src = fallback;
  } else {
    img.src = SHARED_PLACEHOLDER_IMAGE;
  }
};

// Chuẩn hóa hiển thị giá ngắn gọn, thẩm mỹ, không bao giờ bị vỡ dòng
const formatShortPrice = (priceStr = '') => {
  if (!priceStr) return { text: 'Miễn phí', isFree: true };
  const lower = priceStr.toLowerCase().trim();
  if (lower.includes('miễn phí')) return { text: 'Miễn phí', isFree: true };
  const clean = priceStr
    .replace(/vé vào cổng:?/gi, '')
    .replace(/khoảng:?/gi, '')
    .trim();
  return { text: clean || 'Miễn phí', isFree: false };
};

// Rút gọn nhãn cho băng ruy-băng chéo ở góc ảnh (tránh bị cắt chữ '...')
const getRibbonLabel = (badge) => {
  if (!badge) return 'NỔI BẬT';
  const clean = badge.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
  const lower = clean.toLowerCase();
  if (lower.includes('xu hướng')) return 'XU HƯỚNG';
  if (lower.includes('check-in') || lower.includes('checkin')) return 'CHECK-IN';
  if (lower.includes('hot')) return 'HOT';
  if (clean.length > 0 && clean.length <= 10) return clean.toUpperCase();
  return 'NỔI BẬT';
};

export const ExploreSpotCard = ({
  item,
  isActive = false,
  isSaved = false,
  liveWeather = null,
  showStatus = false,
  canDelete = false,
  isDeleting = false,
  onSelect = () => {},
  onToggleSave = () => {},
  onOpenDetail = () => {},
  onAddToTrip = () => {},
  onDeletePlace = () => {}
}) => {
  // Thời tiết THẬT theo toạ độ GPS (prop từ ExplorePage, batch Open-Meteo).
  // Không có dữ liệu thật -> KHÔNG hiện chip (tuyệt đối không ước lượng).
  const weather = liveWeather;
  const priceInfo = formatShortPrice(item.priceEstimate || item.priceRange);
  const statusMeta = item.status === 'PENDING'
    ? { label: 'Chờ duyệt', className: 'bg-amber-50 text-amber-700 border-amber-200' }
    : item.status === 'REJECTED'
      ? { label: 'Từ chối', className: 'bg-rose-50 text-rose-700 border-rose-200' }
      : { label: 'Đã duyệt', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };

  return (
    <div
      id={`explore-card-${item.id}`}
      onClick={() => onOpenDetail(item)}
      className={`wf-card-lift bg-white rounded-xl overflow-hidden border shadow-sm cursor-pointer flex flex-col group relative ${
        isActive ? 'border-clay-500 ring-1 ring-clay-500/30' : 'border-ink-200/90 hover:border-clay-300'
      }`}
    >
      {/* 1. Image cover */}
      <div className="relative h-44 w-full overflow-hidden bg-slate-100 border-b border-slate-200 shrink-0">
        <img
          src={item.image}
          alt={item.name}
          onError={(e) => handleImageError(e, item)}
          className="wf-card-media w-full h-full object-cover"
          loading="lazy"
          decoding="async"
        />

        {/* Diagonal corner ribbon for featured places */}
        {item.isFeatured && (
          <div
            title={item.featuredBadge || 'Điểm đến nổi bật'}
            className="pointer-events-none absolute -left-8 top-3.5 z-10 w-28 -rotate-45 bg-gradient-to-r from-amber-500 via-orange-500 to-clay-600 py-0.5 text-center text-[9px] font-extrabold uppercase tracking-wider text-white shadow-md"
          >
            {getRibbonLabel(item.featuredBadge)}
          </div>
        )}

        {/* Top bar: status (optional) & save heart — keep cover image clean */}
        <div className="absolute top-2 left-2 right-2 flex items-start justify-between gap-2 pointer-events-none">
          <div className={item.isFeatured ? 'pl-12' : ''}>
            {showStatus && (
              <span className={`inline-block px-2 py-0.5 rounded-[3px] text-xs font-medium border shadow-2xs shrink-0 ${statusMeta.className}`}>
                {statusMeta.label}
              </span>
            )}
          </div>

          <button
            onClick={(e) => onToggleSave(item, e)}
            className="p-1 flex items-center justify-center cursor-pointer pointer-events-auto transition-transform duration-200 hover:scale-110 active:scale-95"
            title={isSaved ? 'Gỡ khỏi yêu thích' : 'Lưu vào yêu thích'}
          >
            <Heart
              className={`w-6 h-6 stroke-[2] transition-all duration-200 ${
                isSaved
                  ? 'text-white fill-rose-500 drop-shadow-[0_2px_5px_rgba(225,29,72,0.5)] wf-heart-pop'
                  : 'text-ink-600/80 fill-white/95 drop-shadow-[0_1px_3px_rgba(0,0,0,0.3)] hover:text-rose-500 hover:fill-rose-50'
              }`}
            />
          </button>
        </div>

        {/* Bottom badges: real weather + GPS distance */}
        <div className="absolute bottom-2 left-2 right-2 flex items-end justify-between gap-2 pointer-events-none">
          {weather && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#FFFDF8]/95 text-[11px] font-semibold text-ink-800 border border-ink-200/80 shadow-sm flex items-center gap-1">
              <span>{weather.icon}</span>
              <span>{weather.temp}°C • {weather.label}</span>
            </span>
          )}
          {item.distanceKm && (
            <span className="px-2 py-0.5 rounded-[3px] bg-clay-600/90 text-xs font-semibold text-[#FFFDF8] flex items-center gap-1 ml-auto">
              <Navigation className="w-2.5 h-2.5" />
              <span>{item.distanceKm} km</span>
            </span>
          )}
        </div>
      </div>

      {/* 2. Content */}
      <div className="p-3.5 flex-1 flex flex-col gap-1.5">
        {/* Category pill + Verified + Rating */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {item.category && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] bg-clay-50/90 text-clay-700 border border-clay-200/70 text-[11px] font-semibold leading-tight">
                {item.category}
              </span>
            )}
            {item.isVerifiedHost && (
              <span
                title="Cơ sở / người đăng đã được xác thực"
                className="w-4.5 h-4.5 rounded-[3px] bg-clay-600 flex items-center justify-center shrink-0"
              >
                <BadgeCheck className="w-3 h-3 text-[#FFFDF8]" />
              </span>
            )}
          </div>

          {item.rating && item.reviewsCount > 0 ? (
            <span className="flex items-center gap-1 text-xs font-semibold text-ink-700 shrink-0">
              <Star className="w-3.5 h-3.5 fill-clay-500 text-clay-500" />
              <span>{item.rating}</span>
              <span className="text-xs text-ink-300 font-normal">({item.reviewsCount})</span>
            </span>
          ) : null}
        </div>

        <h3 className="text-[15px] font-semibold text-ink-800 line-clamp-1 group-hover:text-clay-700 transition-colors">
          {item.name}
        </h3>

        <div className="flex items-center gap-1 text-xs font-medium text-ink-400 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-clay-600 shrink-0" />
          <span className="truncate">{item.city}</span>
          {item.region && <span className="text-ink-300 font-normal shrink-0">• {item.region}</span>}
        </div>

        <p className="text-xs text-ink-400 line-clamp-2 leading-relaxed">
          {item.description || item.tagline}
        </p>

        <div className="mt-auto pt-2.5 border-t border-slate-200/80 flex items-center justify-between gap-2">
          <div className="min-w-0">
            {priceInfo.isFree ? (
              <span className="text-xs font-semibold text-clay-700 whitespace-nowrap">Miễn phí vé</span>
            ) : (
              <>
                <span className="block text-[11px] text-ink-300 font-medium uppercase tracking-wider">Chi phí</span>
                <span className="font-semibold text-clay-700 text-xs truncate block max-w-[120px]" title={item.priceEstimate || item.priceRange}>
                  {priceInfo.text}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canDelete && (
              <button
                type="button"
                disabled={isDeleting}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeletePlace(item, e);
                }}
                title="Xóa địa điểm này"
                className="w-8 h-8 rounded-[5px] bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                {isDeleting ? (
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-rose-400 border-t-transparent animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              onClick={(e) => {
                e.stopPropagation();
                onAddToTrip(item);
              }}
              title="Thêm vào lịch trình chuyến đi"
              className="w-8 h-8 rounded-[5px] bg-[#F8F4EC] hover:bg-clay-50 text-ink-500 hover:text-clay-700 border border-ink-200 hover:border-clay-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail(item);
              }}
              className="h-8 px-2.5 rounded-[5px] bg-clay-50 text-clay-700 border border-clay-600/30 hover:bg-clay-600 hover:text-[#FFFDF8] hover:border-clay-600 font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>Bản đồ</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
