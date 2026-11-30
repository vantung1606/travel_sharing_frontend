import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Palette,
  Image as ImageIcon,
  Megaphone,
  Sliders,
  CheckCircle2,
  RotateCcw,
  Upload,
  Save,
  Smartphone,
  Monitor,
  History,
  Check,
  ShieldCheck,
  AlertTriangle,
  Globe,
  Phone,
  Mail,
  MapPin,
  X,
  Compass,
  Copy,
  Sparkles,
} from 'lucide-react';
import { adminThemeApi, uploadApi } from '../../../services/api';
import { useToast } from '../../../components/common/Toast';
import { useTheme, DEFAULT_THEME_TOKENS, applyCssTokens } from '../../../context/ThemeContext';

// ─── 1. BỘ CHỦ ĐỀ MÀU SẮC TUYỂN CHỌN ──────────────────────────────────────────
export const CURATED_COLOR_THEMES = [
  {
    id: 'classic-clay',
    name: 'Đất Nung Cổ Điển',
    subtitle: 'Chuẩn nhận diện Wayfare',
    badge: 'Mặc định',
    description: 'Gốm nung đất ấm kết hợp nền giấy ngà mộc mạc và mực nâu đen trang trọng.',
    swatches: ['#B0522F', '#93422A', '#F8F4EC', '#E5DED2', '#1E1A15'],
    colors: { ...DEFAULT_THEME_TOKENS.colors },
  },
  {
    id: 'dopely-brass',
    name: 'Đồng Cổ & Nâu Studio',
    subtitle: 'Dopely Palette 05 · Aged Brass',
    badge: 'Mới',
    description: 'Đồng cổ (#A8874A), Nâu studio (#5A3A28), Be lanh (#D8C8B5), Kem dịu (#F7EFE4) và Ô liu trầm (#5F6045).',
    swatches: ['#A8874A', '#5A3A28', '#D8C8B5', '#F7EFE4', '#5F6045'],
    colors: {
      primary: '#A8874A',
      primaryHover: '#8E703B',
      background: '#F7EFE4',
      surface: '#FFFFFF',
      text: '#5A3A28',
      muted: '#5F6045',
      border: '#D8C8B5',
      headerBg: '#F7EFE4',
      sidebarBg: '#5A3A28',
      sidebarText: '#F7EFE4',
      buttonBg: '#A8874A',
      buttonText: '#FFFFFF',
      success: '#5F6045',
      warning: '#A8874A',
      danger: '#B91C1C',
      info: '#5F6045',
    },
  },
  {
    id: 'ocean-cyan',
    name: 'Biển Xanh Ngọc Bích',
    subtitle: 'Cảm hứng Vịnh Lan Hạ & Phú Quốc',
    badge: 'Biển đảo',
    description: 'Tone xanh lam ngọc bích khoáng đạt, tự do và tươi mát.',
    swatches: ['#0284C7', '#0369A1', '#F0F9FF', '#E0F2FE', '#0F172A'],
    colors: {
      primary: '#0284C7',
      primaryHover: '#0369A1',
      background: '#F0F9FF',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#64748B',
      border: '#BAE6FD',
      headerBg: '#F0F9FF',
      sidebarBg: '#0F172A',
      sidebarText: '#F0F9FF',
      buttonBg: '#0284C7',
      buttonText: '#FFFFFF',
      success: '#059669',
      warning: '#D97706',
      danger: '#E11D48',
      info: '#0284C7',
    },
  },
  {
    id: 'forest-emerald',
    name: 'Đại Ngàn Tây Bắc',
    subtitle: 'Cảm hứng Mù Cang Chải & Pù Luông',
    badge: 'Núi rừng',
    description: 'Tone xanh rừng già nguyên sinh và thung lũng lúa xanh bạt ngàn.',
    swatches: ['#15803D', '#166534', '#F4FBF7', '#DCFCE7', '#14532D'],
    colors: {
      primary: '#15803D',
      primaryHover: '#166534',
      background: '#F4FBF7',
      surface: '#FFFFFF',
      text: '#14532D',
      muted: '#4B725A',
      border: '#BBF7D0',
      headerBg: '#F4FBF7',
      sidebarBg: '#14532D',
      sidebarText: '#F4FBF7',
      buttonBg: '#15803D',
      buttonText: '#FFFFFF',
      success: '#16A34A',
      warning: '#CA8A04',
      danger: '#DC2626',
      info: '#2563EB',
    },
  },
  {
    id: 'sunset-amber',
    name: 'Hoàng Hôn Cao Nguyên',
    subtitle: 'Cảm hứng Đà Lạt & Tà Xùa',
    badge: 'Nắng ấm',
    description: 'Tone nắng cam hổ phách hoàng hôn ấm cúng và giàu cảm xúc.',
    swatches: ['#C2410C', '#9A3412', '#FFFBEB', '#FEF3C7', '#451A03'],
    colors: {
      primary: '#C2410C',
      primaryHover: '#9A3412',
      background: '#FFFBEB',
      surface: '#FFFFFF',
      text: '#451A03',
      muted: '#78350F',
      border: '#FDE68A',
      headerBg: '#FFFBEB',
      sidebarBg: '#451A03',
      sidebarText: '#FFFBEB',
      buttonBg: '#C2410C',
      buttonText: '#FFFFFF',
      success: '#16A34A',
      warning: '#D97706',
      danger: '#DC2626',
      info: '#2563EB',
    },
  },
  {
    id: 'minimal-slate',
    name: 'Tối Giản Hiện Đại',
    subtitle: 'Phong cách Editorial · Sạch & Sắc nét',
    badge: 'Tối giản',
    description: 'Than chì thanh lịch kết hợp nền trắng xám dịu mắt và điểm nhấn chàm hiện đại.',
    swatches: ['#4F46E5', '#3730A3', '#F8FAFC', '#E2E8F0', '#0F172A'],
    colors: {
      primary: '#4F46E5',
      primaryHover: '#3730A3',
      background: '#F8FAFC',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#64748B',
      border: '#E2E8F0',
      headerBg: '#FFFFFF',
      sidebarBg: '#0F172A',
      sidebarText: '#F8FAFC',
      buttonBg: '#4F46E5',
      buttonText: '#FFFFFF',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
      info: '#3B82F6',
    },
  },
];

