import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  Globe,
  Heart,
  Layers,
  Map,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Star,
  Sun,
  Users,
  Wallet
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useToast } from '../../../components/common/Toast';
import { itineraryApi, normalizeMediaUrl, placeApi, postApi } from '../../../services/api';
import './HomePage.css';

const HERO_BG = '/images/hero/ninh-binh.jpg';
const MID_BANNER_BG = '/images/login/travel_banner_2.jpg';
const COMMUNITY_BANNER_BG = '/images/hero/saigon-sunset.jpg';
const FINAL_BANNER_BG = '/images/hero/nui-may.jpg';

const REGIONS = [
  {
    id: 'north',
    label: 'Miền Bắc',
    tagline: 'Núi đá vôi kỳ vĩ, ruộng bậc thang và chiều sâu văn hóa nghìn năm',
    summary:
      'Phù hợp cho hành trình khám phá thiên nhiên hùng vĩ, săn mây vùng cao, di sản lịch sử và ẩm thực truyền thống bốn mùa.',
    cities: [
      { name: 'Hà Nội', highlight: 'Phố cổ, ẩm thực & bảo tàng' },
      { name: 'Ninh Bình', highlight: 'Tràng An, Tam Cốc & Hang Múa' },
      { name: 'Sa Pa', highlight: 'Fansipan, bản làng & ruộng bậc thang' },
      { name: 'Hà Giang', highlight: 'Đèo Mã Pí Lèng & cao nguyên đá' },
      { name: 'Hạ Long', highlight: 'Vịnh di sản & du thuyền trên biển' },
    ],
  },
  {
    id: 'central',
    label: 'Miền Trung & Tây Nguyên',
    tagline: 'Dải bờ biển xanh trong, phố cổ đèn lồng và cao nguyên thông reo',
    summary:
      'Kết hợp hài hòa giữa nghỉ dưỡng biển đảo, di sản cố đô, kiến trúc phố cổ và khí hậu se lạnh đặc trưng của cao nguyên.',
    cities: [
      { name: 'Đà Nẵng', highlight: 'Bãi biển Mỹ Khê, Sơn Trà & Bà Nà' },
      { name: 'Hội An', highlight: 'Phố cổ, sông Hoài & làng nghề' },
      { name: 'Huế', highlight: 'Đại Nội, lăng tẩm & nhã nhạc' },
      { name: 'Đà Lạt', highlight: 'Đồi thông, quán cà phê & săn sương' },
      { name: 'Nha Trang', highlight: 'Vịnh biển, lặn san hô & hải sản' },
    ],
  },
  {
    id: 'south',
    label: 'Miền Nam',
    tagline: 'Đô thị năng động, đảo ngọc phương Nam và sông nước miệt vườn',
    summary:
      'Lý tưởng cho những chuyến đi ngắn ngày cuối tuần, nghỉ dưỡng biển nhiệt đới và trải nghiệm văn hóa chợ nổi miền Tây.',
    cities: [
      { name: 'TP. Hồ Chí Minh', highlight: 'Kiến trúc, cà phê & ẩm thực đêm' },
      { name: 'Phú Quốc', highlight: 'Bãi Sao, hoàng hôn & đảo hoang sơ' },
      { name: 'Vũng Tàu', highlight: 'Biển gần Sài Gòn & hải sản tươi' },
      { name: 'Cần Thơ', highlight: 'Chợ nổi Cái Răng & vườn trái cây' },
      { name: 'Côn Đảo', highlight: 'Biển xanh yên tĩnh & di tích lịch sử' },
    ],
  },
];

