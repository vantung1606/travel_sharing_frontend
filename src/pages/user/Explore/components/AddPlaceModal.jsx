import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, Navigation, MapPin, Send, Image as ImageIcon, 
  ChevronDown, ChevronUp, Clock, Check, Compass,
  UploadCloud, Loader2, Trash2, RefreshCw, AlertCircle
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import { uploadApi } from '../../../../services/api';
import { PLACE_CATEGORIES } from '../../../../utils/placeCategories';

const PIN_MARKER_ICON = L.divIcon({
  className: 'wf-pin-picker-icon',
  html: `<div style="width:28px;height:28px;border-radius:50%;background:#c25835;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:#fff;"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const MapViewUpdater = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: true });
    }
  }, [lat, lng, map]);
  return null;
};

const MapClickHandler = ({ onPick }) => {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

async function geocodeAddressSmart({ name = '', address = '', city = '' }) {
  const cleanAddr = address.replace(/-/g, ', ').replace(/\//g, ', ').trim();
  const cleanName = name.trim();
  const cleanCity = city.trim();
  const houseMatch = cleanAddr.match(/^\s*(\d+[a-zA-Z]?)\b/);
  const targetHouse = houseMatch ? houseMatch[1].toLowerCase() : '';

  const queries = [];
  if (cleanName && cleanAddr) queries.push(`${cleanName}, ${cleanAddr}, ${cleanCity}, Việt Nam`);
  if (cleanAddr) queries.push(`${cleanAddr}, ${cleanCity}, Việt Nam`);
  if (!queries.length && cleanCity) queries.push(`${cleanCity}, Việt Nam`);

  const candidates = [];
  const pushCandidate = (lat, lon, label, hasHouse, isPoi) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const dup = candidates.some(c => Math.abs(c.lat - lat) < 0.00015 && Math.abs(c.lon - lon) < 0.00015);
    if (dup) return;
    let score = 0;
    if (hasHouse) score += 100;
    if (isPoi) score += 40;
    if (cleanCity && label.toLowerCase().includes(cleanCity.toLowerCase())) score += 20;
    candidates.push({ lat, lon, label, hasHouse, isPoi, score });
  };

  await Promise.all(queries.slice(0, 2).map(async (q) => {
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=5&addressdetails=1&countrycodes=vn`;
      const res = await fetch(url, { headers: { 'Accept-Language': 'vi,en;q=0.9' } });
      const data = await res.json();
      if (Array.isArray(data)) {
        data.forEach(item => {
          const lat = Number(item.lat);
          const lon = Number(item.lon);
          const addrObj = item.address || {};
          const itemHouse = String(addrObj.house_number || '').toLowerCase();
          const hasHouse = Boolean(itemHouse && (!targetHouse || itemHouse === targetHouse));
          const isPoi = ['amenity', 'tourism', 'shop', 'leisure', 'building'].includes(item.class);
          pushCandidate(lat, lon, item.display_name || q, hasHouse, isPoi);
        });
      }
    } catch { /* ignore */ }

    try {
      const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5`;
      const res = await fetch(photonUrl);
      const data = await res.json();
      if (Array.isArray(data?.features)) {
        data.features.forEach(f => {
          const [lon, lat] = f?.geometry?.coordinates || [];
          const p = f?.properties || {};
          if (p.countrycode && String(p.countrycode).toUpperCase() !== 'VN') return;
          const parts = [p.name, p.housenumber ? `${p.housenumber} ${p.street || ''}` : p.street, p.district, p.city || p.state].filter(Boolean);
          const itemHouse = String(p.housenumber || '').toLowerCase();
          const hasHouse = Boolean(itemHouse && (!targetHouse || itemHouse === targetHouse));
          const isPoi = Boolean(p.osm_value && !['residential', 'primary', 'secondary', 'tertiary', 'unclassified'].includes(p.osm_value));
          pushCandidate(Number(lat), Number(lon), parts.join(', ') || q, hasHouse, isPoi);
        });
      }
    } catch { /* ignore */ }
  }));

  if (candidates.length === 0 && cleanCity) {
    try {
      const cityUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cleanCity + ', Việt Nam')}&format=json&limit=1&countrycodes=vn`;
      const cityRes = await fetch(cityUrl);
      const cityData = await cityRes.json();
      if (Array.isArray(cityData) && cityData[0]) {
        pushCandidate(Number(cityData[0].lat), Number(cityData[0].lon), cityData[0].display_name || cleanCity, false, false);
      }
    } catch { /* ignore */ }
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0] || null;
  const isStreetOnly = Boolean(best && targetHouse && !best.hasHouse);
  return { best, candidates: candidates.slice(0, 4), isStreetOnly };
}

