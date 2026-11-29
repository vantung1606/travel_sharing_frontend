import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  Check,
  ChevronDown,
  Compass,
  Copy,
  Heart,
  MapPin,
  MessageSquare,
  Search,
  Star
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useToast } from '../../../components/common/Toast';
import { itineraryApi, normalizeMediaUrl, placeApi, postApi } from '../../../services/api';
import './HomePage.css';

const HERO_BG = '/images/hero/ninh-binh.jpg';
const CTA_BG = '/images/login/travel_banner_2.jpg';
const FALLBACK_CITIES = ['Hà Nội', 'Đà Nẵng', 'Hội An', 'Đà Lạt', 'Phú Quốc'];

const REGIONS = [
  {
    id: 'north',
    label: 'Miền Bắc',
    lead: 'Núi đá vôi, đèo cao vùng biên và chiều sâu văn hóa nghìn năm.',
    cities: [
      { name: 'Hà Nội', note: 'Phố cổ, ẩm thực & bảo tàng' },
      { name: 'Ninh Bình', note: 'Tràng An, Tam Cốc & Hang Múa' },
      { name: 'Sa Pa', note: 'Fansipan & ruộng bậc thang' },
      { name: 'Hà Giang', note: 'Cao nguyên đá & đèo Mã Pí Lèng' },
    ],
  },
  {
    id: 'central',
    label: 'Miền Trung & Tây Nguyên',
    lead: 'Biển xanh miền Trung, phố cổ đèn lồng và cao nguyên thông reo.',
    cities: [
      { name: 'Đà Nẵng', note: 'Biển Mỹ Khê, Sơn Trà & Bà Nà' },
      { name: 'Hội An', note: 'Phố cổ, sông Hoài & làng nghề' },
      { name: 'Huế', note: 'Đại Nội, lăng tẩm & nhã nhạc' },
      { name: 'Đà Lạt', note: 'Đồi thông, quán cà phê & săn sương' },
    ],
  },
  {
    id: 'south',
    label: 'Miền Nam',
    lead: 'Đô thị năng động, đảo ngọc phương Nam và sông nước miệt vườn.',
    cities: [
      { name: 'TP. Hồ Chí Minh', note: 'Kiến trúc, cà phê & ẩm thực đêm' },
      { name: 'Phú Quốc', note: 'Bãi Sao, hoàng hôn & đảo xanh' },
      { name: 'Vũng Tàu', note: 'Biển gần phố & hải sản tươi' },
      { name: 'Cần Thơ', note: 'Chợ nổi Cái Răng & miệt vườn' },
    ],
  },
];

const BUDGET_TIERS = [
  { id: 'saver', label: 'Tiết kiệm', perDay: 650000, note: 'Homestay, xe máy/xe khách, quán địa phương' },
  { id: 'standard', label: 'Tiêu chuẩn', perDay: 1350000, note: 'Khách sạn 3★, di chuyển tiện nghi, điểm nổi bật' },
  { id: 'comfort', label: 'Thoải mái', perDay: 2600000, note: 'Resort/Boutique, trải nghiệm chọn lọc' },
];

const FAQS = [
  {
    q: 'Xem địa điểm và lập lịch trình trên Wayfare có mất phí không?',
    a: 'Hoàn toàn miễn phí. Bạn có thể tìm kiếm địa điểm, đọc bài viết cộng đồng, lưu nơi muốn đến và tạo lịch trình cá nhân không giới hạn.',
  },
  {
    q: 'Làm sao để đóng góp một địa điểm mới lên bản đồ?',
    a: 'Sau khi đăng nhập, vào mục Khám phá và chọn Đề xuất địa điểm. Hệ thống sẽ kiểm tra thông tin, tọa độ GPS và chuyển Quản trị viên duyệt hiển thị.',
  },
  {
    q: 'Có thể sao chép và chỉnh sửa lại lịch trình của người khác không?',
    a: 'Có. Bạn chỉ cần bấm Sao chép trên bất kỳ lịch trình công khai nào để lưu về tài khoản riêng và tự do đổi ngày hoặc thêm bớt điểm dừng.',
  },
  {
    q: 'Dữ liệu giữa bản Web và ứng dụng di động có đồng bộ không?',
    a: 'Tất cả địa điểm đã lưu, bài viết cộng đồng và lịch trình đều dùng chung một cơ sở dữ liệu nên đồng bộ tức thời giữa Web và Mobile App.',
  },
];

