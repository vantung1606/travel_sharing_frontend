import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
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

const HERO_PHOTO_FALLBACKS = [
  { city: 'Ninh Bình', name: 'Tràng An & Tam Cốc', image: '/images/hero/ninh-binh.jpg' },
  { city: 'Đà Nẵng', name: 'Bà Nà & Cầu Vàng', image: '/images/login/travel_banner_2.jpg' },
  { city: 'Miền cao', name: 'Săn mây vùng núi phía Bắc', image: '/images/hero/nui-may.jpg' },
];

const VALUE_PILLARS = [
  {
    icon: MapPin,
    title: 'Tọa độ bản địa xác thực',
    desc: 'Địa điểm có hình ảnh, vị trí GPS và đánh giá thực tế từ du khách.',
  },
  {
    icon: BookOpen,
    title: 'Nhật ký hành trình thực tế',
    desc: 'Góc nhìn chân thực về chi phí, thời điểm đẹp và lưu ý trên đường đi.',
  },
  {
    icon: CalendarDays,
    title: 'Lịch trình chi tiết từng ngày',
    desc: 'Tham khảo và sao chép lịch trình mẫu về hồ sơ để tùy chỉnh theo ý bạn.',
  },
];

const money = value =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0
  }).format(Number(value));

const excerpt = (text, length = 140) => {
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
      className={`home-photo-placeholder ${className}`}
    >
      <Compass aria-hidden="true" />
    </div>
  );
}

function SectionHeading({ index, eyebrow, title, description, to, linkText }) {
  return (
    <div className="home-section-head">
      <div className="home-section-title-wrap">
        <p className="home-section-eyebrow">
          <span className="home-section-num">{index}</span>
          <span>{eyebrow}</span>
        </p>
        <h2>{title}</h2>
        {description && <p className="home-section-desc">{description}</p>}
      </div>
      <Link to={to} className="home-ghost-link">
        <span>{linkText}</span>
        <ArrowUpRight size={17} aria-hidden="true" />
      </Link>
    </div>
  );
}

