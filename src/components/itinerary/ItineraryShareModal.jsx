import React, { useRef, useState } from 'react';
import { X, Copy, Check, Send, Users, Loader2, Globe, MessageSquare } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../common/Toast';
import { chatApi, postApi } from '../../services/api';

export const ItineraryShareModal = ({ itinerary, onClose }) => {
  const { currentUser } = useApp();
  const toast = useToast();
  const submitting = useRef(false);

  const [caption, setCaption] = useState('');
  const [copied, setCopied] = useState(false);
  const [sharingFeed, setSharingFeed] = useState(false);
  const [rooms, setRooms] = useState(null);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [sendingRoomId, setSendingRoomId] = useState(null);

  if (!itinerary) return null;

  const title = itinerary.title || 'Lịch trình Wayfare';
  const shareUrl = `${window.location.origin}/itineraries?id=${itinerary.id}`;
  const deepLink = `${title}\nwayfare://itineraries?id=${itinerary.id}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.showSuccess('Đã sao chép liên kết lịch trình.');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.showInfo(shareUrl);
    }
  };

  const shareNative = async () => {
    if (!navigator.share) {
      copyLink();
      return;
    }
    try {
      await navigator.share({ title, text: title, url: shareUrl });
    } catch (err) {
      if (err?.name !== 'AbortError') copyLink();
    }
  };

  const shareToFeed = async () => {
    if (submitting.current) return;
    if (!currentUser?.email) {
      toast.showError('Vui lòng đăng nhập để chia sẻ lên cộng đồng.');
      return;
    }
    submitting.current = true;
    setSharingFeed(true);
    try {
      const content = caption.trim() || `Chia sẻ lịch trình: ${title}`;
      const result = await postApi.createPost({
        title: title.length > 80 ? `${title.slice(0, 77)}...` : title,
        content,
        itineraryId: itinerary.id,
        locationTag: itinerary.destination || '',
        category: 'Lịch trình',
        visibility: 'PUBLIC'
      }, currentUser.email);
      if (result?.status === 'PENDING_REVIEW') {
        toast.showWarning('Bài chia sẻ đang chờ quản trị viên duyệt. Xem trong mục Bài của tôi.');
      } else {
        toast.showSuccess('Đã đăng lịch trình lên cộng đồng.');
      }
      onClose();
    } catch (err) {
      toast.showError(err.message || 'Không chia sẻ được lên cộng đồng.');
    } finally {
      submitting.current = false;
      setSharingFeed(false);
    }
  };

  const loadRooms = async () => {
    if (!currentUser?.email) {
      toast.showError('Vui lòng đăng nhập để gửi tin nhắn.');
      return;
    }
    setLoadingRooms(true);
    try {
      const data = await chatApi.getRooms(currentUser.email);
      setRooms((Array.isArray(data) ? data : []).filter((room) => room.type !== 'AI'));
    } catch {
      toast.showError('Không tải được cuộc trò chuyện.');
    } finally {
      setLoadingRooms(false);
    }
  };

  const sendToRoom = async (room) => {
    if (submitting.current) return;
    submitting.current = true;
    setSendingRoomId(room.id);
    try {
      await chatApi.sendMessage(room.id, { content: deepLink, messageType: 'TEXT' }, currentUser.email);
      toast.showSuccess('Đã gửi lịch trình trong tin nhắn.');
      onClose();
    } catch {
      toast.showError('Chưa gửi được tin nhắn.');
    } finally {
      submitting.current = false;
      setSendingRoomId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45" onClick={onClose}>
      <div
        className="w-full max-w-md bg-[#F8F4EC] sm:rounded-xl rounded-t-2xl border border-ink-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-white border-b border-ink-200/80 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold text-lg text-slate-800">Chia sẻ lịch trình</h3>
            <p className="text-sm text-slate-500 truncate mt-0.5">{title}</p>
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-lg border border-ink-200 bg-white text-slate-500 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <textarea
            rows={3}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Viết lời giới thiệu khi đăng lên cộng đồng..."
            className="w-full rounded-lg border border-ink-200 bg-white p-3 text-sm text-slate-700 outline-none"
          />

          <button
            type="button"
            onClick={shareToFeed}
            disabled={sharingFeed || sendingRoomId != null}
            className="w-full h-10 rounded-lg bg-clay-600 hover:bg-clay-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {sharingFeed ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
            Đăng lên cộng đồng
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={copyLink} className="h-10 rounded-lg bg-white border border-ink-200 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-clay-50">
              {copied ? <Check className="w-4 h-4 text-clay-600" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Đã chép' : 'Sao chép link'}
            </button>
            <button type="button" onClick={shareNative} className="h-10 rounded-lg bg-white border border-ink-200 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-clay-50">
              <Send className="w-4 h-4" />
              Ứng dụng khác
            </button>
          </div>

          <button
            type="button"
            onClick={loadRooms}
            disabled={loadingRooms || sharingFeed}
            className="w-full h-10 rounded-lg bg-white border border-ink-200 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-clay-50 disabled:opacity-60"
          >
            {loadingRooms ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquare className="w-4 h-4 text-clay-600" />}
            Gửi trong tin nhắn
          </button>

          {rooms !== null && (
            <div className="max-h-48 overflow-y-auto space-y-1">
              {rooms.length === 0 && (
                <p className="text-sm text-slate-500 px-1 py-2">Chưa có cuộc trò chuyện.</p>
              )}
              {rooms.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  disabled={sendingRoomId != null || sharingFeed}
                  onClick={() => sendToRoom(room)}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white text-left text-sm font-medium text-slate-700 cursor-pointer disabled:opacity-60"
                >
                  <Users className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate flex-1">{room.name}</span>
                  {sendingRoomId === room.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 text-clay-600" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
