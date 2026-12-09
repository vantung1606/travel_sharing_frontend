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

const HERO_BG = '/images/login/travel_banner_3.jpg';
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
  const { isLoggedIn, currentUser, setIsAuthModalOpen } = useApp();

  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState([]);
  const [stories, setStories] = useState([]);
  const [journeys, setJourneys] = useState([]);
  const [placeFilter, setPlaceFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [copied, setCopied] = useState({});
  const [pending, setPending] = useState({});
  const busy = useRef(new Set());

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError(false);

    const loadPlaces = async () => {
      const featured = await placeApi.getFeaturedPlaces();
      if (featured.length >= 8) return featured;
      const paged = await placeApi.getPlacesPaged({ page: 0, size: 32, status: 'ACTIVE' });
      const extra = Array.isArray(paged?.items) ? paged.items : [];
      return [...featured, ...extra.filter(p => !featured.some(f => f.id === p.id))];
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

      setLoadError(placeResult.status === 'rejected');
      setLoading(false);
    });

    return () => {
      alive = false;
    };
  }, [retry, currentUser?.email]);

  useEffect(() => {
    const pendingReveal = document.querySelectorAll('.wf-home .wf-reveal:not(.is-visible)');
    if (!pendingReveal.length) return undefined;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      pendingReveal.forEach(element => element.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });

    pendingReveal.forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, [loading, stories.length, places.length, journeys.length]);

  useEffect(() => {
    document.title = 'Du lịch Việt Nam từ chuyện thật | Wayfare';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        'Tìm điểm đến du lịch Việt Nam, nghe trải nghiệm từ người đã đi và tham khảo lịch trình thực tế do cộng đồng chia sẻ.'
      );
    }

    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = `${window.location.origin}/`;
    const socialTitle = document.querySelector('meta[property="og:title"]');
    if (socialTitle) socialTitle.content = document.title;
    const socialDescription = document.querySelector('meta[property="og:description"]');
    if (socialDescription && metaDesc) socialDescription.content = metaDesc.content;
    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.content = document.title;
    const twitterDescription = document.querySelector('meta[name="twitter:description"]');
    if (twitterDescription && metaDesc) twitterDescription.content = metaDesc.content;
    const socialImage = document.querySelector('meta[property="og:image"]');
    if (socialImage) socialImage.content = `${window.location.origin}${HERO_BG}`;
    const twitterImage = document.querySelector('meta[name="twitter:image"]');
    if (twitterImage) twitterImage.content = `${window.location.origin}${HERO_BG}`;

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

  const cityHighlights = useMemo(() => {
    const byCity = new Map();
    for (const place of places) {
      const name = String(place.city || '').trim();
      if (!name) continue;
      const key = name.toLocaleLowerCase('vi');
      if (!byCity.has(key)) byCity.set(key, { name, count: 0, cover: placeImage(place) });
      byCity.get(key).count += 1;
    }
    return [...byCity.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  }, [places]);

  const quickCities = useMemo(() => {
    return [...new Set(places.map(place => place.city).filter(Boolean))].slice(0, 5);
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
    const qs = params.toString();
    navigate(qs ? `/explore?${qs}` : '/explore');
  };

  return (
    <div className="wf-home">
      {/* Full-photo landing hero; image remains semantic HTML for search and accessibility. */}
      <section className="wf-hero" aria-labelledby="wf-hero-title">
        <figure className="wf-hero-backdrop">
          <img
            src={HERO_BG}
            alt="Vịnh biển xanh giữa những dãy núi đá vôi"
            loading="eager"
            fetchpriority="high"
            decoding="async"
            width="1400"
            height="1015"
          />
          <figcaption>Vịnh biển · Việt Nam</figcaption>
        </figure>
        <div className="wf-hero-veil" aria-hidden="true" />
        <div className="wf-container wf-hero-inner">
          <div className="wf-hero-content">
            <div className="wf-hero-copy">
              <p className="wf-hero-kicker">WAYFARE · CỘNG ĐỒNG DU LỊCH</p>
              <h1 id="wf-hero-title">Du lịch Việt Nam bắt đầu từ chuyện thật.</h1>
              <p>
                Tìm nơi đáng đến, nghe người đã đi kể lại, rồi chọn hành trình vừa với bạn.
              </p>

              <nav className="wf-hero-links" aria-label="Lối vào các nội dung du lịch">
                <Link to="/explore">Địa điểm du lịch <ArrowUpRight size={16} aria-hidden="true" /></Link>
                <Link to="/community">Chia sẻ cộng đồng <ArrowUpRight size={16} aria-hidden="true" /></Link>
                <Link to="/itineraries">Lịch trình công khai <ArrowUpRight size={16} aria-hidden="true" /></Link>
              </nav>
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

              <button type="submit" className="wf-search-submit">
                <span>Tìm</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>

            {quickCities.length > 0 && (
              <nav className="wf-quick" aria-label="Tìm nhanh địa điểm theo tỉnh thành">
                <span>Khám phá theo nơi đến</span>
                {quickCities.map(city => (
                  <Link key={city} to={`/explore?keyword=${encodeURIComponent(city)}`}>
                    {city}
                  </Link>
                ))}
              </nav>
            )}
          </div>
        </div>
      </section>

      {/* =================================================================
          CỔNG LIÊN KẾT HỆ SINH THÁI WAYFARE (KHÁM PHÁ · CỘNG ĐỒNG · LỊCH TRÌNH · KẾT NỐI)
      ================================================================= */}
      <section className="wf-hub-strip" aria-label="Điều hướng nhanh các tính năng Wayfare">
        <div className="wf-container wf-hub-grid">
          <Link to="/community" className="wf-hub-card">
            <span className="wf-hub-icon" aria-hidden="true">
              <Compass size={18} />
            </span>
            <div>
              <strong>Cộng đồng</strong>
              <span>{stories.length ? 'Bài viết thật từ người vừa đi' : 'Đọc và chia sẻ trải nghiệm'}</span>
            </div>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>

          <Link to="/explore" className="wf-hub-card">
            <span className="wf-hub-icon" aria-hidden="true"><MapPin size={18} /></span>
            <div><strong>Khám phá</strong><span>{places.length ? `${places.length} địa điểm đang hiển thị` : 'Tìm địa điểm trên bản đồ'}</span></div>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>

          <Link to="/itineraries" className="wf-hub-card">
            <span className="wf-hub-icon" aria-hidden="true">
              <CalendarDays size={18} />
            </span>
            <div>
              <strong>Lịch trình</strong>
              <span>{journeys.length ? `${journeys.length} hành trình công khai` : 'Xem và quản lý chuyến đi'}</span>
            </div>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>

        </div>
      </section>

      {/* Cộng đồng là luồng nội dung chính trên trang chủ */}
      {stories.length > 0 ? (
        <section className="wf-section wf-section-alt" id="home-community" aria-labelledby="wf-stories-title">
          <div className="wf-container">
            <div className="wf-section-head wf-reveal">
              <div>
                <h2 id="wf-stories-title">Người đi kể chuyện</h2>
                <p>Bài viết công khai mới nhất từ cộng đồng Wayfare.</p>
              </div>
              <Link to="/community" className="wf-text-link"><span>Mở cộng đồng</span><ArrowUpRight size={16} aria-hidden="true" /></Link>
            </div>
            <div className={`wf-stories ${stories.length === 1 ? 'is-single' : ''} ${stories.length >= 3 ? 'has-featured' : ''}`}>
              {stories.map((story, index) => (
                <article
                  key={story.id}
                  className={`wf-story wf-reveal ${index === 0 && stories.length >= 3 ? 'wf-story-featured' : ''}`}
                  style={{ '--wf-reveal-delay': `${Math.min(index, 3) * 75}ms` }}
                >
                  <Link to={`/community?post=${story.id}`} className="wf-story-media">
                    <Photo src={postImage(story)} alt={story.title || story.authorName || 'Bài viết du lịch'} />
                  </Link>
                  <h3><Link to={`/community?post=${story.id}`}>{story.title || 'Chuyến đi của một thành viên'}</Link></h3>
                  <div className="wf-story-meta">
                    <span>{story.authorName || 'Thành viên Wayfare'}</span>
                    <span className="wf-story-actions">
                      <button type="button" className={`wf-icon-btn ${story.isLiked ? 'is-liked' : ''}`} disabled={pending[`like-${story.id}`]} aria-pressed={!!story.isLiked} aria-label={`Thích bài viết (${story.likeCount || 0})`} onClick={() => toggleStoryReaction(story, 'like')}>
                        <Heart size={15} fill={story.isLiked ? 'currentColor' : 'none'} aria-hidden="true" /><span>{story.likeCount || 0}</span>
                      </button>
                      <button type="button" className={`wf-icon-btn ${story.isBookmarked ? 'is-saved' : ''}`} disabled={pending[`bookmark-${story.id}`]} aria-pressed={!!story.isBookmarked} aria-label="Lưu bài viết" onClick={() => toggleStoryReaction(story, 'bookmark')}>
                        <Bookmark size={15} fill={story.isBookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
                      </button>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="wf-section wf-section-alt" id="home-community" aria-labelledby="wf-stories-title">
          <div className="wf-container wf-home-community-empty wf-reveal">
            <div>
              <h2 id="wf-stories-title">Câu chuyện của chuyến đi tiếp theo đang chờ bạn.</h2>
              <p>Khám phá chia sẻ mới nhất từ cộng đồng, hoặc đăng nhập để kể về hành trình của mình.</p>
            </div>
            <Link to="/community" className="wf-btn wf-btn-solid">Mở cộng đồng <ArrowRight size={17} /></Link>
          </div>
        </section>
      )}

      {/* =================================================================
          ĐIỂM ĐẾN
      ================================================================= */}
      <section className="wf-section" id="home-explore" aria-labelledby="wf-places-title">
        <div className="wf-container">
            <div className="wf-section-head wf-reveal">
            <div>
              <h2 id="wf-places-title">Điểm đến</h2>
              <p>Địa điểm đang hoạt động trên Wayfare, kèm thông tin và đánh giá hiện có.</p>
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
            <div className={`wf-places ${visiblePlaces.length >= 3 ? 'has-mosaic' : ''}`}>
              {visiblePlaces.slice(0, 3).map((place, index) => (
                <Link
                  key={place.id}
                  to={`/places/${place.id}`}
                  className={`wf-place wf-reveal ${index === 0 && visiblePlaces.length >= 3 ? 'wf-place-featured' : ''}`}
                  style={{ '--wf-reveal-delay': `${index * 75}ms` }}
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
              <p>{loading ? 'Đang tải điểm đến…' : loadError ? 'Không tải được dữ liệu. Kiểm tra kết nối API rồi thử lại.' : 'Chưa có điểm đến nào được đăng tải.'}</p>
              {!loading && (
                <button type="button" className="wf-btn-outline" onClick={() => setRetry(v => v + 1)}>
                  Thử lại
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {cityHighlights.length > 0 && (
        <section className="wf-section wf-city-section" id="home-cities" aria-labelledby="wf-cities-title">
          <div className="wf-container">
            <div className="wf-section-head wf-reveal">
              <div>
                <p className="wf-section-kicker">TỪ ĐỊA ĐIỂM ĐANG CÓ TRÊN WAYFARE</p>
                <h2 id="wf-cities-title">Chọn một nơi để bắt đầu</h2>
                <p>Mỗi tỉnh thành mở ra những góc nhìn khác nhau từ người đã ghé thăm.</p>
              </div>
              <Link to="/explore?layer=destinations" className="wf-text-link">
                <span>Xem tỉnh thành</span><ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="wf-city-rail">
              {cityHighlights.map((city, index) => (
                <Link
                  key={city.name}
                  to={`/explore?keyword=${encodeURIComponent(city.name)}`}
                  className={`wf-city-card wf-reveal ${index === 0 ? 'wf-city-card-featured' : ''}`}
                  style={{ '--wf-reveal-delay': `${Math.min(index, 4) * 65}ms` }}
                >
                  <Photo src={city.cover} alt={`Địa điểm du lịch tại ${city.name}`} />
                  <span className="wf-city-card-veil" aria-hidden="true" />
                  <span className="wf-city-card-copy">
                    <strong>{city.name}</strong>
                    <span>{city.count} địa điểm</span>
                  </span>
                  <ArrowUpRight className="wf-city-card-arrow" size={17} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* =================================================================
          LỊCH TRÌNH CÓ SẴN
      ================================================================= */}
      {journeys.length > 0 && (
        <section className="wf-section" id="home-itineraries" aria-labelledby="wf-trips-title">
          <div className="wf-container wf-trips-layout">
            <div className="wf-trips-intro wf-reveal">
              <h2 id="wf-trips-title">Lịch trình có sẵn</h2>
              <p>Sao chép một lịch trình, đổi ngày và thêm bớt điểm dừng theo ý bạn.</p>
              <Link to="/itineraries" className="wf-text-link">
                <span>Quản lý lịch trình</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>

            <div className="wf-trips">
              {journeys.map((journey, index) => (
                <article key={journey.id} className="wf-trip wf-reveal" style={{ '--wf-reveal-delay': `${Math.min(index, 3) * 75}ms` }}>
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
          CTA CUỐI TRANG
      ================================================================= */}
      <section className="wf-cta wf-reveal" aria-labelledby="wf-cta-title">
        <div className="wf-container wf-cta-inner">
          <h2 id="wf-cta-title">Bạn sẽ kể gì sau chuyến đi?</h2>
          <div className="wf-cta-actions">
            <Link to="/community" className="wf-btn wf-btn-solid">
              <span>Vào cộng đồng</span>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link to="/itineraries" className="wf-btn wf-btn-ghost">
              <CalendarDays size={17} aria-hidden="true" />
              <span>Xem lịch trình</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
