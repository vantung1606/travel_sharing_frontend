import React, { useState, useMemo } from 'react';
import { useToast } from '../common/Toast';
import { X, Download, Calendar, FileText, Copy, Check, FileCode } from 'lucide-react';

export const ItineraryExportModal = ({ itinerary, onClose, adminView = false }) => {
  const toast = useToast();
  const tipLabel = adminView ? 'Gợi ý chuyến đi' : 'Mẹo AI';
  const exportBrand = 'Wayfare';

  // Export Format Tabs: 'pdf' | 'calendar' | 'text' | 'json'
  const [activeTab, setActiveTab] = useState('pdf');

  // Customization Options
  const [includeBudget, setIncludeBudget] = useState(true);
  const [includeTips, setIncludeTips] = useState(true);
  const [includeChecklist, setIncludeChecklist] = useState(true);
  const [includeEmergency, setIncludeEmergency] = useState(true);
  const [copiedText, setCopiedText] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  if (!itinerary) return null;

  const days = itinerary.days && itinerary.days.length > 0 ? itinerary.days : [
    {
      dayNumber: 1,
      title: 'Ngày 1: Khám phá các điểm dừng chân nổi bật',
      activities: [
        {
          time: '08:30 – 10:30',
          category: 'Văn hóa & Danh lam',
          title: `Khám phá biểu tượng ${itinerary.destination || 'Điểm đến'}`,
          location: `${itinerary.destination || 'Trung tâm'} Landmark`,
          address: `Khu vực trung tâm ${itinerary.destination || 'Việt Nam'}`,
          note: 'Khởi đầu ngày mới với cảnh quan tiêu biểu và không gian văn hóa bản địa.',
          aiTip: 'Nên khởi hành sớm để tận hưởng không khí trong lành và chụp ảnh đẹp.',
          cost: '100.000đ/người'
        },
        {
          time: '12:00 – 13:30',
          category: 'Ẩm thực địa phương',
          title: `Thưởng thức ẩm thực truyền thống`,
          location: `Phố ẩm thực ${itinerary.destination || 'địa phương'}`,
          address: `Tuyến phố đặc sản, ${itinerary.destination || 'Việt Nam'}`,
          note: 'Trải nghiệm ẩm thực phong phú mang đậm phong vị địa phương.',
          aiTip: 'Thưởng thức các món đặc sản theo đề xuất của người bản địa.',
          cost: '120.000đ/người'
        }
      ]
    }
  ];

  const destination = itinerary.destination || 'Điểm đến du lịch';
  const title = itinerary.title || `Hành trình khám phá ${destination}`;
  const duration = itinerary.duration || `${days.length}N${days.length > 1 ? days.length - 1 : 1}Đ`;
  const totalBudget = itinerary.totalBudget || itinerary.budgetTotal || (days.length * 1500000);
  const budgetPerPerson = itinerary.budgetPerPerson || Math.round(totalBudget / 4);

  // 1. Generate Plain Text Summary for Chat Sharing
  const textSummary = useMemo(() => {
    let out = `====================================================\n`;
    out += `🗺️ CẨM NANG HÀNH TRÌNH DU LỊCH WAYFARE\n`;
    out += `📌 Chuyến đi: ${title}\n`;
    out += `📍 Điểm đến: ${destination} | ⏱️ Thời lượng: ${duration}\n`;
    if (includeBudget) {
      out += `💰 Dự toán: ~${Number(budgetPerPerson).toLocaleString('vi-VN')} đ/người (Tổng nhóm: ~${Number(totalBudget).toLocaleString('vi-VN')} đ)\n`;
    }
    out += `====================================================\n\n`;

    days.forEach((day, dIdx) => {
      out += `📅 【${day.title || `NGÀY ${dIdx + 1}`}】\n`;
      if (day.activities && day.activities.length > 0) {
        day.activities.forEach((act, aIdx) => {
          out += `  • ${act.time || 'Thời gian tự do'}: ${act.title}\n`;
          out += `    📍 Địa điểm: ${act.location || ''} (${act.address || ''})\n`;
          if (act.note) out += `    📝 Ghi chú: ${act.note}\n`;
          if (includeTips && act.aiTip) out += `    💡 ${tipLabel}: ${act.aiTip}\n`;
          if (includeBudget && act.cost) out += `    💵 Chi phí: ${act.cost}\n`;
          out += `\n`;
        });
      }
      out += `----------------------------------------------------\n`;
    });

    if (includeChecklist) {
      out += `\n🎒 HÀNH TRANG CẦN CHUẨN BỊ:\n`;
      out += `  [x] Giấy tờ tùy thân (CCCD/Hộ chiếu gốc, GPLX)\n`;
      out += `  [x] Sạc dự phòng, cáp sạc và thiết bị chụp ảnh\n`;
      out += `  [x] Thuốc men cơ bản (Say xe, hạ sốt, băng cá nhân)\n`;
      out += `  [x] Trang phục phù hợp thời tiết ${destination}\n`;
      out += `----------------------------------------------------\n`;
    }

    if (includeEmergency) {
      out += `\n🚨 SỐ ĐIỆN THOẠI KHẨN CẤP & CỨU HỘ:\n`;
      out += `  • Cảnh sát / Trật tự: 113\n`;
      out += `  • Cứu hỏa / Cứu nạn: 114\n`;
      out += `  • Cấp cứu y tế: 115\n`;
      out += `  • Hỗ trợ du khách Wayfare: 1900 6868\n`;
      out += `====================================================\n`;
    }

    out += `\nĐược tạo bởi ${exportBrand}. Chúc bạn có một hành trình đáng nhớ! ${adminView ? '🌍' : '🌍✨'}`;
    return out;
  }, [title, destination, duration, days, includeBudget, includeTips, includeChecklist, includeEmergency, totalBudget, budgetPerPerson, tipLabel, exportBrand, adminView]);

  // 2. Generate iCalendar (.ics) content
  const icsContent = useMemo(() => {
    const pad = (n) => String(n).padStart(2, '0');
    const parseBaseDate = () => {
      if (itinerary?.startDate) {
        const parts = String(itinerary.startDate).split('-').map(Number);
        if (parts.length === 3 && parts[0] > 2000) {
          return new Date(parts[0], parts[1] - 1, parts[2]);
        }
      }
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      return tomorrow;
    };
    const baseDate = parseBaseDate();
    const escapeIcs = (str) =>
      String(str || '')
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n');

    let events = '';

    days.forEach((day, dIdx) => {
      const eventDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + dIdx);
      const dateStr = `${eventDate.getFullYear()}${pad(eventDate.getMonth() + 1)}${pad(eventDate.getDate())}`;

      if (day.activities && day.activities.length > 0) {
        day.activities.forEach((act, aIdx) => {
          let startHour = 8 + aIdx * 2;
          let startMin = 0;
          const timeMatch = String(act.time || '').match(/^(\d{1,2}):(\d{2})/);
          if (timeMatch) {
            startHour = Math.min(22, Math.max(0, Number(timeMatch[1])));
            startMin = Math.min(59, Math.max(0, Number(timeMatch[2])));
          } else if (startHour > 21) {
            startHour = 20;
          }
          const endHour = Math.min(23, startHour + 2);

          const dtStart = `${dateStr}T${pad(startHour)}${pad(startMin)}00`;
          const dtEnd = `${dateStr}T${pad(endHour)}${pad(startMin)}00`;
          const uid = `wayfare-${itinerary?.id || 'trip'}-${dIdx}-${aIdx}@wayfare.vn`;
          const desc = escapeIcs(`${act.note || ''}\nĐịa chỉ: ${act.address || ''}\n${tipLabel}: ${act.aiTip || 'Không có'}`);

          events += `BEGIN:VEVENT\r\n`;
          events += `UID:${uid}\r\n`;
          events += `DTSTAMP:${dateStr}T000000Z\r\n`;
          events += `DTSTART:${dtStart}\r\n`;
          events += `DTEND:${dtEnd}\r\n`;
          events += `SUMMARY:${escapeIcs(`[Wayfare] ${act.title || 'Điểm tham quan'}`)}\r\n`;
          events += `DESCRIPTION:${desc}\r\n`;
          events += `LOCATION:${escapeIcs(act.address || act.location || destination)}\r\n`;
          events += `STATUS:CONFIRMED\r\n`;
          events += `END:VEVENT\r\n`;
        });
      }
    });

    return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Wayfare//${adminView ? 'Travel Sharing' : 'Travel Sharing AI Planner'}//VI\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\nX-WR-CALNAME:${title}\r\nX-WR-TIMEZONE:Asia/Ho_Chi_Minh\r\n${events}END:VCALENDAR\r\n`;
  }, [title, destination, days, tipLabel, adminView]);

  // Action: Copy Text to Clipboard
  const handleCopyText = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(textSummary);
        setCopiedText(true);
        toast.showSuccess('Đã sao chép cẩm nang hành trình vào bộ nhớ tạm! 📋');
        setTimeout(() => setCopiedText(false), 2500);
      }
    } catch (err) {
      toast.showError('Không thể sao chép văn bản: ' + err.message);
    }
  };

  // Action: Download .txt file
  const handleDownloadTxt = () => {
    const blob = new Blob([textSummary], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Wayfare_LichTrinh_${destination.replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.showSuccess('Đã tải xuống file văn bản tóm tắt (.txt)! 📄');
  };

  // Action: Download .ics Calendar file
  const handleDownloadICS = () => {
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Wayfare_LichTrinh_${destination.replace(/\s+/g, '_')}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.showSuccess('Đã tải file Lịch (.ics)! Hãy mở file để thêm vào Apple Calendar / Google Calendar 📅');
  };

  // Action: Download .json Data file
  const handleDownloadJSON = () => {
    const exportData = {
      app: exportBrand,
      version: '2.5.0',
      exportedAt: new Date().toISOString(),
      itinerary: {
        title,
        destination,
        duration,
        totalBudget,
        budgetPerPerson,
        days
      }
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Wayfare_Itinerary_${destination.replace(/\s+/g, '_')}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.showSuccess('Đã tải xuống file dữ liệu JSON cấu trúc đầy đủ! 💾');
  };

  // Action: Print / Save to PDF via styled printable window
  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const handleDownloadPDF = async () => {
    setIsExporting(true);
    toast.info('Đang tạo file PDF...');

    const safeTitle = escapeHtml(title);
    const safeDestination = escapeHtml(destination);
    const safeDuration = escapeHtml(duration);
    const safeFileName = `Wayfare_${destination.replace(/[^a-zA-Z0-9\u00C0-\u1EF9]+/g, '_').replace(/^_+|_+$/g, '') || 'LichTrinh'}.pdf`;

    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '794px';
    container.style.backgroundColor = '#ffffff';
    container.style.zIndex = '-1';

    container.innerHTML = `
      <style>
        .wayfare-pdf-root, .wayfare-pdf-root * {
          box-sizing: border-box;
          font-family: "Be Vietnam Pro", "Segoe UI", Arial, sans-serif;
        }
        .wayfare-pdf-root {
          color: #1E1A15;
          background: #ffffff;
          padding: 12px 16px;
          font-size: 12.5px;
          line-height: 1.55;
        }
        .wayfare-pdf-root .header-banner {
          border-bottom: 2px solid #B0522F;
          padding-bottom: 10px;
          margin-bottom: 16px;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
        }
        .wayfare-pdf-root .brand-logo {
          font-size: 20px;
          font-weight: 700;
          color: #B0522F;
        }
        .wayfare-pdf-root .brand-sub {
          font-size: 11px;
          color: #6B6154;
        }
        .wayfare-pdf-root .qr-box {
          text-align: right;
          font-size: 11px;
          color: #6B6154;
        }
        .wayfare-pdf-root .title-section {
          background: #F8F4EC;
          border: 1px solid #E6DFD2;
          border-radius: 8px;
          padding: 12px 16px;
          margin-bottom: 16px;
        }
        .wayfare-pdf-root .main-title {
          font-size: 18px;
          font-weight: 700;
          color: #1E1A15;
          margin: 0 0 6px 0;
        }
        .wayfare-pdf-root .meta-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          font-size: 12px;
          color: #5A5146;
        }
        .wayfare-pdf-root .meta-item strong { color: #1E1A15; }
        .wayfare-pdf-root .day-card {
          border: 1px solid #E6DFD2;
          border-radius: 8px;
          margin-bottom: 14px;
          page-break-inside: avoid;
          overflow: hidden;
        }
        .wayfare-pdf-root .day-header {
          background: #B0522F;
          color: #ffffff;
          font-weight: 650;
          font-size: 13px;
          padding: 8px 12px;
        }
        .wayfare-pdf-root .activity-row {
          padding: 9px 12px;
          border-bottom: 1px solid #F0EBE1;
          page-break-inside: avoid;
        }
        .wayfare-pdf-root .activity-row:last-child { border-bottom: none; }
        .wayfare-pdf-root .act-title {
          font-size: 13px;
          font-weight: 650;
          color: #1E1A15;
          margin-bottom: 2px;
        }
        .wayfare-pdf-root .act-meta {
          font-size: 11.5px;
          color: #6B6154;
          margin-bottom: 3px;
        }
        .wayfare-pdf-root .act-note {
          font-size: 11.5px;
          color: #3B332A;
        }
        .wayfare-pdf-root .act-tip {
          background: #F8F4EC;
          border-left: 3px solid #B0522F;
          padding: 4px 8px;
          font-size: 11px;
          color: #5A5146;
          margin-top: 4px;
        }
        .wayfare-pdf-root .info-grid {
          display: flex;
          gap: 12px;
          margin-top: 16px;
          page-break-inside: avoid;
        }
        .wayfare-pdf-root .info-col {
          flex: 1;
          background: #F8F4EC;
          border: 1px solid #E6DFD2;
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 11.5px;
        }
        .wayfare-pdf-root .info-col h4 {
          margin: 0 0 6px 0;
          color: #B0522F;
          font-size: 12.5px;
          font-weight: 700;
        }
        .wayfare-pdf-root .footer-note {
          margin-top: 18px;
          text-align: center;
          font-size: 10.5px;
          color: #8A7F70;
          border-top: 1px solid #E6DFD2;
          padding-top: 8px;
        }
      </style>
      <div class="wayfare-pdf-root">
        <div class="header-banner">
          <div>
            <div class="brand-logo">Wayfare</div>
            <div class="brand-sub">Lịch trình du lịch</div>
          </div>
          <div class="qr-box">
            <div>Xuất ngày ${new Date().toLocaleDateString('vi-VN')}</div>
            <div style="color: #B0522F; font-weight: 650;">wayfare.up.railway.app</div>
          </div>
        </div>

        <div class="title-section">
          <h1 class="main-title">${safeTitle}</h1>
          <div class="meta-grid">
            <div class="meta-item">Điểm đến: <strong>${safeDestination}</strong></div>
            <div class="meta-item">Thời lượng: <strong>${safeDuration}</strong></div>
            ${includeBudget ? `<div class="meta-item">Ngân sách: <strong>${Number(totalBudget).toLocaleString('vi-VN')} đ</strong></div>` : ''}
          </div>
        </div>

        ${days.map((d, dIdx) => `
          <div class="day-card">
            <div class="day-header">${escapeHtml(d.title || `Ngày ${dIdx + 1}: Lộ trình khám phá`)}</div>
            ${(d.activities || []).map(act => `
              <div class="activity-row">
                <div class="act-title">${escapeHtml(act.time || '08:30')} • ${escapeHtml(act.title)}</div>
                <div class="act-meta">
                  📍 <strong>${escapeHtml(act.location || '')}</strong>: ${escapeHtml(act.address || 'Khu vực trung tâm')}
                  ${includeBudget && act.cost ? `| 💵 ${escapeHtml(act.cost)}` : ''}
                </div>
                ${act.note ? `<div class="act-note">${escapeHtml(act.note)}</div>` : ''}
                ${includeTips && act.aiTip ? `<div class="act-tip"><strong>${tipLabel}:</strong> ${escapeHtml(act.aiTip)}</div>` : ''}
              </div>
            `).join('')}
          </div>
        `).join('')}

        <div class="info-grid">
          ${includeChecklist ? `
            <div class="info-col">
              <h4>🎒 Hành trang chuẩn bị</h4>
              <div>☑ CCCD/Hộ chiếu gốc & GPLX</div>
              <div>☑ Sạc dự phòng & máy ảnh/điện thoại</div>
              <div>☑ Thuốc y tế cơ bản, hạ sốt, băng gạc</div>
              <div>☑ Quần áo thoáng mát & chống nắng</div>
              <div>☑ Bản đồ offline hoặc cẩm nang PDF này</div>
            </div>
          ` : ''}

          ${includeEmergency ? `
            <div class="info-col">
              <h4>🚨 Hỗ trợ khẩn cấp tại ${safeDestination}</h4>
              <div>• Cảnh sát / An ninh trật tự: <strong>113</strong></div>
              <div>• Cứu hộ / Cứu nạn: <strong>114</strong></div>
              <div>• Cấp cứu y tế: <strong>115</strong></div>
              <div>• Tổng đài hỗ trợ du lịch: <strong>1900 6868</strong></div>
            </div>
          ` : ''}
        </div>

        <div class="footer-note">
          Tài liệu cẩm nang được xuất tự động bởi nền tảng Wayfare để lưu trữ và sử dụng ngoại tuyến (Offline) trong suốt chuyến đi.
        </div>
      </div>
    `;

    document.body.appendChild(container);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const rootEl = container.querySelector('.wayfare-pdf-root');
      await html2pdf()
        .set({
          margin: [10, 10, 10, 10],
          filename: safeFileName,
          image: { type: 'jpeg', quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
        })
        .from(rootEl)
        .save();
      toast.showSuccess('Đã xuất và tải xuống file PDF thành công!');
    } catch (err) {
      console.error('PDF export error:', err);
      toast.showError('Không thể tạo file PDF. Vui lòng thử lại.');
    } finally {
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
      setIsExporting(false);
    }
  };

  const formats = [
    { id: 'pdf', label: 'PDF', icon: Download },
    { id: 'calendar', label: 'Lịch', icon: Calendar },
    { id: 'text', label: 'Văn bản', icon: FileText },
    { id: 'json', label: 'JSON', icon: FileCode }
  ];

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg bg-[#F8F4EC] sm:rounded-xl rounded-t-2xl shadow-2xl overflow-hidden flex flex-col border border-ink-200/90 max-h-[92dvh] sm:max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 pt-4 pb-3 bg-white border-b border-ink-200/80 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="font-semibold text-lg text-slate-800">Xuất lịch trình</h3>
            <p className="text-sm text-slate-500 truncate mt-0.5">{title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white hover:bg-clay-50 text-slate-500 border border-ink-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-4 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {formats.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2.5 rounded-lg border text-sm font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                    isSelected
                      ? 'bg-clay-600 text-white border-clay-600'
                      : 'bg-white text-slate-600 border-ink-200 hover:bg-clay-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="bg-white rounded-xl border border-ink-200/80 p-3.5 space-y-2.5">
            <p className="text-sm font-semibold text-slate-800">Nội dung kèm theo</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={includeBudget} onChange={(e) => setIncludeBudget(e.target.checked)} className="rounded text-clay-600 focus:ring-clay-500" />
                <span>Chi phí</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={includeTips} onChange={(e) => setIncludeTips(e.target.checked)} className="rounded text-clay-600 focus:ring-clay-500" />
                <span>Gợi ý</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={includeChecklist} onChange={(e) => setIncludeChecklist(e.target.checked)} className="rounded text-clay-600 focus:ring-clay-500" />
                <span>Hành trang</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={includeEmergency} onChange={(e) => setIncludeEmergency(e.target.checked)} className="rounded text-clay-600 focus:ring-clay-500" />
                <span>Số khẩn cấp</span>
              </label>
            </div>
          </div>

          {activeTab === 'pdf' && (
            <p className="text-sm text-slate-600">File A4, đủ ngày và điểm dừng, dùng được khi không có mạng.</p>
          )}
          {activeTab === 'calendar' && (
            <p className="text-sm text-slate-600">File .ics mở được trên Apple Calendar, Google Calendar và Outlook.</p>
          )}
          {activeTab === 'text' && (
            <div className="space-y-2">
              <textarea readOnly value={textSummary} rows={7} className="w-full rounded-lg border border-ink-200 bg-white p-3 text-sm font-mono text-slate-700 outline-none" />
              <div className="flex gap-2">
                <button type="button" onClick={handleCopyText} className="flex-1 h-10 rounded-lg bg-white border border-ink-200 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-clay-50">
                  {copiedText ? <Check className="w-4 h-4 text-clay-600" /> : <Copy className="w-4 h-4" />}
                  {copiedText ? 'Đã chép' : 'Sao chép'}
                </button>
                <button type="button" onClick={handleDownloadTxt} className="flex-1 h-10 rounded-lg bg-white border border-ink-200 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-clay-50">
                  <Download className="w-4 h-4" />
                  Tải .txt
                </button>
              </div>
            </div>
          )}
          {activeTab === 'json' && (
            <p className="text-sm text-slate-600">Sao lưu dữ liệu thô của chuyến đi.</p>
          )}
        </div>

        <div className="px-5 sm:px-6 py-3 bg-white border-t border-ink-200/80 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-lg bg-white border border-ink-200 text-slate-700 text-sm font-semibold cursor-pointer hover:bg-clay-50"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={isExporting && activeTab === 'pdf'}
            onClick={() => {
              if (activeTab === 'pdf') handleDownloadPDF();
              else if (activeTab === 'calendar') handleDownloadICS();
              else if (activeTab === 'text') handleDownloadTxt();
              else handleDownloadJSON();
            }}
            className="flex-1 h-10 rounded-lg bg-clay-600 hover:bg-clay-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {activeTab === 'pdf' && (isExporting ? 'Đang tạo PDF…' : 'Tải PDF')}
            {activeTab === 'calendar' && 'Tải lịch (.ics)'}
            {activeTab === 'text' && 'Tải văn bản'}
            {activeTab === 'json' && 'Tải JSON'}
          </button>
        </div>
      </div>
    </div>
  );
};