const SWATCH_ROLE_LABELS = ['Chủ đạo', 'Hover / Nhấn', 'Nền trang', 'Đường viền', 'Chữ / Sidebar'];

function darkenHexColor(hex, factor = 0.16) {
  const clean = normalizeHexColor(hex, '#000000').replace('#', '');
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - factor)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - factor)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - factor)));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

// ─── 2. TIỆN ÍCH MÀU SẮC & KIỂM TRA TƯƠNG PHẢN WCAG ───────────────────────────
function normalizeHexColor(val, fallback = '#000000') {
  if (!val || typeof val !== 'string') return fallback;
  const clean = val.trim().replace(/^#/, '');
  if (/^[0-9A-Fa-f]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
  if (/^[0-9A-Fa-f]{3}$/.test(clean)) {
    return `#${clean.split('').map((c) => c + c).join('').toUpperCase()}`;
  }
  return fallback;
}

function getRelativeLuminance(hex) {
  const clean = normalizeHexColor(hex, '#000000').replace('#', '');
  const rgb = [0, 2, 4].map((idx) => {
    const c = parseInt(clean.slice(idx, idx + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function getContrastRatio(fgHex, bgHex) {
  const l1 = getRelativeLuminance(fgHex);
  const l2 = getRelativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const COLOR_GROUPS = [
  {
    id: 'brand',
    shortLabel: 'Thương hiệu & Nút',
    title: 'Màu thương hiệu & Nút bấm',
    desc: 'Quyết định màu chủ đạo của nút hành động, liên kết, tab đang chọn và điểm nhấn.',
    items: [
      { key: 'primary', token: '--wf-primary', label: 'Màu chủ đạo (Primary)', usage: 'Link nổi bật, tab đang chọn, viền focus, icon chính', swatches: ['#B0522F', '#A8874A', '#0284C7', '#15803D', '#C2410C', '#4F46E5'] },
      { key: 'primaryHover', token: '--wf-primary-hover', label: 'Màu khi di chuột (Hover)', usage: 'Trạng thái hover của nút chính và liên kết tương tác', swatches: ['#93422A', '#8E703B', '#0369A1', '#166534', '#9A3412', '#3730A3'] },
      { key: 'buttonBg', token: '--wf-button-bg', label: 'Nền nút chính (CTA)', usage: 'Nút Gửi, Lưu, Đặt lịch, Đăng bài trên toàn hệ thống', swatches: ['#B0522F', '#A8874A', '#0284C7', '#15803D', '#5A3A28', '#4F46E5'] },
      { key: 'buttonText', token: '--wf-button-text', label: 'Chữ trên nút chính', usage: 'Chữ và icon nằm bên trong nút hành động chính', swatches: ['#FFFFFF', '#F7EFE4', '#F8FAFC', '#1E1A15'] },
    ],
  },
  {
    id: 'surface',
    shortLabel: 'Nền & Viền',
    title: 'Nền trang & Bề mặt thẻ',
    desc: 'Kiểm soát tông nền tổng thể, thẻ nội dung, thanh điều hướng trên và đường viền phân tách.',
    items: [
      { key: 'background', token: '--wf-bg', label: 'Nền trang tổng thể', usage: 'Màu nền chính của toàn bộ các trang người dùng', swatches: ['#F8F4EC', '#F7EFE4', '#F0F9FF', '#F4FBF7', '#FFFBEB', '#F8FAFC'] },
      { key: 'surface', token: '--wf-surface', label: 'Nền thẻ / Khung nổi', usage: 'Thẻ bài viết, thẻ địa điểm, modal và dropdown', swatches: ['#FFFFFF', '#FFFDF8', '#FAF7F2', '#F8FAFC'] },
      { key: 'headerBg', token: '--wf-header-bg', label: 'Nền thanh điều hướng', usage: 'Thanh Navbar trên cùng ở chế độ Desktop & Mobile', swatches: ['#FFFFFF', '#F8F4EC', '#F7EFE4', '#F0F9FF'] },
      { key: 'border', token: '--wf-border', label: 'Màu đường viền', usage: 'Viền thẻ, đường kẻ phân cách, ô nhập liệu', swatches: ['#E5DED2', '#D8C8B5', '#BAE6FD', '#E2E8F0'] },
    ],
  },
  {
    id: 'text',
    shortLabel: 'Chữ & Sidebar',
    title: 'Văn bản & Thanh bên Admin',
    desc: 'Độ rõ nét của nội dung chữ viết và bảng điều hướng khu vực Quản trị.',
    items: [
      { key: 'text', token: '--wf-text', label: 'Màu chữ chính', usage: 'Tiêu đề bài viết, nội dung mô tả, nhãn quan trọng', swatches: ['#1E1A15', '#5A3A28', '#0F172A', '#14532D', '#451A03'] },
      { key: 'muted', token: '--wf-muted', label: 'Màu chữ phụ', usage: 'Ngày đăng, chú thích, placeholder và thông tin phụ', swatches: ['#6B6258', '#5F6045', '#64748B', '#4B725A', '#78350F'] },
      { key: 'sidebarBg', token: '--wf-sidebar-bg', label: 'Nền Sidebar Admin', usage: 'Cột menu điều hướng bên trái của trang Quản trị', swatches: ['#1E1A15', '#5A3A28', '#0F172A', '#14532D', '#451A03'] },
      { key: 'sidebarText', token: '--wf-sidebar-text', label: 'Chữ Sidebar Admin', usage: 'Chữ và icon menu trong thanh bên Quản trị', swatches: ['#F8F4EC', '#F7EFE4', '#F8FAFC', '#FFFFFF'] },
    ],
  },
  {
    id: 'status',
    shortLabel: 'Trạng thái',
    title: 'Màu trạng thái hệ thống',
    desc: 'Dùng cho thông báo toast, huy hiệu kiểm duyệt, cảnh báo và nhãn thông tin.',
    items: [
      { key: 'success', token: '--wf-success', label: 'Thành công', usage: 'Đã duyệt, lưu thành công, trạng thái hoạt động', swatches: ['#16A34A', '#5F6045', '#059669', '#10B981'] },
      { key: 'warning', token: '--wf-warning', label: 'Cảnh báo / Chờ duyệt', usage: 'Đang chờ duyệt, lưu ý tương phản hoặc nhắc nhở', swatches: ['#D97706', '#A8874A', '#CA8A04', '#F59E0B'] },
      { key: 'danger', token: '--wf-danger', label: 'Nguy hiểm / Báo lỗi', usage: 'Từ chối, xóa dữ liệu, lỗi xác thực hoặc vi phạm', swatches: ['#DC2626', '#B91C1C', '#E11D48', '#EF4444'] },
      { key: 'info', token: '--wf-info', label: 'Thông tin', usage: 'Thông báo hệ thống, gợi ý AI và hướng dẫn', swatches: ['#2563EB', '#5F6045', '#0284C7', '#3B82F6'] },
    ],
  },
];

export function AdminAppearancePage() {
  const toast = useToast();
  const { refreshTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [activeTab, setActiveTab] = useState('colors');
  const [activeColorGroup, setActiveColorGroup] = useState('all');
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [publishedVersion, setPublishedVersion] = useState(1);
  const [versionsList, setVersionsList] = useState([]);
  const [uploadingField, setUploadingField] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState(() => ({
    colors: { ...DEFAULT_THEME_TOKENS.colors },
    branding: JSON.parse(JSON.stringify(DEFAULT_THEME_TOKENS.branding)),
    components: { ...DEFAULT_THEME_TOKENS.components },
  }));

  const loadThemeData = useCallback(async () => {
    try {
      setLoading(true);
      const [themeRes, verRes] = await Promise.all([
        adminThemeApi.getTheme(),
        adminThemeApi.getVersions(),
      ]);
      if (themeRes?.publishedVersion) {
        setPublishedVersion(themeRes.publishedVersion);
      }
      const source = themeRes?.draft || themeRes?.published;
      if (source) {
        setFormData({
          colors: { ...DEFAULT_THEME_TOKENS.colors, ...(source.colors || {}) },
          branding: {
            ...DEFAULT_THEME_TOKENS.branding,
            ...(source.branding || {}),
            contact: {
              ...DEFAULT_THEME_TOKENS.branding.contact,
              ...(source.branding?.contact || {}),
            },
            announcement: {
              ...DEFAULT_THEME_TOKENS.branding.announcement,
              ...(source.branding?.announcement || {}),
            },
          },
          components: { ...DEFAULT_THEME_TOKENS.components, ...(source.components || {}) },
        });
      }
      setVersionsList(Array.isArray(verRes) ? verRes : []);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải cấu hình giao diện');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadThemeData();
  }, [loadThemeData]);

  // Live preview CSS tokens
  useEffect(() => {
    applyCssTokens(formData);
  }, [formData]);

  useEffect(() => {
    return () => {
      refreshTheme?.();
    };
  }, [refreshTheme]);

  const handleColorChange = (key, value) => {
    setFormData((prev) => ({
      ...prev,
      colors: {
        ...prev.colors,
        [key]: value,
      },
    }));
  };

  const applyPreset = (preset) => {
    setFormData((prev) => ({
      ...prev,
      colors: { ...prev.colors, ...preset.colors },
    }));
    toast.info(`Đã áp dụng xem trước bảng màu "${preset.name}". Bấm "Xuất bản" để lưu chính thức.`);
  };

  const handleBrandingChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      branding: { ...prev.branding, [field]: value },
    }));
  };

  const handleNestedBrandingChange = (group, field, value) => {
    setFormData((prev) => ({
      ...prev,
      branding: {
        ...prev.branding,
        [group]: { ...(prev.branding?.[group] || {}), [field]: value },
      },
    }));
  };

  const triggerUpload = (field) => {
    setUploadingField(field);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uploadingField) return;
    try {
      toast.info('Đang tải ảnh lên Cloudinary...');
      const url = await uploadApi.uploadSingle(file);
      if (url) {
        handleBrandingChange(uploadingField, url);
        toast.success('Đã cập nhật đường dẫn ảnh mới.');
      }
    } catch (err) {
      toast.error(err?.message || 'Tải ảnh thất bại');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveDraft = async () => {
    try {
      setSavingDraft(true);
      await adminThemeApi.saveDraft(formData, 'Lưu bản nháp giao diện');
      toast.success('Đã lưu bản nháp giao diện!');
    } catch (err) {
      toast.error(err?.message || 'Không thể lưu bản nháp');
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublish = async () => {
    try {
      setPublishing(true);
      await adminThemeApi.saveDraft(formData, 'Xuất bản giao diện');
      const res = await adminThemeApi.publishTheme();
      applyCssTokens(formData);
      try {
        localStorage.setItem('wayfare_theme', JSON.stringify(formData));
      } catch {
        // ignore storage error
      }
      await refreshTheme?.();
      toast.success(`Đã xuất bản giao diện v${res?.versionNo || ''} ra toàn hệ thống!`);
      await loadThemeData();
    } catch (err) {
      toast.error(err?.message || 'Không thể xuất bản giao diện');
    } finally {
      setPublishing(false);
    }
  };

  const executeReset = async () => {
    setConfirmAction(null);
    try {
      setResetting(true);
      await adminThemeApi.resetTheme();
      await refreshTheme?.();
      toast.success('Đã khôi phục giao diện mặc định Wayfare.');
      await loadThemeData();
    } catch (err) {
      toast.error(err?.message || 'Không thể khôi phục mặc định');
    } finally {
      setResetting(false);
    }
  };

  const executeRollback = async (versionId, versionNo) => {
    setConfirmAction(null);
    try {
      await adminThemeApi.rollbackVersion(versionId);
      await refreshTheme?.();
      toast.success(`Đã khôi phục giao diện về phiên bản v${versionNo}.`);
      await loadThemeData();
    } catch (err) {
      toast.error(err?.message || 'Không thể rollback phiên bản');
    }
  };

  const textContrast = useMemo(
    () => getContrastRatio(formData.colors.text, formData.colors.background).toFixed(2),
    [formData.colors.text, formData.colors.background]
  );

  const surfaceContrast = useMemo(
    () => getContrastRatio(formData.colors.text, formData.colors.surface).toFixed(2),
    [formData.colors.text, formData.colors.surface]
  );

  const buttonContrast = useMemo(
    () => getContrastRatio(formData.colors.buttonText, formData.colors.buttonBg).toFixed(2),
    [formData.colors.buttonText, formData.colors.buttonBg]
  );

  const sidebarContrast = useMemo(
    () => getContrastRatio(formData.colors.sidebarText, formData.colors.sidebarBg).toFixed(2),
    [formData.colors.sidebarText, formData.colors.sidebarBg]
  );

  const activePresetId = useMemo(() => {
    const curPrimary = normalizeHexColor(formData.colors.primary, '').toLowerCase();
    const curBg = normalizeHexColor(formData.colors.background, '').toLowerCase();
    const curText = normalizeHexColor(formData.colors.text, '').toLowerCase();
    const curBorder = normalizeHexColor(formData.colors.border, '').toLowerCase();
    return CURATED_COLOR_THEMES.find(
      (p) =>
        p.colors.primary.toLowerCase() === curPrimary &&
        p.colors.background.toLowerCase() === curBg &&
        p.colors.text.toLowerCase() === curText &&
        p.colors.border.toLowerCase() === curBorder
    )?.id;
  }, [formData.colors.primary, formData.colors.background, formData.colors.text, formData.colors.border]);

  const activePresetObj = useMemo(
    () => CURATED_COLOR_THEMES.find((p) => p.id === activePresetId) || null,
    [activePresetId]
  );

  const syncHoverFromPrimary = () => {
    const hoverHex = darkenHexColor(formData.colors.primary, 0.16);
    handleColorChange('primaryHover', hoverHex);
    toast.info(`Đã đồng bộ màu Hover thành ${hoverHex}`);
  };

  const syncButtonFromPrimary = () => {
    const primaryHex = normalizeHexColor(formData.colors.primary, '#B0522F');
    handleColorChange('buttonBg', primaryHex);
    toast.info(`Đã đồng bộ Nền nút chính thành ${primaryHex}`);
  };

  const handleCopyHex = (hex) => {
    navigator.clipboard?.writeText(hex);
    toast.info(`Đã sao chép mã màu ${hex}`);
  };

  const visibleColorGroups = useMemo(
    () => (activeColorGroup === 'all' ? COLOR_GROUPS : COLOR_GROUPS.filter((g) => g.id === activeColorGroup)),
    [activeColorGroup]
  );

  const c = formData.colors;
  const b = formData.branding;

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
        className="hidden"
      />

      {/* ─── HEADER ────────────────────────────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-clay-50 border border-clay-200 text-clay-700 flex items-center justify-center shrink-0">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-semibold text-slate-900">
                Giao diện &amp; Bộ nhận diện thương hiệu
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                Đang chạy v{publishedVersion}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Chọn bảng màu có sẵn hoặc tinh chỉnh chi tiết từng màu sắc, logo, thông báo đầu trang và bo góc.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setConfirmAction({ type: 'reset' })}
            disabled={resetting || loading}
            className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Mặc định</span>
          </button>
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={savingDraft || loading}
            className="h-9 px-3.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingDraft ? 'Đang lưu...' : 'Lưu nháp'}</span>
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={publishing || loading}
            className="h-9 px-4 rounded-xl bg-clay-600 hover:bg-clay-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{publishing ? 'Đang xuất bản...' : 'Xuất bản toàn hệ thống'}</span>
          </button>
        </div>
      </div>

      {/* ─── TABS NAVIGATION ────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200">
        {[
          { id: 'colors', label: 'Bảng màu & Chủ đề', icon: Palette },
          { id: 'branding', label: 'Thương hiệu & Logo', icon: ImageIcon },
          { id: 'announcement', label: 'Thông báo & Liên hệ', icon: Megaphone },
          { id: 'components', label: 'Bo góc & Phiên bản', icon: Sliders },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-t-xl text-xs sm:text-sm font-medium flex items-center gap-1.5 whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-clay-600 text-clay-700 font-semibold bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ─── MAIN WORKSPACE: 2 COLUMNS ──────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): CONTROLS */}
        <div className="lg:col-span-7 space-y-5">
          {activeTab === 'colors' && (
            <>
              {/* 1. THƯ VIỆN CHỦ ĐỀ MÀU SẮC */}
              <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-800">1. Chủ đề &amp; Bảng màu thiết kế sẵn</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Chọn 1 bộ chủ đề hoàn chỉnh để áp dụng đồng bộ 16 mã màu, sau đó tinh chỉnh chi tiết ở mục 3 nếu cần.
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${
                      activePresetObj
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {activePresetObj ? `Đang dùng: ${activePresetObj.name}` : 'Đang tùy chỉnh thủ công'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {CURATED_COLOR_THEMES.map((preset) => {
                    const isSelected = activePresetId === preset.id;
                    const pc = preset.colors;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-3 ${
                          isSelected
                            ? 'border-clay-600 bg-clay-50/40 ring-2 ring-clay-600/20 shadow-xs'
                            : 'border-slate-200 hover:border-slate-300 bg-white hover:shadow-2xs'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-semibold text-slate-800 truncate">{preset.name}</p>
                              {isSelected && (
                                <CheckCircle2 className="w-4 h-4 text-clay-600 shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">{preset.subtitle}</p>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold shrink-0">
                            {preset.badge}
                          </span>
                        </div>

                        {/* Mini UI Preview Card */}
                        <div
                          style={{ backgroundColor: pc.background, borderColor: pc.border }}
                          className="rounded-lg border overflow-hidden grid grid-cols-12 h-20"
                        >
                          <div
                            style={{ backgroundColor: pc.sidebarBg, color: pc.sidebarText }}
                            className="col-span-3 p-1.5 flex flex-col justify-between text-[9px] font-medium"
                          >
                            <span className="truncate opacity-90">Admin</span>
                            <div className="space-y-1">
                              <div className="h-1.5 w-full rounded-xs opacity-80" style={{ backgroundColor: pc.primary }} />
                              <div className="h-1 w-3/4 rounded-xs opacity-40" style={{ backgroundColor: pc.sidebarText }} />
                            </div>
                          </div>
                          <div className="col-span-9 flex flex-col justify-between p-2">
                            <div
                              style={{ backgroundColor: pc.surface, borderColor: pc.border }}
                              className="rounded-md border p-1.5 flex items-center justify-between gap-1.5"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <p style={{ color: pc.text }} className="text-[10px] font-bold truncate leading-tight">
                                  Tiêu đề mẫu
                                </p>
                                <p style={{ color: pc.muted }} className="text-[9px] truncate leading-tight">
                                  Mô tả phụ trên nền thẻ
                                </p>
                              </div>
                              <span
                                style={{ backgroundColor: pc.buttonBg, color: pc.buttonText }}
                                className="px-2 py-0.5 rounded text-[9px] font-semibold shrink-0"
                              >
                                Nút CTA
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[9px]">
                              <span style={{ color: pc.primary }} className="font-semibold">
                                • Liên kết nhấn
                              </span>
                              <span style={{ color: pc.success }} className="font-medium">
                                Đạt chuẩn
                              </span>
                            </div>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">{preset.description}</p>

                        {/* Named Swatch Chips */}
                        <div className="grid grid-cols-5 gap-1 pt-0.5">
                          {preset.swatches.map((hex, idx) => (
                            <div key={`${preset.id}-${hex}-${idx}`} className="flex flex-col items-center gap-1" title={`${SWATCH_ROLE_LABELS[idx]}: ${hex}`}>
                              <span
                                style={{ backgroundColor: hex }}
                                className="w-full h-4 rounded border border-black/10"
                              />
                              <span className="text-[9px] font-mono text-slate-500 truncate w-full text-center">
                                {hex}
                              </span>
                            </div>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 2. KIỂM TRA TƯƠNG PHẢN & ĐỒNG BỘ NHANH */}
              <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <h3 className="text-sm font-semibold text-slate-800">2. Kiểm tra độ tương phản đọc chữ (WCAG)</h3>
                      <p className="text-[11px] text-slate-500">Đảm bảo chữ luôn rõ ràng trên nền (tối thiểu ≥ 4.5:1 cho chuẩn AA)</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={syncHoverFromPrimary}
                      className="h-7 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-clay-600" />
                      Tự tính màu Hover
                    </button>
                    <button
                      type="button"
                      onClick={syncButtonFromPrimary}
                      className="h-7 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-clay-600" />
                      Nút = Màu chủ đạo
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { label: 'Chữ / Nền trang', ratio: textContrast, fg: c.text, bg: c.background },
                    { label: 'Chữ / Nền thẻ', ratio: surfaceContrast, fg: c.text, bg: c.surface },
                    { label: 'Chữ nút / Nút', ratio: buttonContrast, fg: c.buttonText, bg: c.buttonBg },
                    { label: 'Chữ / Sidebar', ratio: sidebarContrast, fg: c.sidebarText, bg: c.sidebarBg },
                  ].map((item) => {
                    const num = Number(item.ratio);
                    const pass = num >= 4.5;
                    const aaa = num >= 7.0;
                    return (
                      <div
                        key={item.label}
                        className={`p-2.5 rounded-xl border space-y-1.5 ${
                          pass ? 'bg-emerald-50/50 border-emerald-200' : 'bg-amber-50/70 border-amber-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-slate-700 truncate">{item.label}</span>
                          <span
                            style={{ backgroundColor: item.bg, color: item.fg }}
                            className="px-1.5 py-0.5 rounded text-[10px] font-bold border border-black/10 shrink-0"
                          >
                            Aa
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-semibold text-slate-800">{item.ratio}:1</span>
                          <span className={`font-semibold ${pass ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {aaa ? 'AAA' : pass ? 'Đạt AA' : 'Thấp'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 3. TINH CHỈNH CHI TIẾT 16 TOKEN MÀU */}
              <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                <div className="space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">3. Tinh chỉnh chi tiết từng thành phần</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Lọc theo từng nhóm để tập trung chỉnh màu hoặc xem toàn bộ 16 biến màu hệ thống.
                    </p>
                  </div>

                  {/* Group Filter Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
                    <button
                      type="button"
                      onClick={() => setActiveColorGroup('all')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        activeColorGroup === 'all'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Tất cả (16)
                    </button>
                    {COLOR_GROUPS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setActiveColorGroup(g.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          activeColorGroup === g.id
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {g.shortLabel} ({g.items.length})
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-5">
                  {visibleColorGroups.map((group) => (
                    <div key={group.id} className="space-y-3 pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">{group.title}</h4>
                          <p className="text-[11px] text-slate-500">{group.desc}</p>
                        </div>
                        {/* Mini inline group sample */}
                        {group.id === 'brand' && (
                          <button
                            type="button"
                            style={{ backgroundColor: c.buttonBg, color: c.buttonText }}
                            className="px-3 py-1 rounded-lg text-[11px] font-semibold shadow-2xs"
                          >
                            Nút mẫu thực tế
                          </button>
                        )}
                        {group.id === 'status' && (
                          <div className="flex items-center gap-1 text-[10px] font-semibold">
                            <span style={{ color: c.success, borderColor: c.success }} className="px-2 py-0.5 rounded-full border bg-white">Thành công</span>
                            <span style={{ color: c.warning, borderColor: c.warning }} className="px-2 py-0.5 rounded-full border bg-white">Chờ duyệt</span>
                            <span style={{ color: c.danger, borderColor: c.danger }} className="px-2 py-0.5 rounded-full border bg-white">Lỗi</span>
                            <span style={{ color: c.info, borderColor: c.info }} className="px-2 py-0.5 rounded-full border bg-white">Tin</span>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {group.items.map((item) => {
                          const val = normalizeHexColor(c[item.key], '#000000');
                          const extraSwatch = activePresetObj?.colors?.[item.key];
                          const mergedSwatches = extraSwatch && !item.swatches.some((s) => s.toLowerCase() === extraSwatch.toLowerCase())
                            ? [extraSwatch, ...item.swatches]
                            : item.swatches;

                          return (
                            <div
                              key={item.key}
                              className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/90 hover:border-slate-300 transition-colors space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-semibold text-slate-800 truncate">{item.label}</span>
                                    <code className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600 font-mono shrink-0">
                                      {item.token}
                                    </code>
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{item.usage}</p>
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="color"
                                    value={val}
                                    onChange={(e) => handleColorChange(item.key, e.target.value)}
                                    className="w-8 h-8 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white shrink-0"
                                    title={`Chọn màu cho ${item.label}`}
                                  />
                                  <input
                                    type="text"
                                    value={c[item.key] || ''}
                                    onChange={(e) => handleColorChange(item.key, e.target.value)}
                                    onBlur={(e) => handleColorChange(item.key, normalizeHexColor(e.target.value, val))}
                                    className="w-22 h-8 px-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-center uppercase focus:border-clay-500 outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleCopyHex(val)}
                                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                                    title="Sao chép mã Hex"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div className="flex items-center gap-1 flex-wrap justify-end">
                                  {mergedSwatches.map((sw) => (
                                    <button
                                      key={sw}
                                      type="button"
                                      onClick={() => handleColorChange(item.key, sw)}
                                      style={{ backgroundColor: sw }}
                                      className={`w-4 h-4 rounded-full border cursor-pointer transition-transform hover:scale-110 ${
                                        val.toLowerCase() === sw.toLowerCase() ? 'ring-2 ring-clay-600 border-white' : 'border-slate-300'
                                      }`}
                                      title={`Áp dụng ${sw}`}
                                    />
                                  ))}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {activeTab === 'branding' && (
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-800">Thông tin thương hiệu &amp; SEO</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Tên website</label>
                  <input
                    type="text"
                    value={b.siteTitle || ''}
                    onChange={(e) => handleBrandingChange('siteTitle', e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-clay-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Khẩu hiệu (Tagline)</label>
                  <input
                    type="text"
                    value={b.tagline || ''}
                    onChange={(e) => handleBrandingChange('tagline', e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-clay-500"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Mô tả SEO (Meta Description)</label>
                <textarea
                  rows={2}
                  value={b.metaDescription || ''}
                  onChange={(e) => handleBrandingChange('metaDescription', e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-clay-500 resize-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Bản quyền chân trang (Footer)</label>
                <input
                  type="text"
                  value={b.footerText || ''}
                  onChange={(e) => handleBrandingChange('footerText', e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-clay-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-3">
                <h3 className="text-sm font-semibold text-slate-800">Logo &amp; Favicon</h3>
                {[
                  { key: 'logoUrl', label: 'Logo chính (nền sáng)' },
                  { key: 'logoWhiteUrl', label: 'Logo trắng (nền tối)' },
                  { key: 'faviconUrl', label: 'Favicon trình duyệt' },
                ].map((asset) => (
                  <div key={asset.key} className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="w-12 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                      <img src={b[asset.key] || '/wayfare-logo.png'} alt={asset.label} className="max-h-full max-w-full object-contain" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-700 mb-1">{asset.label}</p>
                      <input
                        type="text"
                        value={b[asset.key] || ''}
                        onChange={(e) => handleBrandingChange(asset.key, e.target.value)}
                        className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-xs outline-none focus:border-clay-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerUpload(asset.key)}
                      className="h-8 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Tải ảnh</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'announcement' && (
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-800">Thanh thông báo đầu trang</h2>
                    <p className="text-xs text-slate-500">Hiển thị banner sự kiện hoặc bảo trì ngay phía trên Navbar</p>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(b.announcement?.enabled)}
                      onChange={(e) => handleNestedBrandingChange('announcement', 'enabled', e.target.checked)}
                      className="w-4 h-4 rounded accent-clay-600 cursor-pointer"
                    />
                    <span>Hiển thị</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">Nhãn ngắn (Badge)</label>
                    <input
                      type="text"
                      value={b.announcement?.badge || ''}
                      onChange={(e) => handleNestedBrandingChange('announcement', 'badge', e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-clay-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">Đường dẫn liên kết</label>
                    <input
                      type="text"
                      value={b.announcement?.linkUrl || ''}
                      onChange={(e) => handleNestedBrandingChange('announcement', 'linkUrl', e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-clay-500"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Nội dung thông báo</label>
                  <input
                    type="text"
                    value={b.announcement?.text || ''}
                    onChange={(e) => handleNestedBrandingChange('announcement', 'text', e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-clay-500"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-sm font-semibold text-slate-800">Thông tin liên hệ &amp; Mạng xã hội</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> Hotline</label>
                    <input
                      type="text"
                      value={b.contact?.hotline || ''}
                      onChange={(e) => handleNestedBrandingChange('contact', 'hotline', e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-clay-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> Email hỗ trợ</label>
                    <input
                      type="text"
                      value={b.contact?.email || ''}
                      onChange={(e) => handleNestedBrandingChange('contact', 'email', e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-clay-500"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-medium text-slate-700 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> Địa chỉ</label>
                    <input
                      type="text"
                      value={b.contact?.address || ''}
                      onChange={(e) => handleNestedBrandingChange('contact', 'address', e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-clay-500"
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'components' && (
            <>
              <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-semibold text-slate-800">Độ bo góc thành phần</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700">Bo góc Thẻ (Card Radius)</label>
                    <select
                      value={formData.components.radiusCard}
                      onChange={(e) => setFormData((prev) => ({ ...prev, components: { ...prev.components, radiusCard: e.target.value } }))}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm bg-white outline-none"
                    >
                      <option value="4px">Sắc nét (4px)</option>
                      <option value="6px">Cổ điển (6px)</option>
                      <option value="12px">Hiện đại (12px)</option>
                      <option value="16px">Mềm mại (16px)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700">Bo góc Nút &amp; Ô nhập (Control Radius)</label>
                    <select
                      value={formData.components.radiusControl}
                      onChange={(e) => setFormData((prev) => ({ ...prev, components: { ...prev.components, radiusControl: e.target.value } }))}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm bg-white outline-none"
                    >
                      <option value="4px">Vuông nhẹ (4px)</option>
                      <option value="5px">Chuẩn Wayfare (5px)</option>
                      <option value="8px">Hiện đại (8px)</option>
                      <option value="12px">Bo tròn mềm (12px)</option>
                    </select>
                  </div>
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-slate-600" />
                  <h2 className="text-sm font-semibold text-slate-800">Lịch sử phiên bản đã lưu</h2>
                </div>
                {versionsList.length === 0 ? (
                  <p className="text-xs text-slate-500">Chưa có lịch sử phiên bản nào.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {versionsList.slice(0, 8).map((v) => (
                      <div key={v.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs bg-white">
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-800">v{v.versionNo}</span>
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">{v.status}</span>
                          <p className="text-slate-500 truncate mt-0.5">{v.note || 'Cập nhật giao diện'}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'rollback', versionId: v.id, versionNo: v.versionNo })}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium cursor-pointer shrink-0"
                        >
                          Khôi phục
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* RIGHT COLUMN (5 cols): STICKY LIVE PREVIEW */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Xem trước trực tiếp</span>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`px-2 py-1 rounded-md text-xs flex items-center gap-1 cursor-pointer ${
                    previewDevice === 'desktop' ? 'bg-white text-slate-800 font-semibold shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Web</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`px-2 py-1 rounded-md text-xs flex items-center gap-1 cursor-pointer ${
                    previewDevice === 'mobile' ? 'bg-white text-slate-800 font-semibold shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile</span>
                </button>
              </div>
            </div>

            <div className="p-4 bg-slate-100 flex justify-center">
              <div
                style={{ backgroundColor: c.background, color: c.text, borderColor: c.border }}
                className={`border rounded-xl overflow-hidden shadow-md transition-all duration-300 ${
                  previewDevice === 'mobile' ? 'w-[300px]' : 'w-full'
                }`}
              >
                {/* Announcement Preview */}
                {b.announcement?.enabled && (
                  <div
                    style={{ backgroundColor: b.announcement?.bgColor || c.primary, color: b.announcement?.textColor || '#FFF' }}
                    className="px-3 py-1.5 text-[11px] flex items-center justify-center gap-1.5 text-center"
                  >
                    <span className="px-1.5 py-0.2 rounded bg-white/20 font-semibold">{b.announcement?.badge || 'MỚI'}</span>
                    <span className="truncate">{b.announcement?.text}</span>
                  </div>
                )}

                {/* Header Preview */}
                <div
                  style={{ backgroundColor: c.headerBg, borderColor: c.border }}
                  className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img src={b.logoUrl || '/wayfare-logo.png'} alt="Logo" className="h-6 w-auto object-contain" />
                    <span className="text-xs font-semibold truncate">{b.siteTitle || 'Wayfare'}</span>
                  </div>
                  <span
                    style={{ backgroundColor: c.buttonBg, color: c.buttonText, borderRadius: formData.components.radiusControl }}
                    className="px-2.5 py-1 text-[11px] font-semibold shrink-0"
                  >
                    Đăng địa điểm
                  </span>
                </div>

                {/* Mock Body */}
                <div className="p-3.5 space-y-3">
                  <div
                    style={{ backgroundColor: c.surface, borderColor: c.border, borderRadius: formData.components.radiusCard }}
                    className="border p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold flex items-center gap-1" style={{ color: c.primary }}>
                        <Compass className="w-3.5 h-3.5" />
                        Đà Nẵng · Miền Trung
                      </span>
                      <span
                        style={{ backgroundColor: c.success, color: '#FFFFFF' }}
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                      >
                        Đã duyệt
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold">Bán đảo Sơn Trà &amp; Chùa Linh Ứng</h4>
                    <p className="text-xs leading-relaxed" style={{ color: c.muted }}>
                      {b.tagline || 'Hành trình khám phá du lịch Việt Nam theo cách riêng.'}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <span
                        style={{ backgroundColor: c.buttonBg, color: c.buttonText, borderRadius: formData.components.radiusControl }}
                        className="px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        Mở lịch trình
                      </span>
                      <span
                        style={{ borderColor: c.border, color: c.text, borderRadius: formData.components.radiusControl }}
                        className="px-3 py-1.5 text-xs font-medium border"
                      >
                        Xem bản đồ
                      </span>
                    </div>
                  </div>

                  {/* Mini Footer */}
                  <div className="pt-2 border-t flex items-center justify-between text-[10px]" style={{ borderColor: c.border, color: c.muted }}>
                    <span className="truncate">{b.footerText}</span>
                    <span className="flex items-center gap-1 shrink-0"><Globe className="w-3 h-3" /> VN</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]" onClick={() => setConfirmAction(null)}>
          <div className="wf-modal-panel bg-white rounded-2xl max-w-sm w-full border border-slate-200 shadow-xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-semibold text-slate-800">
                  {confirmAction.type === 'reset' ? 'Khôi phục mặc định?' : `Khôi phục phiên bản v${confirmAction.versionNo}?`}
                </h3>
              </div>
              <button type="button" onClick={() => setConfirmAction(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {confirmAction.type === 'reset'
                ? 'Toàn bộ màu sắc và nhận diện thương hiệu sẽ quay về cấu hình chuẩn mặc định của Wayfare.'
                : `Giao diện toàn hệ thống sẽ được đưa về cấu hình của phiên bản v${confirmAction.versionNo}.`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="h-8 px-3.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() =>
                  confirmAction.type === 'reset'
                    ? executeReset()
                    : executeRollback(confirmAction.versionId, confirmAction.versionNo)
                }
                className="h-8 px-3.5 rounded-lg bg-clay-600 hover:bg-clay-700 text-white text-xs font-semibold cursor-pointer"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminAppearancePage;
