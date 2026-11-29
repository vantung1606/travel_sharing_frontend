import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  Check,
  Compass,
  Copy,
  Heart,
  MapPin,
  Search,
  Star
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useToast } from '../../../components/common/Toast';
import { itineraryApi, normalizeMediaUrl, placeApi, postApi } from '../../../services/api';
import './HomePage.css';

const HERO_SLIDES_FALLBACK = [
  {
    id: 'fallback-nb',
    city: 'Ninh Bình',
    name: 'Tràng An & Hang Múa',
    category: 'Di sản & Thiên nhiên',
    image: '/images/hero/ninh-binh.jpg',
    to: '/explore?keyword=Ninh%20B%C3%ACnh',
  },
  {
    id: 'fallback-dn',
    city: 'Đà Nẵng',
    name: 'Bà Nà & Cầu Vàng',
    category: 'Kiến trúc & Mây núi',
    image: '/images/login/travel_banner_2.jpg',
    to: '/explore?keyword=%C4%90%C3%A0%20N%E1%BA%B5ng',
  },
  {
    id: 'fallback-mc',
    city: 'Tây Bắc',
    name: 'Săn mây đỉnh núi',
    category: 'Phượt & Khám phá',
    image: '/images/hero/nui-may.jpg',
    to: '/explore',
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
      className={`hm-photo-fallback ${className}`}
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
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [placeFilter, setPlaceFilter] = useState('all');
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
      if (featured.length >= 4) return featured;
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
      setPlaces([...diverse, ...rest].slice(0, 8));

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

  // SEO Title, Meta Description & Schema.org JSON-LD
  useEffect(() => {
    document.title = 'Wayfare — Khám phá điểm đến, nhật ký hành trình & lịch trình du lịch Việt Nam';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        'Wayfare là nền tảng du lịch cộng đồng Việt Nam: khám phá địa điểm bản địa xác thực, đọc nhật ký hành trình thực tế và lưu lịch trình chi tiết từng ngày.'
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
                itemListElement: places.slice(0, 4).map((place, index) => ({
                  '@type': 'ListItem',
                  position: index + 1,
                  name: place.name,
                  url: `${origin}/places/${place.id}`,
                })),
              },
            ]
          : []),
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

  const heroSlides = useMemo(() => {
    const picked = [];
    const seen = new Set();
    for (const p of places) {
      const img = placeImage(p);
      if (!img || seen.has(img)) continue;
      seen.add(img);
      picked.push({
        id: p.id,
        city: p.city || 'Việt Nam',
        name: p.name,
        category: p.category || 'Điểm đến nổi bật',
        rating: Number(p.averageRating) > 0 ? Number(p.averageRating).toFixed(1) : null,
        image: img,
        to: `/places/${p.id}`,
      });
      if (picked.length === 3) break;
    }
    for (const fb of HERO_SLIDES_FALLBACK) {
      if (picked.length === 3) break;
      if (!seen.has(fb.image)) {
        seen.add(fb.image);
        picked.push(fb);
      }
    }
    return picked;
  }, [places]);

  const activeSlide = heroSlides[activeSlideIdx] || heroSlides[0];

  const placeCategories = useMemo(() => {
    const cats = [...new Set(places.map(p => p.category).filter(Boolean))].slice(0, 4);
    return ['all', ...cats];
  }, [places]);

  const filteredPlaces = useMemo(() => {
    const list = placeFilter === 'all' ? places : places.filter(p => p.category === placeFilter);
    return list.slice(0, 4);
  }, [places, placeFilter]);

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

  const leadStory = stories[0];
  const restStories = stories.slice(1);

  return (
    <main className="hm-root">
      {/* 1. MODERN PANORAMIC SHOWCASE HERO */}
      <section className="hm-hero" aria-labelledby="hm-hero-title">
        <div className="hm-container">
          <div className="hm-hero-top">
            <div className="hm-hero-headline">
              <span className="hm-pill-tag">Khám phá du lịch Việt Nam</span>
              <h1 id="hm-hero-title">Chọn điểm đến, đọc trải nghiệm thật và lên lịch trình gọn nhẹ.</h1>
            </div>
            <div className="hm-hero-sub">
              <p>
                Tổng hợp địa điểm bản địa có đánh giá thực tế, nhật ký hành trình từ cộng đồng và lịch trình chi tiết từng ngày.
              </p>
              <div className="hm-hero-quick-links">
                <Link to="/explore" className="hm-link-dark">
                  <span>Bản đồ điểm đến</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="hm-link-outline"
                  onClick={() => openAIGeneratorWithItem(null)}
                >
                  <CalendarDays size={16} aria-hidden="true" />
                  <span>Lập lịch trình</span>
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Full-Width Panoramic Stage */}
          <div className="hm-stage">
            <Link to={activeSlide.to} className="hm-stage-media" aria-label={`Xem ${activeSlide.name}`}>
              <Photo src={activeSlide.image} alt={`${activeSlide.name} - ${activeSlide.city}`} eager />
              <div className="hm-stage-scrim" aria-hidden="true" />
            </Link>

            <div className="hm-stage-overlay">
              <div className="hm-stage-info">
                <span className="hm-stage-badge">
                  <MapPin size={14} aria-hidden="true" />
                  {activeSlide.city}
                </span>
                <h2>{activeSlide.name}</h2>
                <p>{activeSlide.category}</p>
              </div>

              <div className="hm-stage-controls">
                <form className="hm-dock-search" onSubmit={handleSearch} role="search" aria-label="Tìm địa điểm du lịch">
                  <label htmlFor="hm-search-input" className="sr-only">Tìm địa điểm hoặc tỉnh thành</label>
                  <Search size={18} aria-hidden="true" />
                  <input
                    id="hm-search-input"
                    type="search"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Tìm Đà Lạt, Phú Quốc, quán cà phê..."
                  />
                  <button type="submit" className="hm-btn-accent">
                    <span>Tìm kiếm</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </form>

                {/* Interactive Slide Switcher */}
                <div className="hm-switcher" role="tablist" aria-label="Chọn điểm đến nổi bật">
                  {heroSlides.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === activeSlideIdx}
                      className={`hm-switch-card ${idx === activeSlideIdx ? 'is-active' : ''}`}
                      onClick={() => setActiveSlideIdx(idx)}
                    >
                      <div className="hm-switch-thumb">
                        <Photo src={slide.image} alt={slide.name} />
                      </div>
                      <div className="hm-switch-text">
                        <span>{slide.city}</span>
                        <strong>{slide.name}</strong>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. INTERACTIVE FILTERABLE DESTINATIONS GRID */}
      <section className="hm-section" aria-labelledby="hm-places-heading">
        <div className="hm-container">
          <div className="hm-section-bar">
            <div>
              <span className="hm-kicker">01 · Địa điểm nổi bật</span>
              <h2 id="hm-places-heading">Những tọa độ được cộng đồng đề xuất</h2>
            </div>

            <div className="hm-filter-row" role="group" aria-label="Lọc nhanh theo loại hình">
              {placeCategories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  className={`hm-filter-chip ${placeFilter === cat ? 'is-active' : ''}`}
                  onClick={() => setPlaceFilter(cat)}
                >
                  {cat === 'all' ? 'Tất cả' : cat}
                </button>
              ))}
              <Link to="/explore" className="hm-see-all">
                <span>Xem tất cả</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {filteredPlaces.length ? (
            <div className="hm-places-grid">
              {filteredPlaces.map(place => (
                <Link key={place.id} to={`/places/${place.id}`} className="hm-place-card">
                  <div className="hm-place-thumb">
                    <Photo src={placeImage(place)} alt={`${place.name} tại ${place.city || 'Việt Nam'}`} />
                    {Number(place.averageRating) > 0 && (
                      <span className="hm-place-rating">
                        <Star size={13} fill="currentColor" aria-hidden="true" />
                        {Number(place.averageRating).toFixed(1)}
                      </span>
                    )}
                    <span className="hm-place-city">{place.city || 'Việt Nam'}</span>
                  </div>
                  <div className="hm-place-body">
                    <span className="hm-place-cat">{place.category || 'Khám phá'}</span>
                    <h3>{place.name}</h3>
                    {place.address && <p>{excerpt(place.address, 65)}</p>}
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="hm-empty" role="status">
              <Compass size={22} aria-hidden="true" />
              <p>{loading ? 'Đang tải danh sách địa điểm…' : 'Chưa có địa điểm phù hợp.'}</p>
              {!loading && (
                <button type="button" className="hm-link-outline" onClick={() => setRetry(v => v + 1)}>
                  Tải lại
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 3. HIGH-CONTRAST DARK OBSIDIAN COMMUNITY SPOTLIGHT */}
      <section className="hm-dark-band" aria-labelledby="hm-stories-heading">
        <div className="hm-container">
          <div className="hm-section-bar is-dark">
            <div>
              <span className="hm-kicker is-light">02 · Nhật ký cộng đồng</span>
              <h2 id="hm-stories-heading">Góc nhìn thực tế từ những chuyến đi</h2>
            </div>
            <Link to="/community" className="hm-see-all is-dark">
              <span>Vào bảng tin cộng đồng</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {leadStory ? (
            <div className="hm-dark-grid">
              <article className="hm-dark-lead">
                <Link to={`/community?post=${leadStory.id}`} className="hm-dark-lead-media">
                  <Photo src={postImage(leadStory)} alt={leadStory.title || leadStory.authorName || 'Bài viết cộng đồng'} />
                  {leadStory.category && <span className="hm-dark-cat">{leadStory.category}</span>}
                </Link>
                <div className="hm-dark-lead-body">
                  <div className="hm-dark-author">
                    {leadStory.authorAvatar ? (
                      <img src={normalizeMediaUrl(leadStory.authorAvatar)} alt={leadStory.authorName || ''} className="hm-avatar" loading="lazy" />
                    ) : (
                      <span className="hm-avatar hm-avatar-fallback" aria-hidden="true">
                        {(leadStory.authorName || 'W').slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div>
                      <strong>{leadStory.authorName || 'Thành viên Wayfare'}</strong>
                      {leadStory.location && <span> · {leadStory.location}</span>}
                    </div>
                  </div>
                  <h3>
                    <Link to={`/community?post=${leadStory.id}`}>
                      {leadStory.title || excerpt(leadStory.content, 85)}
                    </Link>
                  </h3>
                  {leadStory.content && <p>{excerpt(leadStory.content, 165)}</p>}
                  <div className="hm-dark-actions">
                    <Link to={`/community?post=${leadStory.id}`} className="hm-btn-accent">
                      <span>Đọc bài viết</span>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                    <div className="hm-reaction-pair">
                      <button
                        type="button"
                        className={`hm-dark-icon-btn ${leadStory.isLiked ? 'is-liked' : ''}`}
                        disabled={pending[`like-${leadStory.id}`]}
                        aria-pressed={!!leadStory.isLiked}
                        aria-label={`Thích bài viết (${leadStory.likeCount || 0})`}
                        onClick={() => toggleStoryReaction(leadStory, 'like')}
                      >
                        <Heart size={16} fill={leadStory.isLiked ? 'currentColor' : 'none'} aria-hidden="true" />
                        <span>{leadStory.likeCount || 0}</span>
                      </button>
                      <button
                        type="button"
                        className={`hm-dark-icon-btn ${leadStory.isBookmarked ? 'is-saved' : ''}`}
                        disabled={pending[`bookmark-${leadStory.id}`]}
                        aria-pressed={!!leadStory.isBookmarked}
                        aria-label="Lưu bài viết"
                        onClick={() => toggleStoryReaction(leadStory, 'bookmark')}
                      >
                        <Bookmark size={16} fill={leadStory.isBookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>

              <div className="hm-dark-list">
                {restStories.map(story => (
                  <article key={story.id} className="hm-dark-item">
                    <Link to={`/community?post=${story.id}`} className="hm-dark-item-thumb">
                      <Photo src={postImage(story)} alt={story.title || story.authorName || 'Bài viết'} />
                    </Link>
                    <div className="hm-dark-item-body">
                      <span className="hm-dark-item-meta">
                        {story.authorName || 'Thành viên Wayfare'}
                        {story.category ? ` · ${story.category}` : ''}
                      </span>
                      <h3>
                        <Link to={`/community?post=${story.id}`}>
                          {story.title || excerpt(story.content, 72)}
                        </Link>
                      </h3>
                      {story.content && <p>{excerpt(story.content, 92)}</p>}
                      <div className="hm-dark-item-foot">
                        <Link to={`/community?post=${story.id}`} className="hm-link-accent">
                          Xem chi tiết <ArrowUpRight size={15} aria-hidden="true" />
                        </Link>
                        <div className="hm-reaction-pair">
                          <button
                            type="button"
                            className={`hm-dark-icon-btn ${story.isLiked ? 'is-liked' : ''}`}
                            disabled={pending[`like-${story.id}`]}
                            aria-pressed={!!story.isLiked}
                            onClick={() => toggleStoryReaction(story, 'like')}
                          >
                            <Heart size={14} fill={story.isLiked ? 'currentColor' : 'none'} aria-hidden="true" />
                            <span>{story.likeCount || 0}</span>
                          </button>
                          <button
                            type="button"
                            className={`hm-dark-icon-btn ${story.isBookmarked ? 'is-saved' : ''}`}
                            disabled={pending[`bookmark-${story.id}`]}
                            aria-pressed={!!story.isBookmarked}
                            aria-label="Lưu bài viết"
                            onClick={() => toggleStoryReaction(story, 'bookmark')}
                          >
                            <Bookmark size={14} fill={story.isBookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="hm-empty is-dark" role="status">
              <Compass size={22} aria-hidden="true" />
              <p>{loading ? 'Đang tải nhật ký cộng đồng…' : 'Chưa có bài viết công khai.'}</p>
            </div>
          )}
        </div>
      </section>

      {/* 4. MODERN 3-COLUMN ITINERARY RAIL */}
      <section className="hm-section hm-slate-band" aria-labelledby="hm-trips-heading">
        <div className="hm-container">
          <div className="hm-section-bar">
            <div>
              <span className="hm-kicker">03 · Lịch trình gợi ý</span>
              <h2 id="hm-trips-heading">Kế hoạch sẵn sàng cho chuyến đi tiếp theo</h2>
            </div>
            <Link to="/itineraries" className="hm-see-all">
              <span>Quản lý lịch trình</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {journeys.length ? (
            <div className="hm-trips-grid">
              {journeys.map(journey => (
                <article key={journey.id} className="hm-trip-card">
                  <Link to={`/itineraries?id=${journey.id}`} className="hm-trip-media">
                    <Photo src={journey.coverImageUrl} alt={journey.title} />
                    <span className="hm-trip-days">
                      <CalendarDays size={14} aria-hidden="true" />
                      {journey.durationDays ? `${journey.durationDays} ngày` : 'Lịch trình'}
                    </span>
                  </Link>
                  <div className="hm-trip-body">
                    <span className="hm-trip-loc">
                      <MapPin size={14} aria-hidden="true" />
                      {journey.destination || 'Việt Nam'}
                    </span>
                    <h3>
                      <Link to={`/itineraries?id=${journey.id}`}>{journey.title}</Link>
                    </h3>
                    {journey.description && <p>{excerpt(journey.description, 100)}</p>}
                    <div className="hm-trip-meta">
                      {journey.estimatedBudget > 0 && (
                        <span>Chi phí dự kiến: <strong>{money(journey.estimatedBudget)}</strong></span>
                      )}
                      {journey.authorName && <span>Bởi {journey.authorName}</span>}
                    </div>
                    <div className="hm-trip-actions">
                      <button
                        type="button"
                        className="hm-btn-dark"
                        disabled={pending[journey.id] || copied[journey.id]}
                        onClick={() => copyJourney(journey)}
                      >
                        {copied[journey.id] ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                        <span>{copied[journey.id] ? 'Đã sao chép' : 'Sao chép về hồ sơ'}</span>
                      </button>
                      <Link to={`/itineraries?id=${journey.id}`} className="hm-link-text">
                        <span>Chi tiết</span>
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="hm-empty" role="status">
              <Compass size={22} aria-hidden="true" />
              <p>{loading ? 'Đang tải lịch trình…' : 'Chưa có lịch trình công khai.'}</p>
            </div>
          )}
        </div>
      </section>

      {/* 5. SPLIT VISUAL FINALE */}
      <section className="hm-section" aria-label="Bắt đầu hành trình của bạn">
        <div className="hm-container">
          <div className="hm-finale-split">
            <div className="hm-finale-copy">
              <span className="hm-kicker">Sẵn sàng khởi hành</span>
              <h2>Tự thiết kế chuyến đi theo nhịp độ riêng của bạn</h2>
              <p>
                Lưu lại những điểm đến yêu thích, tham khảo đánh giá thật từ người bản địa và sắp xếp lịch trình từng ngày chỉ trong vài phút.
              </p>
              <div className="hm-finale-btns">
                <Link to="/explore" className="hm-btn-accent">
                  <span>Mở bản đồ khám phá</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="hm-link-outline"
                  onClick={() => openAIGeneratorWithItem(null)}
                >
                  <CalendarDays size={16} aria-hidden="true" />
                  <span>Lập lịch trình mới</span>
                </button>
              </div>
            </div>
            <div className="hm-finale-visuals" aria-hidden="true">
              <div className="hm-finale-img-a">
                <Photo src="/images/hero/ninh-binh.jpg" alt="" />
              </div>
              <div className="hm-finale-img-b">
                <Photo src="/images/login/travel_banner_2.jpg" alt="" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default HomePage;
