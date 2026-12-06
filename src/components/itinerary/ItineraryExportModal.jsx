import React, { useState, useMemo } from 'react';
import { useToast } from '../common/Toast';
import { X, Download, Calendar, FileText, Copy, Check, FileCode } from 'lucide-react';

export const ItineraryExportModal = ({ itinerary, onClose, adminView = false }) => {
  const toast = useToast();
  const tipLabel = adminView ? 'Gợi ý chuyến đi' : 'Mẹo AI';
  const exportBrand = adminView ? 'Wayfare Travel Sharing' : 'Wayfare Travel Sharing & AI Planner';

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
          font-family: "Be Vietnam Pro", "Arimo", "Segoe UI", Arial, sans-serif;
        }
        .wayfare-pdf-root {
          color: #1e293b;
          background: #ffffff;
          padding: 8px 12px;
          font-size: 13px;
          line-height: 1.5;
        }
        .wayfare-pdf-root .header-banner {
          border-bottom: 3px solid #0284c7;
          padding-bottom: 12px;
          margin-bottom: 18px;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }
        .wayfare-pdf-root .brand-logo {
          font-size: 22px;
          font-weight: 900;
          color: #0284c7;
        }
        .wayfare-pdf-root .brand-sub {
          font-size: 11px;
          color: #64748b;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.8px;
        }
        .wayfare-pdf-root .qr-box {
          text-align: right;
          font-size: 11px;
          color: #64748b;
        }
        .wayfare-pdf-root .title-section {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 14px 18px;
          margin-bottom: 18px;
        }
        .wayfare-pdf-root .main-title {
          font-size: 20px;
          font-weight: 800;
          color: #0f172a;
          margin: 0 0 6px 0;
        }
        .wayfare-pdf-root .meta-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
          font-size: 12px;
          color: #475569;
        }
        .wayfare-pdf-root .meta-item strong { color: #0f172a; }
        .wayfare-pdf-root .day-card {
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          margin-bottom: 16px;
          page-break-inside: avoid;
          overflow: hidden;
        }
        .wayfare-pdf-root .day-header {
          background: #e0f2fe;
          color: #0369a1;
          font-weight: 800;
          font-size: 14px;
          padding: 8px 14px;
          border-bottom: 1px solid #bae6fd;
        }
        .wayfare-pdf-root .activity-row {
          padding: 10px 14px;
          border-bottom: 1px dashed #e2e8f0;
          page-break-inside: avoid;
        }
        .wayfare-pdf-root .activity-row:last-child { border-bottom: none; }
        .wayfare-pdf-root .act-title {
          font-size: 13px;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 2px;
        }
        .wayfare-pdf-root .act-meta {
          font-size: 11.5px;
          color: #64748b;
          margin-bottom: 4px;
        }
        .wayfare-pdf-root .act-note {
          font-size: 11.5px;
          color: #334155;
          margin-bottom: 4px;
        }
        .wayfare-pdf-root .act-tip {
          background: #fffbeb;
          border-left: 3px solid #f59e0b;
          padding: 4px 8px;
          font-size: 11px;
          color: #92400e;
          border-radius: 4px;
          margin-top: 4px;
        }
        .wayfare-pdf-root .info-grid {
          display: flex;
          gap: 14px;
          margin-top: 18px;
          page-break-inside: avoid;
        }
        .wayfare-pdf-root .info-col {
          flex: 1;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 12px 14px;
          font-size: 11.5px;
        }
        .wayfare-pdf-root .info-col h4 {
          margin: 0 0 6px 0;
          color: #0f172a;
          font-size: 12.5px;
          border-bottom: 1px solid #cbd5e1;
          padding-bottom: 4px;
        }
        .wayfare-pdf-root .footer-note {
          margin-top: 20px;
          text-align: center;
          font-size: 10.5px;
          color: #94a3b8;
          border-top: 1px solid #e2e8f0;
          padding-top: 10px;
        }
      </style>
      <div class="wayfare-pdf-root">
        <div class="header-banner">
          <div>
            <div class="brand-logo">Wayfare</div>
            <div class="brand-sub">${adminView ? 'Lịch trình du lịch & Kế hoạch chuyến đi' : 'Hành Trình Du Lịch Thông Minh & Lịch Trình AI'}</div>
          </div>
          <div class="qr-box">
            <div>Ngày xuất: ${new Date().toLocaleDateString('vi-VN')}</div>
            <div style="color: #0284c7; font-weight: bold;">wayfare.vn/community</div>
          </div>
        </div>

        <div class="title-section">
          <h1 class="main-title">${safeTitle}</h1>
          <div class="meta-grid">
            <div class="meta-item">📍 Điểm đến: <strong>${safeDestination}</strong></div>
            <div class="meta-item">⏱️ Thời lượng: <strong>${safeDuration}</strong></div>
            ${includeBudget ? `<div class="meta-item">💰 Ngân sách: <strong>~${Number(budgetPerPerson).toLocaleString('vi-VN')} đ/người</strong> (Tổng: ${Number(totalBudget).toLocaleString('vi-VN')} đ)</div>` : ''}
            <div class="meta-item">${adminView ? 'Phân loại: <strong>Lịch trình du lịch</strong>' : '✨ Phân loại: <strong>Lộ trình WanderAI Tối Ưu</strong>'}</div>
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
                ${includeTips && act.aiTip ? `<div class="act-tip">💡 <strong>${adminView ? tipLabel : 'Mẹo WanderAI'}:</strong> ${escapeHtml(act.aiTip)}</div>` : ''}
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/35 backdrop-blur-[2px] overflow-y-auto animate-fade-in">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-100 my-auto">
        
        {/* Accent Top Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-sky-500 via-sky-500 to-amber-500 shrink-0" />

        {/* Modal Header */}
        <div className="px-6 py-4.5 bg-white border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-extrabold text-base text-slate-900">
                  Xuất bản & Tải xuống Lịch trình
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-sm font-extrabold">
                  Offline Ready
                </span>
              </div>
              <p className="text-sm text-slate-500 line-clamp-1">
                {title} • {duration}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          
          {/* Format Selector Tabs */}
          <div>
            <label className="text-sm font-bold text-slate-700 block mb-2">
              Chọn định dạng tải xuống phù hợp:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'pdf', label: 'Cẩm nang PDF (.pdf)', icon: Download, badge: 'Phổ biến nhất' },
                { id: 'calendar', label: 'Lịch ĐT (.ics)', icon: Calendar, badge: 'Apple / Google' },
                { id: 'text', label: 'Bản Tóm tắt Zalo', icon: FileText, badge: 'Gửi nhóm' },
                { id: 'json', label: 'Dữ liệu JSON', icon: FileCode, badge: 'Sao lưu' }
              ].map(tab => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between h-22 ${
                      isSelected
                        ? 'border-sky-500 bg-sky-50/70 shadow-xs ring-2 ring-sky-500/20'
                        : 'border-slate-200/80 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={`w-4 h-4 ${isSelected ? 'text-sky-600' : 'text-slate-400'}`} />
                      <span className={`text-sm font-bold px-1.5 py-0.5 rounded-full ${
                        isSelected ? 'bg-sky-200 text-sky-800' : 'bg-slate-100 text-slate-500'
                      }`}>
                        {tab.badge}
                      </span>
                    </div>
                    <div>
                      <span className={`block font-bold text-sm ${isSelected ? 'text-sky-950' : 'text-slate-700'}`}>
                        {tab.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Options Customization Box */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
            <span className="text-sm font-bold text-slate-700 block">
              Tùy chọn nội dung xuất bản:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeBudget}
                  onChange={(e) => setIncludeBudget(e.target.checked)}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <span>Đính kèm Bảng dự toán chi phí</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeTips}
                  onChange={(e) => setIncludeTips(e.target.checked)}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <span>{adminView ? 'Đính kèm gợi ý chuyến đi' : 'Đính kèm Mẹo thông minh WanderAI'}</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeChecklist}
                  onChange={(e) => setIncludeChecklist(e.target.checked)}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <span>Đính kèm Checklist đồ dùng đi phượt</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeEmergency}
                  onChange={(e) => setIncludeEmergency(e.target.checked)}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <span>Đính kèm Số cứu hộ & Khẩn cấp</span>
              </label>
            </div>
          </div>

          {/* Tab Specific Content Preview & Actions */}
          {activeTab === 'pdf' && (
            <div className="p-4.5 rounded-2xl border border-sky-100 bg-sky-50/40 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Cẩm nang Hành trình PDF (.pdf)
                  </h4>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Xuất trực tiếp file PDF chuẩn A4 có đầy đủ logo Wayfare, chi tiết lộ trình từng ngày, địa chỉ chính xác và mẹo hay để lưu trên máy tính hoặc điện thoại khi không có sóng mạng.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  disabled={isExporting}
                  className="ocean-gradient text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-md shadow-sky-500/20 hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-4 h-4" />
                  <span>{isExporting ? 'Đang tạo file PDF...' : 'Tải xuống file PDF (.pdf)'}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'calendar' && (
            <div className="p-4.5 rounded-2xl border border-sky-100 bg-sky-50/40 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Đồng bộ Lịch Điện Thoại (.ics - iCalendar)
                  </h4>
                  <p className="text-sm text-slate-600 mt-0.5">
                    File lịch chuẩn quốc tế (.ics) tự động tạo các sự kiện theo từng mốc giờ và địa điểm. Tương thích trực tiếp với iPhone (Apple Calendar), Android (Google Calendar) và Outlook.
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleDownloadICS}
                  className="bg-sky-600 hover:bg-sky-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-md shadow-sky-600/20 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Tải file Lịch điện thoại (.ics)</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'text' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-700">
                  Xem trước bản tóm tắt gửi nhóm:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-sm font-bold transition-colors flex items-center gap-1.5 cursor-pointer border border-sky-200"
                  >
                    {copiedText ? <Check className="w-3.5 h-3.5 text-sky-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedText ? 'Đã chép!' : 'Sao chép nhanh'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Tải file .txt</span>
                  </button>
                </div>
              </div>

              <textarea
                readOnly
                value={textSummary}
                rows={8}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm font-mono text-slate-700 outline-none select-all"
              />
            </div>
          )}

          {activeTab === 'json' && (
            <div className="p-4.5 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-700 text-white flex items-center justify-center shrink-0">
                  <FileCode className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Xuất dữ liệu cấu trúc Wayfare (.json)
                  </h4>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {adminView
                      ? 'Lưu trữ dữ liệu các ngày, điểm dừng, chi phí và thông tin bổ sung để lưu trữ hoặc tích hợp vào hệ thống khác.'
                      : 'Lưu trữ trọn vẹn dữ liệu JSON các ngày, trạm dừng chân, chi phí và cấu hình AI để lưu trữ cá nhân hoặc tích hợp vào hệ thống khác.'}
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleDownloadJSON}
                  className="bg-slate-800 hover:bg-slate-900 text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Tải file JSON (.json)</span>
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span className="text-sm text-slate-500">
            Wayfare Offline Travel Export Utility v2.5
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-sm font-bold transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>

      </div>
    </div>
  );
};
