import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useApp } from '../../../context/AppContext';
import { useToast } from '../../../components/common/Toast';
import { useConfirm } from '../../../components/common/ConfirmModal';
import { chatApi, uploadApi, itineraryApi } from '../../../services/api';
import chatSocket from '../../../services/chatSocket';
import { reconcileIncomingMessage, mergeFetchedWithPending } from '../../../utils/messageReconciliation';
import {
  MessageSquare,
  Users,
  Send,
  Search,
  ArrowLeft,
  CheckCheck,
  Sparkles,
  Bot,
  Pin,
  Image as ImageIcon,
  Film,
  Paperclip,
  Loader2,
  X,
  Maximize2,
  Plus,
  Compass,
  Trash2,
  Check,
  Copy,
  UserPlus,
  Crown,
  UserMinus,
  LogOut,
  Shield,
  AlertTriangle,
  Mic,
  Play,
  Pause,
  FileText,
  Download,
  Route,
  User as UserIcon
} from 'lucide-react';
import { ItineraryMessageBubble } from '../../../components/chat/ItineraryMessageBubble';
import { ItineraryPickerModal } from '../../../components/chat/ItineraryPickerModal';
import { ItineraryDetailModal } from '../../../components/itinerary/ItineraryDetailModal';
import { AiRichMessageBubble } from '../../../components/chat/AiRichMessageBubble';
import { UserProfileModal } from '../../../components/community/UserProfileModal';
import { AnimatedRobotIcon } from '../../../components/common/AnimatedRobotIcon';
import { ChatLinkMessage } from '../../../components/chat/ChatLinkMessage';
import { readSharedLink } from '../../../utils/inAppShare';

// Bong bóng tin nhắn văn bản tự động thu gọn khi quá dài (> 420 ký tự hoặc > 6 dòng)
const ExpandableTextBubble = ({ content = '', isMe = false }) => {
  const [expanded, setExpanded] = useState(false);
  const text = String(content || '');
  const lineCount = text.split('\n').length;
  const isLong = text.length > 420 || lineCount > 6;

  const displayText = !isLong || expanded
    ? text
    : (lineCount > 6 && text.split('\n').slice(0, 6).join('\n').length <= 420
        ? text.split('\n').slice(0, 6).join('\n')
        : text.slice(0, 420).trimEnd()) + '...';

  return (
    <div
      className={`max-w-full min-w-0 px-3.5 py-2.5 rounded-[6px] text-[12px] leading-relaxed break-words whitespace-pre-wrap border ${
        isMe
          ? 'bg-clay-600 text-[#FFFDF8] border-clay-600'
          : 'bg-[#FFFDF8] text-ink-800 border-ink-200/70'
      }`}
    >
      <span>{displayText}</span>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className={`mt-1.5 block text-[11px] font-extrabold underline cursor-pointer ${
            isMe ? 'text-amber-100 hover:text-white' : 'text-clay-700 hover:text-clay-800'
          }`}
        >
          {expanded ? 'Thu gọn' : 'Xem thêm'}
        </button>
      )}
    </div>
  );
};

// Định dạng đoạn xem trước tin nhắn cuối ở sidebar (tránh hiện chuỗi JSON thô của lịch trình)
const formatLastMsgPreview = (content, messageType) => {
  if (messageType === 'IMAGE') return '[Hình ảnh 📷]';
  if (messageType === 'VIDEO') return '[Video 🎬]';
  if (messageType === 'FILE') return '[Tệp đính kèm 📎]';
  if (!content) return '';
  if (messageType === 'ITINERARY' || (typeof content === 'string' && content.trim().startsWith('{'))) {
    try {
      const parsed = typeof content === 'object' ? content : JSON.parse(content);
      if (parsed && (parsed.title || parsed.destination || parsed.budgetTotal !== undefined)) {
        return parsed.title ? `Đã gửi 1 lịch trình: ${parsed.title}` : 'Đã gửi 1 lịch trình 🗺️';
      }
    } catch {
      // Giữ nguyên nếu không phải JSON hợp lệ
    }
    if (messageType === 'ITINERARY') return 'Đã gửi 1 lịch trình 🗺️';
  }
  return content;
};

// Hàm chuẩn hóa tiếng Việt loại bỏ dấu để tìm kiếm tức thì theo chuỗi con (VD: 'tu' -> khớp 'tùng', 'tg' -> không khớp)
export const normalizeVietnamese = (str) => {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .trim();
};

