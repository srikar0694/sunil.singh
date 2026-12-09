import { placeholderArt } from './placeholder';

// Static previews that block third-party iframes set VITE_NO_EMBEDS=1.
export const NO_EMBEDS = import.meta.env.VITE_NO_EMBEDS === '1';

export const EXTERNAL_TYPES = ['instagram', 'youtube', 'facebook'];
export const isExternal = (item) => EXTERNAL_TYPES.includes(item?.type);

export const PROVIDER_NAMES = { instagram: 'Instagram', youtube: 'YouTube', facebook: 'Facebook', video: 'Video', image: 'Photo' };

const YT = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/;
const IG = /instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/;
const FB = /(?:facebook\.com|fb\.watch|fb\.com)\//;
const FB_VIDEO = /facebook\.com\/(?:.*\/videos\/|watch\/?\?v=|reel\/)|fb\.watch\//;

/**
 * Recognises a YouTube, Instagram or Facebook link.
 * Returns { type, ratio } or null when the link is not one of them.
 */
export const parseLink = (url) => {
  const u = String(url || '').trim();
  const yt = u.match(YT);
  if (yt) return { type: 'youtube', ratio: /shorts\//.test(u) ? 0.8 : 1.778 };
  if (IG.test(u)) return { type: 'instagram', ratio: 0.8 };
  if (FB.test(u)) return { type: 'facebook', ratio: FB_VIDEO.test(u) ? 1.778 : 1 };
  return null;
};

/** Kept for older code paths. */
export const isInstagramUrl = (url) => IG.test(String(url));

const youtubeId = (url) => String(url).match(YT)?.[1] || null;

/** The iframe address that plays or shows the item, or null. */
export const embedFor = (item) => {
  if (NO_EMBEDS || !item?.src) return null;
  if (item.type === 'youtube') {
    const id = youtubeId(item.src);
    return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1` : null;
  }
  if (item.type === 'instagram') {
    const m = String(item.src).match(IG);
    if (!m) return null;
    const kind = m[1] === 'p' || m[1] === 'tv' ? 'p' : 'reel';
    return `https://www.instagram.com/${kind}/${m[2]}/embed/`;
  }
  if (item.type === 'facebook') {
    const href = encodeURIComponent(item.src);
    return FB_VIDEO.test(item.src)
      ? `https://www.facebook.com/plugins/video.php?href=${href}&show_text=false`
      : `https://www.facebook.com/plugins/post.php?href=${href}&show_text=true`;
  }
  return null;
};

/** Kept for older code paths. */
export const instagramEmbed = (url) => embedFor({ type: 'instagram', src: url });

/** Cover image for a link: an uploaded one, else YouTube's own thumbnail. */
export const posterFor = (item) => {
  if (item?.poster) return item.poster;
  if (item?.type === 'youtube') {
    const id = youtubeId(item.src);
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '';
  }
  return '';
};

export const imageSrc = (item, tone) =>
  item?.type === 'image' && item.src ? item.src : placeholderArt(item?.id || 'x', tone, item?.ratio || 1.5);

export const coverOf = (category) => {
  const items = category.items || [];
  const cover = items.find((i) => i.id === category.cover) || items.find((i) => i.type === 'image') || items[0];
  if (cover && isExternal(cover) && posterFor(cover)) return posterFor(cover);
  return imageSrc(cover?.type === 'image' ? cover : { id: category.slug, ratio: 1.5, type: 'image' }, category.tone);
};

/** Swaps a broken remote image for placeholder art. */
export const fallbackTo = (seed, tone, ratio) => (e) => {
  const img = e.currentTarget;
  if (img.dataset.fallback) return;
  img.dataset.fallback = '1';
  img.src = placeholderArt(seed, tone, ratio);
};