const TRAVEL_STYLES = [
  {
    id: 'beach',
    title: 'Biển Đảo & Nghỉ Dưỡng',
    keyword: 'Biển',
    desc: 'Bãi biển nước trong, vịnh đảo hoang sơ và các khu nghỉ dưỡng ven biển yên tĩnh.',
    bestFor: 'Gia đình, cặp đôi, nghỉ cuối tuần',
  },
  {
    id: 'mountain',
    title: 'Núi Rừng & Mây Ngàn',
    keyword: 'Núi',
    desc: 'Cung đường đèo, điểm săn mây bình minh và trải nghiệm không khí cao nguyên trong lành.',
    bestFor: 'Nhóm bạn, yêu thiên nhiên',
  },
  {
    id: 'cafe',
    title: 'Cà Phê & Check-in',
    keyword: 'Cà Phê',
    desc: 'Những quán cà phê có góc nhìn đẹp, không gian kiến trúc riêng và đồ uống bản địa.',
    bestFor: 'Đi một mình, bạn bè, làm việc từ xa',
  },
  {
    id: 'food',
    title: 'Ẩm Thực & Đặc Sản',
    keyword: 'Ẩm Thực',
    desc: 'Quán ăn địa phương lâu năm, chợ đêm đặc sản và món ngon đặc trưng từng vùng miền.',
    bestFor: 'Tín đồ ẩm thực, khám phá văn hóa',
  },
  {
    id: 'heritage',
    title: 'Di Sản & Văn Hóa',
    keyword: 'Di Sản',
    desc: 'Quần thể di tích lịch sử, bảo tàng, làng nghề truyền thống và kiến trúc cổ kính.',
    bestFor: 'Gia đình, học hỏi văn hóa bản địa',
  },
  {
    id: 'camping',
    title: 'Cắm Trại & Hoạt Động',
    keyword: 'Cắm Trại',
    desc: 'Bãi cắm trại qua đêm, chèo SUP, trekking nhẹ và các hoạt động ngoài trời an toàn.',
    bestFor: 'Nhóm trẻ, trải nghiệm năng động',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: Search,
    title: 'Tìm kiếm & lọc theo nhu cầu',
    desc: 'Nhập tên tỉnh thành, loại hình hoặc mức ngân sách để lọc ra những điểm đến phù hợp nhất trên bản đồ.',
  },
  {
    step: '02',
    icon: BookOpen,
    title: 'Tham khảo đánh giá & nhật ký thật',
    desc: 'Đọc chia sẻ thực tế từ du khách đã từng ghé qua, xem ảnh thật, giờ mở cửa và chi phí tham khảo.',
  },
  {
    step: '03',
    icon: CalendarDays,
    title: 'Lưu điểm đến & lập lịch trình',
    desc: 'Thêm các điểm yêu thích vào hành trình cá nhân hoặc sao chép ngay lịch trình mẫu từ cộng đồng.',
  },
];

const PLATFORM_CAPABILITIES = [
  {
    icon: Map,
    title: 'Bản đồ tọa độ GPS chính xác',
    desc: 'Mỗi địa điểm đều có vị trí định vị rõ ràng giúp bạn dễ dàng ước lượng khoảng cách giữa các điểm dừng.',
  },
  {
    icon: ShieldCheck,
    title: 'Nội dung kiểm duyệt minh bạch',
    desc: 'Bài viết và đề xuất địa điểm mới được rà soát để giữ thông tin sạch, đúng thực tế và hữu ích cho du khách.',
  },
  {
    icon: Wallet,
    title: 'Theo dõi dự toán chi phí',
    desc: 'Cộng tổng chi phí từng chặng trong lịch trình để kiểm soát ngân sách chuyến đi rõ ràng ngay từ đầu.',
  },
  {
    icon: Smartphone,
    title: 'Đồng bộ giữa Web và Mobile App',
    desc: 'Lập kế hoạch trên màn hình máy tính rộng rãi và mở xem lại ngay trên điện thoại khi đang di chuyển.',
  },
];