const money = value =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(Number(value));

const postImage = post =>
  post.images?.[0] || post.imageUrl || post.placeCoverImageUrl || post.sharedPost?.images?.[0];

const placeImage = place =>
  place?.imageUrl || place?.coverImageUrl || place?.images?.[0];

function Photo({ src, alt, className = '', eager = false }) {
  const [failedSrc, setFailedSrc] = useState(null);
  return src && failedSrc !== src ? (
    <img
      src={normalizeMediaUrl(src)}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      fetchpriority={eager ? 'high' : 'auto'}
      onError={() => setFailedSrc(src)}
    />
  ) : (
    <div
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={!alt || undefined}
      className={`wf-photo-fallback ${className}`}
    >
      <Compass aria-hidden="true" />
    </div>
  );
}

export const HomePage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { isLoggedIn, currentUser, setIsAuthModalOpen, openAIGeneratorWithItem } = useApp();

  const [query, setQuery] = useState('');
  const [heroCategory, setHeroCategory] = useState('all');
  const [places, setPlaces] = useState([]);
  const [stories, setStories] = useState([]);
  const [journeys, setJourneys] = useState([]);
  const [placeFilter, setPlaceFilter] = useState('all');
  const [activeRegion, setActiveRegion] = useState('north');
  const [budgetDays, setBudgetDays] = useState(3);
  const [budgetPeople, setBudgetPeople] = useState(2);
  const [budgetTierId, setBudgetTierId] = useState('standard');
  const [openFaq, setOpenFaq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [copied, setCopied] = useState({});
  const [pending, setPending] = useState({});
  const busy = useRef(new Set());

  useEffect(() => {
    let alive = true;
    setLoading(true);

    const loadPlaces = async () => {
      const featured = await placeApi.getFeaturedPlaces();
      if (featured.length >= 8) return featured;
      const paged = (await placeApi.getPlacesPaged({ page: 0, size: 32, status: 'ACTIVE' }))?.items || [];
      return [...featured, ...paged.filter(p => !featured.some(f => f.id === p.id))];
    };

    Promise.allSettled([
      loadPlaces(),
      postApi.getPosts({ email: currentUser?.email || '' }),
      itineraryApi.getAllItineraries(),
    ]).then(([placeResult, postResult, tripResult]) => {
      if (!alive) return;

      const livePlaces =
        placeResult.status === 'fulfilled' && Array.isArray(placeResult.value)
          ? placeResult.value.filter(p => p.id && p.status === 'ACTIVE')
          : [];

      const seenCities = new Set();
      const seenImages = new Set();
      const diverse = [];
      for (const place of livePlaces) {
        const cityKey = place.city || place.id;
        const imgKey = placeImage(place) || place.id;
        if (!seenCities.has(cityKey) && !seenImages.has(imgKey)) {
          seenCities.add(cityKey);
          seenImages.add(imgKey);
          diverse.push(place);
        }
      }
      const rest = livePlaces.filter(p => !diverse.includes(p));
      setPlaces([...diverse, ...rest].slice(0, 16));

      setStories(
        postResult.status === 'fulfilled' && Array.isArray(postResult.value)
          ? postResult.value
              .filter(p => p.id && p.visibility === 'PUBLIC' && p.status === 'ACTIVE')
              .sort((a, b) => Number(b.likeCount || 0) - Number(a.likeCount || 0))
              .slice(0, 3)
          : []
      );

      setJourneys(
        tripResult.status === 'fulfilled' && Array.isArray(tripResult.value)
          ? tripResult.value.filter(t => t.id && t.isPublic === true).slice(0, 3)
          : []
      );

      setLoading(false);
    });

    return () => {
      alive = false;
    };
  }, [retry, currentUser?.email]);

  // Báo cho navbar biết ảnh hero đã sẵn sàng để chuyển sang giao diện trong suốt.
  useEffect(() => {
    window.dispatchEvent(new Event('wayfare:hero-ready'));
    return () => {
      window.dispatchEvent(new Event('wayfare:hero-gone'));
    };
  }, []);

  useEffect(() => {
    document.title = 'Wayfare — Khám phá Việt Nam từ trải nghiệm thật';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        'Wayfare là nơi du khách Việt chia sẻ địa điểm thật, ảnh thật và lịch trình từng ngày. Tìm nơi để đi, đọc chuyện đường và lấy lịch trình có sẵn.'
      );
    }

    const origin = window.location.origin;
    const schema = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: 'Wayfare',
          url: `${origin}/`,
          inLanguage: 'vi-VN',
          potentialAction: {
            '@type': 'SearchAction',
            target: `${origin}/explore?keyword={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        },
        ...(places.length > 0
          ? [
              {
                '@type': 'ItemList',
                name: 'Điểm đến du lịch nổi bật trên Wayfare',
                itemListElement: places.slice(0, 8).map((place, index) => ({
                  '@type': 'ListItem',
                  position: index + 1,
                  name: place.name,
                  url: `${origin}/places/${place.id}`,
                })),
              },
            ]
          : []),
        {
          '@type': 'FAQPage',
          mainEntity: FAQS.map(item => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        },
      ],
    };

    const scriptId = 'wayfare-home-jsonld';
    let scriptEl = document.getElementById(scriptId);
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(schema);

    return () => {
      const existing = document.getElementById(scriptId);
      if (existing) existing.remove();
    };
  }, [places]);

  const placeCategories = useMemo(() => {
    const cats = [...new Set(places.map(p => p.category).filter(Boolean))].slice(0, 6);
    return ['all', ...cats];
  }, [places]);

  const visiblePlaces = useMemo(() => {
    const list = placeFilter === 'all' ? places : places.filter(p => p.category === placeFilter);
    return list.slice(0, 9);
  }, [places, placeFilter]);

  const quickCities = useMemo(() => {
    const fromData = [...new Set(places.map(p => p.city).filter(Boolean))].slice(0, 5);
    return fromData.length ? fromData : FALLBACK_CITIES;
  }, [places]);

  const currentRegion = useMemo(
    () => REGIONS.find(r => r.id === activeRegion) || REGIONS[0],
    [activeRegion]
  );

  const currentTier = useMemo(
    () => BUDGET_TIERS.find(t => t.id === budgetTierId) || BUDGET_TIERS[1],
    [budgetTierId]
  );

  const estimatedBudget = useMemo(
    () => budgetDays * budgetPeople * currentTier.perDay,
    [budgetDays, budgetPeople, currentTier]
  );

  const requireAuth = () => {
    if (isLoggedIn) return true;
    toast.info('Đăng nhập để lưu những trải nghiệm và lịch trình của riêng bạn.');
    setIsAuthModalOpen(true);
    return false;
  };

  const toggleStoryReaction = async (story, type) => {
    if (!requireAuth()) return;
    const key = `${type}-${story.id}`;
    if (busy.current.has(key)) return;
    busy.current.add(key);

    const isLike = type === 'like';
    const flag = isLike ? 'isLiked' : 'isBookmarked';
    const next = !story[flag];

    setPending(prev => ({ ...prev, [key]: true }));
    setStories(prev =>
      prev.map(item =>
        item.id !== story.id
          ? item
          : {
              ...item,
              [flag]: next,
              ...(isLike ? { likeCount: Math.max(0, Number(item.likeCount || 0) + (next ? 1 : -1)) } : {}),
            }
      )
    );

    try {
      await (isLike ? postApi.likePost(story.id) : postApi.bookmarkPost(story.id));
      if (!isLike) toast.success(next ? 'Đã lưu vào bộ sưu tập của bạn.' : 'Đã bỏ lưu bài viết.');
    } catch {
      setStories(prev =>
        prev.map(item =>
          item.id !== story.id
            ? item
            : {
                ...item,
                [flag]: !next,
                ...(isLike ? { likeCount: Math.max(0, Number(item.likeCount || 0) + (next ? -1 : 1)) } : {}),
              }
        )
      );
      toast.error('Không thể cập nhật lúc này. Vui lòng thử lại.');
    } finally {
      busy.current.delete(key);
      setPending(prev => ({ ...prev, [key]: false }));
    }
  };

  const copyJourney = async journey => {
    if (!requireAuth()) return;
    if (busy.current.has(journey.id) || copied[journey.id]) return;
    busy.current.add(journey.id);
    setPending(prev => ({ ...prev, [journey.id]: true }));
    try {
      await itineraryApi.copyItinerary(journey.id);
      setCopied(prev => ({ ...prev, [journey.id]: true }));
      toast.success(`Đã lưu lịch trình "${journey.title}" vào hồ sơ của bạn.`);
    } catch {
      toast.error('Chưa thể sao chép lịch trình này. Bạn hãy thử lại sau.');
    } finally {
      busy.current.delete(journey.id);
      setPending(prev => ({ ...prev, [journey.id]: false }));
    }
  };

  const handleSearch = event => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('keyword', query.trim());
    if (heroCategory !== 'all') params.set('category', heroCategory);
    const qs = params.toString();
    navigate(qs ? `/explore?${qs}` : '/explore');
  };

  return (
    <main className="wf-home">
      {/* =================================================================
          HERO — ảnh tràn toàn màn hình, nằm dưới navbar trong suốt
      ================================================================= */}
      <section className="wf-hero" aria-labelledby="wf-hero-title">
        <div className="wf-hero-media">
          <img
            src={HERO_BG}
            alt="Núi đá vôi và dòng sông ở Ninh Bình"
            loading="eager"
            fetchpriority="high"
          />
        </div>
        <div className="wf-hero-veil" aria-hidden="true" />

        <div className="wf-container wf-hero-inner">
          <div className="wf-hero-copy">
            <h1 id="wf-hero-title">Khám phá Việt Nam từ trải nghiệm thật.</h1>
            <p>
              Tìm điểm đến có tọa độ rõ ràng, đọc nhật ký từ người đã đi và lưu lịch trình chi tiết từng ngày.
            </p>
          </div>

          <form className="wf-search" onSubmit={handleSearch} role="search" aria-label="Tìm điểm đến">
            <div className="wf-search-field">
              <Search size={19} aria-hidden="true" />
              <label htmlFor="wf-search-input" className="wf-sr-only">
                Tìm địa điểm hoặc tỉnh thành
              </label>
              <input
                id="wf-search-input"
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Tìm thành phố, bãi biển, quán cà phê…"
              />
            </div>

            <span className="wf-search-divider" aria-hidden="true" />

            <div className="wf-search-cat">
              <label htmlFor="wf-hero-category" className="wf-sr-only">
                Chọn loại hình
              </label>
              <select
                id="wf-hero-category"
                value={heroCategory}
                onChange={e => setHeroCategory(e.target.value)}
              >
                <option value="all">Mọi loại hình</option>
                {placeCategories
                  .filter(c => c !== 'all')
                  .map(cat => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
              </select>
            </div>

            <button type="submit" className="wf-search-submit">
              <span>Tìm</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>

          <div className="wf-quick" aria-label="Tìm nhanh theo tỉnh thành">
            <span>Phổ biến</span>
            {quickCities.map(city => (
              <button
                key={city}
                type="button"
                onClick={() => navigate(`/explore?keyword=${encodeURIComponent(city)}`)}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        <p className="wf-hero-caption">Ninh Bình, Việt Nam</p>
      </section>

      {/* =================================================================
          CỔNG LIÊN KẾT HỆ SINH THÁI WAYFARE (KHÁM PHÁ · CỘNG ĐỒNG · LỊCH TRÌNH · KẾT NỐI)
      ================================================================= */}
      <section className="wf-hub-strip" aria-label="Điều hướng nhanh các tính năng Wayfare">
        <div className="wf-container wf-hub-grid">
          <Link to="/explore" className="wf-hub-card">
            <span className="wf-hub-icon" aria-hidden="true">
              <MapPin size={18} />
            </span>
            <div>
              <strong>Bản đồ Khám phá</strong>
              <span>{places.length ? `${places.length}+ tọa độ nổi bật đang mở` : 'Tra cứu địa điểm & GPS'}</span>
            </div>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>

          <Link to="/community" className="wf-hub-card">
            <span className="wf-hub-icon" aria-hidden="true">
              <Compass size={18} />
            </span>
            <div>
              <strong>Nhật ký Cộng đồng</strong>
              <span>{stories.length ? 'Bài viết thực tế mới nhất' : 'Đọc review & chia sẻ ảnh'}</span>
            </div>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>

          <Link to="/itineraries" className="wf-hub-card">
            <span className="wf-hub-icon" aria-hidden="true">
              <CalendarDays size={18} />
            </span>
            <div>
              <strong>Lịch trình &amp; Ngân sách</strong>
              <span>{journeys.length ? `${journeys.length} hành trình mẫu công khai` : 'Lập kế hoạch từng ngày'}</span>
            </div>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>

          <Link to="/messages" className="wf-hub-card">
            <span className="wf-hub-icon" aria-hidden="true">
              <MessageSquare size={18} />
            </span>
            <div>
              <strong>Trò chuyện Du khách</strong>
              <span>Kết nối &amp; chia sẻ lịch trình nhóm</span>
            </div>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* =================================================================
          ĐIỂM ĐẾN
      ================================================================= */}
      <section className="wf-section" aria-labelledby="wf-places-title">
        <div className="wf-container">
          <div className="wf-section-head">
            <div>
              <h2 id="wf-places-title">Điểm đến</h2>
              <p>Những nơi cộng đồng ghé nhiều và đánh giá cao.</p>
            </div>
            <Link to="/explore" className="wf-text-link">
              <span>Xem tất cả</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {placeCategories.length > 1 && (
            <div className="wf-filters" role="group" aria-label="Lọc theo loại hình">
              {placeCategories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  className={`wf-filter ${placeFilter === cat ? 'is-active' : ''}`}
                  aria-pressed={placeFilter === cat}
                  onClick={() => setPlaceFilter(cat)}
                >
                  {cat === 'all' ? 'Tất cả' : cat}
                </button>
              ))}
            </div>
          )}

          {visiblePlaces.length ? (
            <div className="wf-places">
              {visiblePlaces.map((place, index) => (
                <Link
                  key={place.id}
                  to={`/places/${place.id}`}
                  className={`wf-place ${index === 0 ? 'is-lead' : ''}`}
                >
                  <Photo src={placeImage(place)} alt={`${place.name}${place.city ? `, ${place.city}` : ''}`} />
                  <span className="wf-place-veil" aria-hidden="true" />
                  {Number(place.averageRating) > 0 && (
                    <span
                      className="wf-place-rating"
                      aria-label={`Đánh giá ${Number(place.averageRating).toFixed(1)} trên 5`}
                    >
                      <Star size={13} fill="currentColor" aria-hidden="true" />
                      {Number(place.averageRating).toFixed(1)}
                    </span>
                  )}
                  <span className="wf-place-caption">
                    <span className="wf-place-name">{place.name}</span>
                    <span className="wf-place-city">{place.city || 'Việt Nam'}</span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="wf-empty" role="status">
              <p>{loading ? 'Đang tải điểm đến…' : 'Chưa có điểm đến nào được đăng tải.'}</p>
              {!loading && (
                <button type="button" className="wf-btn-outline" onClick={() => setRetry(v => v + 1)}>
                  Thử lại
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* =================================================================
          BÀI VIẾT CỘNG ĐỒNG
      ================================================================= */}
      {stories.length > 0 && (
        <section className="wf-section wf-section-alt" aria-labelledby="wf-stories-title">
          <div className="wf-container">
            <div className="wf-section-head">
              <div>
                <h2 id="wf-stories-title">Từ cộng đồng</h2>
                <p>Bài viết từ những người vừa đi về.</p>
              </div>
              <Link to="/community" className="wf-text-link">
                <span>Vào cộng đồng</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>

            <div className="wf-stories">
              {stories.map(story => (
                <article key={story.id} className="wf-story">
                  <Link to={`/community?post=${story.id}`} className="wf-story-media">
                    <Photo src={postImage(story)} alt={story.title || story.authorName || 'Bài viết du lịch'} />
                  </Link>

                  <h3>
                    <Link to={`/community?post=${story.id}`}>
                      {story.title || 'Chuyến đi của một thành viên'}
                    </Link>
                  </h3>

                  <div className="wf-story-meta">
                    <span>{story.authorName || 'Thành viên Wayfare'}</span>
                    <span className="wf-story-actions">
                      <button
                        type="button"
                        className={`wf-icon-btn ${story.isLiked ? 'is-liked' : ''}`}
                        disabled={pending[`like-${story.id}`]}
                        aria-pressed={!!story.isLiked}
                        aria-label={`Thích bài viết (${story.likeCount || 0})`}
                        onClick={() => toggleStoryReaction(story, 'like')}
                      >
                        <Heart size={15} fill={story.isLiked ? 'currentColor' : 'none'} aria-hidden="true" />
                        <span>{story.likeCount || 0}</span>
                      </button>
                      <button
                        type="button"
                        className={`wf-icon-btn ${story.isBookmarked ? 'is-saved' : ''}`}
                        disabled={pending[`bookmark-${story.id}`]}
                        aria-pressed={!!story.isBookmarked}
                        aria-label="Lưu bài viết"
                        onClick={() => toggleStoryReaction(story, 'bookmark')}
                      >
                        <Bookmark size={15} fill={story.isBookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
                      </button>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* =================================================================
          LỊCH TRÌNH CÓ SẴN
      ================================================================= */}
      {journeys.length > 0 && (
        <section className="wf-section" aria-labelledby="wf-trips-title">
          <div className="wf-container wf-trips-layout">
            <div className="wf-trips-intro">
              <h2 id="wf-trips-title">Lịch trình có sẵn</h2>
              <p>Sao chép một lịch trình, đổi ngày và thêm bớt điểm dừng theo ý bạn.</p>
              <Link to="/itineraries" className="wf-text-link">
                <span>Quản lý lịch trình</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>

            <div className="wf-trips">
              {journeys.map(journey => (
                <article key={journey.id} className="wf-trip">
                  <Link to={`/itineraries?id=${journey.id}`} className="wf-trip-thumb">
                    <Photo src={journey.coverImageUrl} alt={journey.title} />
                  </Link>

                  <div className="wf-trip-main">
                    <h3>
                      <Link to={`/itineraries?id=${journey.id}`}>{journey.title}</Link>
                    </h3>
                    <p className="wf-trip-meta">
                      {journey.durationDays ? `${journey.durationDays} ngày` : 'Lịch trình'}
                      <span aria-hidden="true"> · </span>
                      {journey.destination || 'Việt Nam'}
                      {journey.estimatedBudget > 0 && (
                        <>
                          <span aria-hidden="true"> · </span>
                          {money(journey.estimatedBudget)}
                        </>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="wf-trip-copy"
                    disabled={pending[journey.id] || copied[journey.id]}
                    onClick={() => copyJourney(journey)}
                  >
                    {copied[journey.id] ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                    <span>{copied[journey.id] ? 'Đã lưu' : 'Sao chép'}</span>
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* =================================================================
          3 MIỀN VIỆT NAM — GỢI Ý THEO VÙNG
      ================================================================= */}
      <section className="wf-section wf-section-alt" aria-labelledby="wf-regions-title">
        <div className="wf-container">
          <div className="wf-section-head">
            <div>
              <h2 id="wf-regions-title">Ba miền Việt Nam</h2>
              <p>Chọn vùng miền để mở nhanh danh sách điểm đến thực tế theo từng địa phương.</p>
            </div>
            <div className="wf-filters" role="tablist" aria-label="Chọn vùng miền">
              {REGIONS.map(region => (
                <button
                  key={region.id}
                  type="button"
                  role="tab"
                  aria-selected={activeRegion === region.id}
                  className={`wf-filter ${activeRegion === region.id ? 'is-active' : ''}`}
                  onClick={() => setActiveRegion(region.id)}
                >
                  {region.label}
                </button>
              ))}
            </div>
          </div>

          <div className="wf-region-box">
            <div className="wf-region-summary">
              <h3>{currentRegion.label}</h3>
              <p>{currentRegion.lead}</p>
              <Link
                to={`/explore?keyword=${encodeURIComponent(currentRegion.cities[0].name)}`}
                className="wf-text-link"
              >
                <span>Khám phá {currentRegion.label}</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>

            <div className="wf-region-cities">
              {currentRegion.cities.map((city, idx) => (
                <Link
                  key={city.name}
                  to={`/explore?keyword=${encodeURIComponent(city.name)}`}
                  className="wf-region-city"
                >
                  <span className="wf-region-num">0{idx + 1}</span>
                  <div>
                    <strong>{city.name}</strong>
                    <span>{city.note}</span>
                  </div>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          ƯỚC TÍNH NGÂN SÁCH CHUYẾN ĐI
      ================================================================= */}
      <section className="wf-section" aria-labelledby="wf-budget-title">
        <div className="wf-container wf-budget-layout">
          <div className="wf-budget-controls">
            <div className="wf-section-head">
              <div>
                <h2 id="wf-budget-title">Ước tính nhanh ngân sách</h2>
                <p>Chọn số ngày, số người và mức chi tiêu để hình dung tổng chi phí trước khi lên lịch.</p>
              </div>
            </div>

            <div className="wf-budget-row">
              <span className="wf-budget-label">Thời lượng</span>
              <div className="wf-filters">
                {[2, 3, 4, 5].map(days => (
                  <button
                    key={days}
                    type="button"
                    className={`wf-filter ${budgetDays === days ? 'is-active' : ''}`}
                    onClick={() => setBudgetDays(days)}
                  >
                    {days}N{days - 1}Đ
                  </button>
                ))}
              </div>
            </div>

            <div className="wf-budget-row">
              <span className="wf-budget-label">Số người</span>
              <div className="wf-filters">
                {[1, 2, 4, 6].map(people => (
                  <button
                    key={people}
                    type="button"
                    className={`wf-filter ${budgetPeople === people ? 'is-active' : ''}`}
                    onClick={() => setBudgetPeople(people)}
                  >
                    {people} người
                  </button>
                ))}
              </div>
            </div>

            <div className="wf-budget-row">
              <span className="wf-budget-label">Mức chi tiêu</span>
              <div className="wf-tier-list">
                {BUDGET_TIERS.map(tier => (
                  <button
                    key={tier.id}
                    type="button"
                    className={`wf-tier-btn ${budgetTierId === tier.id ? 'is-active' : ''}`}
                    onClick={() => setBudgetTierId(tier.id)}
                  >
                    <strong>{tier.label}</strong>
                    <span>{money(tier.perDay)}/người/ngày</span>
                    <small>{tier.note}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <aside className="wf-budget-card" aria-label="Kết quả ước tính ngân sách">
            <span className="wf-budget-kicker">Dự toán tham khảo</span>
            <strong className="wf-budget-total">{money(estimatedBudget)}</strong>
            <p className="wf-budget-desc">
              Cho {budgetPeople} người trong {budgetDays} ngày {budgetDays - 1} đêm theo mức {currentTier.label} (~{money(estimatedBudget / budgetPeople)}/người).
            </p>
            <button
              type="button"
              className="wf-btn wf-btn-solid"
              onClick={() => openAIGeneratorWithItem(null)}
            >
              <span>Lập lịch trình theo mức này</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </aside>
        </div>
      </section>

      {/* =================================================================
          CÂU HỎI THƯỜNG GẶP
      ================================================================= */}
      <section className="wf-section wf-section-alt" aria-labelledby="wf-faq-title">
        <div className="wf-container wf-faq-layout">
          <div className="wf-trips-intro">
            <h2 id="wf-faq-title">Câu hỏi thường gặp</h2>
            <p>Giải đáp nhanh về cách tìm địa điểm, đóng góp bài viết và đồng bộ lịch trình trên Wayfare.</p>
          </div>

          <div className="wf-faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className={`wf-faq-item ${isOpen ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className="wf-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown size={17} aria-hidden="true" />
                  </button>
                  {isOpen && <p className="wf-faq-answer">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =================================================================
          CTA CUỐI TRANG
      ================================================================= */}
      <section className="wf-cta" aria-labelledby="wf-cta-title">
        <img src={CTA_BG} alt="Cầu Vàng trên núi Bà Nà, Đà Nẵng" loading="lazy" />
        <span className="wf-cta-veil" aria-hidden="true" />
        <div className="wf-container wf-cta-inner">
          <h2 id="wf-cta-title">Chuyến đi tiếp theo bắt đầu từ đây.</h2>
          <div className="wf-cta-actions">
            <Link to="/explore" className="wf-btn wf-btn-solid">
              <span>Mở bản đồ</span>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <button
              type="button"
              className="wf-btn wf-btn-ghost"
              onClick={() => openAIGeneratorWithItem(null)}
            >
              <CalendarDays size={17} aria-hidden="true" />
              <span>Lập lịch trình</span>
            </button>
          </div>
        </div>
      </section>
    </main>
  );
};

export default HomePage;
