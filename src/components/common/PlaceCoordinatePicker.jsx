import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Check, Compass, Loader2, MapPin, Navigation } from 'lucide-react';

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

/**
 * Bộ chọn tọa độ GPS tương tác dùng chung (tìm từ địa chỉ OSM/Photon, lấy GPS thiết bị, chạm/kéo ghim trên bản đồ Leaflet).
 */
export const PlaceCoordinatePicker = ({
  name = '',
  address = '',
  city = '',
  latitude = '',
  longitude = '',
  onChangeCoords,
  onError = () => {},
}) => {
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isGettingGps, setIsGettingGps] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');
  const [geoCandidates, setGeoCandidates] = useState([]);
  const [showPinMap, setShowPinMap] = useState(false);

  const parsedLat = Number(latitude);
  const parsedLng = Number(longitude);
  const hasValidCoords = Boolean(latitude && longitude && Number.isFinite(parsedLat) && Number.isFinite(parsedLng));

  const handleAutoGeocodeFromAddress = async () => {
    const cleanAddr = address?.trim() || '';
    const cleanCity = city?.trim() || '';
    if (!cleanAddr && !cleanCity) return;

    setIsGeocoding(true);
    setGeoNotice('');
    try {
      const { best, candidates, isStreetOnly } = await geocodeAddressSmart({
        name,
        address: cleanAddr,
        city: cleanCity,
      });
      setGeoCandidates(candidates);
      if (best) {
        onChangeCoords(best.lat.toFixed(6), best.lon.toFixed(6));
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
    } catch {
      setGeoNotice('Không thể tra cứu tự động lúc này. Bạn có thể tự chọn điểm trên bản đồ.');
      setShowPinMap(true);
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      onError('Trình duyệt không hỗ trợ lấy tọa độ GPS');
      return;
    }
    setShowPinMap(true);
    setIsGettingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChangeCoords(pos.coords.latitude.toFixed(6), pos.coords.longitude.toFixed(6));
        setGeoNotice('Đã lấy tọa độ theo vị trí GPS hiện tại.');
        setIsGettingGps(false);
      },
      () => {
        onError('Không thể truy cập vị trí hiện tại. Vui lòng cấp quyền GPS hoặc chấm trên bản đồ.');
        setIsGettingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="p-3.5 rounded-[6px] bg-[#F8F4EC]/70 border border-ink-200/70 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-ink-700 flex items-center gap-1.5">
          {hasValidCoords ? (
            <span className="text-emerald-700 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              Đã ghim: {latitude}, {longitude}
            </span>
          ) : (
            <span className="text-ink-500 font-semibold">
              Tọa độ GPS (sẽ tự định vị khi lưu nếu để trống)
            </span>
          )}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleAutoGeocodeFromAddress}
            disabled={isGeocoding || (!address?.trim() && !city?.trim())}
            className="h-8 px-2.5 rounded-[5px] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isGeocoding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
            <span>{isGeocoding ? 'Đang tìm...' : 'Lấy từ địa chỉ'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPinMap(prev => !prev)}
            className={`h-8 px-2.5 rounded-[5px] border font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer ${
              showPinMap
                ? 'bg-clay-600 text-white border-clay-600'
                : 'bg-white hover:bg-ink-50 text-ink-700 border-ink-200'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{showPinMap ? 'Ẩn bản đồ' : 'Chọn trên bản đồ'}</span>
          </button>

          <button
            type="button"
            onClick={handleGetCurrentLocation}
            disabled={isGettingGps}
            className="h-8 px-2.5 rounded-[5px] bg-white hover:bg-ink-50 border border-ink-200 text-ink-700 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isGettingGps ? <Loader2 className="w-3.5 h-3.5 animate-spin text-clay-600" /> : <Navigation className="w-3.5 h-3.5 text-clay-600" />}
            <span>Vị trí tôi</span>
          </button>
        </div>
      </div>

      {/* Optional manual lat/lng inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="font-bold text-ink-700 block mb-1 text-[11px]">Vĩ độ (Latitude)</label>
          <input
            type="number"
            step="any"
            placeholder="Ví dụ: 16.0544"
            value={latitude}
            onChange={(e) => onChangeCoords(e.target.value, longitude)}
            className="w-full px-3 py-2 bg-white border border-ink-200/80 rounded-[5px] outline-none focus:border-clay-600 text-xs font-mono text-ink-800"
          />
        </div>
        <div>
          <label className="font-bold text-ink-700 block mb-1 text-[11px]">Kinh độ (Longitude)</label>
          <input
            type="number"
            step="any"
            placeholder="Ví dụ: 108.2022"
            value={longitude}
            onChange={(e) => onChangeCoords(latitude, e.target.value)}
            className="w-full px-3 py-2 bg-white border border-ink-200/80 rounded-[5px] outline-none focus:border-clay-600 text-xs font-mono text-ink-800"
          />
        </div>
      </div>

      {geoNotice && (
        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-[5px] px-2.5 py-1.5 leading-snug">
          {geoNotice}
        </p>
      )}

      {geoCandidates.length > 1 && (
        <div className="space-y-1">
          <p className="text-[11px] font-bold text-ink-500">Chọn kết quả gần đúng nhất rồi kéo ghim nếu cần:</p>
          <div className="flex flex-wrap gap-1.5">
            {geoCandidates.map((cand, idx) => (
              <button
                key={`${cand.lat}-${cand.lon}-${idx}`}
                type="button"
                onClick={() => {
                  onChangeCoords(cand.lat.toFixed(6), cand.lon.toFixed(6));
                  setShowPinMap(true);
                }}
                className="text-[11px] text-left px-2.5 py-1 rounded-[5px] border border-ink-200 bg-white hover:border-clay-400 hover:bg-clay-50 text-ink-700 transition-colors cursor-pointer max-w-full truncate"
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
          <div className="flex items-center justify-between text-[11px] text-ink-500">
            <span className="font-semibold">Chạm vào bản đồ hoặc kéo ghim cam để đặt đúng vị trí:</span>
            {hasValidCoords && (
              <span className="font-mono text-ink-600">{parsedLat.toFixed(5)}, {parsedLng.toFixed(5)}</span>
            )}
          </div>
          <div className="h-52 w-full rounded-[6px] overflow-hidden border border-ink-200 relative z-0">
            <MapContainer
              center={hasValidCoords ? [parsedLat, parsedLng] : [16.0544, 108.2022]}
              zoom={hasValidCoords ? 16 : 12}
              className="w-full h-full"
              scrollWheelZoom={true}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapViewUpdater
                lat={hasValidCoords ? parsedLat : 16.0544}
                lng={hasValidCoords ? parsedLng : 108.2022}
              />
              <MapClickHandler
                onPick={(lat, lng) => {
                  onChangeCoords(lat.toFixed(6), lng.toFixed(6));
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
                      onChangeCoords(pos.lat.toFixed(6), pos.lng.toFixed(6));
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
  );
};

