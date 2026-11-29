import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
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

const HERO_IMAGE = '/images/hero/ninh-binh.jpg';

const money = value =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0
  }).format(Number(value));

const excerpt = (text, length = 135) => {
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
        <span className="home-section-eyebrow">
          <span className="home-section-num">{index}</span>
          {eyebrow}
        </span>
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

function Reveal({ children, className = '', delay = 0 }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 22 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.68, delay, ease: [0.22, 0.61, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export const HomePage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { isLoggedIn, currentUser, setIsAuthModalOpen } = useApp();
  const reduceMotion = useReducedMotion();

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

      // Prioritize places with distinct cities AND distinct images
      const seenCities = new Set();
      const seenImages = new Set();
      const diversePlaces = [];
      for (const p of livePlaces) {
        const cityKey = p.city || p.id;
        const imgKey = placeImage(p) || p.id;
        if (!seenCities.has(cityKey) && !seenImages.has(imgKey)) {
          seenCities.add(cityKey);
          seenImages.add(imgKey);
          diversePlaces.push(p);
        }
      }
      const remaining = livePlaces.filter(p => !diversePlaces.includes(p));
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

  const heroSpot = places[0];
  const secondarySpot = places[1];
  const leadStory = stories[0];
  const sideStories = stories.slice(1);
  const leadJourney = journeys[0];
  const restJourneys = journeys.slice(1);
  const quickDestinations = [...new Set(places.map(place => place.city).filter(Boolean))].slice(0, 5);

  return (
    <div className="home-shell">
      {/* FULL-BLEED DARK ATMOSPHERIC HERO (Ensures crisp Navbar contrast) */}
      <section className="home-hero" aria-label="Khám phá Việt Nam cùng Wayfare">
        <div className="home-hero-backdrop">
          <img
            src={HERO_IMAGE}
            alt="Thuyền trên dòng nước giữa núi đá vôi ở Ninh Bình"
            className="home-hero-bg-img"
            loading="eager"
            fetchpriority="high"
          />
          <div className="home-hero-scrim" aria-hidden="true" />
        </div>

        <div className="home-container home-hero-inner">
          <motion.div
            className="home-hero-left"
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.72, ease: [0.22, 0.61, 0.36, 1] }}
          >
            <p className="home-hero-kicker">
              <Compass size={16} aria-hidden="true" />
              <span>Cẩm nang du lịch cộng đồng Việt Nam</span>
            </p>
            <h1>Đi xa một chút.<br />Nhớ lâu một đời.</h1>
            <p className="home-hero-lead">
              Tìm một nơi đáng đến, nghe chuyện từ người đã đi, rồi gom những điều mình thích thành hành trình riêng.
            </p>

            {/* Glassmorphic Discovery Search Bar */}
            <form className="home-hero-search" onSubmit={handleSearch} role="search">
              <div className="home-hero-search-input">
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Tên địa điểm hoặc tỉnh thành bạn muốn đến"
                  aria-label="Tìm địa điểm muốn đến"
                />
              </div>
              <button type="submit" className="home-btn-primary">
                <span>Khám phá</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>

            {/* Quick destination pills */}
            {quickDestinations.length > 0 && <div className="home-hero-tags" aria-label="Điểm đến đang có trên Wayfare">
              <span className="home-hero-tags-label">Đang được khám phá</span>
              {quickDestinations.map(city => (
                <button
                  key={city}
                  type="button"
                  className="home-hero-tag"
                  onClick={() => navigate(`/explore?keyword=${encodeURIComponent(city)}`)}
                >
                  {city}
                </button>
              ))}
            </div>}
          </motion.div>

          {/* Right: Editorial Layered Photo Cards */}
          <motion.div
            className="home-hero-right"
            initial={reduceMotion ? false : { opacity: 0, y: 26, scale: 0.985 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.86, delay: 0.12, ease: [0.22, 0.61, 0.36, 1] }}
          >
            {heroSpot ? (
              <Link to={`/places/${heroSpot.id}`} className="home-hero-feature-card">
                <Photo src={placeImage(heroSpot)} alt={heroSpot.name} eager />
                <div className="home-hero-feature-overlay">
                  <div className="home-hero-feature-top">
                    <span className="home-pill-glass">
                      <MapPin size={13} aria-hidden="true" />
                      {heroSpot.city || 'Việt Nam'}
                    </span>
                    {Number(heroSpot.averageRating) > 0 && (
                      <span className="home-pill-rating">
                        <Star size={13} fill="currentColor" aria-hidden="true" />
                        {Number(heroSpot.averageRating).toFixed(1)}
                      </span>
                    )}
                  </div>
                  <div className="home-hero-feature-bottom">
                    <span>Điểm đến nổi bật</span>
                    <strong>{heroSpot.name}</strong>
                  </div>
                </div>
              </Link>
            ) : (
              <div className="home-hero-feature-card is-static">
                <Photo src={HERO_IMAGE} alt="Việt Nam" eager />
              </div>
            )}

            {secondarySpot && (
              <Link to={`/places/${secondarySpot.id}`} className="home-hero-floating-card">
                <div className="home-hero-floating-thumb">
                  <Photo src={placeImage(secondarySpot)} alt={secondarySpot.name} eager />
                </div>
                <div className="home-hero-floating-meta">
                  <span>{secondarySpot.city || 'Điểm dừng chân'}</span>
                  <strong>{secondarySpot.name}</strong>
                </div>
                <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            )}
          </motion.div>
        </div>
        <a className="home-scroll-cue" href="#home-destinations" aria-label="Cuộn tới các điểm đến">
          <span>CUỘN XUỐNG ĐỂ BẮT ĐẦU</span><span className="home-scroll-cue-line" aria-hidden="true" />
        </a>
      </section>

      {/* SECTION 01: BENTO GRID DESTINATIONS */}
      <section className="home-section" id="home-destinations">
        <Reveal className="home-container">
          <SectionHeading
            index="01"
            eyebrow="Điểm đến tuyển chọn"
            title="Những tọa độ được cộng đồng yêu thích"
            description="Lựa chọn từ hàng trăm địa danh, quán cà phê và điểm ngắm cảnh có đánh giá thực tế."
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
                      <Photo src={placeImage(place)} alt={place.name} />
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
        </Reveal>
      </section>

      {/* SECTION 02: THE WAY YOU LIKE TO TRAVEL */}
      <section className="home-section home-route-section">
        <Reveal className="home-container">
          <div className="home-route-panel">
            <div className="home-route-copy">
              <span className="home-section-eyebrow"><span className="home-section-num">02</span> Mỗi người một nhịp đi</span>
              <h2>Không cần đi thật xa.<br /><em>Chỉ cần đi đúng điều mình thích.</em></h2>
              <p>Wayfare nối địa điểm, trải nghiệm và lịch trình trên cùng một hành trình. Bạn bắt đầu từ nơi muốn đến; phần còn lại được góp nhặt từ những chuyến đi có thật.</p>
              <Link to="/explore" className="home-btn-route">Tìm nơi muốn đến <ArrowUpRight size={17} aria-hidden="true" /></Link>
            </div>
            <div className="home-route-steps" aria-label="Ba bước khám phá cùng Wayfare">
              <div className="home-route-line" aria-hidden="true"><span /></div>
              <Link to="/explore" className="home-route-step">
                <span className="home-route-step-index">01</span><span className="home-route-step-icon"><Compass size={19} /></span>
                <span><strong>Tìm một nơi</strong><small>Địa điểm và góc nhìn cộng đồng</small></span><ArrowUpRight className="home-route-step-arrow" size={17} />
              </Link>
              <Link to="/community" className="home-route-step">
                <span className="home-route-step-index">02</span><span className="home-route-step-icon"><Heart size={18} /></span>
                <span><strong>Nghe chuyện đường xa</strong><small>Kinh nghiệm từ người đã đi</small></span><ArrowUpRight className="home-route-step-arrow" size={17} />
              </Link>
              <Link to="/itineraries" className="home-route-step">
                <span className="home-route-step-index">03</span><span className="home-route-step-icon"><CalendarDays size={18} /></span>
                <span><strong>Gom thành hành trình</strong><small>Lịch trình do bạn chủ động</small></span><ArrowUpRight className="home-route-step-arrow" size={17} />
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* SECTION 03: EDITORIAL COMMUNITY JOURNAL */}
      <section className="home-section home-section-tinted">
        <Reveal className="home-container">
          <SectionHeading
            index="03"
            eyebrow="Nhật ký hành trình"
            title="Câu chuyện thực tế từ những người đã đi"
            description="Chia sẻ kinh nghiệm, chi phí, góc chụp và những lưu ý nhỏ cho chuyến đi trọn vẹn hơn."
            to="/community"
            linkText="Vào cộng đồng"
          />

          {leadStory ? (
            <div className="home-editorial-grid">
              {/* Featured Lead Story */}
              <article className="home-story-lead">
                <Link to={`/community?post=${leadStory.id}`} className="home-story-lead-media">
                  <Photo
                    src={postImage(leadStory)}
                    alt={leadStory.title || leadStory.authorName || 'Bài viết cộng đồng'}
                  />
                  {leadStory.category && <span className="home-story-badge">{leadStory.category}</span>}
                </Link>

                <div className="home-story-lead-body">
                  <div className="home-author-row">
                    {leadStory.authorAvatar ? (
                      <img src={normalizeMediaUrl(leadStory.authorAvatar)} alt="" className="home-avatar" />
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

              {/* Side Stacked Stories */}
              {sideStories.length > 0 && (
                <div className="home-story-stack">
                  {sideStories.map(story => (
                    <article key={story.id} className="home-story-mini">
                      <Link to={`/community?post=${story.id}`} className="home-story-mini-thumb">
                        <Photo src={postImage(story)} alt={story.title || story.authorName || 'Bài viết'} />
                      </Link>
                      <div className="home-story-mini-body">
                        <div className="home-story-mini-meta">
                          <span>{story.authorName || 'Thành viên Wayfare'}</span>
                          {story.category && <span className="home-dot">·</span>}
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
        </Reveal>
      </section>

      {/* SECTION 04: CURATED ITINERARIES */}
      <section className="home-section">
        <Reveal className="home-container">
          <SectionHeading
            index="04"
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
        </Reveal>
      </section>

      {/* SECTION 05: A PAUSE BETWEEN PLACES */}
      <section className="home-fieldnote-section">
        <Reveal className="home-container">
          <article className="home-fieldnote-card">
            <div className="home-fieldnote-image">
              <img src="/images/hero/saigon-sunset.jpg" alt="Hoàng hôn buông trên bờ sông Sài Gòn" loading="lazy" />
              <span className="home-fieldnote-location"><MapPin size={14} />Sài Gòn, lúc chiều buông</span>
            </div>
            <div className="home-fieldnote-copy">
              <span className="home-section-eyebrow"><span className="home-section-num">05</span> Một khoảng dừng</span>
              <blockquote>“Có những nơi mình đến một lần. Có những nơi khiến mình muốn sống chậm thêm một ngày.”</blockquote>
              <p>Một chuyến đi không chỉ là danh sách điểm đến. Đôi khi, điều ở lại lâu nhất là một buổi chiều không cần vội.</p>
              <Link to="/community" className="home-ghost-link"><span>Đọc thêm chuyện hành trình</span><ArrowUpRight size={17} /></Link>
            </div>
          </article>
        </Reveal>
      </section>

      {/* SECTION 06: FINAL INVITATION */}
      <section className="home-section home-finale-section">
        <Reveal className="home-container">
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
                <Link to="/itineraries" className="home-btn-glass">
                  <CalendarDays size={17} aria-hidden="true" />
                  <span>Lập lịch trình mới</span>
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
};

export default HomePage;
