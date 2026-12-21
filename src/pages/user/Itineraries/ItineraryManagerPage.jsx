import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';

import { useApp } from '../../../context/AppContext';
import { useToast } from '../../../components/common/Toast';
import { useConfirm } from '../../../components/common/ConfirmModal';
import { SelectMenu } from '../../../components/common/SelectMenu';
import { itineraryApi, uploadApi, placeApi } from '../../../services/api';

const SORT_OPTIONS = [
  { value: 'nearest', label: 'Khởi hành gần nhất' },
  { value: 'newest', label: 'Mới tạo gần đây' },
  { value: 'budget_low', label: 'Ngân sách thấp nhất' },
  { value: 'duration', label: 'Nhiều ngày nhất' },
];

const FILTER_TAG_OPTIONS = [
  { value: 'all', label: 'Tất cả lịch trình' },
  { value: 'ai', label: 'Tour AI gợi ý' },
  { value: 'group', label: 'Nhóm bạn bè' },
  { value: 'family', label: 'Gia đình' },
];
import { ItineraryDetailModal } from '../../../components/itinerary/ItineraryDetailModal';
import { AnimatedRobotIcon } from '../../../components/common/AnimatedRobotIcon';
import { ItineraryExportModal } from '../../../components/itinerary/ItineraryExportModal';
import { ItineraryShareModal } from '../../../components/itinerary/ItineraryShareModal';
import { EditItineraryModal } from '../../../components/itinerary/EditItineraryModal';
import { AddToTripModal } from '../Explore/components/AddToTripModal';
import { CrossPageHub, usePageSeo } from '../../../components/common/CrossPageHub';
import { computeItineraryStatus } from '../../../utils/itineraryUtils';
import { pickFallbackImage } from '../../../utils/placeImages';
import { formatVietnamDateOnly, parseDateSafe } from '../../../utils/dateUtils';
import { MapPin, Calendar, Clock, DollarSign, Users, Search, SlidersHorizontal, ChevronRight, Share2, Plus, Compass, X, ArrowRight, Layers, Trash2, Check, Filter, Navigation, Download, Upload, Camera, Globe, Lock, Edit3, Sparkles, Star } from 'lucide-react';

function isGenericCover(url) {
  if (!url) return true;
  const u = String(url).toLowerCase();
  return u.includes('images.unsplash.com') || u.includes('photo-1559592413');
}

function resolveItineraryCover(itin) {
  const raw = (itin?.coverImage || itin?.coverImageUrl || '').trim();
  if (raw && !isGenericCover(raw)) return raw;
  const seed = String(itin?.id || itin?.destination || itin?.title || '0');
  let n = 0;
  for (let i = 0; i < seed.length; i += 1) n = (n * 31 + seed.charCodeAt(i)) >>> 0;
  return pickFallbackImage(n) || '/images/hero/nui-may.jpg';
}

function tripDateRange(itin) {
  const start = parseDateSafe(itin?.startDate);
  const end = parseDateSafe(itin?.endDate);
  if (start && end) {
    const a = formatVietnamDateOnly(start);
    const b = formatVietnamDateOnly(end);
    return a === b ? a : `${a} – ${b}`;
  }
  if (start) return formatVietnamDateOnly(start);
  if (itin?.departureDate && !/^\d{4}-\d{2}-\d{2}/.test(String(itin.departureDate))) {
    return String(itin.departureDate);
  }
  return 'Ngày linh hoạt';
}

function displayTripTitle(title) {
  if (!title) return 'Chuyến đi';
  return String(title).replace(/\s*\(\s*\d+\s*N\s*\d*\s*Đ?\s*\)\s*$/i, '').trim() || title;
}

function titleCaseVi(value) {
  if (!value) return '';
  return String(value)
    .trim()
    .split(/(\s+)/)
    .map((part) => {
      if (!part.trim()) return part;
      return part.charAt(0).toLocaleUpperCase('vi-VN') + part.slice(1);
    })
    .join('');
}