function EmptyState({ loading, onRetry }) {
  return (
    <div className={`home-empty ${loading ? 'is-loading' : ''}`} role="status">
      <Compass size={22} aria-hidden="true" />
      <p>{loading ? 'Đang tải dữ liệu khám phá từ cộng đồng…' : 'Chưa có dữ liệu để hiển thị lúc này.'}</p>
      {!loading && (
        <button type="button" className="home-ghost-link" onClick={onRetry}>
          <span>Tải lại</span>
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      )}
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
      if (featured.length) return featured;
      return (await placeApi.getPlacesPaged({ page: 0, size: 32, status: 'ACTIVE' }))?.items || [];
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
      const diversePlaces = [];
      for (const place of livePlaces) {
        const cityKey = place.city || place.id;
        const imgKey = placeImage(place) || place.id;
        if (!seenCities.has(cityKey) && !seenImages.has(imgKey)) {
          seenCities.add(cityKey);
          seenImages.add(imgKey);
          diversePlaces.push(place);
        }
      }
      const remaining = livePlaces.filter(place => !diversePlaces.includes(place));
      setPlaces([...diversePlaces, ...remaining].slice(0, 4));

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

  // Technical SEO: Page title, description & Schema.org JSON-LD (WebSite + ItemList)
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
                itemListElement: places.map((place, index) => ({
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

  const quickDestinations = useMemo(
    () => [...new Set(places.map(place => place.city).filter(Boolean))].slice(0, 5),
    [places]
  );

  const heroTriptych = useMemo(() => {
    const selected = [];
    const seenImages = new Set();
    for (const place of places) {
      const image = placeImage(place);
      if (!image || seenImages.has(image)) continue;
      seenImages.add(image);
      selected.push({
        city: place.city || 'Việt Nam',
        name: place.name,
        image,
        rating: Number(place.averageRating) > 0 ? Number(place.averageRating).toFixed(1) : null,
        to: `/places/${place.id}`,
      });
      if (selected.length === 3) break;
    }
    for (const item of HERO_PHOTO_FALLBACKS) {
      if (selected.length === 3) break;
      if (seenImages.has(item.image)) continue;
      seenImages.add(item.image);
      selected.push({ ...item, to: `/explore?keyword=${encodeURIComponent(item.city)}` });
    }
    return selected;
  }, [places]);

  const leadStory = stories[0];
  const sideStories = stories.slice(1);
  const leadJourney = journeys[0];
  const restJourneys = journeys.slice(1);

  return (
    <main className="home-root">
      {/* 1. ARCHITECTURAL LIGHT EDITORIAL HERO */}
      <section className="home-hero" aria-labelledby="home-hero-title">
        <div className="home-container home-hero-grid">
          <div className="home-hero-copy">
            <p className="home-hero-eyebrow">
              <span className="home-eyebrow-rule" aria-hidden="true" />
              <span>Cẩm nang du lịch cộng đồng Việt Nam</span>
            </p>
            <h1 id="home-hero-title">
              Khám phá Việt Nam qua góc nhìn của <em>người đã đi.</em>
            </h1>
            <p className="home-hero-subtitle">
              Tìm tọa độ bản địa đáng ghé, đọc nhật ký hành trình thực tế và lưu lại lịch trình chi tiết cho chuyến đi tiếp theo.
            </p>

            <form className="home-search-pill" onSubmit={handleSearch} role="search" aria-label="Tìm kiếm điểm đến du lịch">
              <label htmlFor="home-destination-search" className="sr-only">
                Tìm địa điểm hoặc tỉnh thành
              </label>
              <div className="home-search-field">
                <Search size={18} aria-hidden="true" />
                <input
                  id="home-destination-search"
                  type="search"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="Bạn muốn đi đâu? (Đà Lạt, Phú Quốc, Đà Nẵng…)"
                />
              </div>
              <button type="submit" className="home-btn-primary">
                <span>Khám phá</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>

            {quickDestinations.length > 0 && (
              <nav className="home-quick-cities" aria-label="Điểm đến nổi bật theo tỉnh thành">
                <span className="home-quick-label">Gợi ý:</span>
                {quickDestinations.map(city => (
                  <button
                    key={city}
                    type="button"
                    className="home-city-chip"
                    onClick={() => navigate(`/explore?keyword=${encodeURIComponent(city)}`)}
                  >
                    {city}
                  </button>
                ))}
              </nav>
            )}
          </div>

          <div className="home-hero-triptych" aria-label="Hình ảnh điểm đến nổi bật tại Việt Nam">
            {heroTriptych.map((item, idx) => (
              <Link
                key={`${item.image}-${idx}`}
                to={item.to}
                className={`home-triptych-card is-slot-${idx + 1}`}
              >
                <Photo src={item.image} alt={`${item.name} tại ${item.city}`} eager={idx === 0} />
                <div className="home-triptych-scrim" aria-hidden="true" />
                {item.rating && (
                  <span className="home-triptych-rating">
                    <Star size={13} fill="currentColor" aria-hidden="true" />
                    {item.rating}
                  </span>
                )}
                <div className="home-triptych-caption">
                  <span>{item.city}</span>
                  <strong>{item.name}</strong>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 2. EDITORIAL VALUE STRIP */}
      <section className="home-pillars-strip" aria-label="Giá trị cốt lõi của Wayfare">
        <div className="home-container home-pillars-grid">
          {VALUE_PILLARS.map(pillar => {
            const Icon = pillar.icon;
            return (
              <div key={pillar.title} className="home-pillar-item">
                <span className="home-pillar-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div>
                  <h2 className="home-pillar-title">{pillar.title}</h2>
                  <p className="home-pillar-desc">{pillar.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. SECTION 01: FEATURED DESTINATIONS BENTO GRID */}
      <section className="home-section" aria-labelledby="section-places-title">
        <div className="home-container">
          <SectionHeading
            index="01"
            eyebrow="Điểm đến tuyển chọn"
            title="Những tọa độ được cộng đồng yêu thích"
            description="Lựa chọn từ các địa danh, quán cà phê và điểm ngắm cảnh có đánh giá thực tế."
            to="/explore"
            linkText="Xem tất cả địa điểm"
          />

          {places.length ? (
            <div className="home-bento-grid">
              {places.map((place, idx) => {
                const isHeroBento = idx === 0;
                const isWideBento = idx === 3;
                return (
                  <Link
                    key={place.id}
                    to={`/places/${place.id}`}
                    className={`home-bento-card ${
                      isHeroBento ? 'is-hero' : isWideBento ? 'is-wide' : 'is-compact'
                    }`}
                  >
                    <div className="home-bento-media">
                      <Photo src={placeImage(place)} alt={`${place.name} - ${place.city || 'Việt Nam'}`} />
                      <div className="home-bento-scrim" aria-hidden="true" />
                    </div>
                    <div className="home-bento-content">
                      <div className="home-bento-top">
                        <span className="home-bento-city">
                          <MapPin size={13} aria-hidden="true" />
                          {place.city || 'Việt Nam'}
                        </span>
                        <span className="home-bento-arrow" aria-hidden="true">
                          <ArrowUpRight size={16} />
                        </span>
                      </div>
                      <div className="home-bento-bottom">
                        <span className="home-bento-cat">{place.category || 'Khám phá'}</span>
                        <h3>{place.name}</h3>
                        {isWideBento && place.description && (
                          <p className="home-bento-desc">{excerpt(place.description, 95)}</p>
                        )}
                        <div className="home-bento-meta">
                          {Number(place.averageRating) > 0 ? (
                            <span className="home-rating-inline">
                              <Star size={14} fill="currentColor" aria-hidden="true" />
                              <strong>{Number(place.averageRating).toFixed(1)}</strong>
                              <span>({place.reviewCount || 1} đánh giá)</span>
                            </span>
                          ) : (
                            <span>Điểm đến mới trên Wayfare</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState loading={loading} onRetry={() => setRetry(v => v + 1)} />
          )}
        </div>
      </section>

      {/* 4. SECTION 02: COMMUNITY TRAVEL JOURNAL */}
      <section className="home-section home-section-tinted" aria-labelledby="section-stories-title">
        <div className="home-container">
          <SectionHeading
            index="02"
            eyebrow="Nhật ký hành trình"
            title="Câu chuyện thực tế từ những người đã đi"
            description="Chia sẻ kinh nghiệm, chi phí, góc chụp và những lưu ý nhỏ cho chuyến đi trọn vẹn hơn."
            to="/community"
            linkText="Vào cộng đồng"
          />

          {leadStory ? (
            <div className="home-editorial-grid">
              <article className="home-story-lead">
                <Link to={`/community?post=${leadStory.id}`} className="home-story-lead-media">
                  <Photo
                    src={postImage(leadStory)}
                    alt={leadStory.title || leadStory.authorName || 'Bài viết du lịch cộng đồng'}
                  />
                  {leadStory.category && <span className="home-story-badge">{leadStory.category}</span>}
                </Link>

                <div className="home-story-lead-body">
                  <div className="home-author-row">
                    {leadStory.authorAvatar ? (
                      <img src={normalizeMediaUrl(leadStory.authorAvatar)} alt={leadStory.authorName || ''} className="home-avatar" loading="lazy" />
                    ) : (
                      <span className="home-avatar home-avatar-fallback" aria-hidden="true">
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
                      {leadStory.title || excerpt(leadStory.content, 80)}
                    </Link>
                  </h3>

                  {leadStory.content && <p>{excerpt(leadStory.content, 175)}</p>}

                  <div className="home-story-actions">
                    <Link to={`/community?post=${leadStory.id}`} className="home-inline-link">
                      <span>Đọc toàn bộ bài viết</span>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>

                    <div className="home-reaction-group">
                      <button
                        type="button"
                        className={`home-icon-btn ${leadStory.isLiked ? 'is-active' : ''}`}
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
                        className={`home-icon-btn ${leadStory.isBookmarked ? 'is-saved' : ''}`}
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

              {sideStories.length > 0 && (
                <div className="home-story-stack">
                  {sideStories.map(story => (
                    <article key={story.id} className="home-story-mini">
                      <Link to={`/community?post=${story.id}`} className="home-story-mini-thumb">
                        <Photo src={postImage(story)} alt={story.title || story.authorName || 'Bài viết cộng đồng'} />
                      </Link>
                      <div className="home-story-mini-body">
                        <div className="home-story-mini-meta">
                          <span>{story.authorName || 'Thành viên Wayfare'}</span>
                          {story.category && <span aria-hidden="true">·</span>}
                          {story.category && <span>{story.category}</span>}
                        </div>
                        <h3>
                          <Link to={`/community?post=${story.id}`}>
                            {story.title || excerpt(story.content, 68)}
                          </Link>
                        </h3>
                        {story.content && <p>{excerpt(story.content, 92)}</p>}
                        <div className="home-story-actions">
                          <Link to={`/community?post=${story.id}`} className="home-inline-link">
                            <span>Xem chi tiết</span>
                            <ArrowUpRight size={15} aria-hidden="true" />
                          </Link>
                          <div className="home-reaction-group">
                            <button
                              type="button"
                              className={`home-icon-btn ${story.isLiked ? 'is-active' : ''}`}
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
                              className={`home-icon-btn ${story.isBookmarked ? 'is-saved' : ''}`}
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

                  <div className="home-story-cta-box">
                    <div>
                      <strong>Bạn vừa có một chuyến đi đáng nhớ?</strong>
                      <p>Chia sẻ góc nhìn và địa điểm yêu thích với cộng đồng Wayfare.</p>
                    </div>
                    <Link to="/community" className="home-btn-outline">
                      <span>Đăng bài viết</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <EmptyState loading={loading} onRetry={() => setRetry(v => v + 1)} />
          )}
        </div>
      </section>

      {/* 5. SECTION 03: CURATED ITINERARIES */}
      <section className="home-section" aria-labelledby="section-itineraries-title">
        <div className="home-container">
          <SectionHeading
            index="03"
            eyebrow="Lịch trình sẵn sàng"
            title="Lên kế hoạch nhanh từ các hành trình mẫu"
            description="Tham khảo lịch trình chi tiết từng ngày và sao chép về tài khoản để tùy biến lại theo ý bạn."
            to="/itineraries"
            linkText="Quản lý lịch trình"
          />

          {journeys.length ? (
            <div className="home-journey-layout">
              {leadJourney && (
                <article className="home-journey-featured">
                  <Link to={`/itineraries?id=${leadJourney.id}`} className="home-journey-featured-media">
                    <Photo src={leadJourney.coverImageUrl} alt={leadJourney.title} />
                    <span className="home-journey-days">
                      <CalendarDays size={14} aria-hidden="true" />
                      {leadJourney.durationDays ? `${leadJourney.durationDays} ngày` : 'Lịch trình'}
                    </span>
                  </Link>
                  <div className="home-journey-featured-body">
                    <span className="home-journey-loc">
                      <MapPin size={14} aria-hidden="true" />
                      {leadJourney.destination || 'Việt Nam'}
                    </span>
                    <h3>
                      <Link to={`/itineraries?id=${leadJourney.id}`}>{leadJourney.title}</Link>
                    </h3>
                    {leadJourney.description && <p>{excerpt(leadJourney.description, 145)}</p>}
                    <div className="home-journey-stats">
                      {leadJourney.estimatedBudget > 0 && (
                        <span>Dự kiến: <strong>{money(leadJourney.estimatedBudget)}</strong></span>
                      )}
                      {leadJourney.authorName && <span>Tác giả: <strong>{leadJourney.authorName}</strong></span>}
                    </div>
                    <div className="home-journey-actions">
                      <button
                        type="button"
                        className="home-btn-dark"
                        disabled={pending[leadJourney.id] || copied[leadJourney.id]}
                        onClick={() => copyJourney(leadJourney)}
                      >
                        {copied[leadJourney.id] ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                        <span>{copied[leadJourney.id] ? 'Đã lưu lịch trình' : 'Sao chép lịch trình'}</span>
                      </button>
                      <Link to={`/itineraries?id=${leadJourney.id}`} className="home-btn-outline">
                        <span>Xem chi tiết</span>
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              )}

              {restJourneys.length > 0 && (
                <div className="home-journey-pair">
                  {restJourneys.map(journey => (
                    <article key={journey.id} className="home-journey-card">
                      <Link to={`/itineraries?id=${journey.id}`} className="home-journey-card-media">
                        <Photo src={journey.coverImageUrl} alt={journey.title} />
                        <span className="home-journey-days">
                          <CalendarDays size={14} aria-hidden="true" />
                          {journey.durationDays ? `${journey.durationDays} ngày` : 'Lịch trình'}
                        </span>
                      </Link>
                      <div className="home-journey-card-body">
                        <span className="home-journey-loc">
                          <MapPin size={14} aria-hidden="true" />
                          {journey.destination || 'Việt Nam'}
                        </span>
                        <h3>
                          <Link to={`/itineraries?id=${journey.id}`}>{journey.title}</Link>
                        </h3>
                        <div className="home-journey-stats">
                          {journey.estimatedBudget > 0 && (
                            <span>Dự kiến: <strong>{money(journey.estimatedBudget)}</strong></span>
                          )}
                          {journey.authorName && <span>{journey.authorName}</span>}
                        </div>
                        <div className="home-journey-actions">
                          <button
                            type="button"
                            className="home-btn-dark"
                            disabled={pending[journey.id] || copied[journey.id]}
                            onClick={() => copyJourney(journey)}
                          >
                            {copied[journey.id] ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                            <span>{copied[journey.id] ? 'Đã lưu' : 'Sao chép'}</span>
                          </button>
                          <Link to={`/itineraries?id=${journey.id}`} className="home-inline-link">
                            <span>Chi tiết</span>
                            <ArrowUpRight size={15} aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <EmptyState loading={loading} onRetry={() => setRetry(v => v + 1)} />
          )}
        </div>
      </section>

      {/* 6. ARCHITECTURAL FINALE BANNER */}
      <section className="home-section home-finale-section" aria-label="Bắt đầu hành trình mới">
        <div className="home-container">
          <div className="home-finale-card">
            <div className="home-finale-text">
              <span className="home-finale-eyebrow">Sẵn sàng cho hành trình mới</span>
              <h2>Bắt đầu chuyến đi tiếp theo ngay hôm nay</h2>
              <p>
                Khám phá bản đồ địa điểm thực tế hoặc tự tạo cho mình một lịch trình phù hợp về thời gian và ngân sách.
              </p>
              <div className="home-finale-actions">
                <Link to="/explore" className="home-btn-primary">
                  <span>Mở bản đồ khám phá</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="home-btn-glass"
                  onClick={() => openAIGeneratorWithItem(null)}
                >
                  <CalendarDays size={17} aria-hidden="true" />
                  <span>Lập lịch trình mới</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default HomePage;
