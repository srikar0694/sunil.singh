import { placeholderArt } from './placeholder';

export const imageSrc = (item, tone) =>
  item?.type === 'image' && item.src ? item.src : placeholderArt(item?.id || 'x', tone, item?.ratio || 1.5);

export const coverOf = (category) => {
  const items = category.items || [];
  const cover = items.find((i) => i.id === category.cover) || items.find((i) => i.type === 'image') || items[0];
  return imageSrc(cover?.type === 'image' ? cover : { id: category.slug, ratio: 1.5, type: 'image' }, category.tone);
};

// Static previews that block third-party iframes set VITE_NO_EMBEDS=1.
export const NO_EMBEDS = import.meta.env.VITE_NO_EMBEDS === '1';

/** True for a link to an Instagram post or reel. */
export const isInstagramUrl = (url) => /instagram\.com\/(?:[\w.]+\/)?(p|reel|tv)\/[\w-]+/.test(String(url));

/** Turns any Instagram post/reel URL into its official embed URL. */
export const instagramEmbed = (url) => {
  if (NO_EMBEDS) return null;
  const m = String(url).match(/instagram\.com\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]+)/);
  return m ? `https://www.instagram.com/${m[1] === 'tv' ? 'p' : m[1]}/${m[2]}/embed/` : null;
};