export const ItineraryManagerPage = () => {
  usePageSeo({
    title: 'Quản lý & lập lịch trình du lịch từng ngày — Wayfare',
    description: 'Tạo, sao chép và tùy chỉnh lịch trình du lịch chi tiết từng ngày kèm dự toán ngân sách trên Wayfare.',
    image: '/images/hero/nui-may.jpg',
  });
  const {
    currentUser,
    itineraries,
    setItineraries,
    setIsAIGeneratorOpen,
    isLoggedIn,
    setIsAuthModalOpen,
    setAuthMode,
    activeViewingItinerary,
    setActiveViewingItinerary,
    aiGeneratingStatus,
    setAiGeneratingStatus,
    fetchItineraries,
    createManualItinerary,
    deleteItineraryFromBackend,
    toggleItineraryVisibility
  } = useApp();
  const toast = useToast();
  const confirm = useConfirm();

  // Guard helper for unauthenticated guest actions
  const requireAuth = (actionName = 'thực hiện thao tác này') => {
    if (!isLoggedIn) {
      toast.showInfo(`Vui lòng đăng nhập để ${actionName}!`);
      setAuthMode('login');
      setIsAuthModalOpen(true);
      return false;
    }
    return true;
  };

  // Navigation & Filter States
  const [activeTab, setActiveTab] = useState('upcoming'); // 'upcoming' | 'completed' | 'drafts' | 'cancelled'
  const [layoutMode, setLayoutMode] = useState('grid'); // 'grid' | 'list'
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState('nearest'); // 'nearest' | 'newest' | 'budget_low' | 'duration'
  const [activeFilterTag, setActiveFilterTag] = useState('all'); // 'all' | 'ai' | 'group' | 'family'

  // Selected Itinerary for Detail Modal
  const [selectedItinerary, setSelectedItinerary] = useState(null);
  const [exportModalItinerary, setExportModalItinerary] = useState(null);
  const [shareModalItinerary, setShareModalItinerary] = useState(null);
  const [editingItinerary, setEditingItinerary] = useState(null);

  const [searchParams, setSearchParams] = useSearchParams();
  const [suggestedPlaces, setSuggestedPlaces] = useState([]);
  const [addPlaceTarget, setAddPlaceTarget] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const loadSuggestedPlaces = async () => {
      try {
        let list = await placeApi.getFeaturedPlaces();
        if (!Array.isArray(list) || list.length === 0) {
          const paged = await placeApi.getPlacesPaged({ page: 0, size: 8 });
          list = paged?.content || paged?.data || [];
        }
        if (!cancelled && Array.isArray(list)) {
          setSuggestedPlaces(list.slice(0, 8));
        }
      } catch {
        // ignore
      }
    };
    loadSuggestedPlaces();
    return () => { cancelled = true; };
  }, []);

  const handleAddSuggestedPlaceToTrip = async (payload) => {
    if (!payload || !addPlaceTarget) return;
    const itin = payload.itinerary || payload;
    if (!currentUser?.email || /^itin-|^-/.test(String(itin.id))) {
      toast.showInfo('Vui lòng chọn hoặc tạo lịch trình đã lưu trên hệ thống.');
      setAddPlaceTarget(null);
      return;
    }
    const dayNumber = Number(payload.dayNumber) || 1;
    const currentDayActs = (itin.days || []).find(d => Number(d.dayNumber) === dayNumber)?.activities ||
      (Array.isArray(itin.details) ? itin.details.filter(d => Number(d.dayNumber) === dayNumber) : []);
    const detail = {
      placeId: Number(addPlaceTarget.rawId || addPlaceTarget.id) || null,
      locationName: addPlaceTarget.name,
      locationAddress: addPlaceTarget.address || `${addPlaceTarget.city || 'Việt Nam'}, Việt Nam`,
      category: payload.category || addPlaceTarget.category || 'Khám phá',
      dayNumber,
      visitOrder: currentDayActs.length + 1,
      startTime: payload.startTime || '09:00:00',
      estimatedCost: payload.estimatedCost !== undefined ? Number(payload.estimatedCost) : (Number(addPlaceTarget.ticketPrice) || 0),
      note: payload.note || ''
    };
    try {
      await itineraryApi.addItineraryDetail(itin.id, detail, currentUser.email);
      await fetchItineraries?.();
      setAddPlaceTarget(null);
      toast.showSuccess(`Đã thêm "${addPlaceTarget.name}" vào "${itin.title}"!`);
    } catch (e) {
      toast.showError(e?.message || 'Không thể thêm địa điểm vào lịch trình.');
    }
  };
  const lastOpenedItineraryIdRef = useRef(null);
  const itineraryTabs = ['upcoming', 'completed', 'drafts', 'cancelled'];

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (itineraryTabs.includes(tab) && tab !== activeTab) setActiveTab(tab);
  }, [searchParams, activeTab]);

  const changeItineraryTab = (tab) => {
    if (!itineraryTabs.includes(tab)) return;
    setActiveTab(tab);
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.set('tab', tab);
      return next;
    }, { replace: true });
  };

  const handleOpenItineraryDetail = useCallback((targetItinId) => {
    if (!targetItinId) return;
    const found = itineraries.find(i => String(i.id) === String(targetItinId));
    if (found) {
      setSelectedItinerary(found);
    } else {
      itineraryApi.getItineraryById(targetItinId)
        .then(data => {
          if (data) setSelectedItinerary(data);
        })
        .catch(err => console.warn('Could not fetch target itinerary deep link:', err));
    }
  }, [itineraries]);

  useEffect(() => {
    const onOpenItinEvent = (e) => {
      if (e.detail?.itineraryId) {
        handleOpenItineraryDetail(e.detail.itineraryId);
      }
    };
    window.addEventListener('wayfare_open_itinerary', onOpenItinEvent);
    return () => window.removeEventListener('wayfare_open_itinerary', onOpenItinEvent);
  }, [handleOpenItineraryDetail]);

  useEffect(() => {
    const targetId = searchParams.get('itineraryId') || searchParams.get('id');
    if (!targetId) {
      lastOpenedItineraryIdRef.current = null;
      return;
    }
    if (lastOpenedItineraryIdRef.current === String(targetId)) {
      return;
    }
    lastOpenedItineraryIdRef.current = String(targetId);
    handleOpenItineraryDetail(targetId);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('id');
      next.delete('itineraryId');
      return next;
    }, { replace: true });
  }, [searchParams, handleOpenItineraryDetail, setSearchParams]);

  // Đồng bộ danh sách lịch trình mới nhất từ Backend mỗi khi vào trang kho lịch trình
  useEffect(() => {
    if (isLoggedIn) {
      fetchItineraries();
    }
  }, [isLoggedIn, fetchItineraries]);

  // Tự động mở xem chi tiết lịch trình khi WanderAI vừa khởi tạo xong
  useEffect(() => {
    if (activeViewingItinerary) {
      setSelectedItinerary(activeViewingItinerary);
      setActiveViewingItinerary(null);
    }
  }, [activeViewingItinerary, setActiveViewingItinerary]);

  // Manual Trip Creator Modal State
  const defaultManualStart = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().split('T')[0];
  }, []);

  const defaultManualEnd = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    return d.toISOString().split('T')[0];
  }, []);

  const [isManualCreateOpen, setIsManualCreateOpen] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualDest, setManualDest] = useState('');
  const [manualStartDate, setManualStartDate] = useState(defaultManualStart);
  const [manualEndDate, setManualEndDate] = useState(defaultManualEnd);
  const [manualGroup, setManualGroup] = useState('Cá nhân');
  const [manualBudget, setManualBudget] = useState(5000000);
  const [manualBudgetFormatted, setManualBudgetFormatted] = useState('5,000,000');
  const [manualCover, setManualCover] = useState('https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80');
  const [manualNote, setManualNote] = useState('');
  const [manualIsPublic, setManualIsPublic] = useState(true);
  const [manualTravelStyle, setManualTravelStyle] = useState('Nghỉ dưỡng & Khám phá');

  // Tự động tính toán số ngày giữa ngày bắt đầu và kết thúc
  const manualDaysCount = useMemo(() => {
    if (!manualStartDate || !manualEndDate) return 1;
    const s = new Date(manualStartDate);
    const e = new Date(manualEndDate);
    const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, diff);
  }, [manualStartDate, manualEndDate]);

  // Lịch trình chi tiết từng ngày do người dùng tự thiết kế (hoàn toàn không điền sẵn dữ liệu ảo)
  const [manualDaysSchedule, setManualDaysSchedule] = useState([]);

  // Đồng bộ số ngày khi ngày bắt đầu hoặc kết thúc thay đổi
  useEffect(() => {
    setManualDaysSchedule(prev => {
      const next = [];
      for (let i = 0; i < manualDaysCount; i++) {
        const existing = prev[i];
        if (existing) {
          next.push(existing);
        } else {
          next.push({
            dayNumber: i + 1,
            title: '',
            activities: []
          });
        }
      }
      return next;
    });
  }, [manualDaysCount]);

  const handleAddActivityToDay = (dayIndex) => {
    setManualDaysSchedule(prev => {
      const copy = [...prev];
      const day = copy[dayIndex] || { dayNumber: dayIndex + 1, title: '', activities: [] };
      const currentActs = day.activities || [];
      const newAct = {
        id: Date.now() + Math.random(),
        time: '',
        title: '',
        note: '',
        cost: '',
        location: ''
      };
      copy[dayIndex] = {
        ...day,
        activities: [...currentActs, newAct]
      };
      return copy;
    });
  };

  const handleUpdateActivityField = (dayIndex, actIndex, field, value) => {
    setManualDaysSchedule(prev => {
      const copy = [...prev];
      const day = copy[dayIndex];
      if (!day) return prev;
      const acts = [...(day.activities || [])];
      acts[actIndex] = {
        ...acts[actIndex],
        [field]: value
      };
      copy[dayIndex] = { ...day, activities: acts };
      return copy;
    });
  };

  const handleRemoveActivityFromDay = (dayIndex, actIndex) => {
    setManualDaysSchedule(prev => {
      const copy = [...prev];
      const day = copy[dayIndex];
      if (!day) return prev;
      const acts = (day.activities || []).filter((_, idx) => idx !== actIndex);
      copy[dayIndex] = { ...day, activities: acts };
      return copy;
    });
  };

  const handleUpdateDayTitle = (dayIndex, title) => {
    setManualDaysSchedule(prev => {
      const copy = [...prev];
      if (copy[dayIndex]) {
        copy[dayIndex] = { ...copy[dayIndex], title };
      }
      return copy;
    });
  };

  const handleManualBudgetChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '');
    setManualBudgetFormatted(raw ? Number(raw).toLocaleString('en-US') : '');
    setManualBudget(raw ? Number(raw) : 0);
  };

  const COVER_PRESETS = [
    { label: 'Đà Lạt Săn Mây', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80' },
    { label: 'Đà Nẵng Biển Xanh', url: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=1200&q=80' },
    { label: 'Phú Quốc Hoàng Hôn', url: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1200&q=80' },
    { label: 'Hà Giang Hùng Vĩ', url: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80' },
    { label: 'Ninh Bình Non Nước', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80' },
    { label: 'Sa Pa Ruộng Bậc Thang', url: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&q=80' }
  ];

  // Filter and Sort Logic
  const filteredItineraries = useMemo(() => {
    return (itineraries || []).filter(itin => {
      const { statusKey } = computeItineraryStatus(itin);

      // Tab matching: Chuyến đi sắp tới bao gồm cả chuyến đi tương lai và đang diễn ra
      if (activeTab === 'upcoming' && statusKey !== 'upcoming' && statusKey !== 'ongoing') return false;
      if (activeTab === 'completed' && statusKey !== 'completed') return false;
      if (activeTab === 'drafts' && statusKey !== 'drafts') return false;
      if (activeTab === 'cancelled' && statusKey !== 'cancelled') return false;

      // Filter tag
      if (activeFilterTag === 'ai' && !itin.isAiGenerated) return false;
      const groupLower = (itin.groupType || '').toLowerCase();
      if (activeFilterTag === 'group' && !groupLower.includes('nhóm') && !groupLower.includes('bạn bè')) return false;
      if (activeFilterTag === 'family' && !groupLower.includes('gia đình')) return false;

      // Search Query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchTitle = itin.title?.toLowerCase().includes(query);
        const matchDest = itin.destination?.toLowerCase().includes(query);
        const matchPlaces = itin.placesList?.some(p => p.toLowerCase().includes(query));
        if (!matchTitle && !matchDest && !matchPlaces) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortOption === 'budget_low') {
        return (a.budgetPerPerson || a.totalBudget || 0) - (b.budgetPerPerson || b.totalBudget || 0);
      }
      if (sortOption === 'duration') {
        return (b.daysCount || 0) - (a.daysCount || 0);
      }
      if (sortOption === 'nearest') {
        const tA = a.startDate ? new Date(a.startDate).getTime() : Number.MAX_SAFE_INTEGER;
        const tB = b.startDate ? new Date(b.startDate).getTime() : Number.MAX_SAFE_INTEGER;
        return tA - tB;
      }
      if (sortOption === 'newest') {
        const cA = a.createdAt ? new Date(a.createdAt).getTime() : Number(a.id) || 0;
        const cB = b.createdAt ? new Date(b.createdAt).getTime() : Number(b.id) || 0;
        return cB - cA;
      }
      return 0;
    });
  }, [itineraries, activeTab, activeFilterTag, searchQuery, sortOption]);

  const nextUpcomingTrip = useMemo(() => {
    const candidates = (itineraries || []).filter((i) => {
      const { statusKey } = computeItineraryStatus(i);
      return statusKey === 'upcoming' || statusKey === 'ongoing';
    });
    if (candidates.length === 0) return null;
    return [...candidates].sort((a, b) => {
      const tA = a.startDate ? new Date(a.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      const tB = b.startDate ? new Date(b.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      return tA - tB;
    })[0];
  }, [itineraries]);

  // Tab counts
  const tabCounts = useMemo(() => {
    const list = itineraries || [];
    let upcomingCount = 0;
    let completedCount = 0;
    let draftsCount = 0;
    let cancelledCount = 0;

    list.forEach(i => {
      const { statusKey } = computeItineraryStatus(i);
      if (statusKey === 'completed') completedCount++;
      else if (statusKey === 'upcoming' || statusKey === 'ongoing') upcomingCount++;
      else if (statusKey === 'drafts') draftsCount++;
      else if (statusKey === 'cancelled') cancelledCount++;
    });

    return {
      upcoming: upcomingCount,
      completed: completedCount,
      drafts: draftsCount,
      cancelled: cancelledCount
    };
  }, [itineraries]);

  const handleShareItinerary = (itin, e) => {
    e.stopPropagation();
    if (!requireAuth('chia sẻ lịch trình')) return;
    setShareModalItinerary(itin);
  };

  // Handle Delete Trip
  const handleDeleteItinerary = async (itinId, itinTitle, e) => {
    e.stopPropagation();
    if (!requireAuth('xóa lịch trình')) return;
    const ok = await confirm({
      title: 'Xóa lịch trình',
      message: `Bạn có chắc chắn muốn xóa lịch trình "${itinTitle}" không?\n\nLưu ý: Nhóm chat gắn với lịch trình này (nếu có) cũng sẽ bị xóa cùng.`,
      confirmText: 'Xóa lịch trình',
      variant: 'danger'
    });
    if (ok) {
      if (deleteItineraryFromBackend) {
        await deleteItineraryFromBackend(itinId);
      } else {
        setItineraries(prev => prev.filter(item => item.id !== itinId));
      }
      toast.showSuccess(`Đã xóa chuyến đi "${itinTitle}" thành công.`);
    }
  };

  // Handle Manual Trip Creation
  const handleCreateManualTrip = async (e) => {
    e.preventDefault();
    if (!requireAuth('tạo chuyến đi mới')) return;
    if (!manualTitle.trim() || !manualDest.trim()) {
      toast.showWarning('Vui lòng nhập tên chuyến đi và điểm đến chính!');
      return;
    }

    const calculatedDays = manualDaysCount;

    // Lấy chính xác dữ liệu do người dùng tự điền, tuyệt đối KHÔNG tự động chèn hoạt động ảo/giả
    const finalDays = manualDaysSchedule.slice(0, calculatedDays).map((d, i) => ({
      dayNumber: i + 1,
      title: d.title?.trim() || `Ngày ${i + 1}: Kế hoạch tại ${manualDest.trim()}`,
      activities: (d.activities || [])
        .filter(act => act.title && act.title.trim())
        .map(act => ({
          time: act.time?.trim() || '08:00',
          title: act.title.trim(),
          location: act.location?.trim() || act.title.trim(),
          address: act.location?.trim() ? `${act.location.trim()}, ${manualDest.trim()}` : `${manualDest.trim()}, Việt Nam`,
          note: act.note?.trim() || '',
          cost: act.cost?.trim() || 'Theo chi tiêu',
          category: 'Tự lên kế hoạch'
        }))
    }));

    const totalPlaces = finalDays.reduce((acc, d) => acc + d.activities.length, 0);
    const placesList = finalDays.flatMap(d => d.activities.map(a => a.location || a.title)).filter(Boolean);

    const newTrip = {
      id: `itin-${Date.now()}`,
      title: manualTitle.trim(),
      destination: manualDest.trim(),
      startDate: manualStartDate,
      endDate: manualEndDate,
      coverImage: manualCover,
      duration: `${calculatedDays}N${Math.max(1, calculatedDays - 1)}Đ`,
      daysCount: calculatedDays,
      status: 'upcoming',
      isAiGenerated: false,
      isPublic: manualIsPublic,
      countdown: manualStartDate ? `Khởi hành ${manualStartDate.split('-').reverse().join('/')}` : 'Sắp khởi hành',
      departureDate: `${manualStartDate.split('-').reverse().join('/')} – ${manualEndDate.split('-').reverse().join('/')}`,
      groupType: manualGroup,
      placesCount: totalPlaces,
      placesList: placesList.length > 0 ? placesList : [manualDest.trim()],
      budgetPerPerson: Math.round(Number(manualBudget) / 2),
      totalBudget: Number(manualBudget),
      budgetProgress: 0,
      budgetNote: `Dự toán: ~${Number(manualBudget).toLocaleString('vi-VN')}đ`,
      style: manualTravelStyle,
      travelStyle: manualTravelStyle,
      aiTipNote: manualNote || 'Lịch trình thủ công do bạn tự tạo và quản lý trên Wayfare.',
      days: finalDays
    };

    // Persist to MySQL backend database before confirming success
    try {
      let persisted = newTrip;
      if (createManualItinerary) {
        persisted = await createManualItinerary(newTrip);
      } else {
        setItineraries(prev => [newTrip, ...prev]);
      }

      setIsManualCreateOpen(false);
      setSelectedItinerary(persisted);
      toast.showSuccess(`Đã tạo thành công chuyến đi mới: ${persisted.title || newTrip.title}! 🎉`);

      setManualTitle('');
      setManualDest('');
      setManualNote('');
      setManualDaysSchedule([]);
    } catch (err) {
      toast.showError(err?.response?.data?.message || err?.message || 'Không thể lưu lịch trình vào cơ sở dữ liệu. Vui lòng thử lại!');
    }
  };

  return (
    <div className="itinerary-page w-full min-h-screen bg-[#F8F4EC] text-slate-900">
      <div className="w-full max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 pt-6 space-y-5">

        {/* ─── 1. HEADER GỌN GÀNG: TIÊU ĐỀ + 2 NÚT TẠO ─── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-slate-800">
              Lịch trình của tôi
            </h1>
              <p className="text-sm text-slate-500 mt-0.5">
              {(itineraries || []).length} chuyến đi
              {nextUpcomingTrip ? ` · Sắp khởi hành: ${nextUpcomingTrip.destination}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!requireAuth('lập lịch trình bằng AI')) return;
                setIsAIGeneratorOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-clay-600 hover:bg-clay-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <AnimatedRobotIcon size="sm" shape="circle" showAura={false} alt="" />
              <span>Tạo bằng AI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!requireAuth('tạo chuyến đi mới')) return;
                setIsManualCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-white/90 hover:bg-white text-slate-700 font-medium text-sm transition-colors border border-ink-200/90 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tạo thủ công</span>
            </button>
          </div>
        </div>

        {/* Guest Banner */}
        {!isLoggedIn && (
          <div className="bg-white/90 border border-ink-200/80 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              Đăng nhập để tạo, chỉnh sửa và đồng bộ lịch trình của bạn trên mọi thiết bị.
            </p>
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setIsAuthModalOpen(true);
              }}
              className="shrink-0 px-3.5 py-2 rounded-lg bg-clay-600 hover:bg-clay-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Đăng nhập
            </button>
          </div>
        )}

        {/* ─── 2. THANH LỌC & TÌM KIẾM 1 HÀNG GỌN ─── */}
        <div className="pb-3 border-b border-ink-200/70 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Status Tabs */}
          <div className="flex items-center gap-5 overflow-x-auto scrollbar-none">
            {[
              { id: 'upcoming', label: 'Sắp tới', count: tabCounts.upcoming },
              { id: 'completed', label: 'Hoàn thành', count: tabCounts.completed },
              { id: 'drafts', label: 'Bản nháp', count: tabCounts.drafts },
              { id: 'cancelled', label: 'Đã hủy', count: tabCounts.cancelled }
            ].map(tab => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-no-lift="true"
                  onClick={() => changeItineraryTab(tab.id)}
                  className={`relative pb-2 text-sm whitespace-nowrap transition-colors flex items-baseline gap-1.5 cursor-pointer bg-transparent border-0 ${
                    isActive
                      ? 'text-clay-700 font-semibold'
                      : 'text-slate-500 hover:text-slate-800 font-medium'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`text-xs tabular-nums ${isActive ? 'text-clay-500' : 'text-slate-400'}`}>
                    {tab.count}
                  </span>
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-px h-0.5 rounded-full bg-clay-600" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Search + Filter + Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:w-[560px] shrink-0">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên, điểm đến..."
                className="w-full h-10 pl-8 pr-3 rounded-lg bg-white/90 border border-ink-200/90 text-sm text-slate-800 placeholder-slate-400 outline-none focus:border-clay-500 focus:bg-white transition-colors"
              />
            </div>
            <SelectMenu
              value={activeFilterTag}
              onChange={setActiveFilterTag}
              options={FILTER_TAG_OPTIONS}
              ariaLabel="Phân loại lịch trình"
              buttonClassName="h-10 px-3.5 rounded-lg bg-white/90 hover:bg-white border border-ink-200/90 text-sm font-medium text-slate-700 w-full sm:w-auto"
            />
            <SelectMenu
              value={sortOption}
              onChange={setSortOption}
              options={SORT_OPTIONS}
              ariaLabel="Sắp xếp lịch trình"
              buttonClassName="h-10 px-3.5 rounded-lg bg-white/90 hover:bg-white border border-ink-200/90 text-sm font-medium text-slate-700 w-full sm:w-auto"
            />
          </div>
        </div>

        {/* ─── 3. DANH SÁCH LỊCH TRÌNH (TRỌNG TÂM) ─── */}
        {filteredItineraries.length === 0 ? (
          <div className="bg-white rounded-xl p-10 sm:p-14 text-center border border-slate-300/90 shadow-sm space-y-4">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <Compass className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Chưa có chuyến đi nào
              </h3>
              <p className="text-sm text-slate-500">
                Tạo chuyến đi đầu tiên bằng AI hoặc tự lên lịch trình thủ công.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (!requireAuth('tạo lịch trình bằng AI')) return;
                  setIsAIGeneratorOpen(true);
                }}
                className="px-4 py-2 rounded-lg bg-clay-600 hover:bg-clay-700 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                Tạo bằng AI
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!requireAuth('tạo chuyến đi thủ công')) return;
                  setIsManualCreateOpen(true);
                }}
                className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors cursor-pointer"
              >
                + Tạo thủ công
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {filteredItineraries.map((itin) => {
              const statusInfo = computeItineraryStatus(itin);
              const isCardOwner = Boolean(
                !currentUser ||
                (!itin.creatorEmail && itin.creatorId == null) ||
                (itin.creatorEmail && currentUser.email && itin.creatorEmail.toLowerCase() === currentUser.email.toLowerCase()) ||
                (itin.creatorId != null && currentUser.id != null && String(itin.creatorId) === String(currentUser.id))
              );
              const displayBudget = Number(itin.totalBudget || 0) > 0
                ? `${Number(itin.totalBudget).toLocaleString('vi-VN')}đ`
                : (itin.budgetPerPerson ? `${Number(itin.budgetPerPerson).toLocaleString('vi-VN')}đ/người` : 'Chưa đặt ngân sách');

              const dateLabel = tripDateRange(itin);
              const stopCount = itin.placesCount || (itin.placesList ? itin.placesList.length : 0);
              const coverSrc = resolveItineraryCover(itin);

              return (
                <div
                  key={itin.id}
                  onClick={() => setSelectedItinerary(itin)}
                  className="group bg-white rounded-xl overflow-hidden border border-ink-200/90 hover:border-clay-300 flex flex-col cursor-pointer"
                >
                  <div className="relative h-[11.5rem] w-full overflow-hidden bg-clay-50">
                    <img
                      src={coverSrc}
                      alt={itin.destination || itin.title}
                      className="wf-card-media w-full h-full object-cover scale-[1.02] group-hover:scale-105 transition-transform duration-500"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/images/hero/nui-may.jpg';
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#3d2318]/85 via-[#3d2318]/15 to-transparent" />

                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ${
                        statusInfo.statusKey === 'ongoing'
                          ? 'bg-clay-600 text-white'
                          : statusInfo.statusKey === 'completed'
                          ? 'bg-slate-800/85 text-white'
                          : statusInfo.statusKey === 'cancelled'
                          ? 'bg-rose-600 text-white'
                          : 'bg-emerald-700/90 text-white'
                      }`}>
                        {statusInfo.label}
                      </span>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-white/95 text-slate-700">
                        {itin.isPublic !== false ? <Globe className="w-3 h-3 text-clay-600" /> : <Lock className="w-3 h-3 text-amber-700" />}
                        <span>{itin.isPublic !== false ? 'Công khai' : 'Riêng tư'}</span>
                      </span>
                    </div>

                    <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end justify-between gap-2 text-white">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-clay-100/90 truncate">
                          {titleCaseVi(itin.destination) || 'Chưa rõ điểm đến'}
                        </p>
                        <p className="text-[15px] font-semibold leading-snug line-clamp-1 mt-0.5">
                          {displayTripTitle(itin.title)}
                        </p>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded-md bg-white/95 text-clay-800 text-xs font-semibold tabular-nums">
                        {itin.duration || `${itin.daysCount || 1}N`}
                      </span>
                    </div>
                  </div>

                  <div className="px-3.5 py-3 flex flex-col flex-1 gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs text-slate-600 flex items-center gap-1.5 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-clay-500 shrink-0" />
                          <span className="truncate">{dateLabel}</span>
                        </p>
                        <p className="text-xs text-slate-500 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-clay-500 shrink-0" />
                          <span>{stopCount} điểm dừng</span>
                          {!isCardOwner && (
                            <span className="ml-1 px-1.5 py-px rounded-md bg-clay-50 text-clay-700 text-[11px] font-semibold">Được mời</span>
                          )}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">Ngân sách</p>
                        <p className="text-xs font-semibold text-slate-800 tabular-nums">{displayBudget}</p>
                      </div>
                    </div>

                    <div className="mt-auto pt-2 border-t border-ink-200/80 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedItinerary(itin)}
                        className="flex-1 h-8 px-2.5 rounded-lg bg-clay-600 hover:bg-clay-700 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <span>Xem chuyến đi</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>

                      {isCardOwner && (
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            try {
                              const nextPublic = !(itin.isPublic !== false);
                              await toggleItineraryVisibility(itin.id, nextPublic);
                              toast.showSuccess(nextPublic ? 'Đã bật chế độ CÔNG KHAI!' : 'Đã chuyển sang RIÊNG TƯ!');
                            } catch (err) {
                              toast.showError('Lỗi cập nhật hiển thị: ' + (err.message || 'Thất bại'));
                            }
                          }}
                          className="w-8 h-8 rounded-lg border border-ink-200 bg-white hover:bg-clay-50 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                          title={itin.isPublic !== false ? 'Đang Công khai — bấm để chuyển Riêng tư' : 'Đang Riêng tư — bấm để Công khai'}
                        >
                          {itin.isPublic !== false ? <Globe className="w-3.5 h-3.5 text-clay-600" /> : <Lock className="w-3.5 h-3.5 text-amber-700" />}
                        </button>
                      )}

                      {isCardOwner && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingItinerary(itin);
                          }}
                          className="w-8 h-8 rounded-lg border border-ink-200 bg-white hover:bg-clay-50 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                          title="Chỉnh sửa thông tin chuyến đi"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExportModalItinerary(itin);
                        }}
                        className="w-8 h-8 rounded-lg border border-ink-200 bg-white hover:bg-clay-50 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                        title="Tải lịch trình (PDF, Lịch, In ấn)"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleShareItinerary(itin, e)}
                        className="w-8 h-8 rounded-lg border border-ink-200 bg-white hover:bg-clay-50 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                        title="Chia sẻ chuyến đi"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>

                      {isCardOwner && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteItinerary(itin.id, itin.title, e)}
                          className="w-8 h-8 rounded-lg border border-ink-200 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-500 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                          title="Xóa lịch trình"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ─── KHÁM PHÁ ĐỊA ĐIỂM GỢI Ý ───────────────────────────── */}
        {suggestedPlaces.length > 0 && (
          <section className="mt-10 pt-8 border-t border-ink-200/80 space-y-4">
            <div className="flex items-end justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-lg sm:text-xl font-semibold text-slate-800 flex items-center gap-2">
                  <Compass className="w-5 h-5 text-clay-600" />
                  <span>Gợi ý địa điểm khám phá</span>
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Chọn nhanh điểm đến nổi bật để thêm trực tiếp vào lịch trình của bạn
                </p>
              </div>
              <Link
                to="/explore"
                className="text-sm font-semibold text-clay-700 hover:text-clay-800 inline-flex items-center gap-1 hover:underline"
              >
                <span>Xem tất cả trên Khám phá</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {suggestedPlaces.map((place) => {
                const imgSrc = place.coverImageUrl || place.imageUrl || pickFallbackImage(String(place.id || place.name || '0'));
                const ratingVal = Number(place.averageRating || place.rating || 0);
                return (
                  <div
                    key={place.id}
                    className="bg-white rounded-xl border border-ink-200/80 overflow-hidden flex flex-col hover:border-clay-300 hover:shadow-sm transition-all"
                  >
                    <Link to={`/places/${place.id}`} className="relative h-36 bg-slate-100 overflow-hidden block group">
                      <img
                        src={imgSrc}
                        alt={place.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {place.category && (
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white/95 text-slate-800 text-xs font-semibold shadow-xs">
                          {place.category}
                        </span>
                      )}
                      {ratingVal > 0 && (
                        <span className="absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded-md bg-slate-900/75 text-white text-xs font-semibold inline-flex items-center gap-1">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                          {ratingVal.toFixed(1)}
                        </span>
                      )}
                    </Link>

                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <Link
                          to={`/places/${place.id}`}
                          className="font-semibold text-sm text-slate-800 hover:text-clay-700 line-clamp-1 block"
                        >
                          {place.name}
                        </Link>
                        <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-clay-500 shrink-0" />
                          <span className="truncate">{place.city || place.address || 'Việt Nam'}</span>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!isLoggedIn) {
                            toast.showInfo('Vui lòng đăng nhập để thêm địa điểm vào lịch trình!');
                            setAuthMode('login');
                            setIsAuthModalOpen(true);
                            return;
                          }
                          setAddPlaceTarget({
                            id: place.id,
                            rawId: place.id,
                            name: place.name,
                            address: place.address,
                            city: place.city,
                            category: place.category,
                            ticketPrice: place.ticketPrice || 0,
                          });
                        }}
                        className="w-full h-9 rounded-lg bg-clay-50 hover:bg-clay-600 text-clay-800 hover:text-white border border-clay-200 hover:border-clay-600 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Thêm vào lịch</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* ─── 6. INTERACTIVE ITINERARY DETAIL MODAL (M10 MODAL) ───────────────────── */}
      {selectedItinerary && (
        <ItineraryDetailModal
          itinerary={selectedItinerary}
          onClose={() => {
            setSelectedItinerary(null);
            lastOpenedItineraryIdRef.current = null;
            setSearchParams(prev => {
              const next = new URLSearchParams(prev);
              next.delete('itineraryId');
              next.delete('id');
              return next;
            }, { replace: true });
          }}
          onUpdate={(updatedItin) => {
            setSelectedItinerary(updatedItin);
            setItineraries(prev => prev.map(item => String(item.id) === String(updatedItin.id) ? updatedItin : item));
          }}
        />
      )}

      {/* Modal Xuất Lịch Trình (PDF, iCal, Print) Trực Tiếp */}
      {exportModalItinerary && (
        <ItineraryExportModal
          itinerary={exportModalItinerary}
          onClose={() => setExportModalItinerary(null)}
        />
      )}

      {shareModalItinerary && (
        <ItineraryShareModal
          itinerary={shareModalItinerary}
          onClose={() => setShareModalItinerary(null)}
        />
      )}

      {/* ─── 7. MODAL TẠO CHUYẾN ĐI THỦ CÔNG (LUXURY POPUP) ─────────────────────── */}
      {isManualCreateOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px] overflow-y-auto animate-fade-in">
          <div className="wf-modal-panel bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-clay-50 border border-clay-200 text-clay-600 flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-base text-slate-800">
                    Tạo chuyến đi mới
                  </h3>
                  <p className="text-sm text-slate-500">Tự do lên kế hoạch, điểm dừng chân và dự toán ngân sách</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsManualCreateOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleCreateManualTrip} className="p-5 overflow-y-auto flex-1 space-y-4 text-sm">
              
              {/* Trip Title */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-700 flex items-center gap-1">
                  <span>Tên chuyến đi / Tiêu đề hành trình</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Ví dụ: Nghỉ dưỡng biển Mỹ Khê 3N2Đ, Phượt săn mây Đà Lạt..."
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm outline-none focus:border-clay-500 focus:ring-2 focus:ring-clay-500/15 transition-all placeholder:text-slate-400"
                />
              </div>

              {/* Destination */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-700 flex items-center gap-1">
                  <span>Điểm đến chính</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={manualDest}
                  onChange={(e) => setManualDest(e.target.value)}
                  placeholder="Ví dụ: Đà Nẵng, Hà Giang, Phú Quốc, Sa Pa..."
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm outline-none focus:border-clay-500 focus:ring-2 focus:ring-clay-500/15 transition-all placeholder:text-slate-400"
                />
              </div>

              {/* Dates & Auto-calculated Days */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-slate-700 block">
                    Thời gian chuyến đi
                  </label>
                  <div className="px-2.5 py-0.5 rounded-full bg-clay-50 border border-clay-200 text-clay-700 font-semibold text-xs">
                    {manualDaysCount} Ngày {manualDaysCount > 1 ? `(${manualDaysCount}N${manualDaysCount - 1}Đ)` : '(Đi về trong ngày)'}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="text-sm font-medium text-slate-500 block">Ngày khởi hành</span>
                    <input
                      type="date"
                      required
                      value={manualStartDate}
                      onChange={(e) => {
                        setManualStartDate(e.target.value);
                        if (manualEndDate && new Date(e.target.value) > new Date(manualEndDate)) {
                          setManualEndDate(e.target.value);
                        }
                      }}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-800 outline-none focus:border-clay-500 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-sm font-medium text-slate-500 block">Ngày kết thúc</span>
                    <input
                      type="date"
                      required
                      min={manualStartDate}
                      value={manualEndDate}
                      onChange={(e) => {
                        if (manualStartDate && new Date(e.target.value) < new Date(manualStartDate)) {
                          setManualEndDate(manualStartDate);
                        } else {
                          setManualEndDate(e.target.value);
                        }
                      }}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-800 outline-none focus:border-clay-500 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Group Type & Budget */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-slate-700 block">
                    Hình thức nhóm
                  </label>
                  <select
                    value={manualGroup}
                    onChange={(e) => setManualGroup(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm outline-none focus:border-clay-500 cursor-pointer"
                  >
                    <option value="Cá nhân">Cá nhân (Solo)</option>
                    <option value="Cặp đôi">Cặp đôi</option>
                    <option value="Nhóm bạn">Nhóm bạn</option>
                    <option value="Gia đình">Gia đình</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-semibold text-slate-700 block">
                    Phong cách du lịch
                  </label>
                  <select
                    value={manualTravelStyle}
                    onChange={(e) => setManualTravelStyle(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm outline-none focus:border-clay-500 cursor-pointer"
                  >
                    <option value="Nghỉ dưỡng & Khám phá">Nghỉ dưỡng & Khám phá</option>
                    <option value="Phượt bụi & Khám phá mạo hiểm">Phượt bụi & Mạo hiểm</option>
                    <option value="Ẩm thực & Check-in sống ảo">Ẩm thực & Check-in</option>
                    <option value="Văn hóa & Di sản lịch sử">Văn hóa & Lịch sử</option>
                    <option value="Gia đình & Thư giãn">Gia đình & Thư giãn</option>
                    <option value="Sinh thái & Thiên nhiên">Sinh thái & Thiên nhiên</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-sm font-semibold text-slate-700 block">
                    Dự toán ngân sách (VNĐ)
                  </label>
                  <input
                    type="text"
                    value={manualBudgetFormatted}
                    onChange={handleManualBudgetChange}
                    placeholder="Ví dụ: 5,000,000"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm outline-none focus:border-clay-500"
                  />
                </div>
              </div>

              {/* ─── Lập Lịch Trình Chi Tiết Từng Ngày (Tự điền mốc giờ & địa điểm) ─── */}
              <div className="space-y-3 pt-3 border-t border-[#1E1A15]/12">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-[#2A241D] text-sm block">
                    Thiết kế lịch trình từng ngày ({manualDaysCount} ngày)
                  </label>
                  <span className="text-xs text-[#7A6F60]">Tự do điền mốc giờ và hoạt động</span>
                </div>

                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {manualDaysSchedule.map((dayItem, dayIdx) => (
                    <div key={dayIdx} className="p-3.5 rounded-sm bg-[#F8F4EC] border border-[#1E1A15]/12 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-sm bg-clay-600 text-white font-semibold text-xs shrink-0">
                          Ngày {dayIdx + 1}
                        </span>
                        <input
                          type="text"
                          placeholder={`Tiêu đề ngày ${dayIdx + 1} (vd: Khám phá trung tâm, Check-in đồi chè...)`}
                          value={dayItem.title || ''}
                          onChange={(e) => handleUpdateDayTitle(dayIdx, e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-sm border border-[#1E1A15]/12 bg-[#FFFDF8] text-sm font-semibold text-[#2A241D] outline-none focus:border-clay-600"
                        />
                      </div>

                      {/* Danh sách hoạt động tự điền của ngày */}
                      <div className="space-y-2 pl-2 border-l-2 border-clay-300">
                        {(!dayItem.activities || dayItem.activities.length === 0) ? (
                          <div className="py-2 px-3 rounded-sm bg-[#FFFDF8]/70 border border-dashed border-[#1E1A15]/20 text-[#9A8F7F] text-sm italic flex items-center justify-between">
                            <span>Chưa có hoạt động nào trong Ngày {dayIdx + 1}.</span>
                            <button
                              type="button"
                              onClick={() => handleAddActivityToDay(dayIdx)}
                              className="inline-flex items-center gap-1 text-clay-600 font-bold hover:underline not-italic cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Thêm mốc giờ</span>
                            </button>
                          </div>
                        ) : (
                          <>
                            {dayItem.activities.map((act, actIdx) => (
                              <div key={act.id || actIdx} className="p-2.5 rounded-sm bg-[#FFFDF8] border border-[#1E1A15]/12  space-y-2 text-sm">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    placeholder="Giờ (vd: 08:30)"
                                    value={act.time || ''}
                                    onChange={(e) => handleUpdateActivityField(dayIdx, actIdx, 'time', e.target.value)}
                                    className="w-24 px-2 py-1 rounded-sm border border-[#1E1A15]/12 font-mono text-sm font-bold outline-none focus:border-clay-600"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Tên hoạt động / Địa điểm (Bắt buộc)"
                                    value={act.title || ''}
                                    onChange={(e) => handleUpdateActivityField(dayIdx, actIdx, 'title', e.target.value)}
                                    className="flex-1 px-2.5 py-1 rounded-sm border border-[#1E1A15]/12 font-semibold text-sm text-[#1E1A15] outline-none focus:border-clay-600"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveActivityFromDay(dayIdx, actIdx)}
                                    className="p-1 rounded-sm text-[#9A8F7F] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                    title="Xóa hoạt động này"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    placeholder="Ghi chú (vd: Mua vé trước, ăn sáng quán ngon...)"
                                    value={act.note || ''}
                                    onChange={(e) => handleUpdateActivityField(dayIdx, actIdx, 'note', e.target.value)}
                                    className="px-2.5 py-1 rounded-sm border border-[#1E1A15]/12 text-sm text-[#5A5145] outline-none focus:border-clay-600"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Chi phí (vd: 50.000đ)"
                                    value={act.cost || ''}
                                    onChange={(e) => handleUpdateActivityField(dayIdx, actIdx, 'cost', e.target.value)}
                                    className="px-2.5 py-1 rounded-sm border border-[#1E1A15]/12 text-sm text-[#5A5145] outline-none focus:border-clay-600"
                                  />
                                </div>
                              </div>
                            ))}

                            <button
                              type="button"
                              onClick={() => handleAddActivityToDay(dayIdx)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-clay-50 hover:bg-clay-100 text-clay-700 text-sm font-bold transition-all cursor-pointer border border-clay-200/60"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Thêm mốc giờ cho Ngày {dayIdx + 1}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cover Photo: Chọn từ máy */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-[#3A332B] flex items-center gap-1.5 text-sm">
                    <Camera className="w-3.5 h-3.5 text-clay-600" />
                    <span>Ảnh bìa đại diện chuyến đi</span>
                  </label>
                  <label className="px-3 py-1.5 rounded-sm bg-clay-50 text-clay-700 hover:bg-clay-100 border border-clay-200 font-bold text-sm cursor-pointer transition-colors flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Chọn ảnh từ máy</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 10 * 1024 * 1024) {
                          toast.showError('Ảnh bìa vượt quá 10MB. Vui lòng chọn ảnh nhẹ hơn.');
                          return;
                        }
                        try {
                          toast.showInfo('Đang tải ảnh bìa lên Cloudinary...');
                          const res = await uploadApi.uploadSingle(file);
                          const uploadedUrl = typeof res === 'string' ? res : (res?.url || res?.secure_url || res?.data?.url);
                          if (uploadedUrl) {
                            setManualCover(uploadedUrl);
                            toast.showSuccess('Đã tải ảnh bìa thành công!');
                          } else {
                            toast.showError('Không nhận được URL ảnh từ máy chủ.');
                          }
                        } catch (err) {
                          toast.showError(err?.message || 'Lỗi tải ảnh bìa lên máy chủ.');
                        }
                      }}
                    />
                  </label>
                </div>

                {manualCover && (
                  <div className="relative h-32 rounded-sm overflow-hidden border border-[#1E1A15]/12 bg-[#F2ECE1] ">
                    <img src={manualCover} alt="Cover preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#17130F]/70 to-transparent flex items-end p-2.5">
                      <span className="text-white text-sm font-semibold">Xem trước ảnh bìa đã chọn</span>
                    </div>
                  </div>
                )}

                <div className="pt-2">
                  <label className="flex items-center gap-2.5 p-3 rounded-sm bg-[#F8F4EC] border border-[#1E1A15]/12 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={manualIsPublic}
                      onChange={(e) => setManualIsPublic(e.target.checked)}
                      className="w-4 h-4 rounded text-clay-600 focus:ring-clay-500 border-[#1E1A15]/20 cursor-pointer"
                    />
                    <div>
                      <span className="font-bold text-[#1E1A15] block text-sm">Chia sẻ công khai lịch trình (Public)</span>
                      <span className="text-sm text-[#7A6F60]">Cho phép cộng đồng du khách xem và sao chép chuyến đi</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Modal Footer Controls */}
              <div className="pt-4 border-t border-[#1E1A15]/10 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsManualCreateOpen(false)}
                  className="px-5 py-2.5 rounded-sm bg-[#F2ECE1] hover:bg-[#E7DFD2] text-[#5A5145] font-bold text-sm transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-sm bg-clay-600 hover:bg-clay-700 text-white font-extrabold text-sm transition-colors cursor-pointer"
                >
                  Tạo Chuyến Đi Ngay 🎉
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CHỈNH SỬA TOÀN BỘ CHUYẾN ĐI */}
      <EditItineraryModal
        itinerary={editingItinerary}
        isOpen={Boolean(editingItinerary)}
        onClose={() => setEditingItinerary(null)}
        onSuccess={(updated) => {
          if (updated) {
            setItineraries(prev => prev.map(item => String(item.id) === String(updated.id) ? { ...item, ...updated } : item));
            if (selectedItinerary && String(selectedItinerary.id) === String(updated.id)) {
              setSelectedItinerary(prev => ({ ...prev, ...updated }));
            }
          }
        }}
      />
      <CrossPageHub currentPage="itineraries" />

      <AddToTripModal
        isOpen={Boolean(addPlaceTarget)}
        onClose={() => setAddPlaceTarget(null)}
        item={addPlaceTarget}
        itineraries={itineraries}
        onAddToTrip={handleAddSuggestedPlaceToTrip}
        onCreateNewTripWithItem={() => {
          setAddPlaceTarget(null);
          setIsManualModalOpen(true);
        }}
      />
    </div>
  );
};
