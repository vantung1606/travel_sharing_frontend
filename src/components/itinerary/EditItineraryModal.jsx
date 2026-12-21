import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Calendar, MapPin, DollarSign, Users, Compass, Globe, Lock, Image as ImageIcon, Sparkles, Check, Upload, Loader2 } from 'lucide-react';
import { useToast } from '../common/Toast';
import { useApp } from '../../context/AppContext';
import { uploadApi } from '../../services/api';

const PRESET_COVERS = [
  { label: 'Đà Nẵng Biển Xanh', shortLabel: 'Đà Nẵng', thumbUrl: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=400&q=70', url: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=1200&q=80' },
  { label: 'Đà Lạt Ngàn Hoa', shortLabel: 'Đà Lạt', thumbUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=70', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80' },
  { label: 'Phú Quốc Hoàng Hôn', shortLabel: 'Phú Quốc', thumbUrl: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=400&q=70', url: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1200&q=80' },
  { label: 'Hà Giang Hùng Vĩ', shortLabel: 'Hà Giang', thumbUrl: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=400&q=70', url: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80' },
  { label: 'Ninh Bình Non Nước', shortLabel: 'Ninh Bình', thumbUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=400&q=70', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80' },
  { label: 'Sa Pa Ruộng Bậc Thang', shortLabel: 'Sa Pa', thumbUrl: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=400&q=70', url: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&q=80' }
];

const TRAVEL_STYLES = [
  { id: 'Nghỉ dưỡng & Khám phá', label: 'Nghỉ dưỡng & Khám phá', desc: 'Thư giãn, thưởng ngoạn cảnh quan nhẹ nhàng' },
  { id: 'Phượt bụi & Khám phá mạo hiểm', label: 'Phượt bụi & Mạo hiểm', desc: 'Chinh phục cung đường, trekking, cắm trại' },
  { id: 'Ẩm thực & Check-in sống ảo', label: 'Ẩm thực & Check-in', desc: 'Quán ăn đặc sản, địa điểm chụp hình ấn tượng' },
  { id: 'Văn hóa & Di sản lịch sử', label: 'Văn hóa & Lịch sử', desc: 'Đền chùa, bảo tàng, làng nghề truyền thống' },
  { id: 'Gia đình & Thư giãn', label: 'Gia đình & Thư giãn', desc: 'Lộ trình thoải mái, an toàn cho mọi lứa tuổi' },
  { id: 'Sinh thái & Thiên nhiên', label: 'Sinh thái & Thiên nhiên', desc: 'Rừng quốc gia, suối thác, đồi chè bình yên' }
];

const GROUP_TYPES = ['Cá nhân', 'Cặp đôi', 'Bạn bè', 'Gia đình'];