// Trình phát Tin nhắn Thoại Tuỳ biến Thanh lịch
const AudioMessagePlayer = ({ src, isMe }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const audioRef = useRef(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(e => console.warn('Audio play warning:', e));
    }
  };

  const handleSeek = (e) => {
    const audio = audioRef.current;
    if (!audio) return;
    const time = Number(e.target.value);
    audio.currentTime = time;
    setCurrentTime(time);
  };

  const formatSec = (sec) => {
    if (!sec || isNaN(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className={`flex items-center gap-2.5 p-2.5 rounded-[6px] min-w-[210px] sm:min-w-[240px] select-none ${
      isMe ? 'bg-clay-600 text-white shadow-none' : 'bg-[#F5F0E6] text-ink-800 border border-ink-200/80'
    }`}>
      <audio ref={audioRef} src={src} preload="metadata" />
      <button
        type="button"
        onClick={togglePlay}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-90 cursor-pointer ${
          isMe ? 'bg-[#FFFDF8] text-clay-600 hover:bg-clay-50 shadow-none' : 'bg-clay-600 text-white hover:bg-clay-700 shadow-none'
        }`}
        title={isPlaying ? 'Tạm dừng' : 'Phát tin thoại'}
      >
        {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>

      <div className="flex-1 space-y-1">
        <input
          type="range"
          min="0"
          max={duration || 100}
          value={currentTime}
          onChange={handleSeek}
          className="w-full h-1.5 bg-[#EFE8DC]/40 rounded-[5px] appearance-none cursor-pointer accent-clay-500"
        />
        <div className="flex items-center justify-between text-[10px] font-semibold opacity-85 leading-none">
          <span>{formatSec(currentTime)}</span>
          <span>{duration > 0 ? formatSec(duration) : 'Tin thoại'}</span>
        </div>
      </div>
    </div>
  );
};

// Hiển thị Thẻ Tệp Đính Kèm (PDF, Tài liệu, v.v.)
const FileAttachmentBubble = ({ src, isMe }) => {
  const fileName = useMemo(() => {
    try {
      const parts = src.split('/');
      const last = parts[parts.length - 1];
      return decodeURIComponent(last.split('?')[0]);
    } catch {
      return 'Tệp tin đính kèm';
    }
  }, [src]);

  return (
    <div className={`flex items-center gap-3 p-3 rounded-[6px] max-w-xs ${
      isMe ? 'bg-clay-700 text-white shadow-none' : 'bg-[#F5F0E6] text-ink-800 border border-ink-200/80'
    }`}>
      <div className={`w-10 h-10 rounded-[5px] flex items-center justify-center shrink-0 ${
        isMe ? 'bg-[#FFFDF8]/20 text-white' : 'bg-clay-50 text-clay-600 border border-clay-100'
      }`}>
        <FileText className="w-5 h-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold truncate">{fileName}</p>
        <span className="text-[10px] opacity-75">Tệp tin chia sẻ</span>
      </div>
      <a
        href={src}
        download
        target="_blank"
        rel="noopener noreferrer"
        className={`p-2 rounded-[5px] transition-all shrink-0 cursor-pointer ${
          isMe ? 'hover:bg-[#FFFDF8]/20 text-white' : 'hover:bg-[#EFE8DC] text-ink-500'
        }`}
        title="Tải tệp tin về máy"
      >
        <Download className="w-4 h-4" />
      </a>
    </div>
  );
};

export const MessagesPage = ({
  embedded = false,
  initialThreadId = null,
  initialDraft = '',
  onActiveThreadChange,
  onDraftChange
} = {}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currentUser } = useApp();
  const toast = useToast();
  const confirm = useConfirm();

  const [threads, setThreads] = useState([]);
  const [messages, setMessages] = useState([]);
  const [animatedAiMessageIds, setAnimatedAiMessageIds] = useState(() => new Set());
  const [activeThreadId, setActiveThreadId] = useState(initialThreadId);
  const [showMobileChat, setShowMobileChat] = useState(Boolean(initialThreadId));
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'direct' | 'group'
  const [searchTerm, setSearchTerm] = useState('');
  const [startingDirectUserId, setStartingDirectUserId] = useState(null);
  const [viewingProfileUserId, setViewingProfileUserId] = useState(null);
  const [viewingItinerary, setViewingItinerary] = useState(null);
  const [inputText, setInputText] = useState(initialDraft);
  const [typingUsers, setTypingUsers] = useState({});
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);
  const [isLoadingRooms, setIsLoadingRooms] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [previewMediaUrl, setPreviewMediaUrl] = useState(null); // Lightbox for image
  const [isItineraryPickerOpen, setIsItineraryPickerOpen] = useState(false);

  // Modal Tạo Nhóm Mới
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomIntro, setNewRoomIntro] = useState('');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [userSearchKeyword, setUserSearchKeyword] = useState('');
  const [isLoadingAvailableUsers, setIsLoadingAvailableUsers] = useState(false);

  // Modal Quản Lý Thành Viên Nhóm (Xem danh sách, Kick, Thêm người, Rời nhóm)
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false);
  const [roomMembers, setRoomMembers] = useState([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [membersModalTab, setMembersModalTab] = useState('list'); // 'list' | 'add'
  const [memberActionLoadingId, setMemberActionLoadingId] = useState(null);
  const [confirmKickMember, setConfirmKickMember] = useState(null);
  const [confirmLeaveGroup, setConfirmLeaveGroup] = useState(false);
  const [addMemberSelectedIds, setAddMemberSelectedIds] = useState([]);
  const [addMemberSearchKeyword, setAddMemberSearchKeyword] = useState('');
  const [isSubmittingAddMembers, setIsSubmittingAddMembers] = useState(false);

  const messagesEndRef = useRef(null);
  const messagesRef = useRef([]);
  const fileInputRef = useRef(null);

  // Voice Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const recordingStreamRef = useRef(null);
  const isMountedRef = useRef(false);

  const effectiveEmail = currentUser?.email || '';

  useEffect(() => {
    onActiveThreadChange?.(activeThreadId);
  }, [activeThreadId, onActiveThreadChange]);

  useEffect(() => {
    onDraftChange?.(inputText);
  }, [inputText, onDraftChange]);

  // The floating chat unmounts on minimize; release the microphone and timers.
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearInterval(recordingTimerRef.current);
      clearTimeout(typingTimeoutRef.current);
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
      recordingStreamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, []);

  // Tải danh sách người dùng khả dụng để thêm vào nhóm (hỗ trợ silent update để không giật màn hình khi gõ phím)
  const loadAvailableUsers = useCallback(async (keyword = '', silent = false) => {
    if (!silent) setIsLoadingAvailableUsers(true);
    try {
      const data = await chatApi.getAvailableUsers(keyword, effectiveEmail);
      if (Array.isArray(data)) {
        setAvailableUsers(data);
      }
    } catch (err) {
      console.warn('Lỗi tải danh sách người dùng khả dụng:', err);
    } finally {
      if (!silent) setIsLoadingAvailableUsers(false);
    }
  }, [effectiveEmail]);

  // Tải trước người dùng ngay lập tức khi mở modal tạo nhóm (0ms delay)
  useEffect(() => {
    if (isCreateModalOpen) {
      loadAvailableUsers('', availableUsers.length > 0);
    }
  }, [isCreateModalOpen, loadAvailableUsers]);

  // Đồng bộ tìm kiếm nền phía server khi gõ từ khóa mà không chặn hiển thị danh sách bộ nhớ cục bộ
  useEffect(() => {
    if (isCreateModalOpen && userSearchKeyword.trim()) {
      const timer = setTimeout(() => {
        loadAvailableUsers(userSearchKeyword, true);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isCreateModalOpen, userSearchKeyword, loadAvailableUsers]);

  // Tìm kiếm người dùng theo tên / email / @handle ngay tại ô tìm kiếm cột trái
  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (!trimmed) return;
    const timer = setTimeout(() => {
      loadAvailableUsers(trimmed, availableUsers.length > 0);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm, loadAvailableUsers, availableUsers.length]);

  // 1. Tải danh sách phòng chat từ Backend
  const loadRooms = useCallback(async () => {
    try {
      const data = await chatApi.getRooms(effectiveEmail);
      if (Array.isArray(data)) {
        setThreads(data);
        if (data.length > 0) {
          setActiveThreadId(prev => {
            if (prev && data.some(r => String(r.id) === String(prev))) return prev;
            const pinned = deepLinkRoomIdRef.current;
            if (pinned && data.some(r => String(r.id) === String(pinned))) return pinned;
            return embedded ? null : data[0].id;
          });
        } else {
          setActiveThreadId(null);
          setMessages([]);
        }
      }
    } catch (err) {
      console.warn('Lỗi tải danh sách phòng chat:', err.message);
    } finally {
      setIsLoadingRooms(false);
    }
  }, [effectiveEmail, embedded]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  // Chuẩn hóa xác định người gửi có phải là phiên hiện tại (bản thân) hay không
  const isMessageFromMe = useCallback((msg) => {
    if (!msg) return false;
    // 1. Đối chiếu theo ID người dùng
    if (currentUser?.id && msg.senderId != null) {
      if (String(currentUser.id) === String(msg.senderId)) return true;
    }
    // 2. Đối chiếu theo Email người dùng
    if (msg.senderEmail) {
      const msgEmail = msg.senderEmail.toLowerCase().trim();
      if (currentUser?.email && msgEmail === currentUser.email.toLowerCase().trim()) return true;
      if (effectiveEmail && msgEmail === effectiveEmail.toLowerCase().trim()) return true;
    }
    // 3. Tin nhắn tạm (optimistic / pending) vừa tạo trên giao diện này
    if (msg.isPending || (typeof msg.id === 'string' && msg.id.startsWith('temp-'))) {
      return true;
    }
    // 4. Fallback: Dùng cờ isMe từ REST API nếu không đủ dữ liệu đối soát
    if (msg.isMe !== undefined && msg.isMe !== null) {
      return Boolean(msg.isMe);
    }
    return false;
  }, [currentUser?.id, currentUser?.email, effectiveEmail]);

  // 2. Tải tin nhắn của phòng chat được chọn
  const loadMessages = useCallback(async (roomId, silent = false) => {
    if (!roomId) return;
    if (!silent) setIsLoadingMessages(true);
    try {
      const msgs = await chatApi.getRoomMessages(roomId, effectiveEmail);
      if (Array.isArray(msgs)) {
        const normalizedMsgs = msgs.map(m => ({
          ...m,
          isMe: isMessageFromMe(m)
        }));
        if (silent) {
          const existingIds = new Set(messagesRef.current.map(message => String(message.id)));
          const newAssistantReplies = normalizedMsgs.filter(message =>
            !message.isMe &&
            message.id != null &&
            !existingIds.has(String(message.id)) &&
            (message.messageType === 'AI_RICH' || String(message.senderEmail || '').toLowerCase() === 'assistant@wayfare.com')
          );
          if (newAssistantReplies.length) {
            setAnimatedAiMessageIds(prev => new Set([...prev, ...newAssistantReplies.map(message => String(message.id))]));
          }
        }
        setMessages(prev => {
          const merged = silent ? mergeFetchedWithPending(prev, normalizedMsgs) : normalizedMsgs;
          messagesRef.current = merged;
          if (
            prev.length === merged.length &&
            (prev.length === 0 || prev[prev.length - 1]?.id === merged[merged.length - 1]?.id)
          ) {
            return prev;
          }
          return merged;
        });
        setThreads(prev => prev.map(t => (t.id === roomId ? { ...t, unread: 0 } : t)));
        window.dispatchEvent(new CustomEvent('wayfare_chat_updated'));
      }
    } catch (err) {
      console.warn(`Lỗi tải tin nhắn phòng ${roomId}:`, err.message);
      // Tự động khôi phục chuyển về phòng chat hợp lệ nếu phòng hiện tại không tồn tại hoặc bị từ chối
      if (err.message === 'ROOM_UNAVAILABLE') {
        setThreads(prev => {
          const valid = prev.filter(t => t.id !== roomId);
          if (valid.length > 0) {
            setActiveThreadId(valid[0].id);
          } else {
            setActiveThreadId(null);
            setMessages([]);
          }
          return valid;
        });
        loadRooms();
      }
    } finally {
      if (!silent) setIsLoadingMessages(false);
    }
  }, [effectiveEmail, isMessageFromMe, loadRooms]);

  useEffect(() => {
    if (activeThreadId) {
      loadMessages(activeThreadId);
    }
  }, [activeThreadId, loadMessages]);

  // 3.0. Lắng nghe cập nhật phòng chat và tin nhắn mới từ mọi phòng (Realtime Hộp thư bên ngoài)
  useEffect(() => {
    if (!currentUser && !effectiveEmail) return;

    const unsubscribeUserChat = chatSocket.subscribeToUserChat(
      currentUser?.id,
      effectiveEmail,
      (roomUpdate) => {
        if (!roomUpdate || !roomUpdate.id) return;

        setThreads(prev => {
          const existingIndex = prev.findIndex(t => t.id === roomUpdate.id);
          const isCurrentActive = String(roomUpdate.id) === String(activeThreadId);

          const updatedRoom = {
            ...(existingIndex !== -1 ? prev[existingIndex] : {}),
            ...roomUpdate,
            // Nếu đang mở chính phòng này thì unread luôn là 0, ngược lại nếu phòng khác thì giữ unread từ roomUpdate hoặc tăng lên
            unread: isCurrentActive ? 0 : (roomUpdate.unread ?? ((prev[existingIndex]?.unread || 0) + 1))
          };

          let nextThreads = [...prev];
          if (existingIndex !== -1) {
            nextThreads.splice(existingIndex, 1);
          }

          // Ghim AI Assistant luôn ở vị trí đầu tiên nếu có
          const aiIndex = nextThreads.findIndex(t => t.type === 'AI' || t.isPinned);
          if (updatedRoom.type === 'AI' || updatedRoom.isPinned) {
            nextThreads.unshift(updatedRoom);
          } else if (aiIndex === 0) {
            nextThreads.splice(1, 0, updatedRoom);
          } else {
            nextThreads.unshift(updatedRoom);
          }

          return nextThreads;
        });

        // Bắn sự kiện toàn cục để cập nhật badge số tin nhắn trên Navbar ngoài cùng
        window.dispatchEvent(new CustomEvent('wayfare_chat_updated'));
      }
    );

    return () => {
      unsubscribeUserChat();
    };
  }, [currentUser?.id, effectiveEmail, activeThreadId]);

  // 3. Kết nối WebSocket STOMP nhận tin nhắn, sự kiện soạn tin và xác nhận đã đọc thời gian thực
  useEffect(() => {
    if (!activeThreadId) return;

    // Đánh dấu đã đọc phòng khi mở
    chatApi.markRoomAsRead(activeThreadId, effectiveEmail);
    chatSocket.sendReadReceipt(activeThreadId, { email: effectiveEmail, lastReadMessageId: 0 });

    // Đăng ký nhận tin nhắn tức thì từ WebSocket broker /topic/room.{roomId}
    const unsubscribe = chatSocket.subscribeToRoom(activeThreadId, (incomingMsg) => {
      if (!incomingMsg) return;

      if (incomingMsg.type === 'MESSAGE_DELETED') {
        const deletedMessageId = String(incomingMsg.messageId || '');
        if (deletedMessageId) {
          setMessages(prev => prev.filter(message => String(message.id) !== deletedMessageId));
        }
        return;
      }

      const isFromMe = isMessageFromMe(incomingMsg);
      const normalizedIncoming = {
        ...incomingMsg,
        isMe: isFromMe
      };

      if (
        !isFromMe &&
        normalizedIncoming.id != null &&
        (normalizedIncoming.messageType === 'AI_RICH' || String(normalizedIncoming.senderEmail || '').toLowerCase() === 'assistant@wayfare.com')
      ) {
        setAnimatedAiMessageIds(prev => new Set([...prev, String(normalizedIncoming.id)]));
      }

      setMessages(prev => reconcileIncomingMessage(prev, normalizedIncoming, { isFromMe }));

      // Nếu tin nhắn mới từ người khác gửi đến phòng đang mở, tự động đánh dấu đã đọc
      if (!isFromMe) {
        chatApi.markRoomAsRead(activeThreadId, effectiveEmail);
        chatSocket.sendReadReceipt(activeThreadId, { email: effectiveEmail, lastReadMessageId: incomingMsg.id });
      }

      // Cập nhật ngay preview tin nhắn cuối trong danh sách phòng
      setThreads(prev => prev.map(t => {
        if (t.id === activeThreadId) {
          const previewText = formatLastMsgPreview(incomingMsg.content, incomingMsg.messageType);
          return {
            ...t,
            lastMsg: previewText,
            time: incomingMsg.time || 'Vừa xong'
          };
        }
        return t;
      }));
    });

    // Đăng ký nhận sự kiện đang soạn tin (Typing Indicator)
    const unsubTyping = chatSocket.subscribeToTyping(activeThreadId, (payload) => {
      if (!payload || !payload.email) return;
      if (payload.email.toLowerCase().trim() === effectiveEmail.toLowerCase().trim()) return;

      setTypingUsers(prev => {
        const next = { ...prev };
        if (payload.isTyping) {
          next[payload.email] = {
            userName: payload.userName || 'Đối phương',
            lastTypedAt: Date.now()
          };
        } else {
          delete next[payload.email];
        }
        return next;
      });
    });

    // Đăng ký nhận xác nhận đã đọc (Read Receipt)
    const unsubRead = chatSocket.subscribeToReadReceipt(activeThreadId, (receipt) => {
      if (!receipt || !receipt.lastReadMessageId) return;
      if (receipt.email && receipt.email.toLowerCase().trim() === effectiveEmail.toLowerCase().trim()) return;

      const readId = Number(receipt.lastReadMessageId);
      setMessages(prev => prev.map(m => {
        if (m.id && Number(m.id) <= readId) {
          return { ...m, isRead: true };
        }
        return m;
      }));
    });

    // Tự động thu hồi typing indicator khi quá hạn 3.5s không có tín hiệu gõ phím mới
    const typingCleanupInterval = setInterval(() => {
      setTypingUsers(prev => {
        const now = Date.now();
        let changed = false;
        const next = { ...prev };
        for (const [em, data] of Object.entries(next)) {
          if (now - data.lastTypedAt > 3500) {
            delete next[em];
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1500);

    // Polling phụ dự phòng (chạy mỗi 5 giây phòng khi mất kết nối mạng tạm thời)
    const interval = setInterval(() => {
      loadMessages(activeThreadId, true);
    }, 5000);

    return () => {
      if (unsubscribe) unsubscribe();
      if (unsubTyping) unsubTyping();
      if (unsubRead) unsubRead();
      clearInterval(interval);
      clearInterval(typingCleanupInterval);
      setTypingUsers({});
      if (isTypingRef.current) {
        isTypingRef.current = false;
        chatSocket.sendTyping(activeThreadId, {
          email: effectiveEmail,
          userName: currentUser?.fullName || currentUser?.email,
          isTyping: false
        });
      }
    };
  }, [activeThreadId, loadMessages, isMessageFromMe, effectiveEmail, currentUser]);

  // 4. Quản lý cuộn thông minh trong khung chat (TUYỆT ĐỐI không cuộn toàn bộ trang web window)
  const chatScrollContainerRef = useRef(null);
  const prevMessagesCountRef = useRef(0);
  const isFirstLoadOfRoomRef = useRef(true);
  const isUserNearBottomRef = useRef(true);

  const scrollToBottom = useCallback((smooth = true) => {
    const container = chatScrollContainerRef.current;
    if (!container) return;
    try {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto'
      });
    } catch {
      container.scrollTop = container.scrollHeight;
    }
  }, []);

  const handleChatScroll = useCallback((e) => {
    const container = e.currentTarget;
    if (!container) return;
    isUserNearBottomRef.current =
      container.scrollHeight - container.scrollTop - container.clientHeight < 220;
  }, []);

  // Đổi phòng -> Đặt lại trạng thái cuộn ban đầu
  useEffect(() => {
    isFirstLoadOfRoomRef.current = true;
    isUserNearBottomRef.current = true;
    prevMessagesCountRef.current = 0;
    messagesRef.current = [];
    setAnimatedAiMessageIds(new Set());
  }, [activeThreadId]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Chỉ cuộn khi cần thiết (mở phòng lần đầu, người dùng gửi tin, hoặc đang ở gần đáy trước khi có tin nhắn mới)
  useEffect(() => {
    const container = chatScrollContainerRef.current;
    if (!container) return;

    const count = messages.length;
    const prevCount = prevMessagesCountRef.current;

    // Lần tải đầu tiên khi mở phòng: Cuộn tức thì xuống đáy khung chat
    if (isFirstLoadOfRoomRef.current && count > 0) {
      isFirstLoadOfRoomRef.current = false;
      isUserNearBottomRef.current = true;
      prevMessagesCountRef.current = count;
      setTimeout(() => scrollToBottom(false), 50);
      return;
    }

    // Nếu số lượng tin nhắn không tăng (polling trả về mảng cũ) -> Không làm gì cả
    if (count <= prevCount) {
      prevMessagesCountRef.current = count;
      return;
    }

    // Có tin nhắn mới: dựa vào trạng thái gần đáy TRƯỚC khi tin nhắn mới giãn scrollHeight
    const latestMsg = messages[messages.length - 1];
    const isSentByMe = isMessageFromMe(latestMsg);

    if (isUserNearBottomRef.current || isSentByMe) {
      isUserNearBottomRef.current = true;
      setTimeout(() => scrollToBottom(true), 40);
      setTimeout(() => scrollToBottom(true), 220);
    }

    prevMessagesCountRef.current = count;
  }, [messages, scrollToBottom, isMessageFromMe]);

  // 5. Xử lý mở nhanh cuộc trò chuyện từ Query Params (ví dụ: bấm nút Nhắn tin ở Profile người khác)
  const openingDirectUserIdRef = useRef(null);
  const deepLinkRoomIdRef = useRef(null);

  useEffect(() => {
    const onOpenChatEvent = (e) => {
      if (e.detail?.roomId) {
        const parsedId = Number(e.detail.roomId) || e.detail.roomId;
        deepLinkRoomIdRef.current = parsedId;
        setActiveThreadId(parsedId);
        setShowMobileChat(true);
        loadMessages(parsedId);
      } else if (e.detail?.userId) {
        const targetUserId = e.detail.userId;
        if (currentUser?.id && String(targetUserId) === String(currentUser.id)) return;
        (async () => {
          try {
            const room = await chatApi.openDirectRoom(targetUserId, effectiveEmail);
            if (room) {
              deepLinkRoomIdRef.current = room.id;
              await loadRooms();
              setActiveThreadId(room.id);
              setShowMobileChat(true);
            }
          } catch (err) {
            console.error('Không thể mở cuộc trò chuyện trực tiếp từ event:', err);
          }
        })();
      }
    };
    window.addEventListener('wayfare_open_chat', onOpenChatEvent);
    return () => window.removeEventListener('wayfare_open_chat', onOpenChatEvent);
  }, [currentUser?.id, effectiveEmail, loadRooms, loadMessages]);

  useEffect(() => {
    if (embedded) return;
    const targetRoomId = searchParams.get('roomId');
    if (targetRoomId) {
      const parsedId = Number(targetRoomId) || targetRoomId;
      deepLinkRoomIdRef.current = parsedId;
      setActiveThreadId(parsedId);
      setShowMobileChat(true);
      loadMessages(parsedId);
      setSearchParams(prev => {
        const next = new URLSearchParams(prev);
        next.delete('roomId');
        return next;
      }, { replace: true });
      return;
    }

    const targetUserId = searchParams.get('userId');
    if (targetUserId) {
      if (currentUser?.id && String(targetUserId) === String(currentUser.id)) {
        toast.showInfo('Bạn đang xem hòm thư tin nhắn của chính mình.');
        setSearchParams({}, { replace: true });
        return;
      }
      if (openingDirectUserIdRef.current !== targetUserId) {
        openingDirectUserIdRef.current = targetUserId;
        (async () => {
          try {
            const room = await chatApi.openDirectRoom(targetUserId, effectiveEmail);
            if (room) {
              deepLinkRoomIdRef.current = room.id;
              setSearchParams({}, { replace: true });
              await loadRooms();
              setActiveThreadId(room.id);
              setShowMobileChat(true);
            }
          } catch (err) {
            console.error('Không thể mở cuộc trò chuyện trực tiếp:', err);
            setSearchParams({}, { replace: true });
          }
        })();
      }
    }
  }, [embedded, searchParams, currentUser?.id, effectiveEmail, loadRooms, loadMessages, setSearchParams, toast]);

  // Xóa vĩnh viễn một cuộc trò chuyện
  const handleDeleteRoom = async (roomId) => {
    if (!roomId) return;
    const ok = await confirm({
      title: 'Xóa cuộc trò chuyện',
      message: 'Bạn có chắc chắn muốn xóa cuộc trò chuyện này? Toàn bộ tin nhắn sẽ bị xóa vĩnh viễn.',
      confirmText: 'Xóa vĩnh viễn',
      variant: 'danger'
    });
    if (!ok) return;

    try {
      await chatApi.deleteRoom(roomId, effectiveEmail);
      toast.showSuccess('Đã xóa cuộc trò chuyện thành công!');
      setActiveThreadId(null);
      setMessages([]);
      await loadRooms();
    } catch (err) {
      toast.showError('Không thể xóa cuộc trò chuyện: ' + err.message);
    }
  };

  // Xử lý sự kiện gõ bàn phím gửi typing indicator
  const handleInputChange = (e) => {
    const val = e.target.value;
    setInputText(val);

    if (activeThreadId && currentUser) {
      if (!isTypingRef.current && val.trim().length > 0) {
        isTypingRef.current = true;
        chatSocket.sendTyping(activeThreadId, {
          email: effectiveEmail,
          userName: currentUser.fullName || currentUser.email,
          isTyping: true
        });
      }

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        isTypingRef.current = false;
        chatSocket.sendTyping(activeThreadId, {
          email: effectiveEmail,
          userName: currentUser.fullName || currentUser.email,
          isTyping: false
        });
      }, 2000);
    }
  };

  // 6.1 Gửi nhanh tin nhắn từ nút gợi ý (Quick Prompt / Quick Reply)
  const sendQuickPromptText = async (promptContent) => {
    const contentToSend = (promptContent || '').trim();
    if (!activeThreadId || !contentToSend) return;

    const tempId = 'temp-text-' + Date.now();
    const tempMsg = {
      id: tempId,
      clientMessageId: tempId,
      roomId: activeThreadId,
      senderId: currentUser?.id,
      senderEmail: effectiveEmail,
      senderName: currentUser?.name || 'Bạn',
      senderAvatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
      content: contentToSend,
      messageType: 'TEXT',
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      isMe: true,
      isPending: true
    };
    setMessages(prev => [...prev, tempMsg]);

    try {
      const savedMsg = await chatApi.sendMessage(activeThreadId, { content: contentToSend, messageType: 'TEXT', clientMessageId: tempId }, effectiveEmail);
      if (savedMsg) {
        setMessages(prev => prev.map(m => m.id === tempId ? { ...savedMsg, isMe: true } : m));
      }
      loadRooms();
    } catch (err) {
      toast.showError('Không thể gửi tin nhắn. Vui lòng thử lại!');
      setMessages(prev => prev.filter(m => m.id !== tempId));
    }
  };

  // 6. Gửi tin nhắn Text
  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!activeThreadId) {
      toast.showInfo('Vui lòng chọn hoặc tạo một cuộc trò chuyện để bắt đầu gửi tin nhắn!');
      return;
    }
    if (!inputText.trim()) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    if (isTypingRef.current && activeThreadId) {
      isTypingRef.current = false;
      chatSocket.sendTyping(activeThreadId, {
        email: effectiveEmail,
        userName: currentUser?.fullName || currentUser?.email,
        isTyping: false
      });
    }

    const contentToSend = inputText.trim();
    setInputText('');

    // Optimistic UI update
    const tempId = 'temp-text-' + Date.now();
    const tempMsg = {
      id: tempId,
      clientMessageId: tempId,
      roomId: activeThreadId,
      senderId: currentUser?.id,
      senderEmail: effectiveEmail,
      senderName: currentUser?.name || 'Bạn',
      senderAvatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
      content: contentToSend,
      messageType: 'TEXT',
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      isMe: true,
      isPending: true
    };
    setMessages(prev => [...prev, tempMsg]);

    try {
      const savedMsg = await chatApi.sendMessage(activeThreadId, { content: contentToSend, messageType: 'TEXT', clientMessageId: tempId }, effectiveEmail);
      if (savedMsg) {
        const normalizedSaved = {
          ...savedMsg,
          isMe: true
        };
        setMessages(prev => prev.map(m => m.id === tempId ? normalizedSaved : m));
        setThreads(prev => {
          const targetIdx = prev.findIndex(t => String(t.id) === String(activeThreadId));
          if (targetIdx === -1) return prev;
          const updatedThread = {
            ...prev[targetIdx],
            lastMsg: contentToSend,
            time: normalizedSaved.time || prev[targetIdx].time,
            updatedAt: normalizedSaved.createdAt || new Date().toISOString()
          };
          return [updatedThread, ...prev.filter((_, idx) => idx !== targetIdx)];
        });
      }
    } catch (err) {
      toast.showError('Không thể gửi tin nhắn. Vui lòng thử lại!');
      setMessages(prev => prev.filter(m => m.id !== tempId));
    }
  };

  // 7. Gửi Tệp đa phương tiện (Ảnh, Video, Audio hoặc Tài liệu lên Đám mây Cloudinary CDN)
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!activeThreadId) {
      toast.showInfo('Vui lòng chọn hoặc tạo một cuộc trò chuyện trước khi tải tệp!');
      e.target.value = '';
      return;
    }

    // Reset input để người dùng có thể chọn lại cùng 1 file nếu muốn
    e.target.value = '';

    const isVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm|avi|mkv)$/i.test(file.name);
    const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac)$/i.test(file.name);
    const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp)$/i.test(file.name);

    let msgType = 'FILE';
    if (isVideo) msgType = 'VIDEO';
    else if (isAudio) msgType = 'AUDIO';
    else if (isImage) msgType = 'IMAGE';

    // Giới hạn dung lượng: 100MB cho video, 25MB cho ảnh/tệp/audio
    const maxMb = isVideo ? 100 : 25;
    if (file.size > maxMb * 1024 * 1024) {
      toast.showError(`Dung lượng tệp tối đa là ${maxMb}MB!`);
      return;
    }

    setIsUploading(true);
    const typeLabel = isVideo ? 'video' : isAudio ? 'âm thanh' : isImage ? 'hình ảnh' : 'tài liệu';
    setUploadProgressText(`Đang tải ${typeLabel} lên Đám mây CDN...`);

    // Tạo tin nhắn tạm (optimistic preview)
    const tempId = 'temp-media-' + Date.now();
    const localPreviewUrl = URL.createObjectURL(file);
    const tempMsg = {
      id: tempId,
      clientMessageId: tempId,
      roomId: activeThreadId,
      senderId: currentUser?.id,
      senderEmail: effectiveEmail,
      senderName: currentUser?.name || 'Bạn',
      senderAvatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
      content: localPreviewUrl,
      messageType: msgType,
      time: 'Đang tải...',
      isMe: true,
      isPending: true
    };
    setMessages(prev => [...prev, tempMsg]);

    try {
      // Đẩy tệp lên Cloudinary thông qua Backend
      const secureUrl = await uploadApi.uploadSingle(file);
      if (!secureUrl) {
        throw new Error('Máy chủ đám mây không phản hồi đường dẫn tệp.');
      }

      setUploadProgressText('Đang phát sóng tin nhắn vào cuộc trò chuyện...');

      // Gửi tin nhắn chứa URL CDN
      const savedMsg = await chatApi.sendMessage(
        activeThreadId,
        { content: secureUrl, messageType: msgType, clientMessageId: tempId },
        effectiveEmail
      );

      if (savedMsg) {
        const normalizedSaved = {
          ...savedMsg,
          isMe: true
        };
        setMessages(prev => prev.map(m => m.id === tempId ? normalizedSaved : m));
        setThreads(prev => {
          const targetIdx = prev.findIndex(t => String(t.id) === String(activeThreadId));
          if (targetIdx === -1) return prev;
          const updatedThread = {
            ...prev[targetIdx],
            lastMsg: normalizedSaved.content || prev[targetIdx].lastMsg,
            time: normalizedSaved.time || prev[targetIdx].time,
            updatedAt: normalizedSaved.createdAt || new Date().toISOString()
          };
          return [updatedThread, ...prev.filter((_, idx) => idx !== targetIdx)];
        });
      }
      toast.showSuccess(`Đã gửi ${typeLabel} thành công! 🚀`);
    } catch (err) {
      console.error('Lỗi tải tệp lên chat:', err);
      toast.showError(`Tải tệp thất bại: ${err.message || 'Vui lòng kiểm tra lại mạng!'}`);
      setMessages(prev => prev.filter(m => m.id !== tempId));
    } finally {
      setIsUploading(false);
      setUploadProgressText('');
    }
  };

  // 7.1 Bắt đầu ghi âm tin nhắn thoại
  const handleStartRecording = async () => {
    if (!activeThreadId) {
      toast.showInfo('Vui lòng chọn hoặc tạo cuộc trò chuyện trước khi ghi âm!');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isMountedRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      recordingStreamRef.current = stream;
      audioChunksRef.current = [];

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start(100);
      setIsRecording(true);
      setRecordingDuration(0);

      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.warn('Lỗi mở micro:', err);
      toast.showError('Không thể truy cập Micro. Vui lòng cấp quyền micro cho trình duyệt!');
    }
  };

  // 7.2 Dừng và Gửi tin nhắn thoại
  const handleStopAndSendRecording = async () => {
    if (!mediaRecorderRef.current || !isRecording) return;

    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    const mediaRecorder = mediaRecorderRef.current;

    mediaRecorder.onstop = async () => {
      try {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (recordingStreamRef.current) {
          recordingStreamRef.current.getTracks().forEach(track => track.stop());
        }

        if (audioBlob.size < 800) {
          toast.showInfo('Bản ghi quá ngắn để gửi.');
          setIsRecording(false);
          setRecordingDuration(0);
          return;
        }

        const voiceFile = new File([audioBlob], `voice_${Date.now()}.webm`, { type: 'audio/webm' });

        setIsUploading(true);
        setUploadProgressText('Đang gửi tin nhắn thoại lên Đám mây CDN...');

        const secureUrl = await uploadApi.uploadSingle(voiceFile);
        if (!secureUrl) {
          throw new Error('Máy chủ đám mây không phản hồi đường dẫn tệp thoại.');
        }

        await chatApi.sendMessage(
          activeThreadId,
          { content: secureUrl, messageType: 'AUDIO' },
          effectiveEmail
        );

        toast.showSuccess('Đã gửi tin nhắn thoại thành công! 🎙️');
        await loadMessages(activeThreadId, true);
        await loadRooms();
      } catch (err) {
        console.error('Lỗi gửi tin nhắn thoại:', err);
        toast.showError('Không thể gửi tin nhắn thoại: ' + err.message);
      } finally {
        setIsUploading(false);
        setUploadProgressText('');
        setIsRecording(false);
        setRecordingDuration(0);
      }
    };

    mediaRecorder.stop();
  };

  // 7.3 Hủy ghi âm
  const handleCancelRecording = () => {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (recordingStreamRef.current) {
      recordingStreamRef.current.getTracks().forEach(track => track.stop());
    }
    setIsRecording(false);
    setRecordingDuration(0);
    audioChunksRef.current = [];
  };

  // 7.4 Gửi Lịch Trình AI vào cuộc trò chuyện
  const handleSendItinerary = async (itin) => {
    if (!activeThreadId) {
      toast.showInfo('Vui lòng chọn một cuộc trò chuyện để gửi lịch trình!');
      return;
    }
    setIsItineraryPickerOpen(false);

    const itinPayload = {
      id: itin.id,
      title: itin.title || 'Lịch trình du lịch',
      destination: itin.destination || 'Việt Nam',
      budgetTotal: itin.budgetTotal || itin.totalBudget || 0,
      duration: itin.duration || (itin.days ? `${itin.days} ngày` : 'Nhiều ngày'),
      coverImageUrl: itin.coverImageUrl || itin.imageUrl || 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=80',
      placesCount: itin.placesCount || (Array.isArray(itin.places) ? itin.places.length : 0),
      isAiGenerated: itin.isAiGenerated ?? true
    };

    const content = JSON.stringify(itinPayload);

    try {
      await chatApi.sendMessage(
        activeThreadId,
        { content, messageType: 'ITINERARY' },
        effectiveEmail
      );
      toast.showSuccess('Đã gửi lịch trình vào cuộc trò chuyện! 🗺️');
      await loadMessages(activeThreadId, true);
      await loadRooms();
    } catch (err) {
      console.error('Lỗi gửi lịch trình:', err);
      toast.showError('Không thể gửi lịch trình: ' + err.message);
    }
  };

  // Sao chép nội dung tin nhắn
  const handleCopyMessageText = useCallback(async (msg) => {
    const raw = String(msg?.content || '').trim();
    if (!raw) return;
    try {
      await navigator.clipboard.writeText(raw);
      toast.showSuccess('Đã sao chép tin nhắn!');
    } catch {
      toast.showError('Không thể sao chép vào bộ nhớ tạm.');
    }
  }, [toast]);

  // Xóa tin nhắn của chính mình
  const handleDeleteChatMessage = useCallback(async (msg) => {
    if (!activeThreadId || !msg?.id || msg?.isPending) return;
    const ok = await confirm({
      title: 'Xóa tin nhắn này?',
      message: 'Tin nhắn sẽ bị xóa khỏi cuộc trò chuyện cho mọi người.',
      confirmText: 'Xóa tin nhắn',
      cancelText: 'Hủy',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await chatApi.deleteMessage(activeThreadId, msg.id, effectiveEmail);
      setMessages((prev) => prev.filter((item) => String(item.id) !== String(msg.id)));
      toast.showSuccess('Đã xóa tin nhắn!');
    } catch (err) {
      toast.showError('Không thể xóa tin nhắn: ' + (err?.message || 'Lỗi kết nối'));
    }
  }, [activeThreadId, confirm, effectiveEmail, toast]);

  // Chọn hoặc bỏ chọn thành viên trong modal tạo nhóm
  const handleToggleUserSelection = (userId) => {
    setSelectedUserIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  // 8. Tạo Nhóm Chat Mới
  const handleCreateGroup = async (e) => {
    e?.preventDefault();
    if (!newRoomName.trim()) {
      toast.showError('Vui lòng nhập tên nhóm trò chuyện!');
      return;
    }

    if (selectedUserIds.length === 0) {
      toast.showError('Một mình không thể tạo nhóm! Vui lòng chọn ít nhất 1 thành viên khác để lập nhóm.');
      return;
    }

    setIsCreatingRoom(true);
    try {
      const room = await chatApi.createRoom({
        name: newRoomName.trim(),
        memberIds: selectedUserIds,
        initialMessage: newRoomIntro.trim() || `Chào mừng mọi người tham gia nhóm ${newRoomName.trim()}!`
      }, effectiveEmail);

      if (room) {
        toast.showSuccess(`Tạo nhóm "${room.name}" thành công với ${selectedUserIds.length + 1} thành viên! 🎉`);
        setIsCreateModalOpen(false);
        setNewRoomName('');
        setNewRoomIntro('');
        setSelectedUserIds([]);
        setUserSearchKeyword('');
        await loadRooms();
        setActiveThreadId(room.id);
        setShowMobileChat(true);
      }
    } catch (err) {
      console.error('Lỗi tạo nhóm chat:', err);
      toast.showError(err.message || 'Không thể tạo nhóm chat. Vui lòng thử lại!');
    } finally {
      setIsCreatingRoom(false);
    }
  };

  const currentThreadObj = threads.find(t => t.id === activeThreadId);

  // Lọc trùng lặp tuyệt đối ở Frontend: Cùng 1 người chỉ xuất hiện 1 lần trong danh sách
  const filteredThreads = useMemo(() => {
    const seenDirectNames = new Set();
    const unique = threads.filter(t => {
      if (t.type === 'DIRECT') {
        const key = t.name?.trim().toLowerCase();
        if (seenDirectNames.has(key)) return false;
        seenDirectNames.add(key);
      }
      return true;
    });

    const normSearch = normalizeVietnamese(searchTerm);

    return unique.filter(t => {
      const matchesFilter =
        filterTab === 'all'
          ? true
          : filterTab === 'direct'
          ? (t.type === 'DIRECT' || t.type === 'AI')
          : t.type === 'GROUP';

      if (!matchesFilter) return false;
      if (!normSearch) return true;

      const normName = normalizeVietnamese(t.name);
      const normLastMsg = normalizeVietnamese(t.lastMsg);
      return normName.includes(normSearch) || normLastMsg.includes(normSearch);
    }).sort((a, b) => {
      // ĐẢM BẢO PHÒNG TRỢ LÝ WAYFARE (isPinned hoặc type === 'AI') LUÔN ĐƯỢC GHIM ĐẦU!
      const p1 = Boolean(a.isPinned || a.type === 'AI');
      const p2 = Boolean(b.isPinned || b.type === 'AI');
      if (p1 && !p2) return -1;
      if (!p1 && p2) return 1;
      return 0;
    });
  }, [threads, filterTab, searchTerm]);

  // Lọc tức thì danh sách người dùng khả dụng theo từng ký tự (gõ t hay tu đều ra tùng, tg thì không)
  const filteredAvailableUsers = useMemo(() => {
    if (!userSearchKeyword.trim()) return availableUsers;
    const kw = normalizeVietnamese(userSearchKeyword);
    return availableUsers.filter(u => {
      const name = normalizeVietnamese(u.fullName);
      const handle = normalizeVietnamese(u.handle);
      const email = normalizeVietnamese(u.email);
      return name.includes(kw) || handle.includes(kw) || email.includes(kw);
    });
  }, [availableUsers, userSearchKeyword]);

  // Kết quả tìm người dùng theo tên / email / @handle ngay ở sidebar chat
  const sidebarMatchedUsers = useMemo(() => {
    const trimmed = searchTerm.trim();
    if (!trimmed) return [];
    const kw = normalizeVietnamese(trimmed);
    return availableUsers
      .filter(u => {
        if (currentUser?.id && String(u.userId) === String(currentUser.id)) return false;
        const name = normalizeVietnamese(u.fullName);
        const handle = normalizeVietnamese(u.handle);
        const email = normalizeVietnamese(u.email);
        return name.includes(kw) || handle.includes(kw) || email.includes(kw);
      })
      .slice(0, 12);
  }, [availableUsers, searchTerm, currentUser?.id]);

  // Đối phương trong cuộc trò chuyện 1-1 hiện tại (để bấm xem trang cá nhân)
  const directPartner = useMemo(() => {
    if (!currentThreadObj || currentThreadObj.type !== 'DIRECT') return null;
    const members = Array.isArray(currentThreadObj.members) ? currentThreadObj.members : [];
    return members.find(m => !currentUser?.id || String(m.userId) !== String(currentUser.id)) || null;
  }, [currentThreadObj, currentUser?.id]);

  const handleStartDirectChat = useCallback(async (user) => {
    if (!user?.userId || startingDirectUserId) return;
    setStartingDirectUserId(user.userId);
    try {
      const room = await chatApi.openDirectRoom(user.userId, effectiveEmail);
      if (room?.id) {
        deepLinkRoomIdRef.current = room.id;
        await loadRooms();
        setActiveThreadId(room.id);
        setShowMobileChat(true);
        setSearchTerm('');
      }
    } catch (err) {
      toast?.error?.('Không thể mở cuộc trò chuyện với ' + (user.fullName || user.email || 'người dùng này'));
    } finally {
      setStartingDirectUserId(null);
    }
  }, [startingDirectUserId, effectiveEmail, loadRooms, toast]);

  // Mở chi tiết lịch trình ngay trong trang Chat (không chuyển sang trang /itineraries)
  const handleOpenChatItinerary = useCallback(async (itinData) => {
    if (!itinData?.id) {
      if (itinData) setViewingItinerary(itinData);
      return;
    }
    try {
      const fullData = await itineraryApi.getItineraryById(itinData.id, effectiveEmail);
      setViewingItinerary(fullData || itinData);
    } catch (err) {
      toast?.showError?.(err?.message || 'Không thể tải chi tiết lịch trình này.');
    }
  }, [effectiveEmail, toast]);

  // Tải danh sách thành viên của phòng
  const loadRoomMembers = useCallback(async (roomId) => {
    if (!roomId) return;
    setIsLoadingMembers(true);
    try {
      const data = await chatApi.getRoomMembers(roomId, effectiveEmail);
      setRoomMembers(data || []);
    } catch (err) {
      console.warn('Lỗi tải thành viên nhóm:', err);
      if (currentThreadObj?.members) {
        setRoomMembers(currentThreadObj.members);
      }
    } finally {
      setIsLoadingMembers(false);
    }
  }, [effectiveEmail, currentThreadObj]);

  // Mở modal quản lý thành viên
  const handleOpenMembersModal = async () => {
    if (!currentThreadObj || currentThreadObj.type === 'DIRECT') return;
    setIsMembersModalOpen(true);
    setMembersModalTab('list');
    setConfirmKickMember(null);
    setConfirmLeaveGroup(false);
    setAddMemberSelectedIds([]);
    setAddMemberSearchKeyword('');
    await loadRoomMembers(currentThreadObj.id);
  };

  // Kick thành viên khỏi nhóm
  const handleKickMember = async (targetUser) => {
    if (!currentThreadObj) return;
    setMemberActionLoadingId(targetUser.userId);
    try {
      await chatApi.removeMember(currentThreadObj.id, targetUser.userId, effectiveEmail);
      toast.showSuccess(`Đã xóa "${targetUser.fullName}" khỏi nhóm.`);
      setConfirmKickMember(null);
      await loadRoomMembers(currentThreadObj.id);
      await loadRooms();
    } catch (err) {
      console.error('Lỗi xóa thành viên:', err);
      toast.showError(err.message || 'Không thể xóa thành viên khỏi nhóm.');
    } finally {
      setMemberActionLoadingId(null);
    }
  };

  // Tự rời khỏi nhóm
  const handleLeaveGroup = async () => {
    if (!currentThreadObj || !currentUser) return;
    setMemberActionLoadingId(currentUser.id);
    try {
      await chatApi.removeMember(currentThreadObj.id, currentUser.id, effectiveEmail);
      toast.showSuccess('Bạn đã rời khỏi nhóm trò chuyện.');
      setIsMembersModalOpen(false);
      setConfirmLeaveGroup(false);
      setActiveThreadId(null);
      setShowMobileChat(false);
      await loadRooms();
    } catch (err) {
      console.error('Lỗi khi rời nhóm:', err);
      toast.showError(err.message || 'Không thể rời nhóm.');
    } finally {
      setMemberActionLoadingId(null);
    }
  };

  // Thêm thành viên vào nhóm hiện tại
  const handleAddMembersToExistingGroup = async () => {
    if (!currentThreadObj || addMemberSelectedIds.length === 0) return;
    setIsSubmittingAddMembers(true);
    try {
      await chatApi.addMembers(currentThreadObj.id, addMemberSelectedIds, effectiveEmail);
      toast.showSuccess(`Đã thêm ${addMemberSelectedIds.length} thành viên vào nhóm! 🎉`);
      setAddMemberSelectedIds([]);
      setMembersModalTab('list');
      await loadRoomMembers(currentThreadObj.id);
      await loadRooms();
    } catch (err) {
      console.error('Lỗi thêm thành viên:', err);
      toast.showError(err.message || 'Không thể thêm thành viên vào nhóm.');
    } finally {
      setIsSubmittingAddMembers(false);
    }
  };

  const handleToggleAddMemberSelection = (userId) => {
    setAddMemberSelectedIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  // Lọc những người chưa có trong nhóm khi tìm kiếm để thêm vào (bỏ dấu tiếng Việt tức thì)
  const candidateUsersToAdd = useMemo(() => {
    const existingMemberUserIds = new Set(roomMembers.map(m => m.userId));
    const notInRoom = availableUsers.filter(u => !existingMemberUserIds.has(u.userId));
    if (!addMemberSearchKeyword.trim()) return notInRoom;
    const kw = normalizeVietnamese(addMemberSearchKeyword);
    return notInRoom.filter(u => {
      const name = normalizeVietnamese(u.fullName);
      const handle = normalizeVietnamese(u.handle);
      const email = normalizeVietnamese(u.email);
      return name.includes(kw) || handle.includes(kw) || email.includes(kw);
    });
  }, [availableUsers, roomMembers, addMemberSearchKeyword]);

  // Xác định thành viên hiện tại và quyền Trưởng nhóm (OWNER)
  const currentMember = useMemo(() => {
    return roomMembers.find(m => m.userId === currentUser?.id || m.email === effectiveEmail);
  }, [roomMembers, currentUser, effectiveEmail]);

  const isCurrentOwner = currentMember?.role === 'OWNER' || currentThreadObj?.creator?.id === currentUser?.id;

  // Lắng nghe khi chuyển qua tab thêm thành viên, tải sẵn ngay lập tức không làm giật UI
  useEffect(() => {
    if (isMembersModalOpen && membersModalTab === 'add') {
      loadAvailableUsers('', availableUsers.length > 0);
    }
  }, [isMembersModalOpen, membersModalTab, loadAvailableUsers]);

  useEffect(() => {
    if (isMembersModalOpen && membersModalTab === 'add' && addMemberSearchKeyword.trim()) {
      const timer = setTimeout(() => {
        loadAvailableUsers(addMemberSearchKeyword, true);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isMembersModalOpen, membersModalTab, addMemberSearchKeyword, loadAvailableUsers]);

  return (
    <div className={embedded
      ? 'messages-page w-full min-h-0 flex-1 bg-[#F8F4EC] text-ink-800 flex flex-col overflow-hidden'
      : 'messages-page w-full h-[calc(100dvh-var(--wf-shell-offset,64px))] bg-[#F8F4EC] text-ink-800 flex flex-col py-3 sm:py-4 px-4 sm:px-6 lg:px-8 xl:px-12 overflow-hidden'}>
      <div className="w-full max-w-[1700px] mx-auto flex-1 min-h-0 flex flex-col">
      
      {/* Lightbox Xem Ảnh Chi Tiết */}
      {previewMediaUrl && (
        <div
          className="fixed inset-0 z-50 bg-ink-950/95  flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setPreviewMediaUrl(null)}
        >
          <button
            onClick={() => setPreviewMediaUrl(null)}
            className="absolute top-6 right-6 p-2 rounded-full bg-[#FFFDF8]/20 hover:bg-[#FFFDF8]/30 text-white transition-all cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={previewMediaUrl}
            alt="Ảnh xem chi tiết"
            className="max-w-full max-h-[90vh] rounded-[6px] object-contain shadow-none ring-1 ring-white/10"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}

      {/* Modal Tạo Nhóm Trò Chuyện Mới */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[#FFFDF8] rounded-[6px] max-w-lg w-full p-6 shadow-none border border-ink-200 animate-in zoom-in-95 duration-200 space-y-4 max-h-[92vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-ink-200/70 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-[6px] bg-clay-100 text-clay-700 flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-ink-800">Tạo nhóm trò chuyện mới</h3>
                  <p className="text-xs text-ink-400">Cùng bạn bè lập đội phượt, trao đổi lịch trình & ảnh/video</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-[5px] hover:bg-[#F5F0E6] text-ink-300 hover:text-ink-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateGroup} className="space-y-4 overflow-y-auto pr-1 flex-1 custom-dropdown-scroll">
              {/* Tên nhóm */}
              <div>
                <label className="block text-xs font-bold text-ink-600 mb-1.5">Tên nhóm phượt *</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Đội Phượt Hà Giang 2026, Nhóm Đi Phú Quốc..."
                  value={newRoomName}
                  onChange={e => setNewRoomName(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-[5px] border border-ink-200 text-xs focus:ring-2 focus:ring-clay-500/20 focus:border-clay-500 outline-hidden transition-all font-medium"
                />
              </div>

              {/* Thêm thành viên vào nhóm (Bắt buộc tối thiểu 1 người) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-ink-600 flex items-center gap-1.5">
                    <span>Thêm thành viên vào nhóm *</span>
                    <span className="text-[11px] font-normal text-ink-400">(Tối thiểu 1 người khác)</span>
                  </label>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    selectedUserIds.length > 0 ? 'bg-clay-100 text-clay-700' : 'bg-[#F5F0E6] text-ink-400'
                  }`}>
                    Đã chọn: {selectedUserIds.length} người
                  </span>
                </div>

                {/* Huy hiệu các thành viên ĐÃ CHỌN */}
                {selectedUserIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 p-2 bg-[#F8F4EC] rounded-[6px] border border-ink-200/70 max-h-24 overflow-y-auto">
                    {selectedUserIds.map(uid => {
                      const userObj = availableUsers.find(u => u.userId === uid);
                      return (
                        <span
                          key={uid}
                          className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-[5px] bg-[#FFFDF8] border border-clay-200 text-ink-800 text-xs font-semibold shadow-none animate-in zoom-in-95 duration-150"
                        >
                          <img
                            src={userObj?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                            alt=""
                            className="w-4 h-4 rounded-full object-cover"
                          />
                          <span className="text-[11px] truncate max-w-[120px]">{userObj?.fullName || 'Thành viên'}</span>
                          <button
                            type="button"
                            onClick={() => handleToggleUserSelection(uid)}
                            className="text-ink-300 hover:text-rose-500 transition-colors cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Ô tìm kiếm thành viên */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-ink-300 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tìm theo tên hoặc email người dùng..."
                    value={userSearchKeyword}
                    onChange={e => setUserSearchKeyword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-[5px] bg-[#F8F4EC] border border-ink-200 text-xs focus:ring-2 focus:ring-clay-500/20 focus:border-clay-500 outline-hidden transition-all placeholder:text-ink-300"
                  />
                </div>

                {/* Danh sách người dùng khả dụng */}
                <div className="border border-ink-200/80 rounded-[6px] overflow-hidden bg-[#FFFDF8] max-h-44 overflow-y-auto custom-dropdown-scroll divide-y divide-ink-200/70">
                  {isLoadingAvailableUsers && availableUsers.length === 0 ? (
                    <div className="py-6 text-center text-xs text-ink-300 flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-clay-600" />
                      <span>Đang tải danh sách thành viên...</span>
                    </div>
                  ) : filteredAvailableUsers.length === 0 ? (
                    <div className="py-6 text-center text-xs text-ink-300">
                      Không tìm thấy người dùng phù hợp
                    </div>
                  ) : (
                    filteredAvailableUsers.map(user => {
                      const isSelected = selectedUserIds.includes(user.userId);
                      return (
                        <div
                          key={user.userId}
                          onClick={() => handleToggleUserSelection(user.userId)}
                          className={`p-2.5 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                            isSelected ? 'bg-clay-50/60' : 'hover:bg-[#F8F4EC]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative shrink-0">
                              <img
                                src={user.avatarUrl}
                                alt=""
                                className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-ink-200"
                              />
                              <span
                                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                                  user.isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                                }`}
                                title={user.isOnline ? 'Đang hoạt động' : (user.statusText || 'Ngoại tuyến')}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-bold text-ink-800 truncate">{user.fullName}</p>
                                {user.isOnline && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-100">
                                    Online
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-ink-300 truncate">
                                {user.handle || user.email} {user.statusText ? `• ${user.statusText}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all shrink-0 ${
                            isSelected
                              ? 'bg-clay-600 border-clay-600 text-white'
                              : 'border-ink-200 hover:border-clay-400'
                          }`}>
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {selectedUserIds.length === 0 && (
                  <p className="text-[11px] text-amber-600 font-medium flex items-center gap-1 mt-1">
                    <span>💡 Nhóm trò chuyện cần ít nhất 2 thành viên trở lên để bắt đầu.</span>
                  </p>
                )}
              </div>

              {/* Tin nhắn mở đầu */}
              <div>
                <label className="block text-xs font-bold text-ink-600 mb-1.5">Tin nhắn mở đầu (tùy chọn)</label>
                <textarea
                  placeholder="Nhập lời chào khởi đầu cho các thành viên trong nhóm..."
                  value={newRoomIntro}
                  onChange={e => setNewRoomIntro(e.target.value)}
                  rows={2}
                  className="w-full px-4 py-2.5 rounded-[5px] border border-ink-200 text-xs focus:ring-2 focus:ring-clay-500/20 focus:border-clay-500 outline-hidden transition-all resize-none font-medium"
                />
              </div>

              {/* Footer nút hành động */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-ink-200/70">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-[5px] text-xs font-semibold text-ink-500 hover:bg-[#F5F0E6] transition-all cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={!newRoomName.trim() || selectedUserIds.length === 0 || isCreatingRoom}
                  className="px-5 py-2.5 rounded-[5px] bg-clay-600 hover:bg-clay-700 text-white text-xs font-bold shadow-none transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5"
                >
                  {isCreatingRoom && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Tạo nhóm ngay ({selectedUserIds.length + 1} người)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Quản Lý Thành Viên Nhóm (Xem danh sách, Kick, Thêm người, Rời nhóm) */}
      {isMembersModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[#FFFDF8] rounded-[6px] max-w-lg w-full p-6 shadow-none border border-ink-200 animate-in zoom-in-95 duration-200 space-y-4 max-h-[92vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-ink-200/70 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-[6px] bg-clay-100 text-clay-700 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-ink-800 truncate max-w-[280px] sm:max-w-xs">
                    {currentThreadObj?.name}
                  </h3>
                  <p className="text-xs text-ink-400 flex items-center gap-1.5">
                    <span>{roomMembers.length || currentThreadObj?.membersCount || 1} thành viên tham gia</span>
                    {isCurrentOwner && (
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200">
                        <Crown className="w-2.5 h-2.5 text-amber-600" />
                        <span>Bạn là Trưởng nhóm</span>
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsMembersModalOpen(false);
                  setConfirmKickMember(null);
                  setConfirmLeaveGroup(false);
                }}
                className="p-1.5 rounded-[5px] hover:bg-[#F5F0E6] text-ink-300 hover:text-ink-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab điều hướng: Danh sách thành viên | Thêm thành viên */}
            <div className="flex items-center gap-1.5 p-1 bg-[#F5F0E6] rounded-[5px] text-xs font-bold shrink-0">
              <button
                type="button"
                onClick={() => setMembersModalTab('list')}
                className={`flex-1 py-1.5 rounded-[5px] text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  membersModalTab === 'list'
                    ? 'bg-[#FFFDF8] text-ink-800 shadow-none'
                    : 'text-ink-500 hover:text-ink-800'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Thành viên ({roomMembers.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setMembersModalTab('add')}
                className={`flex-1 py-1.5 rounded-[5px] text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  membersModalTab === 'add'
                    ? 'bg-[#FFFDF8] text-clay-700 shadow-none'
                    : 'text-ink-500 hover:text-ink-800'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Thêm người mới</span>
              </button>
            </div>

            {/* NỘI DUNG TAB */}
            {membersModalTab === 'list' ? (
              <div className="space-y-3 overflow-y-auto pr-1 flex-1 custom-dropdown-scroll">
                
                {/* Hộp xác nhận Kick thành viên */}
                {confirmKickMember && (
                  <div className="p-3.5 rounded-[6px] bg-rose-50 border border-rose-200 text-xs space-y-2.5 animate-in fade-in duration-150">
                    <div className="flex items-start gap-2 text-rose-800">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Xác nhận xóa thành viên khỏi nhóm?</p>
                        <p className="text-[11px] text-rose-600 mt-0.5">
                          Bạn có chắc chắn muốn kick <b>{confirmKickMember.fullName}</b> ra khỏi nhóm chat này?
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setConfirmKickMember(null)}
                        className="px-3 py-1.5 rounded-[5px] bg-[#FFFDF8] text-ink-600 hover:bg-[#F5F0E6] text-xs font-semibold border border-ink-200 cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => handleKickMember(confirmKickMember)}
                        disabled={memberActionLoadingId === confirmKickMember.userId}
                        className="px-3.5 py-1.5 rounded-[5px] bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1 disabled:opacity-50"
                      >
                        {memberActionLoadingId === confirmKickMember.userId && (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        )}
                        <span>Xác nhận Kick</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Hộp xác nhận Tự rời nhóm */}
                {confirmLeaveGroup && (
                  <div className="p-3.5 rounded-[6px] bg-amber-50 border border-amber-200 text-xs space-y-2.5 animate-in fade-in duration-150">
                    <div className="flex items-start gap-2 text-amber-800">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Xác nhận rời khỏi nhóm?</p>
                        <p className="text-[11px] text-amber-700 mt-0.5">
                          Bạn sẽ không còn nhận được tin nhắn và truy cập vào nhóm này nữa.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setConfirmLeaveGroup(false)}
                        className="px-3 py-1.5 rounded-[5px] bg-[#FFFDF8] text-ink-600 hover:bg-[#F5F0E6] text-xs font-semibold border border-ink-200 cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={handleLeaveGroup}
                        disabled={memberActionLoadingId === currentUser?.id}
                        className="px-3.5 py-1.5 rounded-[5px] bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1 disabled:opacity-50"
                      >
                        {memberActionLoadingId === currentUser?.id && (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        )}
                        <span>Rời khỏi nhóm</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Danh sách thành viên */}
                {isLoadingMembers ? (
                  <div className="py-12 text-center text-xs text-ink-300 flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-clay-600" />
                    <span>Đang tải danh sách thành viên...</span>
                  </div>
                ) : roomMembers.length === 0 ? (
                  <div className="py-12 text-center text-xs text-ink-300">
                    Chưa có thành viên nào
                  </div>
                ) : (
                  <div className="divide-y divide-ink-200/70">
                    {roomMembers.map(member => {
                      const isMe = member.userId === currentUser?.id || member.email === effectiveEmail;
                      const isOwnerRole = member.role === 'OWNER';

                      return (
                        <div
                          key={member.userId}
                          className="py-3 px-2 flex items-center justify-between gap-3 hover:bg-[#F8F4EC] rounded-[6px] transition-colors"
                        >
                          <div
                            onClick={() => {
                              if (!isMe && member.userId) {
                                setViewingProfileUserId(member.userId);
                              }
                            }}
                            title={!isMe && member.userId ? 'Xem trang cá nhân' : undefined}
                            className={`flex items-center gap-3 min-w-0 ${!isMe && member.userId ? 'cursor-pointer group' : ''}`}
                          >
                            <div className="relative shrink-0">
                              <img
                                src={member.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                                alt=""
                                className={`w-10 h-10 rounded-full object-cover ring-2 ring-slate-100 ${!isMe && member.userId ? 'group-hover:ring-clay-300 transition-all' : ''}`}
                              />
                              <span
                                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                                  member.isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                                }`}
                                title={member.isOnline ? 'Đang hoạt động' : (member.statusText || 'Ngoại tuyến')}
                              />
                              {isOwnerRole && (
                                <span className="absolute -top-1 -right-1 p-0.5 rounded-full bg-amber-500 text-white shadow-none" title="Trưởng nhóm">
                                  <Crown className="w-2.5 h-2.5" />
                                </span>
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className={`text-xs sm:text-sm font-bold text-ink-800 truncate ${!isMe && member.userId ? 'group-hover:text-clay-700 group-hover:underline' : ''}`}>
                                  {member.fullName}
                                </p>
                                {isMe && (
                                  <span className="text-[10px] font-bold text-clay-600 bg-clay-50 px-1.5 py-0.5 rounded-md border border-clay-100 shrink-0">
                                    Bạn
                                  </span>
                                )}
                                {member.isOnline && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-100">
                                    Online
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-ink-300 truncate">
                                {member.handle || member.email} {member.statusText ? `• ${member.statusText}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {/* Xem hồ sơ thành viên khác */}
                            {!isMe && member.userId && (
                              <button
                                type="button"
                                onClick={() => setViewingProfileUserId(member.userId)}
                                title="Xem trang cá nhân"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-[5px] border border-ink-200 bg-[#FFFDF8] hover:bg-clay-50 hover:border-clay-300 text-ink-600 hover:text-clay-700 text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                <UserIcon className="w-3 h-3" />
                                <span>Hồ sơ</span>
                              </button>
                            )}
                            {/* Vai trò */}
                            {isOwnerRole ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] bg-amber-50 text-amber-700 text-[11px] font-bold border border-amber-200 shadow-none">
                                <Crown className="w-3 h-3 text-amber-600" />
                                <span>Trưởng nhóm</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-[#F5F0E6] text-ink-500 text-[11px] font-medium">
                                Thành viên
                              </span>
                            )}

                            {/* Nút Kick nếu là Trưởng nhóm và đối tượng không phải là chính mình */}
                            {isCurrentOwner && !isMe && (
                              <button
                                type="button"
                                onClick={() => setConfirmKickMember(member)}
                                title="Kick khỏi nhóm"
                                className="p-1.5 rounded-[5px] text-ink-300 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                              >
                                <UserMinus className="w-4 h-4" />
                              </button>
                            )}

                            {/* Nút Rời nhóm cho chính mình */}
                            {isMe && roomMembers.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setConfirmLeaveGroup(true)}
                                title="Rời khỏi nhóm này"
                                className="p-1.5 rounded-[5px] text-ink-300 hover:text-amber-600 hover:bg-amber-50 transition-all cursor-pointer"
                              >
                                <LogOut className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* TAB THÊM THÀNH VIÊN VÀO NHÓM HIỆN TẠI */
              <div className="space-y-3.5 overflow-y-auto pr-1 flex-1 custom-dropdown-scroll">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-ink-300 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tìm theo tên hoặc email người dùng..."
                    value={addMemberSearchKeyword}
                    onChange={e => setAddMemberSearchKeyword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-[5px] bg-[#F8F4EC] border border-ink-200 text-xs focus:ring-2 focus:ring-clay-500/20 focus:border-clay-500 outline-hidden transition-all placeholder:text-ink-300"
                  />
                </div>

                {/* Huy hiệu những người đã chọn thêm */}
                {addMemberSelectedIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 p-2 bg-clay-50/50 rounded-[6px] border border-clay-100 max-h-24 overflow-y-auto">
                    {addMemberSelectedIds.map(uid => {
                      const userObj = availableUsers.find(u => u.userId === uid);
                      return (
                        <span
                          key={uid}
                          className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-[5px] bg-[#FFFDF8] border border-clay-200 text-ink-800 text-xs font-semibold shadow-none"
                        >
                          <img
                            src={userObj?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                            alt=""
                            className="w-4 h-4 rounded-full object-cover"
                          />
                          <span className="text-[11px] truncate max-w-[120px]">{userObj?.fullName || 'Thành viên'}</span>
                          <button
                            type="button"
                            onClick={() => handleToggleAddMemberSelection(uid)}
                            className="text-ink-300 hover:text-rose-500 transition-colors cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Danh sách người dùng khả dụng */}
                <div className="border border-ink-200/80 rounded-[6px] overflow-hidden bg-[#FFFDF8] max-h-52 overflow-y-auto custom-dropdown-scroll divide-y divide-ink-200/70">
                  {isLoadingAvailableUsers && availableUsers.length === 0 ? (
                    <div className="py-8 text-center text-xs text-ink-300 flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-clay-600" />
                      <span>Đang tải danh sách người dùng...</span>
                    </div>
                  ) : candidateUsersToAdd.length === 0 ? (
                    <div className="py-8 text-center text-xs text-ink-300">
                      Tất cả bạn bè/người dùng phù hợp đã ở trong nhóm
                    </div>
                  ) : (
                    candidateUsersToAdd.map(user => {
                      const isSelected = addMemberSelectedIds.includes(user.userId);
                      return (
                        <div
                          key={user.userId}
                          onClick={() => handleToggleAddMemberSelection(user.userId)}
                          className={`p-2.5 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                            isSelected ? 'bg-clay-50/60' : 'hover:bg-[#F8F4EC]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative shrink-0">
                              <img
                                src={user.avatarUrl}
                                alt=""
                                className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-ink-200"
                              />
                              <span
                                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                                  user.isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                                }`}
                                title={user.isOnline ? 'Đang hoạt động' : (user.statusText || 'Ngoại tuyến')}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-bold text-ink-800 truncate">{user.fullName}</p>
                                {user.isOnline && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-100">
                                    Online
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-ink-300 truncate">
                                {user.handle || user.email} {user.statusText ? `• ${user.statusText}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all shrink-0 ${
                            isSelected
                              ? 'bg-clay-600 border-clay-600 text-white'
                              : 'border-ink-200 hover:border-clay-400'
                          }`}>
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-ink-200/70">
                  <button
                    type="button"
                    onClick={() => setMembersModalTab('list')}
                    className="px-4 py-2 rounded-[5px] text-xs font-semibold text-ink-500 hover:bg-[#F5F0E6] transition-all cursor-pointer"
                  >
                    Quay lại
                  </button>
                  <button
                    type="button"
                    onClick={handleAddMembersToExistingGroup}
                    disabled={addMemberSelectedIds.length === 0 || isSubmittingAddMembers}
                    className="px-5 py-2.5 rounded-[5px] bg-clay-600 hover:bg-clay-700 text-white text-xs font-bold shadow-none transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5"
                  >
                    {isSubmittingAddMembers && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Thêm vào nhóm ({addMemberSelectedIds.length})</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Khung chat chính - Đồng bộ lề 2 bên mép px-4 sm:px-6 lg:px-8 xl:px-12 và bo viền chuẩn */}
      <div className={`flex-1 w-full min-h-0 overflow-hidden grid grid-cols-1 bg-[#FFFDF8] ${embedded ? '' : 'md:grid-cols-12 rounded-[6px] border border-ink-200/80 shadow-xs'}`}>

        {/* CỘT TRÁI: Hộp thư */}
        <div className={`border-ink-200/70 flex-col min-h-0 min-w-0 h-full bg-[#FFFDF8] ${embedded
          ? (showMobileChat && activeThreadId ? 'hidden' : 'flex')
          : `md:col-span-5 lg:col-span-4 xl:col-span-3 border-r ${showMobileChat ? 'hidden md:flex' : 'flex'}`}`}>
          <div className="p-3.5 sm:p-4 border-b border-ink-200/70 shrink-0 bg-[#FFFDF8]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-ink-800 truncate">Hộp thư</h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F5F0E6] text-ink-500 font-semibold border border-ink-200/60 shrink-0">
                  {filteredThreads.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className="h-8 px-2.5 sm:px-3 rounded-[5px] bg-clay-600 hover:bg-clay-700 text-[#FFFDF8] text-[11px] font-bold border border-clay-600 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                title="Tạo nhóm trò chuyện mới"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tạo nhóm</span>
              </button>
            </div>

            <div className="relative mt-3">
              <Search className="w-3.5 h-3.5 text-ink-300 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm đoạn chat, tên hoặc email..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full h-9 pl-9 pr-3 rounded-[5px] bg-[#F8F4EC] border border-ink-200 focus:border-clay-500 focus:bg-[#FFFDF8] text-xs font-medium text-ink-800 outline-none transition-colors placeholder:text-ink-300"
              />
            </div>

            <div className="flex items-center gap-4 mt-3 border-b border-ink-200/70">
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className={`pb-2 -mb-px border-b-2 text-[11px] font-bold transition-colors cursor-pointer ${
                  filterTab === 'all'
                    ? 'border-clay-600 text-clay-700'
                    : 'border-transparent text-ink-400 hover:text-ink-800'
                }`}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('group')}
                className={`pb-2 -mb-px border-b-2 text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                  filterTab === 'group'
                    ? 'border-clay-600 text-clay-700'
                    : 'border-transparent text-ink-400 hover:text-ink-800'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>Nhóm</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('direct')}
                className={`pb-2 -mb-px border-b-2 text-[11px] font-bold transition-colors cursor-pointer ${
                  filterTab === 'direct'
                    ? 'border-clay-600 text-clay-700'
                    : 'border-transparent text-ink-400 hover:text-ink-800'
                }`}
              >
                Cá nhân
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 custom-dropdown-scroll">
            {isLoadingRooms ? (
              <div className="py-14 text-center text-ink-300 text-xs space-y-2">
                <Loader2 className="w-5 h-5 animate-spin mx-auto text-clay-600" />
                <p>Đang tải cuộc trò chuyện...</p>
              </div>
            ) : filteredThreads.length === 0 && sidebarMatchedUsers.length === 0 ? (
              <div className="py-14 px-4 text-center text-ink-300 text-xs space-y-3">
                <div className="w-11 h-11 rounded-[6px] bg-clay-50 border border-clay-200 text-clay-700 flex items-center justify-center mx-auto">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <p className="font-bold text-ink-600">
                  {searchTerm.trim() ? 'Không tìm thấy kết quả phù hợp' : 'Chưa có cuộc trò chuyện'}
                </p>
                <p className="text-[10px] leading-relaxed">
                  {searchTerm.trim()
                    ? 'Thử nhập chính xác email, tên hoặc @handle khác.'
                    : 'Tạo nhóm mới hoặc bắt đầu nhắn tin từ một lịch trình.'}
                </p>
                {!searchTerm.trim() && (
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(true)}
                    className="h-8 px-3 rounded-[5px] bg-clay-50 border border-clay-300 text-clay-700 text-[10px] font-bold inline-flex items-center gap-1 hover:bg-clay-100 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Tạo nhóm</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {filteredThreads.map(thread => (
                <div
                  key={thread.id}
                  onClick={() => {
                    setActiveThreadId(thread.id);
                    setShowMobileChat(true);
                  }}
                  className={`relative p-2.5 rounded-[5px] cursor-pointer transition-colors flex items-center gap-2.5 border ${
                    activeThreadId === thread.id
                      ? 'bg-clay-50 border-clay-200'
                      : 'border-transparent hover:bg-[#F8F4EC]'
                  }`}
                >
                  {activeThreadId === thread.id && (
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-[2px] rounded-full bg-clay-600" />
                  )}

                  <div className="relative shrink-0">
                    {(thread.type === 'AI' || thread.isPinned) ? (
                      <AnimatedRobotIcon size="md" shape="circle" alt={thread.name} className="w-10 h-10" />
                    ) : (
                      <img
                        src={thread.avatar}
                        alt={thread.name}
                        className="w-10 h-10 rounded-full object-cover border border-ink-200/70"
                      />
                    )}
                    {(thread.type === 'AI' || thread.isPinned) ? null : thread.type === 'DIRECT' ? (
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#FFFDF8] ${
                          thread.isOnline ? 'bg-emerald-500' : 'bg-ink-300'
                        }`}
                        title={thread.isOnline ? 'Đang hoạt động' : (thread.statusText || 'Ngoại tuyến')}
                      />
                    ) : (
                      <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-clay-600 text-[#FFFDF8] border-2 border-[#FFFDF8] flex items-center justify-center" title="Nhóm chuyến đi">
                        <Users className="w-2 h-2" />
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h4 className="font-bold text-[12px] text-ink-800 truncate">{thread.name}</h4>
                        {(thread.type === 'AI' || thread.isPinned) && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[9px] font-bold shrink-0">
                            <Pin className="w-2.5 h-2.5 text-indigo-600" />
                            <span>Ghim</span>
                          </span>
                        )}
                      </div>
                      <span className="text-[9px] text-ink-300 shrink-0">{thread.time}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className="text-[10.5px] text-ink-400 truncate">{formatLastMsgPreview(thread.lastMsg)}</p>
                      {thread.unread > 0 && (
                        <span className="min-w-4 h-4 px-1 rounded-[3px] bg-clay-600 text-[#FFFDF8] text-[9px] font-bold flex items-center justify-center shrink-0">
                          {thread.unread}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                ))}

                {searchTerm.trim() && (
                  <div className="mt-3 pt-2.5 border-t border-ink-200/70">
                    <div className="px-2 pb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-ink-400">
                      <span>Người dùng theo tên / email</span>
                      {isLoadingAvailableUsers && <Loader2 className="w-3 h-3 animate-spin text-clay-600" />}
                    </div>
                    {sidebarMatchedUsers.length === 0 && !isLoadingAvailableUsers ? (
                      <p className="px-2 py-2 text-[11px] text-ink-400">
                        Không có người dùng nào khớp "{searchTerm.trim()}".
                      </p>
                    ) : (
                      sidebarMatchedUsers.map(u => {
                        const isStarting = startingDirectUserId === u.userId;
                        return (
                          <div
                            key={`user-search-${u.userId}`}
                            onClick={() => handleStartDirectChat(u)}
                            className="p-2 rounded-[5px] hover:bg-[#F8F4EC] border border-transparent hover:border-ink-200/60 cursor-pointer flex items-center gap-2.5 transition-colors"
                          >
                            <div className="relative shrink-0">
                              <img
                                src={u.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                                alt={u.fullName}
                                className="w-9 h-9 rounded-full object-cover border border-ink-200"
                              />
                              {u.isOnline && (
                                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#FFFDF8]" />
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="text-[12px] font-bold text-ink-800 truncate">{u.fullName}</div>
                              <div className="text-[10.5px] text-ink-400 truncate">
                                {u.email || (u.handle ? `@${u.handle.replace(/^@/, '')}` : 'Người dùng Wayfare')}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setViewingProfileUserId(u.userId);
                                }}
                                title="Xem trang cá nhân"
                                className="w-7 h-7 rounded-[4px] border border-ink-200 bg-[#FFFDF8] hover:bg-clay-50 hover:border-clay-300 text-ink-600 hover:text-clay-700 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <UserIcon className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isStarting}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleStartDirectChat(u);
                                }}
                                title="Nhắn tin ngay"
                                className="h-7 px-2 rounded-[4px] bg-clay-600 hover:bg-clay-700 text-[#FFFDF8] text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
                              >
                                {isStarting ? <Loader2 className="w-3 h-3 animate-spin" /> : <MessageSquare className="w-3 h-3" />}
                                <span>Nhắn</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* CỘT PHẢI: Nội dung hội thoại */}
        <div className={`flex-col min-h-0 min-w-0 h-full bg-[#FFFDF8] ${embedded
          ? (showMobileChat && activeThreadId ? 'flex' : 'hidden')
          : `md:col-span-7 lg:col-span-8 xl:col-span-9 ${!showMobileChat ? 'hidden md:flex' : 'flex'}`}`}>
          {currentThreadObj ? (
            <>
              {/* Header phòng chat */}
              <div className={`${embedded ? 'px-3 py-2' : 'px-4 sm:px-5 py-3'} border-b border-ink-200/70 flex items-center justify-between gap-2 shrink-0 bg-[#FFFDF8]`}>
                <div className="flex flex-1 items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileChat(false);
                      if (embedded) {
                        setActiveThreadId(null);
                        setMessages([]);
                      }
                    }}
                    aria-label="Quay lại danh sách trò chuyện"
                    title="Quay lại danh sách trò chuyện"
                    className={`${embedded ? 'w-11 h-11' : 'md:hidden w-8 h-8'} rounded-[5px] border border-ink-200 bg-[#F8F4EC] text-ink-500 hover:text-clay-700 flex items-center justify-center cursor-pointer shrink-0`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  {(currentThreadObj?.type === 'AI' || currentThreadObj?.isPinned) ? (
                    <AnimatedRobotIcon size="md" shape="circle" alt="Trợ lý Wayfare" />
                  ) : (
                    <img
                      src={currentThreadObj?.avatar || 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=150&q=80'}
                      alt=""
                      onClick={() => {
                        if (currentThreadObj?.type === 'DIRECT' && directPartner?.userId) {
                          setViewingProfileUserId(directPartner.userId);
                        }
                      }}
                      title={currentThreadObj?.type === 'DIRECT' && directPartner?.userId ? 'Xem trang cá nhân' : undefined}
                      className={`w-9 h-9 rounded-full object-cover border border-ink-200 shrink-0 ${
                        currentThreadObj?.type === 'DIRECT' && directPartner?.userId ? 'cursor-pointer hover:ring-2 hover:ring-clay-300 transition-all' : ''
                      }`}
                    />
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3
                        onClick={() => {
                          if (currentThreadObj?.type === 'DIRECT' && directPartner?.userId) {
                            setViewingProfileUserId(directPartner.userId);
                          }
                        }}
                        title={currentThreadObj?.type === 'DIRECT' && directPartner?.userId ? 'Xem trang cá nhân' : undefined}
                        className={`font-bold text-xs sm:text-sm text-ink-800 truncate ${
                          currentThreadObj?.type === 'DIRECT' && directPartner?.userId ? 'cursor-pointer hover:text-clay-700 hover:underline' : ''
                        }`}
                      >
                        {currentThreadObj?.name}
                      </h3>
                      {currentThreadObj?.type === 'DIRECT' && directPartner?.userId && (
                        <button
                          type="button"
                          onClick={() => setViewingProfileUserId(directPartner.userId)}
                          title="Xem trang cá nhân"
                          className="px-1.5 py-0.5 rounded-[4px] border border-ink-200 bg-[#F8F4EC] hover:bg-clay-50 hover:border-clay-300 text-ink-600 hover:text-clay-700 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                        >
                          <UserIcon className="w-2.5 h-2.5" />
                          <span>Hồ sơ</span>
                        </button>
                      )}
                    </div>
                    <div className="text-[10px] text-ink-400 flex items-center gap-1.5 mt-0.5 min-w-0">
                      {currentThreadObj?.type === 'AI' || currentThreadObj?.isPinned ? (
                        <span className="text-indigo-700 font-bold flex items-center gap-1 min-w-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                          <span className="truncate">Trợ lý du lịch AI • Luôn trực tuyến</span>
                        </span>
                      ) : currentThreadObj?.type === 'DIRECT' ? (
                        currentThreadObj?.isOnline ? (
                          <span className="text-emerald-700 font-bold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Đang hoạt động</span>
                          </span>
                        ) : (
                          <span className="font-medium flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-ink-300" />
                            <span>{currentThreadObj?.statusText || 'Ngoại tuyến'}</span>
                          </span>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={handleOpenMembersModal}
                          className="text-clay-700 hover:text-clay-800 font-bold flex items-center gap-1 cursor-pointer transition-colors"
                          title="Xem danh sách thành viên nhóm"
                        >
                          <Users className="w-3 h-3" />
                          <span>Nhóm chuyến đi</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {currentThreadObj?.type === 'GROUP' && (
                    <button
                      type="button"
                      onClick={handleOpenMembersModal}
                      title="Xem danh sách & quản lý thành viên nhóm"
                      className={`${embedded ? 'h-11 min-w-11 px-2' : 'h-8 px-2.5'} rounded-[5px] bg-[#F8F4EC] hover:bg-clay-50 text-ink-600 hover:text-clay-700 text-[10px] font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 border border-ink-200`}
                    >
                      <Users className="w-3.5 h-3.5 text-clay-600" />
                      <span>{currentThreadObj?.membersCount || 1}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteRoom(currentThreadObj.id)}
                    title="Xóa cuộc trò chuyện này"
                    className={`${embedded ? 'w-11 h-11' : 'w-8 h-8'} rounded-[5px] text-ink-300 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer flex items-center justify-center`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Banner ghim lịch trình gắn với nhóm chat chuyến đi */}
              {currentThreadObj?.itineraryId && (
                <div className={`${embedded ? 'px-3 py-2' : 'px-4 sm:px-6 py-2.5'} bg-amber-50/90 border-b border-amber-200/80 flex items-center justify-between gap-2 shrink-0`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-[4px] bg-clay-600 text-white flex items-center justify-center shrink-0">
                      <Pin className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-clay-700 leading-tight">
                        Lịch trình đã ghim
                      </p>
                      <p className="text-xs font-extrabold text-ink-900 truncate">
                        {currentThreadObj.itineraryTitle || 'Xem lịch trình chuyến đi'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenChatItinerary({
                      id: currentThreadObj.itineraryId,
                      title: currentThreadObj.itineraryTitle,
                    })}
                    className="h-7 px-2.5 rounded-[5px] bg-[#FFFDF8] hover:bg-clay-600 text-clay-700 hover:text-white border border-clay-300 text-[11px] font-bold shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1"
                  >
                    <Compass className="w-3 h-3" />
                    <span>Xem lịch trình</span>
                  </button>
                </div>
              )}

              {/* Lịch sử tin nhắn */}
              <div ref={chatScrollContainerRef} onScroll={handleChatScroll} className={`flex-1 min-h-0 min-w-0 overflow-y-auto ${embedded ? 'px-3' : 'px-4 sm:px-6'} py-4 space-y-3 bg-[#F8F4EC] custom-dropdown-scroll`}>
                {isLoadingMessages ? (
                  <div className="py-20 text-center text-ink-300 text-xs space-y-2">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto text-clay-600" />
                    <p>Đang tải tin nhắn...</p>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-20 text-center text-ink-300 text-xs space-y-1">
                    <p className="font-bold text-ink-600">Chưa có tin nhắn nào</p>
                    <p>Gửi lời chào hoặc một tấm ảnh để bắt đầu.</p>
                  </div>
                ) : (
                  messages.map(msg => {
                    const isMe = isMessageFromMe(msg);
                    const sharedLink = msg.messageType === 'TEXT' ? readSharedLink(msg.content) : null;
                    if (msg.messageType === 'SYSTEM') {
                      return (
                        <div key={msg.id} className="flex justify-center my-1">
                          <span className="px-2.5 py-1 rounded-[5px] bg-[#FFFDF8] border border-ink-200/70 text-ink-400 text-[10px] font-medium flex items-center gap-1.5">
                            <Shield className="w-3 h-3 text-clay-600 shrink-0" />
                            <span>{msg.content}</span>
                            <span className="text-ink-300">· {msg.time}</span>
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msg.id}
                        className={`group flex gap-2 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                      >
                        {!isMe && (
                          (currentThreadObj?.type === 'AI' || currentThreadObj?.isPinned || msg.senderEmail === 'assistant@wayfare.com') ? (
                            <AnimatedRobotIcon size="xs" shape="circle" showAura={false} alt="" className="mt-1" />
                          ) : (
                            <img
                              src={msg.senderAvatar || currentThreadObj?.avatar}
                              alt=""
                              className="w-7 h-7 rounded-full object-cover shrink-0 mt-1 border border-ink-200/70"
                            />
                          )
                        )}

                        <div className={`min-w-0 ${embedded ? 'max-w-[85%] [overflow-wrap:anywhere] [&_img]:max-w-full [&_video]:max-w-full' : 'max-w-[82%] sm:max-w-[70%]'} flex flex-col gap-1 ${isMe ? 'items-end' : 'items-start'}`}>
                          {!isMe && (
                            <span className="text-[9px] font-bold text-ink-400 px-0.5">
                              {msg.senderName}
                            </span>
                          )}

                          {msg.messageType === 'IMAGE' ? (
                            <div className="relative overflow-hidden rounded-[6px] border border-ink-200/80 bg-[#FFFDF8]">
                              <img
                                src={msg.content}
                                alt="Ảnh chia sẻ"
                                className="max-w-[260px] sm:max-w-xs max-h-64 rounded-[6px] object-cover cursor-pointer"
                                onClick={() => setPreviewMediaUrl(msg.content)}
                              />
                              {msg.isPending && (
                                <div className="absolute inset-0 bg-ink-900/60 flex items-center justify-center text-[#FFFDF8] text-[10px] font-bold gap-1.5">
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Đang tải...</span>
                                </div>
                              )}
                            </div>
                          ) : msg.messageType === 'VIDEO' ? (
                            <div className="rounded-[6px] overflow-hidden border border-ink-800 max-w-[280px] sm:max-w-xs bg-ink-950 relative">
                              <video
                                controls
                                src={msg.content}
                                className="w-full max-h-64 object-contain rounded-[6px]"
                                preload="metadata"
                              />
                              {msg.isPending && (
                                <div className="absolute inset-0 bg-ink-900/60 flex items-center justify-center text-[#FFFDF8] text-[10px] font-bold gap-1.5">
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Đang tải video...</span>
                                </div>
                              )}
                            </div>
                          ) : msg.messageType === 'AUDIO' ? (
                            <AudioMessagePlayer src={msg.content} isMe={isMe} />
                          ) : msg.messageType === 'FILE' ? (
                            <FileAttachmentBubble src={msg.content} isMe={isMe} />
                          ) : msg.messageType === 'ITINERARY' ? (
                            <ItineraryMessageBubble
                              content={msg.content}
                              isMe={isMe}
                              onViewItinerary={handleOpenChatItinerary}
                            />
                          ) : sharedLink ? (
                            <button
                              type="button"
                              onClick={() => navigate(sharedLink.path)}
                              className={`flex min-h-11 max-w-full items-center gap-3 rounded-[6px] border px-3.5 py-3 text-left text-xs font-semibold [overflow-wrap:anywhere] transition-colors ${isMe ? 'border-clay-600 bg-clay-600 text-white hover:bg-clay-700' : 'border-ink-200 bg-white text-ink-800 hover:bg-ink-50'}`}
                              aria-label={`Mở ${sharedLink.title}`}
                            >
                              <FileText className="h-5 w-5 shrink-0" />
                              <span className="min-w-0">{sharedLink.title}</span>
                            </button>
                          ) : msg.messageType === 'AI_RICH' || (!isMe && (currentThreadObj?.type === 'AI' || msg.senderEmail === 'assistant@wayfare.com') && msg.messageType === 'TEXT') ? (
                            <AiRichMessageBubble
                              msg={msg}
                              effectiveEmail={effectiveEmail}
                              toast={toast}
                              navigate={navigate}
                              onQuickReply={sendQuickPromptText}
                              animateReply={animatedAiMessageIds.has(String(msg.id))}
                              onReplyAnimationComplete={() => {
                                setAnimatedAiMessageIds(prev => {
                                  if (!prev.has(String(msg.id))) return prev;
                                  const next = new Set(prev);
                                  next.delete(String(msg.id));
                                  return next;
                                });
                                const container = chatScrollContainerRef.current;
                                if (!container || container.scrollHeight - container.scrollTop - container.clientHeight < 180) {
                                  scrollToBottom(false);
                                }
                              }}
                            />
                          ) : /https?:\/\/[^\s<>"']+/i.test(String(msg.content || '')) ? (
                            <ChatLinkMessage
                              content={msg.content}
                              isMe={isMe}
                              onNavigate={(path) => navigate(path)}
                            />
                          ) : (
                            <ExpandableTextBubble content={msg.content} isMe={isMe} />
                          )}

                          <div className="flex items-center gap-1 text-[9px] text-ink-300 px-0.5">
                            <span>{msg.time}</span>
                            {isMe && (
                              msg.isPending ? (
                                <Loader2 className="w-2.5 h-2.5 animate-spin text-ink-400" />
                              ) : msg.isRead ? (
                                <span className="flex items-center gap-0.5 text-blue-500 font-medium" title="Đã xem">
                                  <CheckCheck className="w-3.5 h-3.5 text-blue-500" />
                                  <span className="text-[9px]">Đã xem</span>
                                </span>
                              ) : (
                                <span className="flex items-center gap-0.5 text-ink-400" title="Đã gửi">
                                  <Check className="w-3.5 h-3.5 text-ink-400" />
                                  <span className="text-[9px]">Đã gửi</span>
                                </span>
                              )
                            )}
                          </div>
                        </div>

                        {/* Hover Actions: Copy & Delete (vertical stack) */}
                        <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex flex-col items-center gap-1 self-center shrink-0">
                          {msg.messageType !== 'IMAGE' && msg.messageType !== 'VIDEO' && msg.messageType !== 'AUDIO' && msg.messageType !== 'FILE' && (
                            <button
                              type="button"
                              onClick={() => handleCopyMessageText(msg)}
                              title="Sao chép tin nhắn"
                              className="w-7 h-7 rounded-full bg-[#FFFDF8] hover:bg-[#F8F4EC] border border-ink-200/80 text-ink-500 hover:text-ink-800 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isMe && !msg.isPending && msg.id != null && (
                            <button
                              type="button"
                              onClick={() => handleDeleteChatMessage(msg)}
                              title="Xóa tin nhắn"
                              className="w-7 h-7 rounded-full bg-[#FFFDF8] hover:bg-rose-50 border border-ink-200/80 hover:border-rose-200 text-ink-500 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Thanh tiến trình tải media */}
              {isUploading && (
                <div className="mx-3 mt-2 p-2.5 rounded-[5px] bg-clay-50 border border-clay-200 flex items-center gap-2 text-[11px] text-clay-800 font-semibold">
                  <Loader2 className="w-4 h-4 animate-spin text-clay-600 shrink-0" />
                  <span className="truncate">{uploadProgressText}</span>
                </div>
              )}

              <input
                type="file"
                ref={fileInputRef}
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.zip"
                onChange={handleFileUpload}
                className="hidden"
              />

              {/* Typing indicator bubble */}
              {Object.keys(typingUsers).length > 0 && (
                <div className="px-4 py-1.5 flex items-center gap-2 bg-[#FAF7F0] border-t border-ink-100/90 shrink-0">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFDF8] border border-ink-200/60 shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-clay-500 animate-bounce [animation-delay:-0.3s]"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-clay-500 animate-bounce [animation-delay:-0.15s]"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-clay-500 animate-bounce"></span>
                    <span className="ml-1 text-[11px] font-medium text-ink-600 italic">
                      {Object.keys(typingUsers).includes('assistant@wayfare.com')
                        ? 'Trợ lý Wayfare đang đọc dữ liệu và phân tích...'
                        : `${Object.values(typingUsers).map(u => u.userName).join(', ')} đang soạn tin...`}
                    </span>
                  </div>
                </div>
              )}

              {isRecording ? (
                <div className="border-t border-ink-200/70 p-3 flex items-center gap-2 bg-[#FFFDF8] shrink-0">
                  <div className="flex-1 h-10 min-w-0 flex items-center gap-2 px-3 rounded-[5px] bg-rose-50 border border-rose-200 text-rose-700">
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                    <span className="text-[11px] font-bold shrink-0">Đang ghi âm</span>
                    <span className="font-mono text-xs font-black">
                      {Math.floor(recordingDuration / 60)}:{String(recordingDuration % 60).padStart(2, '0')}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleCancelRecording}
                    className="w-9 h-9 rounded-[5px] bg-[#F8F4EC] hover:bg-rose-50 text-ink-400 hover:text-rose-600 border border-ink-200 hover:border-rose-200 transition-colors cursor-pointer shrink-0 flex items-center justify-center"
                    title="Hủy ghi âm"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleStopAndSendRecording}
                    disabled={isUploading}
                    className="h-9 px-3.5 rounded-[5px] bg-clay-600 hover:bg-clay-700 disabled:opacity-40 text-[#FFFDF8] text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Gửi</span>
                  </button>
                </div>
              ) : (
                <div className="border-t border-ink-200/70 bg-[#FFFDF8] shrink-0">
                  {/* Thanh gợi ý thao tác & câu hỏi nhanh (Quick Prompts) cho Trợ lý Wayfare VIP */}
                  {(currentThreadObj?.type === 'AI' || currentThreadObj?.isPinned) && (
                    <div className="px-3 pt-2.5 pb-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-ink-200/40">
                      {[
                        { label: '✨ Tạo lịch trình mới', text: 'Gợi ý và tạo giúp mình một lịch trình du lịch nổi bật 3 ngày 2 đêm' },
                        { label: '📋 Lịch trình của tôi', text: 'Xem danh sách lịch trình hiện tại của tôi để sửa hoặc xóa' },
                        { label: '❤️ Địa điểm đã lưu', text: 'Xem các địa điểm tôi đã lưu trong danh sách yêu thích' },
                        { label: '🗺️ Điểm đến nổi bật', text: 'Gợi ý các địa điểm du lịch được đánh giá cao nhất hiện có' },
                        { label: '✏️ Sửa / thêm điểm dừng', text: 'Giúp tôi thêm điểm dừng mới vào lịch trình gần nhất' }
                      ].map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => sendQuickPromptText(item.text)}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-clay-50 hover:bg-clay-100 text-clay-800 border border-clay-200 whitespace-nowrap transition-colors cursor-pointer shrink-0 shadow-2xs"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={handleSendMessage}
                    className={`p-3 flex items-center gap-1.5 ${embedded ? 'flex-wrap' : ''}`}
                  >
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => fileInputRef.current?.click()}
                      title="Đính kèm ảnh, video hoặc tệp tài liệu"
                      className={`${embedded ? 'w-11 h-11' : 'w-8 h-8 sm:w-9 sm:h-9'} rounded-[5px] text-ink-400 hover:text-clay-700 hover:bg-[#F8F4EC] transition-colors cursor-pointer disabled:opacity-40 shrink-0 flex items-center justify-center`}
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={handleStartRecording}
                      title="Ghi âm tin nhắn thoại"
                      className={`${embedded ? 'w-11 h-11' : 'w-8 h-8 sm:w-9 sm:h-9'} rounded-[5px] text-ink-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-40 shrink-0 flex items-center justify-center`}
                    >
                      <Mic className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => setIsItineraryPickerOpen(true)}
                      title="Gửi lịch trình vào cuộc trò chuyện"
                      className={`${embedded ? 'w-11 h-11' : 'w-8 h-8 sm:w-9 sm:h-9'} rounded-[5px] text-clay-600 hover:bg-clay-50 transition-colors cursor-pointer disabled:opacity-40 shrink-0 flex items-center justify-center`}
                    >
                      <Route className="w-4 h-4" />
                    </button>

                    <input
                      type="text"
                      placeholder={
                        currentThreadObj?.type === 'AI' || currentThreadObj?.isPinned
                          ? 'Hỏi Trợ lý Wayfare về điểm đến, ẩm thực, lịch trình...'
                          : currentThreadObj?.type === 'DIRECT'
                          ? `Nhắn tin cho ${currentThreadObj.name}...`
                          : 'Nhập tin nhắn...'
                      }
                      value={inputText}
                      onChange={handleInputChange}
                      disabled={isUploading}
                      className={`${embedded ? 'order-first w-full h-11' : 'flex-1 h-10'} min-w-0 px-3 rounded-[5px] border border-ink-200 text-xs text-ink-800 outline-none focus:border-clay-500 focus:bg-[#FFFDF8] bg-[#F8F4EC] transition-colors font-medium placeholder:text-ink-300 disabled:opacity-60`}
                    />

                    <button
                      type="submit"
                      aria-label="Gửi tin nhắn"
                      disabled={!inputText.trim() || isUploading}
                      className={`${embedded ? 'ml-auto w-11 h-11' : 'h-10 px-3 sm:px-4'} rounded-[5px] bg-clay-600 hover:bg-clay-700 disabled:opacity-40 disabled:cursor-not-allowed text-[#FFFDF8] text-xs font-bold shrink-0 transition-colors flex items-center justify-center gap-1.5 cursor-pointer`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      {!embedded && <span className="hidden sm:inline">Gửi</span>}
                    </button>
                  </form>
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-4 bg-[#F8F4EC]">
              <div className="w-12 h-12 rounded-[6px] bg-clay-50 border border-clay-200 text-clay-700 flex items-center justify-center">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div className="max-w-sm space-y-1.5">
                <h3 className="font-display text-lg font-bold text-ink-800">
                  Bắt đầu trò chuyện
                </h3>
                <p className="text-xs text-ink-400 leading-relaxed">
                  Chọn một cuộc trò chuyện ở bên trái, hoặc tạo nhóm mới cho chuyến đi tiếp theo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className="h-9 px-4 rounded-[5px] bg-clay-600 hover:bg-clay-700 text-[#FFFDF8] text-xs font-bold border border-clay-600 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo nhóm mới</span>
              </button>
            </div>
          )}
        </div>

      </div>

      {/* Modal Chọn Lịch Trình AI để gửi vào cuộc trò chuyện */}
      <ItineraryPickerModal
        isOpen={isItineraryPickerOpen}
        onClose={() => setIsItineraryPickerOpen(false)}
        onSelectItinerary={handleSendItinerary}
      />
      {viewingProfileUserId && (
        <UserProfileModal
          userId={viewingProfileUserId}
          onClose={() => setViewingProfileUserId(null)}
        />
      )}
      {viewingItinerary && (
        <ItineraryDetailModal
          itinerary={viewingItinerary}
          onClose={() => setViewingItinerary(null)}
          onUpdate={(updated) => setViewingItinerary(updated)}
        />
      )}
      </div>
    </div>
  );
};

export default MessagesPage;