const SEASON_GUIDE = [
  {
    id: 'spring',
    label: 'Mùa Xuân (Tháng 1 – 3)',
    weather: 'Tiết trời mát dịu, ít mưa, hoa nở rộ ở vùng cao và miền Trung.',
    recommendations: [
      { city: 'Đà Lạt', note: 'Mùa hoa mai anh đào, trời se lạnh dễ chịu' },
      { city: 'Hà Giang', note: 'Hoa đào, hoa mận nở khắp các thung lũng' },
      { city: 'Ninh Bình', note: 'Thời tiết khô ráo, thuận lợi đi thuyền Tràng An' },
    ],
  },
  {
    id: 'summer',
    label: 'Mùa Hạ (Tháng 4 – 6)',
    weather: 'Nắng đẹp tại duyên hải miền Trung, lý tưởng cho biển đảo và cao nguyên mát mẻ.',
    recommendations: [
      { city: 'Đà Nẵng', note: 'Biển êm, nắng rực rỡ, nhiều hoạt động ngoài trời' },
      { city: 'Nha Trang', note: 'Nước biển trong xanh, thuận lợi lặn ngắm san hô' },
      { city: 'Sa Pa', note: 'Tránh nóng mùa hè, ngắm mùa nước đổ ruộng bậc thang' },
    ],
  },
  {
    id: 'autumn',
    label: 'Mùa Thu (Tháng 7 – 9)',
    weather: 'Mùa lúa chín vàng ở miền Bắc và tiết thu dịu nhẹ tại Hà Nội.',
    recommendations: [
      { city: 'Hà Nội', note: 'Tiết trời thu mát mẻ, thích hợp dạo phố và ẩm thực' },
      { city: 'Sa Pa', note: 'Mùa lúa chín vàng rực trên các sườn núi' },
      { city: 'Hội An', note: 'Phố cổ yên bình, ánh đèn lồng bên sông Hoài' },
    ],
  },
  {
    id: 'winter',
    label: 'Mùa Đông (Tháng 10 – 12)',
    weather: 'Miền Nam và Phú Quốc vào mùa khô nắng đẹp; miền Bắc có mây núi và hoa dã quỳ.',
    recommendations: [
      { city: 'Phú Quốc', note: 'Biển lặng sóng, hoàng hôn rực rỡ và ít mưa' },
      { city: 'Đà Lạt', note: 'Mùa hoa dã quỳ, cỏ hồng và săn mây sáng sớm' },
      { city: 'TP. Hồ Chí Minh', note: 'Mùa khô ráo, nhiều lễ hội và hoạt động cuối năm' },
    ],
  },
];

const BUDGET_TIERS = [
  { id: 'saver', label: 'Tiết kiệm', perDayPerPerson: 650000, desc: 'Homestay, xe máy/xe khách, ẩm thực địa phương' },
  { id: 'standard', label: 'Tiêu chuẩn', perDayPerPerson: 1350000, desc: 'Khách sạn 3★, thuê xe riêng/di chuyển tiện nghi, quán nổi bật' },
  { id: 'comfort', label: 'Thoải mái', perDayPerPerson: 2600000, desc: 'Resort/Boutique Hotel, trải nghiệm chọn lọc, dịch vụ cao cấp' },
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
    a: 'Có. Với các lịch trình công khai, bạn chỉ cần nhấn nút Sao chép lịch trình để lưu thành bản riêng trong hồ sơ cá nhân và tự do thêm, bớt điểm dừng hoặc đổi ngày khởi hành.',
  },
  {
    q: 'Thông tin địa điểm trên Wayfare lấy từ đâu?',
    a: 'Tất cả địa điểm, bài viết, hình ảnh và lịch trình hiển thị trên Wayfare đều được lưu trữ trực tiếp trong cơ sở dữ liệu MySQL của hệ thống và cập nhật theo thời gian thực.',
  },
  {
    q: 'Dữ liệu trên Wayfare có đồng bộ giữa Web và ứng dụng di động không?',
    a: 'Có. Mọi thay đổi về hồ sơ cá nhân, danh sách địa điểm đã lưu, bài viết cộng đồng và lịch trình đều đồng bộ tức thời giữa phiên bản Web và Mobile App.',
  },
  {
    q: 'Tôi có thể dùng Wayfare mà chưa cần tạo tài khoản không?',
    a: 'Bạn hoàn toàn có thể duyệt Trang chủ, tra cứu bản đồ Khám phá, đọc bài viết Cộng đồng và xem lịch trình công khai. Khi cần lưu, thích, bình luận hoặc tạo lịch trình riêng, hệ thống sẽ mời bạn đăng nhập.',
  },
];

