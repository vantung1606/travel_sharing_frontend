import React, { useState, useEffect, useRef } from 'react';
import { useCommunityRealtime } from '../../hooks/useCommunityRealtime';
import { X, Heart, MessageCircle, Share2, Bookmark, MapPin, Sparkles, Route, Eye, Send, Loader2, Lock, Globe, Tag, ChevronLeft, ChevronRight, ArrowRight, Maximize2, UserPlus, UserCheck, CornerDownRight, MoreHorizontal, Copy, Flag, Trash2, AtSign, MessageSquare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { postApi, userApi } from '../../services/api';
import { useToast } from '../common/Toast';
import { useConfirm } from '../common/ConfirmModal';
import { useApp } from '../../context/AppContext';
import { ShareModal } from './ShareModal';
import { ReportPostModal } from './ReportPostModal';
import { ImageLightboxModal } from './ImageLightboxModal';
import { PlaceAttachCard } from './PlaceAttachCard';
import { PostLikersModal } from './PostLikersModal';
import { MentionSuggestionsDropdown, renderTextWithMentions } from './MentionSuggestions';
import { RichPostContent } from './RichTextToolbar';
import { formatDisplayDateTime, formatDisplayTimeAgo } from '../../utils/dateUtils';

export const PostDetailModal = ({
  postId,
  post: initialPost,
  onClose,
  onAuthorClick,
  onSelectItinerary,
  onPostUpdated,
  onReportPost
}) => {
  const [post, setPost] = useState(initialPost || null);
  const [loading, setLoading] = useState(!initialPost && !!postId);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isLiked, setIsLiked] = useState(initialPost?.isLiked || false);
  const [likeCount, setLikeCount] = useState(initialPost?.likeCount || 0);
  const [likeLoading, setLikeLoading] = useState(false);
  const [showLikersModal, setShowLikersModal] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(Boolean(initialPost?.isBookmarked));
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const commentInputRef = useRef(null);
  const [followingUsers, setFollowingUsers] = useState([]);
  const [commentMentionState, setCommentMentionState] = useState({ isOpen: false, query: '', cursorIndex: -1 });
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isFollowingAuthor, setIsFollowingAuthor] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [isPostMenuOpen, setIsPostMenuOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const postMenuRef = useRef(null);

  const toast = useToast();
  const confirm = useConfirm();
  const { currentUser, isLoggedIn, setIsAuthModalOpen, setAuthMode } = useApp();

  // Require auth guard helper for guests
  const requireAuth = (actionName = 'thực hiện thao tác này') => {
    if (!isLoggedIn) {
      toast.showInfo(`Vui lòng đăng nhập để ${actionName}!`);
      setAuthMode('login');
      setIsAuthModalOpen(true);
      return false;
    }
    return true;
  };

  const effectivePostId = post?.id || postId;
  const effectiveAuthorId = post?.authorId || post?.author?.id || post?.userId || post?.author?.userId || post?.creatorId;

  const navigate = useNavigate();

  const handleStartChatWithAuthor = () => {
    if (!requireAuth(`nhắn tin với ${authorName}`)) return;
    if (typeof onClose === 'function') onClose();
    const params = new URLSearchParams({
      userId: effectiveAuthorId,
      name: authorName,
      avatar: authorAvatar
    }).toString();
    navigate(`/messages?${params}`);
  };

  // Click outside to close post menu
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (postMenuRef.current && !postMenuRef.current.contains(e.target)) {
        setIsPostMenuOpen(false);
      }
    };
    if (isPostMenuOpen) {
      document.addEventListener('click', handleClickOutside);
    }
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isPostMenuOpen]);

  // Check follow status for author
  useEffect(() => {
    let isMounted = true;
    if (effectiveAuthorId && isLoggedIn) {
      userApi
        .getFollowingIds()
        .then(ids => {
          if (isMounted && Array.isArray(ids)) {
            setIsFollowingAuthor(ids.includes(Number(effectiveAuthorId)));
          }
        })
        .catch(err => console.warn('Lỗi kiểm tra trạng thái follow:', err));
    }
    return () => {
      isMounted = false;
    };
  }, [effectiveAuthorId, isLoggedIn]);

  const handleToggleFollowAuthor = async () => {
    if (!requireAuth('theo dõi tác giả')) return;
    if (!effectiveAuthorId || followLoading) return;
    try {
      setFollowLoading(true);
      const res = await userApi.toggleFollow(effectiveAuthorId);
      setIsFollowingAuthor(res?.isFollowing);
      if (res?.isFollowing) {
        toast.showSuccess(`Đã theo dõi ${authorName}! ✨`);
      } else {
        toast.showInfo(`Đã hủy theo dõi ${authorName}`);
      }
      window.dispatchEvent(new CustomEvent('wayfare_follow_changed'));
    } catch (err) {
      toast.showError('Thao tác theo dõi thất bại: ' + err.message);
    } finally {
      setFollowLoading(false);
    }
  };

  // Load following users (only people current user follows can be tagged)
  useEffect(() => {
    if (!isLoggedIn) {
      setFollowingUsers([]);
      return;
    }
    const myUserId = currentUser?.id || currentUser?.userId;
    const myEmail = currentUser?.email;
    const loadFollowing = () => {
      userApi
        .getFollowing(myUserId, myEmail)
        .then(list => {
          if (Array.isArray(list)) setFollowingUsers(list);
        })
        .catch(err => console.warn('Lỗi khi tải danh sách người theo dõi để gắn thẻ:', err));
    };
    loadFollowing();
    window.addEventListener('wayfare_follow_changed', loadFollowing);
    return () => window.removeEventListener('wayfare_follow_changed', loadFollowing);
  }, [isLoggedIn, currentUser]);

  // Handle @mention typing in Comments
  const handleCommentInputChange = (e) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart;
    setCommentInput(val);
    const textBefore = val.slice(0, cursor);
    const match = textBefore.match(/@([^\s@]*)$/);
    if (match) {
      setCommentMentionState({
        isOpen: true,
        query: match[1],
        cursorIndex: match.index
      });
    } else {
      setCommentMentionState({ isOpen: false, query: '', cursorIndex: -1 });
    }
  };

  const handleSelectCommentMention = (user) => {
    const userName = user.fullName || user.name || 'user';
    const tag = `@${userName} `;
    let newText = '';
    if (commentMentionState.cursorIndex >= 0) {
      const before = commentInput.slice(0, commentMentionState.cursorIndex);
      const after = commentInput.slice(commentMentionState.cursorIndex + 1 + commentMentionState.query.length);
      newText = `${before}${tag}${after}`;
    } else {
      newText = commentInput ? `${commentInput} ${tag}` : tag;
    }
    setCommentInput(newText);
    setCommentMentionState({ isOpen: false, query: '', cursorIndex: -1 });
    setTimeout(() => commentInputRef.current?.focus(), 50);
  };

  // Load post details if only postId is provided
  useEffect(() => {
    let isMounted = true;
    if (postId && !initialPost) {
      setLoading(true);
      postApi
        .getPostById(postId)
        .then(data => {
          if (isMounted && data) {
            setPost(data);
            setIsLiked(data.isLiked || false);
            setLikeCount(data.likeCount || 0);
            if (data.isBookmarked !== undefined) {
              setIsBookmarked(Boolean(data.isBookmarked));
            }
          }
        })
        .catch(err => {
          console.error('Lỗi khi tải chi tiết bài viết:', err);
          toast.showError('Không thể tải bài viết: ' + err.message);
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [postId, initialPost]);

  // Load comments
  useEffect(() => {
    let isMounted = true;
    if (effectivePostId) {
      setLoadingComments(true);
      postApi
        .getComments(effectivePostId)
        .then(data => {
          if (isMounted) setComments(data || []);
        })
        .catch(err => {
          console.warn('Lỗi khi tải bình luận:', err);
        })
        .finally(() => {
          if (isMounted) setLoadingComments(false);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [effectivePostId]);

  // Realtime: sync comments & counters when other users interact with this post
  useCommunityRealtime((event) => {
    if (!effectivePostId || Number(event?.postId) !== Number(effectivePostId)) return;
    const isMine = Boolean(currentUser?.email) && event.actorEmail === currentUser.email;

    if (event.type === 'COMMENT_ADDED' || event.type === 'COMMENT_DELETED') {
      if (typeof event.commentCount === 'number') {
        setPost(prev => (prev ? { ...prev, commentCount: event.commentCount } : prev));
      }
      if (isMine) return; // own action already applied locally
      postApi
        .getComments(effectivePostId)
        .then(data => {
          setComments(data || []);
          if (event.type === 'COMMENT_ADDED') toast.showInfo('💬 Có bình luận mới vừa được thêm');
        })
        .catch(err => console.warn('[Realtime] Lỗi đồng bộ bình luận:', err));
    } else if (event.type === 'LIKE_CHANGED' && !isMine && event.likeCount !== undefined && event.likeCount !== null) {
      setLikeCount(Number(event.likeCount));
    }
  });

  // Check bookmark status if not provided initially
  useEffect(() => {
    let isMounted = true;
    if (effectivePostId && initialPost?.isBookmarked === undefined) {
      postApi
        .getBookmarkedPostIds()
        .then(ids => {
          if (isMounted && Array.isArray(ids)) {
            setIsBookmarked(ids.map(Number).includes(Number(effectivePostId)));
          }
        })
        .catch(err => console.warn('Lỗi kiểm tra bookmark modal:', err));
    }
    return () => {
      isMounted = false;
    };
  }, [effectivePostId, initialPost?.isBookmarked]);

  const handleToggleBookmark = async () => {
    if (!requireAuth('lưu bài viết')) return;
    if (!effectivePostId || bookmarkLoading) return;
    try {
      setBookmarkLoading(true);
      const res = await postApi.toggleBookmark(effectivePostId, currentUser?.email);
      const newStatus = res?.isBookmarked !== undefined ? res.isBookmarked : !isBookmarked;
      setIsBookmarked(newStatus);
      if (newStatus) {
        if (toast?.showSuccess) toast.showSuccess('Đã lưu bài viết vào Bộ sưu tập cá nhân ⭐');
        else if (toast?.success) toast.success('Đã lưu bài viết vào Bộ sưu tập cá nhân ⭐');
      } else {
        if (toast?.showInfo) toast.showInfo('Đã bỏ lưu bài viết khỏi bộ sưu tập');
        else if (toast?.info) toast.info('Đã bỏ lưu bài viết khỏi bộ sưu tập');
      }
      if (onPostUpdated) {
        onPostUpdated(effectivePostId, { isBookmarked: newStatus });
      }
    } catch (err) {
      if (toast?.showError) toast.showError('Thao tác lưu bài viết thất bại: ' + (err.message || 'Lỗi kết nối'));
      else if (toast?.error) toast.error('Thao tác lưu bài viết thất bại: ' + (err.message || 'Lỗi kết nối'));
    } finally {
      setBookmarkLoading(false);
    }
  };

  // Toggle Like
  const handleToggleLike = async () => {
    if (!requireAuth('thích bài viết')) return;
    if (!effectivePostId || likeLoading) return;
    const wasLiked = isLiked;
    const prevCount = likeCount;
    try {
      setLikeLoading(true);
      const nextLiked = !wasLiked;
      setIsLiked(nextLiked);
      setLikeCount(nextLiked ? prevCount + 1 : Math.max(0, prevCount - 1));

      const res = await postApi.toggleLike(effectivePostId, currentUser?.email);
      const finalLiked = res?.isLiked !== undefined ? res.isLiked : nextLiked;
      const finalCount = res?.likeCount !== undefined ? res.likeCount : (nextLiked ? prevCount + 1 : Math.max(0, prevCount - 1));

      setIsLiked(finalLiked);
      setLikeCount(finalCount);

      if (typeof onPostUpdated === 'function') {
        onPostUpdated(effectivePostId, { isLiked: finalLiked, likeCount: finalCount });
      }
    } catch (err) {
      // Revert on error
      setIsLiked(wasLiked);
      setLikeCount(prevCount);
      toast.showError('Thao tác thích bài viết thất bại: ' + err.message);
    } finally {
      setLikeLoading(false);
    }
  };

  // Add Comment or Reply
  const handleAddComment = async e => {
    e.preventDefault();
    if (!requireAuth('bình luận bài viết')) return;
    if (!commentInput.trim() || submittingComment || !effectivePostId) return;

    try {
      setSubmittingComment(true);
      const payload = {
        content: commentInput.trim(),
        parentId: replyingTo?.commentId || null,
        replyToUserId: replyingTo?.authorId || null
      };

      const newComment = await postApi.addComment(effectivePostId, payload, currentUser?.email);

      if (replyingTo?.commentId) {
        setComments(prev =>
          prev.map(c => {
            if (c.id === replyingTo.commentId) {
              return {
                ...c,
                replies: [...(c.replies || []), newComment]
              };
            }
            return c;
          })
        );
      } else {
        setComments(prev => [newComment, ...prev]);
      }

      setCommentInput('');
      setReplyingTo(null);

      if (post) {
        setPost(prev => ({
          ...prev,
          commentCount: (prev.commentCount || 0) + 1
        }));
      }

      if (typeof onPostUpdated === 'function') {
        onPostUpdated(effectivePostId, { commentCount: (post?.commentCount || 0) + 1 });
      }
    } catch (err) {
      toast.showError('Không thể gửi bình luận: ' + err.message);
    } finally {
      setSubmittingComment(false);
    }
  };

  // Share post
  const handleShare = () => {
    if (!requireAuth('chia sẻ bài viết')) return;
    setIsShareModalOpen(true);
  };

  // Copy Link
  const handleCopyLink = () => {
    const url = `${window.location.origin}/community?postId=${effectivePostId}`;
    navigator.clipboard?.writeText(url)
      .then(() => toast.showSuccess('Đã sao chép liên kết bài viết vào bộ nhớ tạm! 📋'))
      .catch(() => toast.showError('Không thể sao chép liên kết'));
    setIsPostMenuOpen(false);
  };

  // Toggle Comment Lock
  const handleToggleCommentLock = async () => {
    try {
      const updated = await postApi.toggleCommentLock(effectivePostId);
      const isLocked = Boolean(updated?.commentLocked ?? !post?.commentLocked);
      setPost(prev => ({ ...prev, commentLocked: isLocked }));
      if (typeof onPostUpdated === 'function') {
        onPostUpdated(effectivePostId, { commentLocked: isLocked });
      }
      toast.showSuccess(
        isLocked
          ? 'Đã tắt tính năng bình luận cho bài viết này 🔒'
          : 'Đã mở lại tính năng bình luận cho bài viết này 💬'
      );
      setIsPostMenuOpen(false);
    } catch (err) {
      toast.showError('Không thể thay đổi trạng thái bình luận: ' + err.message);
    }
  };

  // Delete Comment / Reply
  const handleDeleteComment = async (commentId, isReply = false, parentId = null) => {
    const ok = await confirm({
      title: 'Xóa bình luận',
      message: 'Bạn có chắc chắn muốn xóa bình luận này?',
      confirmText: 'Xóa bình luận',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await postApi.deleteComment(effectivePostId, commentId, currentUser?.email);
      if (isReply && parentId) {
        setComments(prev =>
          prev.map(c => {
            if (c.id === parentId) {
              return {
                ...c,
                replies: (c.replies || []).filter(r => r.id !== commentId)
              };
            }
            return c;
          })
        );
      } else {
        setComments(prev => prev.filter(c => c.id !== commentId));
      }
      if (post) {
        setPost(prev => ({
          ...prev,
          commentCount: Math.max(0, (prev.commentCount || 1) - 1)
        }));
      }
      if (typeof onPostUpdated === 'function') {
        onPostUpdated(effectivePostId, { commentCount: Math.max(0, (post?.commentCount || 1) - 1) });
      }
      toast.showSuccess('Đã xóa bình luận thành công! 🗑️');
    } catch (err) {
      toast.showError('Không thể xóa bình luận: ' + (err.message || 'Lỗi hệ thống'));
    }
  };

  // Collect images
  const rawImages = (post?.images && post.images.length > 0)
    ? post.images
    : post?.imageUrl
    ? [post.imageUrl]
    : [];

  const images = rawImages.filter(img =>
    typeof img === 'string' &&
    img.trim().length > 10 &&
    (img.trim().startsWith('http://') || img.trim().startsWith('https://') || img.trim().startsWith('blob:') || img.trim().startsWith('data:image/'))
  );

  const authorName = post?.authorName || post?.author?.fullName || 'Thành viên Wayfare';
  const authorAvatar = post?.authorAvatar || post?.author?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80';
  const authorHandle = post?.authorHandle || post?.author?.handle || '@wayfarer';
  const authorRole = post?.authorRole || post?.author?.role || 'Phượt thủ';
  const isSelf = Boolean(
    post?.isOwner ||
    (effectiveAuthorId && currentUser?.id && Number(effectiveAuthorId) === Number(currentUser.id)) ||
    (currentUser?.handle && authorHandle && authorHandle.trim().toLowerCase() === currentUser.handle.trim().toLowerCase()) ||
    (currentUser?.email && (post?.authorEmail || post?.author?.email) && (post?.authorEmail || post?.author?.email).toLowerCase() === currentUser.email.toLowerCase())
  );

  const totalCommentCount = comments.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 bg-black/40 backdrop-blur-[2px] animate-in fade-in duration-200">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200/80 max-h-[94dvh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Top Header Bar */}
        <div className="px-4 sm:px-6 py-3 sm:py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 sm:gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <button
              onClick={() => {
                if (typeof onAuthorClick === 'function' && effectiveAuthorId) {
                  onAuthorClick(effectiveAuthorId);
                }
              }}
              className="relative shrink-0 group cursor-pointer"
            >
              <img
                src={authorAvatar}
                alt={authorName}
                className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200 group-hover:ring-clay-500 transition-all"
              />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => {
                    if (typeof onAuthorClick === 'function' && effectiveAuthorId) {
                      onAuthorClick(effectiveAuthorId);
                    }
                  }}
                  className="font-bold text-sm sm:text-[15px] text-slate-900 hover:text-clay-700 transition-colors truncate max-w-[180px] sm:max-w-none cursor-pointer"
                >
                  {authorName}
                </button>

                {post.sharedPost && (
                  <span className="text-xs font-normal text-slate-500 flex items-center gap-1">
                    <span>đã chia sẻ của</span>
                    <strong
                      onClick={() => {
                        const sharedAuthorId = post.sharedPost.authorId || post.sharedPost.author?.id || post.sharedPost.userId || post.sharedPost.author?.userId;
                        if (typeof onAuthorClick === 'function' && sharedAuthorId) {
                          onAuthorClick(sharedAuthorId);
                        }
                      }}
                      className="font-semibold text-slate-800 hover:text-clay-700 transition-colors cursor-pointer"
                    >
                      {post.sharedPost.authorName || post.sharedPost.author?.fullName || 'thành viên'}
                    </strong>
                  </span>
                )}

                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold shrink-0">
                  {authorRole}
                </span>
                {isSelf && (
                  <span className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                    Bạn
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-400 font-medium min-w-0 flex-wrap mt-0.5">
                <span className="truncate max-w-[110px] sm:max-w-none">{authorHandle}</span>
                <span>·</span>
                <span className="whitespace-nowrap">{formatDisplayTimeAgo(post?.createdAt, post?.timeAgo)}</span>
                {post?.locationTag && (
                  <>
                    <span>·</span>
                    {post?.placeId ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onClose();
                          navigate(`/places/${post.placeId}`);
                        }}
                        className="inline-flex items-center gap-0.5 text-clay-700 hover:underline font-medium cursor-pointer truncate max-w-[130px] sm:max-w-none"
                        title={`Xem chi tiết địa điểm ${post.locationTag}`}
                      >
                        <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                        <span className="truncate">{post.locationTag}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-slate-500 truncate max-w-[130px] sm:max-w-none">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{post.locationTag}</span>
                      </span>
                    )}
                  </>
                )}
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline-flex items-center gap-1 text-slate-400" title={post?.visibility === 'PRIVATE' ? 'Chỉ mình tôi' : 'Công khai'}>
                  {post?.visibility === 'PRIVATE' ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                  <span>{post?.visibility === 'PRIVATE' ? 'Riêng tư' : 'Công khai'}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isSelf && effectiveAuthorId && (
              <>
                <button
                  onClick={handleToggleFollowAuthor}
                  disabled={followLoading}
                  className={`h-8 px-2.5 sm:px-3 rounded-full text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer shrink-0 ${
                    isFollowingAuthor
                      ? 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-600'
                      : 'bg-clay-600 hover:bg-clay-700 text-white'
                  }`}
                  title={isFollowingAuthor ? 'Hủy theo dõi tác giả' : 'Theo dõi tác giả'}
                >
                  {followLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isFollowingAuthor ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5 text-clay-600" />
                      <span className="hidden sm:inline">Đang theo dõi</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Theo dõi</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleStartChatWithAuthor}
                  className="h-8 px-2.5 sm:px-3 rounded-full text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer shrink-0 bg-slate-100 hover:bg-slate-200 text-slate-700"
                  title={`Nhắn tin trực tiếp với ${authorName}`}
                >
                  <MessageSquare className="w-3.5 h-3.5 text-slate-600" />
                  <span className="hidden md:inline">Nhắn tin</span>
                </button>
              </>
            )}

            {/* More options menu (Copy link, Report) */}
            <div className="relative" ref={postMenuRef}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPostMenuOpen(prev => !prev);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                title="Tùy chọn bài viết"
              >
                <MoreHorizontal className="w-4 h-4 pointer-events-none" />
              </button>

              {isPostMenuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-10 w-56 bg-white rounded-xl shadow-2xl border border-slate-100 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyLink();
                    }}
                    className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Copy className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="flex-1 truncate">Sao chép liên kết</span>
                  </button>

                  {isSelf && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleCommentLock();
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      {post?.commentLocked ? (
                        <>
                          <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="flex-1 truncate">Mở lại bình luận</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="flex-1 truncate">Tắt tính năng bình luận</span>
                        </>
                      )}
                    </button>
                  )}

                  {!isSelf && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsPostMenuOpen(false);
                        if (typeof onReportPost === 'function') {
                          onReportPost(post);
                        } else {
                          setIsReportModalOpen(true);
                        }
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Flag className="w-4 h-4 text-rose-500 shrink-0" />
                      <span className="flex-1 truncate">Báo cáo bài viết</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              title="Đóng bài viết"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin text-clay-600" />
            <span className="text-xs font-medium">Đang tải chi tiết bài viết...</span>
          </div>
        ) : post ? (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
            {/* Compact Meta Tags */}
            {(post.category || post.badgeText) && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {post.category && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                    <Tag className="w-3 h-3 text-slate-500" />
                    {post.category}
                  </span>
                )}
                {post.badgeText && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold border border-emerald-200/70">
                    <Sparkles className="w-3 h-3 text-emerald-600" />
                    {post.badgeText}
                  </span>
                )}
              </div>
            )}

            {post.sharedPost ? (
              <div className="space-y-4">
                {/* Sharing User's Caption */}
                {post.content && (
                  <div className="text-slate-800 text-sm sm:text-base leading-relaxed font-normal">
                    <RichPostContent
                      content={post.content}
                      followingUsers={[...(followingUsers || []), ...(Array.isArray(post.taggedUsers) ? post.taggedUsers : [])]}
                      onUserClick={onAuthorClick}
                    />
                  </div>
                )}

                {/* Embedded Shared Post Box */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4 shadow-2xs">
                  {/* Original Author Header */}
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        post.sharedPost.authorAvatar ||
                        post.sharedPost.author?.avatar ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'
                      }
                      alt={post.sharedPost.authorName}
                      className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          onClick={() => {
                            if (typeof onAuthorClick === 'function' && (post.sharedPost.authorId || post.sharedPost.author?.id)) {
                              onAuthorClick(post.sharedPost.authorId || post.sharedPost.author?.id);
                            }
                          }}
                          className="font-bold text-sm sm:text-base text-slate-900 hover:text-sky-600 transition-colors cursor-pointer"
                        >
                          {post.sharedPost.authorName || post.sharedPost.author?.fullName || 'Thành viên Wayfare'}
                        </span>
                        {post.sharedPost.category && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-100">
                            {post.sharedPost.category}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium mt-0.5">
                        <span>{formatDisplayTimeAgo(post.sharedPost.createdAt, post.sharedPost.timeAgo)}</span>
                        <span>•</span>
                        <Globe className="w-3 h-3 text-slate-400" />
                        {post.sharedPost.locationTag && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-1 text-slate-500">
                              <MapPin className="w-3 h-3 text-sky-500" />
                              {post.sharedPost.locationTag}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Original Title & Content */}
                  <div className="space-y-1.5">
                    {post.sharedPost.title && (
                      <h3 className="font-extrabold text-base sm:text-lg text-slate-900 leading-snug">
                        {post.sharedPost.title}
                      </h3>
                    )}
                    {post.sharedPost.content && (
                      <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        <RichPostContent
                          content={post.sharedPost.content}
                          followingUsers={[...(followingUsers || []), ...(Array.isArray(post.sharedPost?.taggedUsers) ? post.sharedPost.taggedUsers : [])]}
                          onUserClick={onAuthorClick}
                        />
                      </div>
                    )}
                  </div>

                  {/* Original Video Display */}
                  {post.sharedPost.videoUrl && (
                    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-black aspect-video max-h-96">
                      <video
                        src={post.sharedPost.videoUrl}
                        controls
                        className="w-full h-full object-contain"
                        preload="metadata"
                      />
                    </div>
                  )}

                  {/* Original Images Display */}
                  {post.sharedPost.images && post.sharedPost.images.length > 0 && !post.sharedPost.videoUrl && (
                    <div className="rounded-2xl overflow-hidden border border-slate-200">
                      <img
                        src={post.sharedPost.images[0]}
                        alt="Shared post"
                        className="w-full max-h-96 object-cover"
                      />
                    </div>
                  )}

                  {/* Original Attached Itinerary */}
                  {(post.sharedPost.itineraryId || post.sharedPost.itineraryTitle) && (
                    <div
                      onClick={() => {
                        if (typeof onSelectItinerary === 'function') {
                          onSelectItinerary({
                            id: post.sharedPost.itineraryId,
                            title: post.sharedPost.itineraryTitle,
                            destination: post.sharedPost.itineraryDestination,
                            budgetTotal: post.sharedPost.itineraryBudget
                          });
                        }
                      }}
                      className="p-3.5 bg-white rounded-xl border border-sky-100 flex items-center justify-between gap-3 shadow-2xs hover:border-sky-300 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl ocean-gradient flex items-center justify-center text-white shrink-0">
                          <Route className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-sm inline-block">
                            Lịch trình đính kèm
                          </div>
                          <div className="font-bold text-xs sm:text-sm text-slate-900 truncate mt-0.5">
                            {post.sharedPost.itineraryTitle || 'Lịch trình du lịch'}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-sky-600 shrink-0">Xem tour &rarr;</span>
                    </div>
                  )}


                </div>
              </div>
            ) : (
              <>
                {/* Post Title */}
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                  {post.title}
                </h2>

                {/* Post Content */}
                <div className="text-slate-700 text-sm sm:text-[15px] leading-relaxed font-normal">
                  <RichPostContent
                    content={post.content}
                    followingUsers={[...(followingUsers || []), ...(Array.isArray(post.taggedUsers) ? post.taggedUsers : [])]}
                    onUserClick={onAuthorClick}
                  />
                </div>

                {/* Multimedia: Video Player */}
                {post.videoUrl && (
                  <div className="rounded-2xl overflow-hidden bg-black shadow-md">
                    <video
                      src={post.videoUrl}
                      controls
                      className="w-full max-h-[420px] object-contain"
                    />
                  </div>
                )}

                {/* Multimedia: Images Showcase */}
                {images.length > 0 && (
                  <div className="space-y-3">
                    {/* Main Selected Image */}
                    <div className="relative rounded-2xl overflow-hidden bg-slate-950 group">
                      <img
                        src={images[activeImageIndex]}
                        alt={`Ảnh ${activeImageIndex + 1}`}
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        onClick={() => setIsLightboxOpen(true)}
                        className="w-full max-h-[460px] object-contain mx-auto transition-transform duration-300 cursor-zoom-in hover:scale-[1.01]"
                        title="Bấm để xem ảnh phóng to toàn màn hình"
                      />
                      <button
                        onClick={() => setIsLightboxOpen(true)}
                        className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-black/60 hover:bg-black/85 text-white backdrop-blur-xs transition-all cursor-pointer opacity-85 group-hover:opacity-100 flex items-center gap-1.5 text-xs font-semibold shadow-md"
                        title="Xem toàn màn hình"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Phóng to</span>
                      </button>
                      {images.length > 1 && (
                        <>
                          <button
                            onClick={() =>
                              setActiveImageIndex(prev =>
                                prev === 0 ? images.length - 1 : prev - 1
                              )
                            }
                            className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition-all cursor-pointer opacity-90 hover:opacity-100"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() =>
                              setActiveImageIndex(prev =>
                                prev === images.length - 1 ? 0 : prev + 1
                              )
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition-all cursor-pointer opacity-90 hover:opacity-100"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                          <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-black/60 text-white text-xs font-bold backdrop-blur-xs">
                            {activeImageIndex + 1} / {images.length}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Thumbnails row */}
                    {images.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                        {images.map((img, idx) => (
                          <button
                            key={idx}
                            onClick={() => setActiveImageIndex(idx)}
                            className={`relative w-20 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                              activeImageIndex === idx
                                ? 'border-sky-500 ring-2 ring-sky-300'
                                : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={img}
                              alt="thumb"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Attached Itinerary Card (Compact Style - Giảm 50% diện tích, bấm trực tiếp để xem) */}
                {(post.itineraryId || post.itineraryTitle) && (
                  <div
                    onClick={() => {
                      if (typeof onSelectItinerary === 'function') {
                        onSelectItinerary({
                          id: post.itineraryId,
                          title: post.itineraryTitle,
                          destination: post.itineraryDestination,
                          budgetTotal: post.itineraryBudget
                        });
                      }
                    }}
                    className="p-3 sm:p-3.5 rounded-[8px] bg-[#FAF7F0] hover:bg-[#F3ECE0] border border-[#E8DFD1] flex items-center justify-between gap-3 shadow-2xs hover:shadow-xs transition-all cursor-pointer group/itin"
                    title="Bấm để xem chi tiết lộ trình"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-md bg-clay-600/10 text-clay-700 flex items-center justify-center shrink-0 group-hover/itin:bg-clay-600 group-hover/itin:text-white transition-colors">
                        <Route className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold text-clay-800 bg-clay-100/80 px-2 py-0.5 rounded-md">
                            Lịch trình đính kèm
                          </span>
                          {post.itineraryIsAi && (
                            <span className="flex items-center gap-0.5 text-[10px] text-amber-700 font-bold">
                              <Sparkles className="w-3 h-3 text-amber-500" /> AI
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-sm text-ink-900 truncate group-hover/itin:text-clay-700 transition-colors">
                          {post.itineraryTitle || 'Lịch trình khám phá'}
                        </h4>
                        <p className="text-xs text-ink-500 font-serif">
                          {post.itineraryDestination || 'Điểm đến thú vị'} • Ngân sách:{' '}
                          <span className="font-semibold text-clay-700">
                            {Number(post.itineraryBudget || 0).toLocaleString('vi-VN')} đ
                          </span>
                        </p>
                      </div>
                    </div>

                    <span className="text-xs font-bold text-clay-600 group-hover/itin:text-clay-700 flex items-center gap-1 shrink-0 transition-colors">
                      <span className="hidden sm:inline">Xem tour</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover/itin:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                )}


              </>
            )}

            {/* Social Interaction Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-y border-slate-100 text-xs font-semibold text-slate-600">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="flex items-center rounded-lg bg-slate-50 border border-slate-200/70 overflow-hidden h-9">
                  <button
                    onClick={handleToggleLike}
                    disabled={likeLoading}
                    className={`px-2.5 py-1.5 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                      isLiked
                        ? 'bg-rose-50 text-rose-600 font-bold'
                        : 'hover:bg-slate-100 text-slate-600'
                    }`}
                    title={isLiked ? 'Bỏ thích' : 'Thích bài viết'}
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-500'
                      }`}
                    />
                    <span>Thích</span>
                  </button>
                  <button
                    onClick={() => setShowLikersModal(true)}
                    className="px-2 py-1.5 text-xs font-semibold hover:bg-slate-100 text-slate-600 hover:text-rose-600 transition-colors border-l border-slate-200/70 cursor-pointer"
                    title="Xem danh sách người đã thích"
                  >
                    {likeCount}
                  </button>
                </div>

                <div className="px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
                  <MessageCircle className="w-4 h-4 text-slate-500" />
                  <span>{totalCommentCount} Bình luận</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleToggleBookmark}
                  disabled={bookmarkLoading}
                  className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    isBookmarked
                      ? 'bg-amber-50 text-amber-700 font-bold border border-amber-200/70'
                      : 'hover:bg-slate-100 text-slate-600'
                  }`}
                  title={isBookmarked ? 'Bỏ lưu bài viết' : 'Lưu bài viết vào bộ sưu tập'}
                >
                  <Bookmark
                    className={`w-4 h-4 ${
                      isBookmarked ? 'fill-amber-500 text-amber-500' : 'text-slate-500'
                    }`}
                  />
                  <span>{isBookmarked ? 'Đã lưu' : 'Lưu'}</span>
                </button>

                <button
                  onClick={handleShare}
                  className="px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  title="Chia sẻ liên kết"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Chia sẻ</span>
                </button>
              </div>
            </div>

            {/* Comments List & Input */}
            <div className="space-y-4 pt-1">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                <span>Bình luận</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-xs text-slate-600 font-bold">
                  {totalCommentCount}
                </span>
              </h3>

              {/* Replying Banner if active */}
              {replyingTo && (
                <div className="flex items-center justify-between px-3.5 py-2 bg-sky-50 border border-sky-200/80 rounded-2xl text-xs text-sky-700 animate-in fade-in duration-150">
                  <span className="flex items-center gap-1.5 font-medium truncate">
                    <CornerDownRight className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>Đang trả lời <strong className="font-bold text-sky-900">@{replyingTo.authorName}</strong></span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="p-1 hover:bg-sky-100 rounded-lg text-sky-600 transition-colors cursor-pointer shrink-0"
                    title="Hủy trả lời"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Add Comment Box, Locked Notice, or Guest Login Prompt */}
              {post?.commentLocked ? (
                <div className="p-3.5 bg-amber-50/90 border border-amber-200/80 rounded-2xl flex items-center gap-3 text-xs text-amber-900">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span className="font-medium">Tác giả đã tắt tính năng bình luận cho bài viết này.</span>
                </div>
              ) : isLoggedIn ? (
                <form onSubmit={handleAddComment} className="flex gap-2.5 items-start relative">
                  {commentMentionState.isOpen && (
                    <MentionSuggestionsDropdown
                      followingUsers={followingUsers}
                      query={commentMentionState.query}
                      onSelect={handleSelectCommentMention}
                      onClose={() => setCommentMentionState({ isOpen: false, query: '', cursorIndex: -1 })}
                      positionClass="bottom-full mb-2 left-10"
                      title="Gắn thẻ người bạn đang theo dõi"
                    />
                  )}
                  <img
                    src={
                      currentUser?.avatar ||
                      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'
                    }
                    alt="My avatar"
                    className="hidden sm:block w-9 h-9 rounded-full object-cover ring-1 ring-slate-200 shrink-0 mt-0.5"
                  />
                  <div className="flex-1 flex gap-2 min-w-0">
                    <div className="flex-1 relative flex items-center min-w-0">
                      <input
                        ref={commentInputRef}
                        type="text"
                        value={commentInput}
                        onChange={handleCommentInputChange}
                        placeholder={
                          replyingTo
                            ? `Trả lời @${replyingTo.authorName}...`
                            : "Viết bình luận... (Gõ @ để gắn thẻ)"
                        }
                        className="w-full h-10 pl-3.5 pr-8 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-clay-500/30 focus:border-clay-500 focus:bg-white transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setCommentMentionState(prev => ({ ...prev, isOpen: !prev.isOpen, query: '' }))}
                        className="absolute right-2 p-1 rounded-lg text-slate-400 hover:text-clay-600 hover:bg-clay-50 transition-colors cursor-pointer"
                        title="Gắn thẻ người bạn theo dõi (@)"
                      >
                        <AtSign className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={!commentInput.trim() || submittingComment}
                      className="h-10 px-3.5 sm:px-4 rounded-xl bg-clay-600 hover:bg-clay-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {submittingComment ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Gửi</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-3.5 bg-gradient-to-r from-sky-50 via-white to-blue-50/70 border border-sky-100 rounded-2xl flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-600 font-medium">Đăng nhập để tham gia bình luận thảo luận</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setIsAuthModalOpen(true);
                    }}
                    className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer whitespace-nowrap active:scale-95 shadow-xs"
                  >
                    Đăng nhập
                  </button>
                </div>
              )}

              {/* Comment Thread */}
              {loadingComments ? (
                <div className="flex items-center justify-center py-6 gap-2 text-slate-400 text-xs">
                  <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                  <span>Đang tải bình luận...</span>
                </div>
              ) : comments.length === 0 ? (
                <div className="text-center py-6 text-slate-400 text-xs bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                  Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nghĩ! 🌟
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  {comments.map((c, i) => {
                    const isMyComment = Boolean(
                      (currentUser?.id && (Number(c.userId || c.authorId) === Number(currentUser.id))) ||
                      (currentUser?.email && c.userEmail && c.userEmail.toLowerCase() === currentUser.email.toLowerCase()) ||
                      (Array.isArray(currentUser?.roles) && currentUser.roles.some(r => r === 'ADMIN' || r === 'ROLE_ADMIN')) ||
                      currentUser?.role === 'ADMIN' || currentUser?.role === 'ROLE_ADMIN'
                    );

                    return (
                      <div
                        key={c.id || i}
                        className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100 flex flex-col gap-2"
                      >
                        <div className="flex items-start gap-3">
                          <img
                            onClick={() => {
                              const cmtAuthorId = c.userId || c.authorId || c.author?.id;
                              if (typeof onAuthorClick === 'function' && cmtAuthorId) {
                                onAuthorClick(cmtAuthorId);
                              }
                            }}
                            src={
                              c.authorAvatar ||
                              c.userAvatar ||
                              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'
                            }
                            alt={c.authorName || c.userName || 'Thành viên Wayfare'}
                            className="w-8 h-8 rounded-xl object-cover shrink-0 ring-1 ring-white cursor-pointer hover:ring-2 hover:ring-sky-400 transition-all"
                            title="Xem trang cá nhân"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                onClick={() => {
                                  const cmtAuthorId = c.userId || c.authorId || c.author?.id;
                                  if (typeof onAuthorClick === 'function' && cmtAuthorId) {
                                    onAuthorClick(cmtAuthorId);
                                  }
                                }}
                                className="font-bold text-xs text-slate-900 cursor-pointer hover:text-sky-600 transition-colors"
                                title="Xem trang cá nhân"
                              >
                                {c.authorName || c.userName || 'Du khách Wayfare'}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-slate-400 font-medium">
                                  {c.formattedDate || c.timeAgo || 'Vừa xong'}
                                </span>
                                {isMyComment && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(c.id, false)}
                                    className="p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                    title="Xóa bình luận"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                              {renderTextWithMentions(c.content, followingUsers, onAuthorClick)}
                            </p>
                            {!post?.commentLocked && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!requireAuth('trả lời bình luận')) return;
                                  setReplyingTo({
                                    commentId: c.id,
                                    authorId: c.userId || c.authorId,
                                    authorName: c.authorName || c.userName || 'Du khách Wayfare'
                                  });
                                  setTimeout(() => commentInputRef.current?.focus(), 50);
                                }}
                                className="text-[11px] font-bold text-sky-600 hover:text-sky-700 flex items-center gap-1 mt-1.5 cursor-pointer"
                              >
                                <CornerDownRight className="w-3 h-3" /> Trả lời
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Nested Replies */}
                        {c.replies && c.replies.length > 0 && (
                          <div className="ml-6 sm:ml-8 mt-1 space-y-2 pl-3 border-l-2 border-slate-200">
                            {c.replies.map((reply, rIdx) => {
                              const isMyReply = Boolean(
                                (currentUser?.id && (Number(reply.userId || reply.authorId) === Number(currentUser.id))) ||
                                (currentUser?.email && reply.userEmail && reply.userEmail.toLowerCase() === currentUser.email.toLowerCase()) ||
                                (Array.isArray(currentUser?.roles) && currentUser.roles.some(r => r === 'ADMIN' || r === 'ROLE_ADMIN')) ||
                                currentUser?.role === 'ADMIN' || currentUser?.role === 'ROLE_ADMIN'
                              );

                              return (
                                <div
                                  key={reply.id || rIdx}
                                  className="p-2.5 rounded-xl bg-white border border-slate-200/80 flex items-start gap-2.5 shadow-2xs"
                                >
                                  <img
                                    onClick={() => {
                                      const repAuthorId = reply.userId || reply.authorId || reply.author?.id;
                                      if (typeof onAuthorClick === 'function' && repAuthorId) {
                                        onAuthorClick(repAuthorId);
                                      }
                                    }}
                                    src={
                                      reply.userAvatar ||
                                      reply.authorAvatar ||
                                      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'
                                    }
                                    alt={reply.authorName || reply.userName || 'Thành viên Wayfare'}
                                    className="w-7 h-7 rounded-lg object-cover shrink-0 ring-1 ring-slate-100 cursor-pointer hover:ring-2 hover:ring-sky-400 transition-all"
                                    title="Xem trang cá nhân"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                      <span
                                        onClick={() => {
                                          const repAuthorId = reply.userId || reply.authorId || reply.author?.id;
                                          if (typeof onAuthorClick === 'function' && repAuthorId) {
                                            onAuthorClick(repAuthorId);
                                          }
                                        }}
                                        className="font-bold text-xs text-slate-900 truncate cursor-pointer hover:text-sky-600 transition-colors"
                                        title="Xem trang cá nhân"
                                      >
                                        {reply.authorName || reply.userName || 'Du khách Wayfare'}
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-[10px] text-slate-400 shrink-0">
                                          {reply.formattedDate || reply.timeAgo || 'Vừa xong'}
                                        </span>
                                        {isMyReply && (
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteComment(reply.id, true, c.id)}
                                            className="p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                            title="Xóa phản hồi"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                    {reply.replyToUserName && (
                                      <div className="text-[10px] text-sky-600 font-bold mb-0.5">
                                        @{reply.replyToUserName}
                                      </div>
                                    )}
                                    <p className="text-xs text-slate-700 leading-relaxed">
                                      {renderTextWithMentions(reply.content, followingUsers, onAuthorClick)}
                                    </p>
                                    {!post?.commentLocked && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (!requireAuth('trả lời bình luận')) return;
                                          setReplyingTo({
                                            commentId: c.id,
                                            authorId: reply.userId || reply.authorId,
                                            authorName: reply.authorName || reply.userName || 'Du khách Wayfare'
                                          });
                                          setTimeout(() => commentInputRef.current?.focus(), 50);
                                        }}
                                        className="text-[10px] font-bold text-sky-600 hover:text-sky-700 flex items-center gap-1 mt-1 cursor-pointer"
                                      >
                                        <CornerDownRight className="w-3 h-3" /> Trả lời
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        ) : null}

      </div>

      {/* Modern Facebook-Style Share Modal */}
      {isShareModalOpen && post && (
        <ShareModal
          post={post}
          onClose={() => setIsShareModalOpen(false)}
        />
      )}

      {/* Report Post Modal */}
      {isReportModalOpen && post && (
        <ReportPostModal
          post={post}
          onClose={() => setIsReportModalOpen(false)}
          onReportSuccess={() => {
            setIsReportModalOpen(false);
            if (typeof onClose === 'function') {
              onClose();
            }
          }}
        />
      )}

      {/* Fullscreen Photo Lightbox Modal */}
      {isLightboxOpen && post && (
        <ImageLightboxModal
          isOpen={isLightboxOpen}
          images={images}
          initialIndex={activeImageIndex}
          post={post}
          onClose={() => setIsLightboxOpen(false)}
        />
      )}

      {/* Post Likers Modal */}
      {showLikersModal && post && (
        <PostLikersModal
          postId={post.id}
          postTitle={post.title}
          onClose={() => setShowLikersModal(false)}
          onSelectUser={(u) => {
            setShowLikersModal(false);
            if (typeof onAuthorClick === 'function' && u?.id) {
              onAuthorClick(u.id);
            }
          }}
        />
      )}
    </div>
  );
};

