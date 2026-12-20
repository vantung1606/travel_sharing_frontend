import React, { useState, useEffect } from 'react';
import { ExternalLink, MapPin, FileText, Route, Globe, User } from 'lucide-react';
import { placeApi, postApi, itineraryApi, userApi } from '../../services/api';

const linkPreviewCache = new Map();

const URL_REGEX = /(https?:\/\/[^\s<>"']+)/gi;

function extractFirstUrl(text = '') {
  if (typeof text !== 'string') return null;
  const match = text.match(/https?:\/\/[^\s<>"']+/i);
  if (!match) return null;
  return match[0].replace(/[),.;!?]+$/, '');
}

function parseWayfareTarget(rawUrl) {
  try {
    const u = new URL(rawUrl);
    const path = u.pathname || '';
    const placeMatch = path.match(/^\/places\/(\d+)\/?$/i);
    if (placeMatch) {
      return { kind: 'place', id: Number(placeMatch[1]), internalPath: `/places/${placeMatch[1]}` };
    }
    const explorePlaceId = u.searchParams.get('placeId');
    if (path.startsWith('/explore') && explorePlaceId && /^\d+$/.test(explorePlaceId)) {
      return { kind: 'place', id: Number(explorePlaceId), internalPath: `/places/${explorePlaceId}` };
    }
    const postId = u.searchParams.get('postId') || (path.match(/^\/community\/(\d+)\/?$/i)?.[1]);
    if ((path.startsWith('/community') || path.startsWith('/posts')) && postId && /^\d+$/.test(postId)) {
      return { kind: 'post', id: Number(postId), internalPath: `/community?postId=${postId}` };
    }
    const itinMatch = path.match(/^\/itineraries\/(\d+)\/?$/i);
    const itinQueryId = u.searchParams.get('id');
    const itinId = itinMatch?.[1] || (path.startsWith('/itineraries') && itinQueryId && /^\d+$/.test(itinQueryId) ? itinQueryId : null);
    if (itinId) {
      return { kind: 'itinerary', id: Number(itinId), internalPath: `/itineraries?id=${itinId}` };
    }
    const userParam = u.searchParams.get('user');
    if ((path.startsWith('/community') || path.startsWith('/profile')) && userParam) {
      const decoded = decodeURIComponent(userParam).trim();
      if (/^\d+$/.test(decoded)) {
        return { kind: 'profile', id: Number(decoded), internalPath: `/community?user=${decoded}` };
      }
      const handle = decoded.startsWith('@') ? decoded : `@${decoded}`;
      return {
        kind: 'profile',
        id: null,
        handle,
        internalPath: `/community?user=${encodeURIComponent(handle)}`,
      };
    }
    return { kind: 'external', hostname: u.hostname.replace(/^www\./, ''), pathname: u.pathname === '/' ? '' : u.pathname };
  } catch {
    return null;
  }
}

export const ChatLinkMessage = ({ content = '', isMe = false, onNavigate }) => {
  const firstUrl = extractFirstUrl(content);
  const target = firstUrl ? parseWayfareTarget(firstUrl) : null;
  const cacheKey = target && target.kind !== 'external'
    ? (target.kind === 'profile' ? `profile:${target.id ?? target.handle}` : `${target.kind}:${target.id}`)
    : null;

  const [preview, setPreview] = useState(() => (cacheKey ? linkPreviewCache.get(cacheKey) || null : null));
  const [loading, setLoading] = useState(() => Boolean(cacheKey && !linkPreviewCache.has(cacheKey)));

  useEffect(() => {
    if (!cacheKey || !target || target.kind === 'external') {
      setLoading(false);
      return;
    }
    if (linkPreviewCache.has(cacheKey)) {
      setPreview(linkPreviewCache.get(cacheKey));
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    const load = async () => {
      try {
        let result = null;
        if (target.kind === 'place') {
          const p = await placeApi.getPlaceById(target.id);
          if (p) {
            const ratingText = Number(p.averageRating) > 0 ? ` • ★ ${Number(p.averageRating).toFixed(1)}` : '';
            result = {
              badge: 'Địa điểm Wayfare',
              title: p.name,
              subtitle: `${p.city || 'Việt Nam'} • ${p.categoryName || 'Điểm đến'}${ratingText}`,
              description: p.description || p.address || '',
              image: p.coverImageUrl || (Array.isArray(p.images) && p.images[0]) || null,
              icon: 'place',
            };
          }
        } else if (target.kind === 'post') {
          const post = await postApi.getPostById(target.id);
          if (post) {
            result = {
              badge: 'Bài viết cộng đồng',
              title: post.title || 'Chia sẻ trải nghiệm du lịch',
              subtitle: post.authorName ? `Tác giả: ${post.authorName}` : 'Cộng đồng Wayfare',
              description: (post.content || '').replace(/<[^>]+>/g, '').slice(0, 110),
              image: post.imageUrl || (Array.isArray(post.images) && post.images[0]) || null,
              icon: 'post',
            };
          }
        } else if (target.kind === 'itinerary') {
          const itin = await itineraryApi.getItineraryById(target.id);
          if (itin) {
            const budget = itin.budgetTotal ? `${Number(itin.budgetTotal).toLocaleString('vi-VN')}đ` : '';
            result = {
              badge: 'Lịch trình du lịch',
              title: itin.title || 'Lịch trình khám phá',
              subtitle: [itin.destination, itin.duration, budget].filter(Boolean).join(' • '),
              description: itin.description || '',
              image: itin.coverImageUrl || null,
              icon: 'itinerary',
            };
          }
        } else if (target.kind === 'profile') {
          if (target.id) {
            const prof = await userApi.getProfile(target.id);
            if (prof) {
              result = {
                badge: 'Hồ sơ du khách',
                title: prof.fullName || prof.handle || 'Thành viên Wayfare',
                subtitle: prof.handle ? `@${String(prof.handle).replace(/^@/, '')}` : 'Cộng đồng Wayfare',
                description: prof.bio || 'Xem trang cá nhân, bài viết và lịch trình trên Wayfare',
                image: prof.avatarUrl || null,
                icon: 'profile',
              };
            }
          } else if (target.handle) {
            result = {
              badge: 'Hồ sơ Wayfare',
              title: target.handle,
              subtitle: 'Cộng đồng du lịch Wayfare',
              description: 'Nhấn để mở trang cá nhân du khách',
              image: null,
              icon: 'profile',
            };
          }
        }
        if (result) {
          linkPreviewCache.set(cacheKey, result);
          if (active) setPreview(result);
        }
      } catch {
        // Fallback silently to URL card if entity is private/deleted
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => { active = false; };
  }, [cacheKey]);

  // Render text with clickable links
  const parts = String(content || '').split(URL_REGEX);

  const handleOpenPreview = () => {
    if (target?.kind !== 'external' && target?.internalPath && onNavigate) {
      onNavigate(target.internalPath);
    } else if (firstUrl) {
      window.open(firstUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="space-y-1.5 max-w-full">
      <div
        className={`max-w-full min-w-0 px-3.5 py-2.5 rounded-[6px] text-[12px] leading-relaxed break-words border ${
          isMe
            ? 'bg-clay-600 text-[#FFFDF8] border-clay-600'
            : 'bg-[#FFFDF8] text-ink-800 border-ink-200/70'
        }`}
      >
        {parts.map((part, idx) => {
          if (/^https?:\/\/[^\s<>"']+$/i.test(part)) {
            return (
              <a
                key={idx}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (target?.kind !== 'external' && target?.internalPath && onNavigate && part.replace(/[),.;!?]+$/, '') === firstUrl) {
                    e.preventDefault();
                    onNavigate(target.internalPath);
                  }
                }}
                className={`underline break-all font-medium ${
                  isMe ? 'text-amber-100 hover:text-white' : 'text-clay-700 hover:text-clay-800'
                }`}
              >
                {part}
              </a>
            );
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        })}
      </div>

      {/* Messenger-style Link Preview Card */}
      {firstUrl && (
        loading ? (
          <div className="w-64 sm:w-72 rounded-lg border border-ink-200/80 bg-[#FFFDF8] p-2.5 flex items-center gap-2.5 animate-pulse">
            <div className="w-12 h-12 rounded-md bg-ink-100 shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="h-2.5 bg-ink-100 rounded w-3/4" />
              <div className="h-2 bg-ink-100 rounded w-1/2" />
            </div>
          </div>
        ) : preview ? (
          <button
            type="button"
            onClick={handleOpenPreview}
            className="w-64 sm:w-72 text-left rounded-lg overflow-hidden border border-ink-200/90 bg-[#FFFDF8] hover:bg-[#F8F4EC] transition-colors shadow-2xs cursor-pointer block"
          >
            {preview.image && (
              <div className="h-28 w-full overflow-hidden bg-ink-100">
                <img
                  src={preview.image}
                  alt={preview.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="p-2.5 space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-bold text-clay-700 uppercase tracking-wide">
                {preview.icon === 'place' ? <MapPin className="w-3 h-3 shrink-0" /> : preview.icon === 'itinerary' ? <Route className="w-3 h-3 shrink-0" /> : preview.icon === 'profile' ? <User className="w-3 h-3 shrink-0" /> : <FileText className="w-3 h-3 shrink-0" />}
                <span className="truncate">{preview.badge}</span>
              </div>
              <p className="text-xs font-extrabold text-ink-900 line-clamp-1">{preview.title}</p>
              {preview.subtitle && (
                <p className="text-[11px] text-ink-500 line-clamp-1">{preview.subtitle}</p>
              )}
              {preview.description && (
                <p className="text-[11px] text-ink-600 line-clamp-2 leading-snug">{preview.description}</p>
              )}
            </div>
          </button>
        ) : target?.kind === 'external' ? (
          <a
            href={firstUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-64 sm:w-72 rounded-lg border border-ink-200/90 bg-[#FFFDF8] hover:bg-[#F8F4EC] p-2.5 flex items-center gap-2.5 transition-colors shadow-2xs"
          >
            <div className="w-9 h-9 rounded-md bg-[#F8F4EC] border border-ink-200/70 text-clay-700 flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold text-ink-800 truncate">{target.hostname}</p>
              <p className="text-[10px] text-ink-500 truncate">{target.pathname || firstUrl}</p>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-ink-400 shrink-0" />
          </a>
        ) : null
      )}
    </div>
  );
};

