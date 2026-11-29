import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, CalendarDays, Compass, MapPin } from 'lucide-react';

/**
 * Cập nhật tiêu đề và mô tả SEO riêng cho từng trang con.
 */
export function usePageSeo({ title, description }) {
  useEffect(() => {
    if (title) document.title = title;
    if (description) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', description);
    }
  }, [title, description]);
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
        desc: 'Xem ảnh thật, review chi phí và kinh nghiệm di chuyển tại các điểm đến.',
      },
      {
        to: '/itineraries',
        icon: CalendarDays,
        tag: 'Kế hoạch hành trình',
        title: 'Quản lý & sao chép lịch trình',
        desc: 'Gom các điểm bạn vừa chọn vào lịch trình từng ngày kèm dự toán ngân sách.',
      },
      {
        to: '/',
        icon: Compass,
        tag: 'Tổng quan',
        title: 'Quay về Trang chủ tổng hợp',
        desc: 'Xem điểm nổi bật 3 miền, ước tính nhanh chi phí và câu hỏi thường gặp.',
      },
    ],
    'place-detail': [
      {
        to: `/explore${cityQuery}`,
        icon: MapPin,
        tag: cleanCity ? `Khu vực ${cleanCity}` : 'Bản đồ lân cận',
        title: cleanCity ? `Tìm thêm điểm đến tại ${cleanCity}` : 'Khám phá địa điểm tương tự',
        desc: 'Mở rộng hành trình với các quán cà phê, điểm check-in và lưu trú xung quanh.',
      },
      {
        to: '/community',
        icon: BookOpen,
        tag: 'Cộng đồng',
        title: placeName ? `Bài viết & cảm nhận quanh ${placeName}` : 'Đọc nhật ký từ người đã đi',
        desc: 'Tham khảo thêm trải nghiệm, góc chụp và lưu ý thực tế từ du khách.',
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
        desc: 'Xem chi tiết vị trí, giá vé tham khảo và đề xuất điểm đến mới lên bản đồ.',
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
        title: 'Quay về Trang chủ tổng hợp',
        desc: 'Khám phá nhanh 3 miền Việt Nam và công cụ dự toán ngân sách chuyến đi.',
      },
    ],
    itineraries: [
      {
        to: '/explore',
        icon: MapPin,
        tag: 'Bổ sung điểm dừng',
        title: 'Tìm thêm địa điểm trên bản đồ',
        desc: 'Chọn thêm điểm tham quan, ăn uống hoặc lưu trú để đưa vào lịch trình.',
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
        title: 'Quay về Trang chủ tổng hợp',
        desc: 'Xem lại tổng hợp điểm đến, nhật ký nổi bật và gợi ý theo vùng miền.',
      },
    ],
  };

  const items = cardsByPage[currentPage] || cardsByPage.explore;

  return (
    <section
      aria-label="Liên kết nhanh giữa các chuyên mục Wayfare"
      className="w-full max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 pb-10 pt-2"
    >
      <div className="rounded-2xl border border-stone-200/90 bg-[#FAF7F2] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
              Hệ sinh thái Wayfare
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-stone-900">
              Tiếp tục khám phá trên các trang liên quan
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to + item.title}
                to={item.to}
                className="group flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-4 hover:border-amber-700/60 hover:shadow-sm transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full">
                      <Icon className="w-3.5 h-3.5" />
                      {item.tag}
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-amber-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </div>
                  <h3 className="text-base font-bold text-stone-900 group-hover:text-amber-900 mb-1">
                    {item.title}
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed">{item.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default CrossPageHub;

