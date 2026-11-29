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
  Search,
  ShieldCheck,
  Star,
  Users
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useToast } from '../../../components/common/Toast';
import { itineraryApi, normalizeMediaUrl, placeApi, postApi } from '../../../services/api';
import './HomePage.css';

const HERO_BG = '/images/hero/ninh-binh.jpg';
const MID_BANNER_BG = '/images/login/travel_banner_2.jpg';
const FINAL_BANNER_BG = '/images/hero/nui-may.jpg';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Tìm điểm đến phù hợp',
    desc: 'Tra cứu theo tỉnh thành, loại hình du lịch hoặc mức ngân sách dự kiến ngay trên bản đồ.',
  },
  {
    step: '02',
    title: 'Xem đánh giá & nhật ký thật',
    desc: 'Đọc trải nghiệm thực tế, hình ảnh và lưu ý đường đi từ những du khách đã trực tiếp ghé thăm.',
  },
  {
    step: '03',
    title: 'Lưu & tùy chỉnh lịch trình',
    desc: 'Sao chép hành trình mẫu về tài khoản cá nhân hoặc tự lập kế hoạch chi tiết từng ngày.',
  },
];

const FAQS = [
  {
    q: 'Sử dụng Wayfare để xem địa điểm và lập lịch trình có mất phí không?',
    a: 'Hoàn toàn miễn phí. Bạn có thể tìm kiếm địa điểm, đọc bài viết cộng đồng, lưu điểm muốn đến và tạo lịch trình cá nhân mà không mất bất kỳ khoản phí nào.',
  },
  {
    q: 'Làm thế nào để đóng góp một địa điểm du lịch mới lên bản đồ?',
    a: 'Sau khi đăng nhập, bạn vào trang Khám phá và chọn nút Đề xuất địa điểm. Hệ thống sẽ thẩm định sơ bộ thông tin, tọa độ GPS và chuyển Quản trị viên phê duyệt hiển thị.',
  },
  {
    q: 'Tôi có thể sao chép và chỉnh sửa lịch trình của người khác không?',
    a: 'Có. Với các lịch trình công khai, bạn chỉ cần nhấn nút Sao chép về hồ sơ để lưu thành bản riêng và tự do thêm, bớt điểm dừng hoặc đổi ngày khởi hành.',
  },
  {
    q: 'Dữ liệu trên Wayfare có đồng bộ giữa Web và ứng dụng di động không?',
    a: 'Tất cả dữ liệu địa điểm, bài viết cộng đồng, danh sách yêu thích và lịch trình đều được lưu trữ tập trung và đồng bộ theo thời gian thực giữa Web và Mobile App.',
  },
];

const money = value =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0
  }).format(Number(value));