export const EditItineraryModal = ({ itinerary, isOpen, onClose, onSuccess, adminView = false }) => {
  const toast = useToast();
  const { updateItineraryInBackend } = useApp();

  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [budgetTotal, setBudgetTotal] = useState(5000000);
  const [budgetFormatted, setBudgetFormatted] = useState('5,000,000');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [groupType, setGroupType] = useState('Cá nhân');
  const [travelStyle, setTravelStyle] = useState('Nghỉ dưỡng & Khám phá');
  const [isPublic, setIsPublic] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const coverFileInputRef = useRef(null);

  useEffect(() => {
    if (itinerary && isOpen) {
      setTitle(itinerary.title || '');
      setDestination(itinerary.destination || '');
      setStartDate(itinerary.startDate || '');
      setEndDate(itinerary.endDate || '');
      const rawBudget = Number(itinerary.totalBudget || itinerary.budgetTotal || 5000000);
      setBudgetTotal(rawBudget);
      setBudgetFormatted(rawBudget.toLocaleString('en-US'));
      setCoverImageUrl(itinerary.coverImage || itinerary.coverImageUrl || PRESET_COVERS[0].url);
      setGroupType(itinerary.groupType || 'Cá nhân');
      setTravelStyle(itinerary.travelStyle || itinerary.style || 'Nghỉ dưỡng & Khám phá');
      setIsPublic(itinerary.isPublic !== false);
    }
  }, [itinerary, isOpen]);

  if (!isOpen || !itinerary) return null;

  const handleBudgetChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '');
    const num = Number(rawVal) || 0;
    setBudgetTotal(num);
    setBudgetFormatted(num > 0 ? num.toLocaleString('en-US') : '');
  };

  const handleCoverFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.showWarning('Vui lòng chọn tệp hình ảnh (JPG, PNG, WEBP...).');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.showWarning('Dung lượng ảnh bìa tối đa 15MB.');
      return;
    }
    setIsUploadingCover(true);
    try {
      const uploadedUrl = await uploadApi.uploadSingle(file);
      if (uploadedUrl) {
        setCoverImageUrl(uploadedUrl);
        toast.showSuccess('Đã tải ảnh bìa lên thành công!');
      } else {
        toast.showError('Không nhận được đường dẫn ảnh từ máy chủ.');
      }
    } catch (err) {
      toast.showError('Tải ảnh lên thất bại: ' + (err?.message || 'Vui lòng thử lại'));
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !destination.trim()) {
      toast.showWarning('Vui lòng nhập tên chuyến đi và điểm đến chính!');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        destination: destination.trim(),
        startDate: startDate || null,
        endDate: endDate || null,
        budgetTotal: Number(budgetTotal),
        coverImageUrl: coverImageUrl.trim(),
        groupType,
        travelStyle,
        isPublic
      };

      let updated = null;
      if (typeof itinerary.id === 'number' || !String(itinerary.id).startsWith('itin-')) {
        updated = await updateItineraryInBackend(itinerary.id, payload);
      } else {
        // Fallback for local mock item
        updated = {
          ...itinerary,
          ...payload,
          coverImage: payload.coverImageUrl,
          style: payload.travelStyle,
          totalBudget: payload.budgetTotal
        };
      }

      toast.showSuccess(`Đã cập nhật thông tin chuyến đi "${title.trim()}" thành công! 🎉`);
      if (onSuccess) {
        onSuccess(updated);
      }
      onClose();
    } catch (err) {
      toast.showError('Không thể cập nhật lịch trình: ' + (err.message || 'Thao tác thất bại'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/50 font-display">
      <div className="relative w-full max-w-2xl bg-white text-slate-900 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[92vh] border border-ink-200/90">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-slate-50/90 border-b border-ink-200/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-clay-50 text-clay-600 flex items-center justify-center border border-clay-200/80 shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                Chỉnh Sửa Thông Tin Chuyến Đi
              </h2>
              <p className="text-xs text-slate-500 font-medium line-clamp-1">
                Cập nhật tên, điểm đến, thời gian, ngân sách và phong cách du lịch
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-200/70 hover:bg-slate-300 text-slate-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-5 custom-dropdown-scroll">
          {/* Tên chuyến đi */}
          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider">
              Tên Lịch Trình / Chuyến Đi <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Khám Phá Đà Nẵng - Hội An 4N3Đ"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all"
            />
          </div>

          {/* Điểm đến chính */}
          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-sky-600" />
              <span>Điểm Đến Chính <span className="text-rose-500">*</span></span>
            </label>
            <input
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="VD: Đà Nẵng, Phú Quốc, Hà Giang..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all"
            />
          </div>

          {/* Ngày khởi hành & Ngày kết thúc */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span>Ngày Bắt Đầu</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-medium outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span>Ngày Kết Thúc</span>
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-medium outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all"
              />
            </div>
          </div>

          {/* Tổng ngân sách dự kiến */}
          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
              <span>Dự Toán Tổng Ngân Sách (VNĐ)</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={budgetFormatted}
                onChange={handleBudgetChange}
                placeholder="5,000,000"
                className="w-full pl-4 pr-12 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                VNĐ
              </span>
            </div>
          </div>

          {/* Nhóm đối tượng */}
          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span>Nhóm Đồng Hành</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {GROUP_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setGroupType(type)}
                  className={`py-2 px-3 rounded-xl text-sm font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    groupType === type
                      ? 'bg-sky-50 border-sky-400 text-sky-700 shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {groupType === type && <Check className="w-3.5 h-3.5 text-sky-600" />}
                  <span>{type}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Phong cách du lịch (Travel Style) */}
          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              {adminView ? <Compass className="w-3.5 h-3.5 text-amber-500" /> : <Sparkles className="w-3.5 h-3.5 text-amber-500" />}
              <span>Phong Cách Du Lịch</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TRAVEL_STYLES.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setTravelStyle(style.id)}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer flex items-start gap-2 ${
                    travelStyle === style.id
                      ? 'bg-amber-50/70 border-amber-400 text-amber-900 shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                    travelStyle === style.id ? 'bg-amber-500 border-amber-600 text-white' : 'border-slate-300 bg-white'
                  }`}>
                    {travelStyle === style.id && <Check className="w-2.5 h-2.5" />}
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold leading-tight">{style.label}</p>
                    <p className="text-xs text-slate-500 leading-snug mt-0.5">{style.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Chế độ Công khai / Riêng tư */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Chế Độ Hiển Thị
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsPublic(true)}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                  isPublic
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isPublic ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'
                }`}>
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold">Công Khai</p>
                  <p className="text-xs text-slate-500">Mọi thành viên trên Wayfare đều xem được</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsPublic(false)}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                  !isPublic
                    ? 'bg-amber-50 border-amber-400 text-amber-900 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  !isPublic ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-500'
                }`}>
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold">Riêng Tư</p>
                  <p className="text-xs text-slate-500">Chỉ riêng bạn & thành viên được mời xem được</p>
                </div>
              </button>
            </div>
          </div>

          {/* Ảnh bìa chuyến đi: tải từ máy hoặc chọn ảnh tiêu biểu */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
              <span>Ảnh Bìa Chuyến Đi</span>
            </label>

            <input
              ref={coverFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleCoverFileChange}
              className="hidden"
            />

            <div className="relative h-36 sm:h-40 w-full rounded-xl overflow-hidden border border-ink-200/90 bg-slate-100">
              <img
                src={coverImageUrl || PRESET_COVERS[0].url}
                alt="Ảnh bìa chuyến đi"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />
              <button
                type="button"
                disabled={isUploadingCover}
                onClick={() => coverFileInputRef.current?.click()}
                className="absolute bottom-3 right-3 px-3.5 py-2 rounded-xl bg-white/95 hover:bg-white text-slate-900 text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-60"
              >
                {isUploadingCover ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-clay-600" />
                    <span>Đang tải ảnh...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 text-clay-600" />
                    <span>Tải ảnh từ máy</span>
                  </>
                )}
              </button>
            </div>

            {/* Ảnh gợi ý chọn nhanh */}
            <div className="pt-0.5">
              <p className="text-xs font-semibold text-slate-500 mb-2">Hoặc chọn nhanh ảnh tiêu biểu:</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {PRESET_COVERS.map((preset, idx) => {
                  const isSelected = coverImageUrl === preset.url;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCoverImageUrl(preset.url)}
                      className={`relative rounded-xl overflow-hidden h-16 border-2 transition-all cursor-pointer group ${
                        isSelected ? 'border-clay-600 ring-2 ring-clay-200' : 'border-slate-200/80 opacity-85 hover:opacity-100'
                      }`}
                    >
                      <img src={preset.thumbUrl} alt={preset.label} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                      {isSelected && (
                        <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-clay-600 text-white flex items-center justify-center shadow-xs">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-1 px-2 text-white text-xs font-semibold truncate block text-left">
                        {preset.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </form>

        {/* Modal Footer Actions */}
        <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-ink-200/80 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting || isUploadingCover}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-bold hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Hủy Bỏ
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || isUploadingCover}
            className="px-5 py-2 rounded-xl bg-clay-600 hover:bg-clay-700 text-white text-sm font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>Đang lưu...</span>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Lưu Thay Đổi</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
