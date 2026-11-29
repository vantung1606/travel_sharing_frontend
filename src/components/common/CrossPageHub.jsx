import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, CalendarDays, Compass, MapPin } from 'lucide-react';

/**
 * Cập nhật tiêu đề và mô tả SEO riêng cho từng trang con.
 */
export function usePageSeo({ title, description, type = 'website', image }) {
  useEffect(() => {
    if (title) document.title = title;
    const upsertMeta = (selector, attributes, content) => {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement('meta');
        Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
    };
    const safeDescription = String(description || '').trim().slice(0, 160);
    if (safeDescription) {
      upsertMeta('meta[name="description"]', { name: 'description' }, safeDescription);
      upsertMeta('meta[property="og:description"]', { property: 'og:description' }, safeDescription);
      upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, safeDescription);
    }
    if (title) {
      upsertMeta('meta[property="og:title"]', { property: 'og:title' }, title);
      upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, title);
    }
    upsertMeta('meta[property="og:type"]', { property: 'og:type' }, type);
    if (image) {
      const absoluteImage = new URL(image, window.location.origin).href;
      upsertMeta('meta[property="og:image"]', { property: 'og:image' }, absoluteImage);
      upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, absoluteImage);
    }
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
    upsertMeta('meta[property="og:url"]', { property: 'og:url' }, canonicalUrl);
  }, [title, description, type, image]);
}

/**
 * Dải liên kết chéo ngữ cảnh giữa các trang cốt lõi của Wayfare:
 * Khám phá <-> Chi tiết địa điểm <-> Cộng đồng <-> Lịch trình <-> Trang chủ.
 */
export const CrossPageHub = ({ currentPage = 'explore', city = '', placeName = '' }) => {
  const cleanCity = String(city || '').trim();
  const cityQuery = cleanCity ? `?keyword=${encodeURIComponent(cleanCity)}` : '';

  const cardsByPage = {
    explore: [
      {
        to: '/community',
        icon: BookOpen,
        tag: 'Nhật ký thực tế',
        title: 'Đọc chia sẻ từ cộng đồng',
        desc: 'Đọc nhật ký, xem ảnh và hỏi kinh nghiệm từ người đã đi.',
      },
      {
        to: '/itineraries',
        icon: CalendarDays,
        tag: 'Kế hoạch hành trình',
        title: 'Quản lý & sao chép lịch trình',
        desc: 'Xem hành trình công khai hoặc mở lịch trình cá nhân.',
      },
      {
        to: '/',
        icon: Compass,
        tag: 'Tổng quan',
        title: 'Về trang chủ Wayfare',
        desc: 'Bắt đầu từ những câu chuyện và điểm đến mới.',
      },
    ],
    'place-detail': [
      {
        to: `/explore${cityQuery}`,
        icon: MapPin,
        tag: cleanCity ? `Khu vực ${cleanCity}` : 'Bản đồ lân cận',
        title: cleanCity ? `Tìm thêm điểm đến tại ${cleanCity}` : 'Khám phá địa điểm tương tự',
        desc: 'Xem thêm địa điểm theo khu vực và loại hình bạn quan tâm.',
      },
      {
        to: '/community',
        icon: BookOpen,
        tag: 'Cộng đồng',
        title: 'Đọc nhật ký từ cộng đồng',
        desc: 'Tham khảo trải nghiệm và lưu ý thực tế từ du khách.',
      },
      {
        to: '/itineraries',
        icon: CalendarDays,
        tag: 'Lịch trình',
        title: 'Ghép địa điểm vào chuyến đi',
        desc: 'Sắp xếp lịch trình theo ngày và chia sẻ với bạn đồng hành.',
      },
    ],
    community: [
      {
        to: '/explore',
        icon: MapPin,
        tag: 'Bản đồ GPS',
        title: 'Tra cứu tọa độ & giờ mở cửa',
        desc: 'Mở bản đồ, tìm địa điểm và xem thông tin do cộng đồng chia sẻ.',
      },
      {
        to: '/itineraries',
        icon: CalendarDays,
        tag: 'Lịch trình mẫu',
        title: 'Lấy lịch trình từ cộng đồng',
        desc: 'Sao chép hành trình công khai về tài khoản để tùy biến lại theo lịch của bạn.',
      },
      {
        to: '/',
        icon: Compass,
        tag: 'Tổng quan',
        title: 'Về trang chủ Wayfare',
        desc: 'Xem những điểm đến và bài viết đang được giới thiệu.',
      },
    ],
    itineraries: [
      {
        to: '/explore',
        icon: MapPin,
        tag: 'Bổ sung điểm dừng',
        title: 'Tìm thêm địa điểm trên bản đồ',
        desc: 'Tìm và thêm điểm dừng từ danh sách địa điểm đang hoạt động.',
      },
      {
        to: '/community',
        icon: BookOpen,
        tag: 'Cộng đồng',
        title: 'Tham khảo kinh nghiệm thực tế',
        desc: 'Đọc bài viết mới nhất từ những người vừa hoàn thành chuyến đi.',
      },
      {
        to: '/',
        icon: Compass,
        tag: 'Tổng quan',
        title: 'Về trang chủ Wayfare',
        desc: 'Quay lại dòng chảy điểm đến và chuyện du lịch cộng đồng.',
      },
    ],
  };

  const items = cardsByPage[currentPage] || cardsByPage.explore;

  return (
    <section
      aria-label="Liên kết nhanh giữa các chuyên mục Wayfare"
      className="w-full max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 pb-8 pt-1"
    >
      <div className="rounded-xl border border-stone-200/90 bg-[#FAF7F2] p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
          <div>
            <p className="text-sm font-bold text-amber-800">
              Bước tiếp theo
            </p>
            <h2 className="text-lg font-bold text-stone-900">
              Tiếp tục hành trình
            </h2>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-800 hover:text-amber-950 transition-colors"
          >
            <span>Trang chủ</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to + item.title}
                to={item.to}
                className="group flex items-center gap-3 rounded-lg border border-stone-200 bg-white p-3.5 hover:border-amber-700/60 hover:bg-amber-50/30 transition-colors"
              >
                <span className="wf-hub-icon" aria-hidden="true"><Icon className="w-4 h-4" /></span>
                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-amber-800">{item.tag}</span>
                  <h3 className="text-base font-bold text-stone-900 group-hover:text-amber-900">
                    {item.title}
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed line-clamp-1">{item.desc}</p>
                </div>
                <ArrowUpRight className="w-4 h-4 shrink-0 text-stone-400 group-hover:text-amber-800 transition-colors" />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default CrossPageHub;