const excerpt = (text, length = 130) => {
  const plain = String(text || '').replace(/<[^>]*>/g, '').trim();
  return plain.length > length ? `${plain.slice(0, length).trimEnd()}…` : plain;
};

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
      className={`biz-photo-fallback ${className}`}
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
  const [places, setPlaces] = useState([]);
  const [stories, setStories] = useState([]);
  const [journeys, setJourneys] = useState([]);
  const [placeFilter, setPlaceFilter] = useState('all');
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
      itineraryApi.getAllItineraries()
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
      setPlaces([...diverse, ...rest].slice(0, 12));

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

  // SEO Metadata + Schema.org JSON-LD (WebSite, ItemList, FAQPage)
  useEffect(() => {
    document.title = 'Wayfare — Nền tảng Khám phá Điểm đến, Nhật ký & Lịch trình Du lịch Việt Nam';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        'Wayfare là nền tảng du lịch cộng đồng Việt Nam: tìm kiếm địa điểm xác thực, đọc nhật ký hành trình thực tế, sao chép lịch trình mẫu và lập kế hoạch chuyến đi.'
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
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.a,
            },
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
    const cats = [...new Set(places.map(p => p.category).filter(Boolean))].slice(0, 5);
    return ['all', ...cats];
  }, [places]);

  const visiblePlaces = useMemo(() => {
    const list = placeFilter === 'all' ? places : places.filter(p => p.category === placeFilter);
    return list.slice(0, 8);
  }, [places, placeFilter]);

  const quickCities = useMemo(
    () => [...new Set(places.map(p => p.city).filter(Boolean))].slice(0, 5),
    [places]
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
              ...(isLike ? { likeCount: Math.max(0, Number(item.likeCount || 0) + (next ? 1 : -1)) } : {})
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
                ...(isLike ? { likeCount: Math.max(0, Number(item.likeCount || 0) + (next ? -1 : 1)) } : {})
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
    const q = query.trim();
    navigate(q ? `/explore?keyword=${encodeURIComponent(q)}` : '/explore');
  };

  return (
    <main className="biz-root">
      {/* 1. FULL-BLEED FULL-PAGE HERO BACKDROP */}
      <section className="biz-hero" aria-labelledby="biz-hero-title">
        <div className="biz-hero-bg">
          <img
            src={HERO_BG}
            alt="Phong cảnh non nước Việt Nam toàn cảnh"
            loading="eager"
            fetchpriority="high"
          />
          <div className="biz-hero-scrim" aria-hidden="true" />
        </div>

        <div className="biz-container biz-hero-inner">
          <div className="biz-hero-content">
            <span className="biz-eyebrow-pill">Nền tảng du lịch cộng đồng Việt Nam</span>
            <h1 id="biz-hero-title">
              Khám phá điểm đến chuẩn xác &amp; lên kế hoạch chuyến đi trọn vẹn
            </h1>
            <p className="biz-hero-lead">
              Tìm kiếm hàng trăm tọa độ du lịch thực tế, tham khảo nhật ký hành trình từ người bản địa và sao chép lịch trình chi tiết từng ngày.
            </p>

            <form className="biz-search-bar" onSubmit={handleSearch} role="search" aria-label="Tìm kiếm điểm đến">
              <label htmlFor="biz-search-input" className="sr-only">Tìm địa điểm hoặc tỉnh thành</label>
              <div className="biz-search-field">
                <Search size={19} aria-hidden="true" />
                <input
                  id="biz-search-input"
                  type="search"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Nhập tên địa điểm, thành phố bạn muốn đến..."
                />
              </div>
              <button type="submit" className="biz-btn-primary">
                <span>Tìm kiếm ngay</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>

            {quickCities.length > 0 && (
              <div className="biz-quick-row" aria-label="Tìm nhanh theo tỉnh thành">
                <span>Phổ biến:</span>
                {quickCities.map(city => (
                  <button
                    key={city}
                    type="button"
                    className="biz-city-pill"
                    onClick={() => navigate(`/explore?keyword=${encodeURIComponent(city)}`)}
                  >
                    {city}
                  </button>
                ))}
              </div>
            )}

            <div className="biz-hero-cta-row">
              <Link to="/explore" className="biz-btn-outline-light">
                <MapPin size={16} aria-hidden="true" />
                <span>Mở bản đồ khám phá</span>
              </Link>
              <button
                type="button"
                className="biz-btn-outline-light"
                onClick={() => openAIGeneratorWithItem(null)}
              >
                <CalendarDays size={16} aria-hidden="true" />
                <span>Tạo lịch trình mới</span>
              </button>
            </div>
          </div>

          {/* Commercial Trust Bar anchored at bottom of Hero */}
          <div className="biz-trust-bar">
            <div className="biz-trust-item">
              <MapPin size={20} aria-hidden="true" />
              <div>
                <strong>Tọa độ xác thực</strong>
                <span>Địa điểm có GPS &amp; đánh giá thật</span>
              </div>
            </div>
            <div className="biz-trust-item">
              <Users size={20} aria-hidden="true" />
              <div>
                <strong>Cộng đồng chia sẻ</strong>
                <span>Kinh nghiệm thực tế từ người đã đi</span>
              </div>
            </div>
            <div className="biz-trust-item">
              <CalendarDays size={20} aria-hidden="true" />
              <div>
                <strong>Lịch trình chi tiết</strong>
                <span>Sao chép và tùy biến theo ngân sách</span>
              </div>
            </div>
            <div className="biz-trust-item">
              <ShieldCheck size={20} aria-hidden="true" />
              <div>
                <strong>Đồng bộ đa nền tảng</strong>
                <span>Liền mạch giữa Web &amp; Mobile App</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED DESTINATIONS (8 CARDS + CATEGORY FILTER) */}
      <section className="biz-section" aria-labelledby="biz-places-title">
        <div className="biz-container">
          <div className="biz-section-head">
            <div>
              <span className="biz-section-tag">Điểm đến nổi bật</span>
              <h2 id="biz-places-title">Địa điểm được du khách quan tâm nhất</h2>
              <p className="biz-section-sub">
                Chọn lọc từ các danh thắng, homestay, quán cà phê và điểm ăn uống có đánh giá thực tế trên hệ thống.
              </p>
            </div>
            <Link to="/explore" className="biz-btn-secondary">
              <span>Xem toàn bộ địa điểm</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {placeCategories.length > 1 && (
            <div className="biz-filter-bar" role="group" aria-label="Lọc điểm đến theo danh mục">
              {placeCategories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  className={`biz-filter-btn ${placeFilter === cat ? 'is-active' : ''}`}
                  onClick={() => setPlaceFilter(cat)}
                >
                  {cat === 'all' ? 'Tất cả danh mục' : cat}
                </button>
              ))}
            </div>
          )}

          {visiblePlaces.length ? (
            <div className="biz-places-grid">
              {visiblePlaces.map(place => (
                <Link key={place.id} to={`/places/${place.id}`} className="biz-place-card">
                  <div className="biz-place-media">
                    <Photo src={placeImage(place)} alt={`${place.name} - ${place.city || 'Việt Nam'}`} />
                    {Number(place.averageRating) > 0 && (
                      <span className="biz-rating-badge">
                        <Star size={13} fill="currentColor" aria-hidden="true" />
                        {Number(place.averageRating).toFixed(1)}
                      </span>
                    )}
                  </div>
                  <div className="biz-place-body">
                    <div className="biz-place-top-meta">
                      <span>{place.city || 'Việt Nam'}</span>
                      <span>·</span>
                      <span>{place.category || 'Khám phá'}</span>
                    </div>
                    <h3>{place.name}</h3>
                    {place.address && <p className="biz-place-addr">{excerpt(place.address, 68)}</p>}
                    <div className="biz-place-foot">
                      <span className="biz-place-price">
                        {Number(place.ticketPrice) > 0 ? money(place.ticketPrice) : 'Miễn phí / Tham khảo'}
                      </span>
                      <span className="biz-place-cta">Xem chi tiết →</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="biz-empty" role="status">
              <Compass size={22} aria-hidden="true" />
              <p>{loading ? 'Đang tải danh sách địa điểm…' : 'Chưa có dữ liệu địa điểm phù hợp.'}</p>
              {!loading && (
                <button type="button" className="biz-btn-secondary" onClick={() => setRetry(v => v + 1)}>
                  Tải lại
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 3. HOW IT WORKS (BASIC COMMERCIAL 3-STEP FLOW) */}
      <section className="biz-section biz-section-soft" aria-labelledby="biz-steps-title">
        <div className="biz-container">
          <div className="biz-section-head is-centered">
            <div>
              <span className="biz-section-tag">Quy trình đơn giản</span>
              <h2 id="biz-steps-title">Chuẩn bị chuyến đi chỉ với 3 bước rõ ràng</h2>
              <p className="biz-section-sub">
                Từ lúc tìm ý tưởng đến khi có lịch trình hoàn chỉnh trong tay, mọi thao tác đều trực quan và đồng bộ.
              </p>
            </div>
          </div>

          <div className="biz-steps-grid">
            {HOW_IT_WORKS.map(item => (
              <div key={item.step} className="biz-step-card">
                <span className="biz-step-num">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. FULL-BLEED MID-PAGE SCENIC BANNER */}
      <section className="biz-full-banner" aria-label="Cộng đồng chia sẻ du lịch Wayfare">
        <div className="biz-full-banner-bg">
          <img src={MID_BANNER_BG} alt="Cảnh quan du lịch Việt Nam nhìn từ trên cao" loading="lazy" />
          <div className="biz-full-banner-scrim" aria-hidden="true" />
        </div>
        <div className="biz-container biz-full-banner-inner">
          <div className="biz-full-banner-copy">
            <span className="biz-eyebrow-pill">Cộng đồng &amp; Đóng góp</span>
            <h2>Hàng nghìn góc nhìn thực tế từ những người yêu xê dịch</h2>
            <p>
              Bạn vừa khám phá một quán cà phê yên tĩnh hay một cung đường đẹp? Hãy chia sẻ bài viết hoặc đề xuất tọa độ mới để giúp cộng đồng có thêm lựa chọn chất lượng.
            </p>
            <div className="biz-full-banner-actions">
              <Link to="/community" className="biz-btn-primary">
                <span>Đọc nhật ký cộng đồng</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link to="/explore" className="biz-btn-outline-light">
                <span>Đề xuất địa điểm mới</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. COMMUNITY STORIES */}
      <section className="biz-section" aria-labelledby="biz-stories-title">
        <div className="biz-container">
          <div className="biz-section-head">
            <div>
              <span className="biz-section-tag">Nhật ký hành trình</span>
              <h2 id="biz-stories-title">Bài viết nổi bật từ cộng đồng</h2>
              <p className="biz-section-sub">
                Cập nhật kinh nghiệm đi lại, ăn uống, chi phí và thời điểm đẹp nhất từ các thành viên.
              </p>
            </div>
            <Link to="/community" className="biz-btn-secondary">
              <span>Vào cộng đồng</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {stories.length ? (
            <div className="biz-stories-grid">
              {stories.map(story => (
                <article key={story.id} className="biz-story-card">
                  <Link to={`/community?post=${story.id}`} className="biz-story-media">
                    <Photo src={postImage(story)} alt={story.title || story.authorName || 'Bài viết du lịch'} />
                    {story.category && <span className="biz-story-cat">{story.category}</span>}
                  </Link>
                  <div className="biz-story-body">
                    <div className="biz-story-author">
                      {story.authorAvatar ? (
                        <img src={normalizeMediaUrl(story.authorAvatar)} alt={story.authorName || ''} className="biz-avatar" loading="lazy" />
                      ) : (
                        <span className="biz-avatar biz-avatar-fallback" aria-hidden="true">
                          {(story.authorName || 'W').slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <strong>{story.authorName || 'Thành viên Wayfare'}</strong>
                        {story.location && <span> · {story.location}</span>}
                      </div>
                    </div>
                    <h3>
                      <Link to={`/community?post=${story.id}`}>
                        {story.title || excerpt(story.content, 72)}
                      </Link>
                    </h3>
                    {story.content && <p>{excerpt(story.content, 115)}</p>}
                    <div className="biz-story-foot">
                      <Link to={`/community?post=${story.id}`} className="biz-inline-link">
                        <span>Đọc bài viết</span>
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                      <div className="biz-reaction-row">
                        <button
                          type="button"
                          className={`biz-icon-btn ${story.isLiked ? 'is-liked' : ''}`}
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
                          className={`biz-icon-btn ${story.isBookmarked ? 'is-saved' : ''}`}
                          disabled={pending[`bookmark-${story.id}`]}
                          aria-pressed={!!story.isBookmarked}
                          aria-label="Lưu bài viết"
                          onClick={() => toggleStoryReaction(story, 'bookmark')}
                        >
                          <Bookmark size={15} fill={story.isBookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="biz-empty" role="status">
              <Compass size={22} aria-hidden="true" />
              <p>{loading ? 'Đang tải bài viết cộng đồng…' : 'Chưa có bài viết công khai.'}</p>
            </div>
          )}
        </div>
      </section>

      {/* 6. CURATED ITINERARIES */}
      <section className="biz-section biz-section-soft" aria-labelledby="biz-trips-title">
        <div className="biz-container">
          <div className="biz-section-head">
            <div>
              <span className="biz-section-tag">Lịch trình mẫu</span>
              <h2 id="biz-trips-title">Hành trình gợi ý sẵn sàng sử dụng</h2>
              <p className="biz-section-sub">
                Xem trước chi phí dự kiến, số ngày và các điểm dừng chân, sau đó sao chép về hồ sơ để tùy chỉnh.
              </p>
            </div>
            <Link to="/itineraries" className="biz-btn-secondary">
              <span>Quản lý lịch trình</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {journeys.length ? (
            <div className="biz-trips-grid">
              {journeys.map(journey => (
                <article key={journey.id} className="biz-trip-card">
                  <Link to={`/itineraries?id=${journey.id}`} className="biz-trip-media">
                    <Photo src={journey.coverImageUrl} alt={journey.title} />
                    <span className="biz-trip-days">
                      <CalendarDays size={14} aria-hidden="true" />
                      {journey.durationDays ? `${journey.durationDays} ngày` : 'Lịch trình'}
                    </span>
                  </Link>
                  <div className="biz-trip-body">
                    <span className="biz-trip-loc">
                      <MapPin size={14} aria-hidden="true" />
                      {journey.destination || 'Việt Nam'}
                    </span>
                    <h3>
                      <Link to={`/itineraries?id=${journey.id}`}>{journey.title}</Link>
                    </h3>
                    {journey.description && <p>{excerpt(journey.description, 105)}</p>}
                    <div className="biz-trip-meta">
                      {journey.estimatedBudget > 0 && (
                        <span>Dự kiến: <strong>{money(journey.estimatedBudget)}</strong></span>
                      )}
                      {journey.authorName && <span>Tác giả: <strong>{journey.authorName}</strong></span>}
                    </div>
                    <div className="biz-trip-foot">
                      <button
                        type="button"
                        className="biz-btn-dark"
                        disabled={pending[journey.id] || copied[journey.id]}
                        onClick={() => copyJourney(journey)}
                      >
                        {copied[journey.id] ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                        <span>{copied[journey.id] ? 'Đã lưu' : 'Sao chép lịch trình'}</span>
                      </button>
                      <Link to={`/itineraries?id=${journey.id}`} className="biz-inline-link">
                        <span>Xem chi tiết</span>
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="biz-empty" role="status">
              <Compass size={22} aria-hidden="true" />
              <p>{loading ? 'Đang tải lịch trình mẫu…' : 'Chưa có lịch trình công khai.'}</p>
            </div>
          )}
        </div>
      </section>

      {/* 7. FAQ SECTION (SEO & COMMERCIAL TRUST) */}
      <section className="biz-section" aria-labelledby="biz-faq-title">
        <div className="biz-container biz-faq-wrap">
          <div className="biz-faq-intro">
            <span className="biz-section-tag">Giải đáp nhanh</span>
            <h2 id="biz-faq-title">Câu hỏi thường gặp</h2>
            <p className="biz-section-sub">
              Những thông tin cơ bản giúp bạn bắt đầu khám phá địa điểm, đăng bài và quản lý lịch trình trên Wayfare dễ dàng hơn.
            </p>
          </div>

          <div className="biz-faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className={`biz-faq-item ${isOpen ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className="biz-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown size={18} aria-hidden="true" />
                  </button>
                  {isOpen && <p className="biz-faq-answer">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. FULL-BLEED CLOSING CTA BANNER */}
      <section className="biz-full-banner biz-final-banner" aria-label="Bắt đầu hành trình mới">
        <div className="biz-full-banner-bg">
          <img src={FINAL_BANNER_BG} alt="Cung đường mây núi Việt Nam" loading="lazy" />
          <div className="biz-full-banner-scrim" aria-hidden="true" />
        </div>
        <div className="biz-container biz-full-banner-inner">
          <div className="biz-final-copy">
            <h2>Sẵn sàng cho chuyến đi tiếp theo của bạn?</h2>
            <p>
              Mở bản đồ điểm đến để tìm tọa độ yêu thích hoặc bắt đầu lập lịch trình chi tiết ngay hôm nay.
            </p>
            <div className="biz-full-banner-actions">
              <Link to="/explore" className="biz-btn-primary">
                <span>Khám phá bản đồ</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="biz-btn-outline-light"
                onClick={() => openAIGeneratorWithItem(null)}
              >
                <CalendarDays size={17} aria-hidden="true" />
                <span>Lập lịch trình ngay</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default HomePage;