const money = value =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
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
  const [heroCategory, setHeroCategory] = useState('all');
  const [places, setPlaces] = useState([]);
  const [stories, setStories] = useState([]);
  const [journeys, setJourneys] = useState([]);
  const [placeFilter, setPlaceFilter] = useState('all');
  const [placeSort, setPlaceSort] = useState('default');
  const [activeRegion, setActiveRegion] = useState('north');
  const [activeSeason, setActiveSeason] = useState('spring');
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

  // Technical SEO: Page Title, Meta Description & Schema.org JSON-LD (WebSite, ItemList, FAQPage)
  useEffect(() => {
    document.title = 'Wayfare — Nền tảng Khám phá Điểm đến, Nhật ký & Lịch trình Du lịch Việt Nam';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        'Wayfare là nền tảng du lịch cộng đồng Việt Nam: tìm kiếm địa điểm xác thực, đọc nhật ký hành trình thực tế, ước tính ngân sách và sao chép lịch trình chi tiết từng ngày.'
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
    const cats = [...new Set(places.map(p => p.category).filter(Boolean))].slice(0, 6);
    return ['all', ...cats];
  }, [places]);

  const visiblePlaces = useMemo(() => {
    let list = placeFilter === 'all' ? [...places] : places.filter(p => p.category === placeFilter);
    if (placeSort === 'rating') {
      list.sort((a, b) => Number(b.averageRating || 0) - Number(a.averageRating || 0));
    } else if (placeSort === 'price-asc') {
      list.sort((a, b) => Number(a.ticketPrice || 0) - Number(b.ticketPrice || 0));
    }
    return list.slice(0, 8);
  }, [places, placeFilter, placeSort]);

  const quickCities = useMemo(
    () => [...new Set(places.map(p => p.city).filter(Boolean))].slice(0, 6),
    [places]
  );

  const selectedRegionData = useMemo(
    () => REGIONS.find(r => r.id === activeRegion) || REGIONS[0],
    [activeRegion]
  );

  const selectedSeasonData = useMemo(
    () => SEASON_GUIDE.find(s => s.id === activeSeason) || SEASON_GUIDE[0],
    [activeSeason]
  );

  const selectedBudgetTier = useMemo(
    () => BUDGET_TIERS.find(t => t.id === budgetTierId) || BUDGET_TIERS[1],
    [budgetTierId]
  );

  const estimatedTotalBudget = useMemo(
    () => budgetDays * budgetPeople * selectedBudgetTier.perDayPerPerson,
    [budgetDays, budgetPeople, selectedBudgetTier]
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
    <main className="biz-root">
      {/* =====================================================================
          SECTION 1: FULL-BLEED FULL-PAGE HERO BACKDROP
      ===================================================================== */}
      <section className="biz-hero" aria-labelledby="biz-hero-title">
        <div className="biz-hero-bg">
          <img
            src={HERO_BG}
            alt="Cảnh quan sông nước và núi đá vôi Việt Nam toàn cảnh"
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
              Tra cứu tọa độ du lịch thực tế từ cộng đồng, đọc nhật ký hành trình chi tiết, ước tính ngân sách và lưu lịch trình từng ngày cho mọi chuyến đi khắp Việt Nam.
            </p>

            {/* Commercial Multi-Field Search Bar */}
            <form className="biz-search-bar" onSubmit={handleSearch} role="search" aria-label="Tìm kiếm điểm đến du lịch">
              <label htmlFor="biz-search-input" className="sr-only">Tìm địa điểm hoặc tỉnh thành</label>
              <div className="biz-search-field">
                <Search size={19} aria-hidden="true" />
                <input
                  id="biz-search-input"
                  type="search"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Nhập tên địa điểm, tỉnh thành bạn muốn đến..."
                />
              </div>

              <div className="biz-search-select-wrap">
                <SlidersHorizontal size={16} aria-hidden="true" />
                <label htmlFor="biz-hero-category" className="sr-only">Chọn loại hình</label>
                <select
                  id="biz-hero-category"
                  value={heroCategory}
                  onChange={e => setHeroCategory(e.target.value)}
                  className="biz-search-select"
                >
                  <option value="all">Tất cả loại hình</option>
                  {placeCategories
                    .filter(c => c !== 'all')
                    .map(cat => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                </select>
              </div>

              <button type="submit" className="biz-btn-primary">
                <span>Tìm kiếm ngay</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>

            {quickCities.length > 0 && (
              <div className="biz-quick-row" aria-label="Tìm nhanh theo tỉnh thành">
                <span>Tìm nhanh:</span>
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
                <span>Lập lịch trình mới</span>
              </button>
              <Link to="/community" className="biz-btn-outline-light">
                <BookOpen size={16} aria-hidden="true" />
                <span>Đọc nhật ký cộng đồng</span>
              </Link>
            </div>
          </div>

          {/* 4-Column Commercial Trust Bar */}
          <div className="biz-trust-bar">
            <div className="biz-trust-item">
              <MapPin size={20} aria-hidden="true" />
              <div>
                <strong>Tọa độ GPS xác thực</strong>
                <span>Thông tin địa chỉ, giờ mở cửa rõ ràng</span>
              </div>
            </div>
            <div className="biz-trust-item">
              <Users size={20} aria-hidden="true" />
              <div>
                <strong>Đánh giá từ người đã đi</strong>
                <span>Chia sẻ ảnh thật và kinh nghiệm thực tế</span>
              </div>
            </div>
            <div className="biz-trust-item">
              <CalendarDays size={20} aria-hidden="true" />
              <div>
                <strong>Lịch trình chi tiết từng ngày</strong>
                <span>Sao chép nhanh và tùy chỉnh ngân sách</span>
              </div>
            </div>
            <div className="biz-trust-item">
              <ShieldCheck size={20} aria-hidden="true" />
              <div>
                <strong>Đồng bộ Web &amp; Mobile</strong>
                <span>Tra cứu liền mạch mọi lúc, mọi nơi</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 2: REGIONAL VIETNAM EXPLORER (3 MIỀN)
      ===================================================================== */}
      <section className="biz-section biz-section-soft" aria-labelledby="biz-region-title">
        <div className="biz-container">
          <div className="biz-section-head">
            <div>
              <span className="biz-section-tag">Bản đồ 3 miền Việt Nam</span>
              <h2 id="biz-region-title">Chọn vùng miền để bắt đầu hành trình</h2>
              <p className="biz-section-sub">
                Khám phá nét đặc trưng riêng của Miền Bắc, Miền Trung &amp; Tây Nguyên và Miền Nam qua các điểm đến được yêu thích nhất.
              </p>
            </div>

            <div className="biz-tab-group" role="tablist" aria-label="Chọn vùng miền">
              {REGIONS.map(region => (
                <button
                  key={region.id}
                  type="button"
                  role="tab"
                  aria-selected={activeRegion === region.id}
                  className={`biz-tab-btn ${activeRegion === region.id ? 'is-active' : ''}`}
                  onClick={() => setActiveRegion(region.id)}
                >
                  {region.label}
                </button>
              ))}
            </div>
          </div>

          <div className="biz-region-panel">
            <div className="biz-region-overview">
              <span className="biz-region-kicker">
                <Globe size={16} aria-hidden="true" />
                {selectedRegionData.label}
              </span>
              <h3>{selectedRegionData.tagline}</h3>
              <p>{selectedRegionData.summary}</p>
              <Link
                to={`/explore?keyword=${encodeURIComponent(selectedRegionData.cities[0].name)}`}
                className="biz-btn-primary"
              >
                <span>Khám phá {selectedRegionData.label}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>

            <div className="biz-region-cities">
              {selectedRegionData.cities.map((city, idx) => (
                <Link
                  key={city.name}
                  to={`/explore?keyword=${encodeURIComponent(city.name)}`}
                  className="biz-region-city-card"
                >
                  <span className="biz-region-city-num">0{idx + 1}</span>
                  <div className="biz-region-city-info">
                    <strong>{city.name}</strong>
                    <span>{city.highlight}</span>
                  </div>
                  <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 3: FEATURED DESTINATIONS DIRECTORY (8 CARDS + FILTER + SORT)
      ===================================================================== */}
      <section className="biz-section" aria-labelledby="biz-places-title">
        <div className="biz-container">
          <div className="biz-section-head">
            <div>
              <span className="biz-section-tag">Danh mục điểm đến</span>
              <h2 id="biz-places-title">Địa điểm được cộng đồng quan tâm nhiều nhất</h2>
              <p className="biz-section-sub">
                Dữ liệu lấy trực tiếp từ hệ thống, gồm điểm tham quan, quán cà phê, homestay và điểm ăn uống có đánh giá thực tế.
              </p>
            </div>
            <Link to="/explore" className="biz-btn-secondary">
              <span>Xem toàn bộ địa điểm</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div className="biz-controls-row">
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

            <div className="biz-sort-wrap">
              <label htmlFor="biz-place-sort">Sắp xếp:</label>
              <select
                id="biz-place-sort"
                value={placeSort}
                onChange={e => setPlaceSort(e.target.value)}
                className="biz-sort-select"
              >
                <option value="default">Nổi bật nhất</option>
                <option value="rating">Đánh giá cao nhất</option>
                <option value="price-asc">Chi phí thấp đến cao</option>
              </select>
            </div>
          </div>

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
                    <span className="biz-city-tag">{place.city || 'Việt Nam'}</span>
                  </div>
                  <div className="biz-place-body">
                    <span className="biz-place-cat">{place.category || 'Khám phá'}</span>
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
              <p>{loading ? 'Đang tải danh sách địa điểm…' : 'Chưa có địa điểm thuộc danh mục này.'}</p>
              {!loading && (
                <button
                  type="button"
                  className="biz-btn-secondary"
                  onClick={() => {
                    setPlaceFilter('all');
                    setRetry(v => v + 1);
                  }}
                >
                  Xem tất cả danh mục
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          SECTION 4: TRAVEL STYLES & EXPERIENCES
      ===================================================================== */}
      <section className="biz-section biz-section-soft" aria-labelledby="biz-styles-title">
        <div className="biz-container">
          <div className="biz-section-head">
            <div>
              <span className="biz-section-tag">Trải nghiệm theo gu</span>
              <h2 id="biz-styles-title">Bạn đang tìm kiểu chuyến đi nào?</h2>
              <p className="biz-section-sub">
                Chọn nhanh phong cách du lịch để lọc đúng những địa điểm phù hợp với sở thích của bạn.
              </p>
            </div>
          </div>

          <div className="biz-styles-grid">
            {TRAVEL_STYLES.map(style => (
              <Link
                key={style.id}
                to={`/explore?keyword=${encodeURIComponent(style.keyword)}`}
                className="biz-style-card"
              >
                <div className="biz-style-top">
                  <Layers size={18} aria-hidden="true" />
                  <ArrowUpRight size={17} aria-hidden="true" />
                </div>
                <h3>{style.title}</h3>
                <p>{style.desc}</p>
                <span className="biz-style-fit">Phù hợp: {style.bestFor}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 5: FULL-BLEED MID-PAGE SCENIC BANNER #1 (ITINERARY PLANNING)
      ===================================================================== */}
      <section className="biz-full-banner" aria-label="Lập lịch trình du lịch chủ động">
        <div className="biz-full-banner-bg">
          <img src={MID_BANNER_BG} alt="Cảnh quan du lịch Việt Nam nhìn từ trên cao" loading="lazy" />
          <div className="biz-full-banner-scrim" aria-hidden="true" />
        </div>
        <div className="biz-container biz-full-banner-inner">
          <div className="biz-full-banner-copy">
            <span className="biz-eyebrow-pill">Quản lý lịch trình thông minh</span>
            <h2>Sắp xếp từng chặng đi rõ ràng, không còn bỏ sót điểm đẹp</h2>
            <p>
              Từ điểm xuất phát, giờ mở cửa đến dự toán ngân sách cho từng ngày — mọi thông tin được tổ chức gọn gàng để bạn và nhóm bạn dễ dàng theo dõi.
            </p>
            <div className="biz-full-banner-actions">
              <button
                type="button"
                className="biz-btn-primary"
                onClick={() => openAIGeneratorWithItem(null)}
              >
                <span>Lập lịch trình mới</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
              <Link to="/itineraries" className="biz-btn-outline-light">
                <span>Xem lịch trình của tôi</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 6: INTERACTIVE TRIP BUDGET ESTIMATOR
      ===================================================================== */}
      <section className="biz-section" aria-labelledby="biz-budget-title">
        <div className="biz-container">
          <div className="biz-budget-box">
            <div className="biz-budget-controls">
              <span className="biz-section-tag">Công cụ ước tính nhanh</span>
              <h2 id="biz-budget-title">Dự toán ngân sách chuyến đi trong 10 giây</h2>
              <p className="biz-section-sub">
                Chọn số ngày, số thành viên và mức chi tiêu mong muốn để tham khảo tổng ngân sách dự kiến trước khi khởi hành.
              </p>

              <div className="biz-budget-group">
                <label>Thời lượng chuyến đi</label>
                <div className="biz-chip-select">
                  {[2, 3, 4, 5, 7].map(days => (
                    <button
                      key={days}
                      type="button"
                      className={`biz-choice-btn ${budgetDays === days ? 'is-active' : ''}`}
                      onClick={() => setBudgetDays(days)}
                    >
                      {days} ngày {days - 1} đêm
                    </button>
                  ))}
                </div>
              </div>

              <div className="biz-budget-group">
                <label>Số người tham gia</label>
                <div className="biz-chip-select">
                  {[1, 2, 4, 6].map(num => (
                    <button
                      key={num}
                      type="button"
                      className={`biz-choice-btn ${budgetPeople === num ? 'is-active' : ''}`}
                      onClick={() => setBudgetPeople(num)}
                    >
                      {num} người
                    </button>
                  ))}
                </div>
              </div>

              <div className="biz-budget-group">
                <label>Mức chi tiêu dự kiến</label>
                <div className="biz-tier-grid">
                  {BUDGET_TIERS.map(tier => (
                    <button
                      key={tier.id}
                      type="button"
                      className={`biz-tier-card ${budgetTierId === tier.id ? 'is-active' : ''}`}
                      onClick={() => setBudgetTierId(tier.id)}
                    >
                      <strong>{tier.label}</strong>
                      <span>{money(tier.perDayPerPerson)} / người / ngày</span>
                      <small>{tier.desc}</small>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="biz-budget-result">
              <span className="biz-result-label">Tổng ngân sách tham khảo</span>
              <strong className="biz-result-total">{money(estimatedTotalBudget)}</strong>
              <p className="biz-result-breakdown">
                Ước tính cho <strong>{budgetPeople} người</strong> trong{' '}
                <strong>
                  {budgetDays} ngày {budgetDays - 1} đêm
                </strong>{' '}
                theo mức <strong>{selectedBudgetTier.label}</strong> (~{money(estimatedTotalBudget / budgetPeople)}/người).
              </p>

              <ul className="biz-result-list">
                <li>
                  <Check size={16} aria-hidden="true" />
                  <span>Bao gồm lưu trú, ăn uống và vé tham quan cơ bản</span>
                </li>
                <li>
                  <Check size={16} aria-hidden="true" />
                  <span>Có thể tùy chỉnh lại từng khoản chi trong trang Lịch trình</span>
                </li>
                <li>
                  <Check size={16} aria-hidden="true" />
                  <span>Chưa bao gồm vé máy bay đường dài tùy thời điểm</span>
                </li>
              </ul>

              <div className="biz-result-actions">
                <button
                  type="button"
                  className="biz-btn-primary"
                  onClick={() => openAIGeneratorWithItem(null)}
                >
                  <span>Tạo lịch trình theo ngân sách này</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
                <Link to="/itineraries" className="biz-btn-secondary">
                  <span>Tham khảo lịch trình mẫu</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 7: HOW IT WORKS + PLATFORM CAPABILITIES
      ===================================================================== */}
      <section className="biz-section biz-section-soft" aria-labelledby="biz-steps-title">
        <div className="biz-container">
          <div className="biz-section-head is-centered">
            <div>
              <span className="biz-section-tag">Quy trình &amp; Tiện ích</span>
              <h2 id="biz-steps-title">Cách Wayfare hỗ trợ toàn bộ chuyến đi của bạn</h2>
              <p className="biz-section-sub">
                Thiết kế đơn giản, rõ ràng để bất kỳ ai cũng có thể tìm điểm đến, lưu địa điểm và xây dựng kế hoạch chỉ trong vài phút.
              </p>
            </div>
          </div>

          <div className="biz-steps-grid">
            {HOW_IT_WORKS.map(item => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="biz-step-card">
                  <div className="biz-step-head">
                    <span className="biz-step-num">{item.step}</span>
                    <span className="biz-step-icon" aria-hidden="true">
                      <Icon size={20} />
                    </span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="biz-cap-grid">
            {PLATFORM_CAPABILITIES.map(cap => {
              const Icon = cap.icon;
              return (
                <div key={cap.title} className="biz-cap-card">
                  <span className="biz-cap-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3>{cap.title}</h3>
                  <p>{cap.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 8: COMMUNITY STORIES
      ===================================================================== */}
      <section className="biz-section" aria-labelledby="biz-stories-title">
        <div className="biz-container">
          <div className="biz-section-head">
            <div>
              <span className="biz-section-tag">Nhật ký hành trình</span>
              <h2 id="biz-stories-title">Bài viết nổi bật từ cộng đồng</h2>
              <p className="biz-section-sub">
                Cập nhật kinh nghiệm đi lại, ăn uống, chi phí và thời điểm đẹp nhất từ các thành viên đã trực tiếp trải nghiệm.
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
                        <img
                          src={normalizeMediaUrl(story.authorAvatar)}
                          alt={story.authorName || ''}
                          className="biz-avatar"
                          loading="lazy"
                        />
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

      {/* =====================================================================
          SECTION 9: FULL-BLEED MID-PAGE SCENIC BANNER #2 (COMMUNITY CONTRIBUTION)
      ===================================================================== */}
      <section className="biz-full-banner" aria-label="Đóng góp địa điểm và câu chuyện du lịch">
        <div className="biz-full-banner-bg">
          <img src={COMMUNITY_BANNER_BG} alt="Hoàng hôn trên sông Sài Gòn" loading="lazy" />
          <div className="biz-full-banner-scrim" aria-hidden="true" />
        </div>
        <div className="biz-container biz-full-banner-inner">
          <div className="biz-full-banner-copy">
            <span className="biz-eyebrow-pill">Chia sẻ trải nghiệm thực tế</span>
            <h2>Mỗi địa điểm bạn đóng góp giúp hàng nghìn du khách đi đúng nơi</h2>
            <p>
              Đăng bài viết chia sẻ kinh nghiệm hoặc đề xuất những tọa độ mới bạn vừa phát hiện để cùng xây dựng cẩm nang du lịch Việt Nam đáng tin cậy.
            </p>
            <div className="biz-full-banner-actions">
              <Link to="/community" className="biz-btn-primary">
                <span>Đăng bài chia sẻ</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link to="/explore" className="biz-btn-outline-light">
                <span>Đề xuất địa điểm mới</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 10: CURATED ITINERARIES
      ===================================================================== */}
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
                        <span>
                          Dự kiến: <strong>{money(journey.estimatedBudget)}</strong>
                        </span>
                      )}
                      {journey.authorName && (
                        <span>
                          Tác giả: <strong>{journey.authorName}</strong>
                        </span>
                      )}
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

      {/* =====================================================================
          SECTION 11: SEASONAL VIETNAM TRAVEL CALENDAR
      ===================================================================== */}
      <section className="biz-section" aria-labelledby="biz-season-title">
        <div className="biz-container">
          <div className="biz-section-head">
            <div>
              <span className="biz-section-tag">Lịch thời tiết du lịch</span>
              <h2 id="biz-season-title">Đi đâu đẹp theo từng mùa trong năm?</h2>
              <p className="biz-section-sub">
                Chọn mùa bạn dự định khởi hành để xem gợi ý điểm đến có thời tiết thuận lợi nhất.
              </p>
            </div>

            <div className="biz-tab-group" role="tablist" aria-label="Chọn mùa du lịch">
              {SEASON_GUIDE.map(season => (
                <button
                  key={season.id}
                  type="button"
                  role="tab"
                  aria-selected={activeSeason === season.id}
                  className={`biz-tab-btn ${activeSeason === season.id ? 'is-active' : ''}`}
                  onClick={() => setActiveSeason(season.id)}
                >
                  {season.label.split(' (')[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="biz-season-panel">
            <div className="biz-season-summary">
              <span className="biz-season-badge">
                <Sun size={16} aria-hidden="true" />
                {selectedSeasonData.label}
              </span>
              <p>{selectedSeasonData.weather}</p>
              <div className="biz-season-hint">
                <Clock size={16} aria-hidden="true" />
                <span>Nên kiểm tra giờ mở cửa và đặt chỗ sớm vào các dịp cuối tuần hoặc lễ Tết.</span>
              </div>
            </div>

            <div className="biz-season-cards">
              {selectedSeasonData.recommendations.map(rec => (
                <Link
                  key={rec.city}
                  to={`/explore?keyword=${encodeURIComponent(rec.city)}`}
                  className="biz-season-card"
                >
                  <div className="biz-season-card-top">
                    <strong>{rec.city}</strong>
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </div>
                  <span>{rec.note}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 12: FAQ ACCORDION + FULL-BLEED CLOSING CTA BANNER
      ===================================================================== */}
      <section className="biz-section biz-section-soft" aria-labelledby="biz-faq-title">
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