const POPULAR_CITIES = ['Đà Lạt', 'Đà Nẵng', 'Hà Giang', 'Hội An', 'Phú Quốc', 'Ninh Bình', 'Sapa', 'Quy Nhơn'];

const CATEGORY_ITEMS = PLACE_CATEGORIES.map((name) => ({ id: name, label: name }));

export const AddPlaceModal = ({
  isOpen = false,
  onClose = () => {},
  newPlaceForm,
  setNewPlaceForm = () => {},
  onGetLocationForForm = () => {},
  onSubmit = () => {},
  isSubmitting = false
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showUrlFallback, setShowUrlFallback] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');
  const [geoCandidates, setGeoCandidates] = useState([]);
  const [showPinMap, setShowPinMap] = useState(false);
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [isCityOpen, setIsCityOpen] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef(null);
  const categoryMenuRef = useRef(null);
  const cityMenuRef = useRef(null);

  useEffect(() => {
    if (!isCategoryOpen && !isCityOpen) return;
    const handleOutside = (e) => {
      if (categoryMenuRef.current && !categoryMenuRef.current.contains(e.target)) {
        setIsCategoryOpen(false);
      }
      if (cityMenuRef.current && !cityMenuRef.current.contains(e.target)) {
        setIsCityOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setIsCategoryOpen(false);
        setIsCityOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isCategoryOpen, isCityOpen]);

  if (!isOpen) return null;

  const parsedLat = Number(newPlaceForm.latitude);
  const parsedLng = Number(newPlaceForm.longitude);
  const hasValidCoords = Boolean(newPlaceForm.latitude && newPlaceForm.longitude && Number.isFinite(parsedLat) && Number.isFinite(parsedLng));

  // Tự động tìm tọa độ GPS từ địa chỉ người dùng đã nhập (ưu tiên khớp số nhà / POI)
  const handleAutoGeocodeFromAddress = async () => {
    const address = newPlaceForm.address?.trim() || '';
    const city = newPlaceForm.city?.trim() || '';
    if (!address && !city) return;

    setIsGeocoding(true);
    setGeoNotice('');
    try {
      const { best, candidates, isStreetOnly } = await geocodeAddressSmart({
        name: newPlaceForm.name,
        address,
        city,
      });
      setGeoCandidates(candidates);
      if (best) {
        setNewPlaceForm(prev => ({
          ...prev,
          latitude: best.lat.toFixed(6),
          longitude: best.lon.toFixed(6),
        }));
        setShowPinMap(true);
        setGeoNotice(
          isStreetOnly
            ? 'Bản đồ OSM chưa có số nhà cụ thể cho đoạn này — đã ghim theo tên đường, bạn hãy bấm hoặc kéo ghim trên bản đồ về đúng vị trí.'
            : `Đã ghim: ${best.label}`
        );
      } else {
        setGeoNotice('Không tìm thấy vị trí phù hợp. Bạn có thể mở bản đồ bên dưới để tự chấm ghim.');
        setShowPinMap(true);
      }
    } catch (e) {
      console.debug('Geocoding preview notice:', e);
    } finally {
      setIsGeocoding(false);
    }
  };

  const isVideoUrl = (url = '') => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(url) || String(url).includes('/video/upload/');

  const currentMediaList = (() => {
    const list = Array.isArray(newPlaceForm.images) ? newPlaceForm.images.filter(Boolean) : [];
    const cover = newPlaceForm.coverImageUrl?.trim();
    if (cover && !list.includes(cover)) return [cover, ...list];
    return list;
  })();

  // Handle Multi-file Local Upload (Images + Videos) from device
  const handleFilesSelected = async (fileList) => {
    const rawFiles = Array.from(fileList || []);
    if (rawFiles.length === 0) return;

    const remainingSlots = Math.max(0, 6 - currentMediaList.length);
    if (remainingSlots === 0) {
      setUploadError('Tối đa 6 ảnh / video cho mỗi địa điểm.');
      return;
    }

    const picked = rawFiles.slice(0, remainingSlots);
    const validFiles = [];
    for (const file of picked) {
      const isImg = file.type.startsWith('image/');
      const isVid = file.type.startsWith('video/');
      if (!isImg && !isVid) {
        setUploadError('Chỉ hỗ trợ file ảnh (JPG, PNG, WebP) hoặc video (MP4, MOV, WebM)!');
        return;
      }
      const maxBytes = isVid ? 50 * 1024 * 1024 : 15 * 1024 * 1024;
      if (file.size > maxBytes) {
        setUploadError(isVid ? 'Dung lượng video tối đa 50MB!' : 'Dung lượng ảnh tối đa 15MB!');
        return;
      }
      validFiles.push(file);
    }

    setUploadError('');
    setIsUploading(true);

    try {
      const uploadedUrls = await uploadApi.uploadFiles(validFiles);
      const cleanUrls = (Array.isArray(uploadedUrls) ? uploadedUrls : [uploadedUrls]).filter(Boolean);
      if (cleanUrls.length > 0) {
        setNewPlaceForm(prev => {
          const prevImages = Array.isArray(prev.images) ? prev.images.filter(Boolean) : [];
          const merged = Array.from(new Set([...prevImages, ...cleanUrls]));
          const firstImage = merged.find((u) => !isVideoUrl(u));
          return {
            ...prev,
            images: merged,
            coverImageUrl: prev.coverImageUrl?.trim() || firstImage || '',
          };
        });
      }
    } catch (err) {
      console.error('Lỗi tải media lên máy chủ:', err);
      setUploadError('Không thể tải tệp lên hệ thống: ' + (err.message || 'Lỗi kết nối'));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const onFileInputChange = (e) => {
    if (e.target.files?.length) handleFilesSelected(e.target.files);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) handleFilesSelected(e.dataTransfer.files);
  };

  const handleRemoveMediaItem = (targetUrl) => {
    setNewPlaceForm(prev => {
      const nextImages = (Array.isArray(prev.images) ? prev.images : []).filter(u => u !== targetUrl);
      const nextCover = prev.coverImageUrl === targetUrl
        ? (nextImages.find((u) => !isVideoUrl(u)) || '')
        : prev.coverImageUrl;
      return { ...prev, images: nextImages, coverImageUrl: nextCover };
    });
    setUploadError('');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-[2px] animate-fade-in overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="wf-modal-panel bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200/90 overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Minimal Header */}
        <div className="px-5 py-4 border-b border-slate-100 bg-[#FAF7F2] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-clay-50 border border-clay-200 text-clay-600 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-base text-slate-800 truncate">
                  Đăng địa điểm mới
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-medium shrink-0">
                  Chờ duyệt
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                Chia sẻ tọa độ yêu thích để cộng đồng cùng khám phá
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-200/70 text-slate-500 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Đóng cửa sổ"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean, Streamlined Form Body */}
        <form onSubmit={onSubmit} className="p-5 overflow-y-auto space-y-4 flex-1 text-sm">
          {/* 1. Ảnh địa điểm */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-clay-600" />
                <span>Ảnh & Video thực tế</span>
                <span className="text-slate-400 font-normal">(tối đa 6 tệp)</span>
              </label>

              <button
                type="button"
                onClick={() => setShowUrlFallback(!showUrlFallback)}
                className="text-xs text-clay-600 hover:text-clay-700 font-medium hover:underline cursor-pointer"
              >
                {showUrlFallback ? 'Ẩn ô dán link' : 'Hoặc dán link ảnh'}
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,video/mp4,video/webm,video/quicktime"
              onChange={onFileInputChange}
              className="hidden"
            />

            {currentMediaList.length > 0 ? (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  {currentMediaList.map((url, idx) => (
                    <div key={`${url}-${idx}`} className="relative aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-900 group">
                      {isVideoUrl(url) ? (
                        <video
                          src={url}
                          controls
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={url}
                          alt={`Media ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveMediaItem(url)}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                        title="Xóa tệp này"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                  {currentMediaList.length < 6 && (
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="aspect-video rounded-xl border border-dashed border-slate-300 hover:border-clay-400 bg-slate-50/70 hover:bg-[#FAF7F2] flex flex-col items-center justify-center gap-1 text-slate-600 hover:text-clay-700 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isUploading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-clay-600" />
                      ) : (
                        <UploadCloud className="w-4 h-4 text-clay-600" />
                      )}
                      <span className="text-[11px] font-medium">{isUploading ? 'Đang tải...' : 'Thêm ảnh/video'}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border border-dashed rounded-xl py-5 px-4 text-center transition-colors cursor-pointer flex items-center justify-center gap-3 group ${
                  isDragging
                    ? 'border-clay-500 bg-clay-50/70'
                    : 'border-slate-300 hover:border-clay-400 hover:bg-[#FAF7F2] bg-slate-50/60'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-clay-50 border border-clay-200/80 text-clay-600 flex items-center justify-center shrink-0">
                  {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <UploadCloud className="w-5 h-5" />}
                </div>
                <div className="text-left">
                  <p className="font-medium text-slate-700 text-xs sm:text-sm group-hover:text-clay-700 transition-colors">
                    {isUploading ? 'Đang tải ảnh / video lên...' : 'Nhấp hoặc kéo thả nhiều ảnh / video vào đây'}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Hỗ trợ JPG, PNG, WebP (≤15MB) & Video MP4, MOV (≤50MB)
                  </p>
                </div>
              </div>
            )}

            {uploadError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {showUrlFallback && (
              <input
                type="url"
                placeholder="Dán link ảnh từ Internet: https://..."
                value={newPlaceForm.coverImageUrl}
                onChange={(e) => setNewPlaceForm(prev => ({ ...prev, coverImageUrl: e.target.value }))}
                className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 focus:border-clay-500 text-slate-800 text-xs sm:text-sm outline-none"
              />
            )}
          </div>

          {/* 2. Tên địa điểm */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
              <span>Tên địa điểm</span>
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="VD: Cột cờ Lũng Cú, Tiệm Cà Phê Hoàng Hôn..."
              value={newPlaceForm.name}
              onChange={(e) => setNewPlaceForm(prev => ({ ...prev, name: e.target.value }))}
              className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 focus:border-clay-500 focus:ring-2 focus:ring-clay-500/15 text-slate-800 text-sm outline-none transition-all placeholder:text-slate-400"
            />
          </div>

          {/* 3. Danh mục */}
          <div className="space-y-1.5" ref={categoryMenuRef}>
            <label className="text-xs font-semibold text-slate-700 block">
              Danh mục
            </label>
            <div className="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isCategoryOpen}
                onClick={() => setIsCategoryOpen((prev) => !prev)}
                className={`w-full h-10 px-3.5 rounded-xl bg-white border text-sm flex items-center justify-between gap-2 transition-all cursor-pointer outline-none ${
                  isCategoryOpen
                    ? 'border-clay-500 ring-2 ring-clay-500/15 text-slate-800 font-semibold'
                    : 'border-slate-200 hover:border-slate-300 text-slate-800 font-medium'
                }`}
              >
                <span className="truncate">
                  {(CATEGORY_ITEMS.find((c) => c.id === newPlaceForm.categoryName)?.label) || newPlaceForm.categoryName || 'Chọn danh mục'}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${isCategoryOpen ? 'rotate-180 text-clay-600' : ''}`} />
              </button>

              {isCategoryOpen && (
                <div
                  role="listbox"
                  className="absolute left-0 right-0 top-full mt-1.5 bg-[#FFFDF8] rounded-xl border border-slate-200 shadow-lg py-1.5 z-50 max-h-60 overflow-y-auto"
                >
                  {CATEGORY_ITEMS.map((cat) => {
                    const isSelected = newPlaceForm.categoryName === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setNewPlaceForm((prev) => ({ ...prev, categoryName: cat.id }));
                          setIsCategoryOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-clay-50 text-clay-700 font-semibold'
                            : 'text-slate-700 hover:bg-[#F8F4EC] font-medium'
                        }`}
                      >
                        <span className="truncate">{cat.label}</span>
                        {isSelected && <Check className="w-4 h-4 text-clay-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 4. Vị trí & Tọa độ GPS */}
          <div className="space-y-3 p-3.5 rounded-xl bg-[#FAF7F2] border border-slate-200/80">
            <div className="space-y-1.5" ref={cityMenuRef}>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                  <span>Tỉnh / Thành phố</span>
                  <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400">Chọn từ danh sách hoặc nhập</span>
              </div>

              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="Chọn hoặc nhập Tỉnh / Thành phố..."
                  value={newPlaceForm.city}
                  onFocus={() => setIsCityOpen(true)}
                  onChange={(e) => {
                    setNewPlaceForm(prev => ({ ...prev, city: e.target.value }));
                    setIsCityOpen(true);
                  }}
                  className={`w-full h-10 pl-3.5 pr-9 rounded-xl bg-white border text-slate-800 text-sm outline-none transition-all ${
                    isCityOpen
                      ? 'border-clay-500 ring-2 ring-clay-500/15'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                />
                <button
                  type="button"
                  aria-label="Mở danh sách Tỉnh / Thành phố"
                  onClick={() => setIsCityOpen((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${isCityOpen ? 'rotate-180 text-clay-600' : ''}`} />
                </button>

                {isCityOpen && (
                  <div
                    role="listbox"
                    className="absolute left-0 right-0 top-full mt-1.5 bg-[#FFFDF8] rounded-xl border border-slate-200 shadow-lg py-1.5 z-50 max-h-56 overflow-y-auto"
                  >
                    {POPULAR_CITIES.map((c) => {
                      const isSelected = newPlaceForm.city === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setNewPlaceForm((prev) => ({ ...prev, city: c }));
                            setIsCityOpen(false);
                          }}
                          className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-clay-50 text-clay-700 font-semibold'
                              : 'text-slate-700 hover:bg-[#F8F4EC] font-medium'
                          }`}
                        >
                          <span className="truncate">{c}</span>
                          {isSelected && <Check className="w-4 h-4 text-clay-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                  <span>Địa chỉ cụ thể</span>
                  <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-slate-500">Số nhà/Đường - Quận - Tỉnh</span>
              </div>
              <input
                type="text"
                required
                placeholder="VD: 202 Chương Dương - Ngũ Hành Sơn - Đà Nẵng"
                value={newPlaceForm.address}
                onChange={(e) => setNewPlaceForm(prev => ({ ...prev, address: e.target.value }))}
                className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 focus:border-clay-500 text-slate-800 text-sm outline-none"
              />
            </div>

            {/* Smart GPS Actions */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70">
              <span className="text-xs text-slate-500">
                {newPlaceForm.latitude ? (
                  <span className="text-emerald-700 font-medium flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Đã ghim: {newPlaceForm.latitude}, {newPlaceForm.longitude}
                  </span>
                ) : (
                  <span className="text-slate-500">
                    Chưa ghim GPS (sẽ tự định vị khi gửi)
                  </span>
                )}
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAutoGeocodeFromAddress}
                  disabled={isGeocoding || (!newPlaceForm.address && !newPlaceForm.city)}
                  className="h-8 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-medium text-xs flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isGeocoding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
                  <span>{isGeocoding ? 'Đang tìm...' : 'Lấy từ địa chỉ'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPinMap(prev => !prev)}
                  className={`h-8 px-2.5 rounded-lg border font-medium text-xs flex items-center gap-1 transition-colors cursor-pointer ${
                    showPinMap
                      ? 'bg-clay-600 text-white border-clay-600'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{showPinMap ? 'Ẩn bản đồ' : 'Chỉnh trên bản đồ'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPinMap(true);
                    onGetLocationForForm();
                  }}
                  className="h-8 px-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-medium text-xs flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-clay-600" />
                  <span>Vị trí tôi</span>
                </button>
              </div>
            </div>

            {geoNotice && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 leading-snug">
                {geoNotice}
              </p>
            )}

            {geoCandidates.length > 1 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-ink-500">Chọn kết quả gần đúng nhất rồi kéo ghim nếu cần:</p>
                <div className="flex flex-wrap gap-1.5">
                  {geoCandidates.map((cand, idx) => (
                    <button
                      key={`${cand.lat}-${cand.lon}-${idx}`}
                      type="button"
                      onClick={() => {
                        setNewPlaceForm(prev => ({
                          ...prev,
                          latitude: cand.lat.toFixed(6),
                          longitude: cand.lon.toFixed(6),
                        }));
                        setShowPinMap(true);
                      }}
                      className="text-xs text-left px-2.5 py-1 rounded-md border border-ink-200 bg-white hover:border-clay-400 hover:bg-clay-50 text-ink-700 transition-colors cursor-pointer max-w-full truncate"
                      title={cand.label}
                    >
                      📍 {cand.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(showPinMap || hasValidCoords) && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs text-ink-500">
                  <span className="font-semibold">Chạm vào bản đồ hoặc kéo ghim cam để đặt đúng vị trí:</span>
                  {hasValidCoords && (
                    <span className="font-mono text-ink-600">{parsedLat.toFixed(5)}, {parsedLng.toFixed(5)}</span>
                  )}
                </div>
                <div className="h-52 w-full rounded-lg overflow-hidden border border-ink-200 relative z-0">
                  <MapContainer
                    center={hasValidCoords ? [parsedLat, parsedLng] : [16.0544, 108.2022]}
                    zoom={hasValidCoords ? 16 : 12}
                    className="w-full h-full"
                    scrollWheelZoom={true}
                  >
                    <TileLayer
                      attribution='&copy; OpenStreetMap'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapViewUpdater
                      lat={hasValidCoords ? parsedLat : 16.0544}
                      lng={hasValidCoords ? parsedLng : 108.2022}
                    />
                    <MapClickHandler
                      onPick={(lat, lng) => {
                        setNewPlaceForm(prev => ({
                          ...prev,
                          latitude: lat.toFixed(6),
                          longitude: lng.toFixed(6),
                        }));
                        setGeoNotice('Đã cập nhật tọa độ theo điểm bạn chọn trên bản đồ.');
                      }}
                    />
                    {hasValidCoords && (
                      <Marker
                        position={[parsedLat, parsedLng]}
                        icon={PIN_MARKER_ICON}
                        draggable={true}
                        eventHandlers={{
                          dragend: (e) => {
                            const pos = e.target.getLatLng();
                            setNewPlaceForm(prev => ({
                              ...prev,
                              latitude: pos.lat.toFixed(6),
                              longitude: pos.lng.toFixed(6),
                            }));
                            setGeoNotice('Đã cập nhật tọa độ theo vị trí ghim bạn vừa kéo.');
                          },
                        }}
                      />
                    )}
                  </MapContainer>
                </div>
              </div>
            )}
          </div>

          {/* 5. Mô tả & Kinh nghiệm */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 block">
              Mô tả &amp; Kinh nghiệm khám phá
            </label>
            <textarea
              rows={2}
              placeholder="Chia sẻ vẻ đẹp, view ngắm cảnh, mùa nào đi đẹp nhất, lưu ý đường đi..."
              value={newPlaceForm.description}
              onChange={(e) => setNewPlaceForm(prev => ({ ...prev, description: e.target.value }))}
              className="w-full p-3 rounded-xl bg-white border border-slate-200 focus:border-clay-500 text-slate-800 text-sm outline-none resize-none transition-colors placeholder:text-slate-400"
            />
          </div>

          {/* 6. Thông tin phụ (thu gọn mặc định) */}
          <div className="border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 flex items-center gap-1.5 py-1 cursor-pointer transition-colors"
            >
              {showAdvanced ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Thu gọn thông tin phụ</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Thêm giờ mở cửa, giá vé, số điện thoại (tùy chọn)</span>
                </>
              )}
            </button>

            {showAdvanced && (
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-[#FAF7F2] border border-slate-200/80">
                <div className="space-y-1">
                  <label className="font-medium text-slate-600 text-xs">Giờ mở cửa</label>
                  <input
                    type="text"
                    placeholder="VD: 07:00 - 22:00"
                    value={newPlaceForm.openHours}
                    onChange={(e) => setNewPlaceForm(prev => ({ ...prev, openHours: e.target.value }))}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs outline-none focus:border-clay-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-600 text-xs">Khoảng giá / Vé</label>
                  <input
                    type="text"
                    placeholder="VD: Miễn phí, 50.000đ"
                    value={newPlaceForm.priceRange}
                    onChange={(e) => setNewPlaceForm(prev => ({ ...prev, priceRange: e.target.value }))}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs outline-none focus:border-clay-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-600 text-xs">Hotline liên hệ</label>
                  <input
                    type="text"
                    placeholder="VD: 0988 123 456"
                    value={newPlaceForm.phoneNumber}
                    onChange={(e) => setNewPlaceForm(prev => ({ ...prev, phoneNumber: e.target.value }))}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs outline-none focus:border-clay-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Modal Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl text-slate-600 font-medium hover:bg-slate-100 transition-colors cursor-pointer text-xs sm:text-sm"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploading}
              className="h-9 px-5 rounded-xl bg-clay-600 hover:bg-clay-700 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {isSubmitting || isUploading ? (
                <span>{isUploading ? 'Đang tải ảnh...' : 'Đang gửi...'}</span>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Gửi duyệt địa điểm</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
