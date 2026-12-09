import { useCallback, useEffect } from 'react';
import { embedFor, fallbackTo, imageSrc, isExternal, posterFor, PROVIDER_NAMES } from '../lib/media';

export const Lightbox = ({ items, index, tone, onClose, onIndex }) => {
  const item = items[index];
  const go = useCallback((d) => onIndex((index + d + items.length) % items.length), [index, items.length, onIndex]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    window.__lenis?.stop();
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      window.__lenis?.start();
      document.body.style.overflow = '';
    };
  }, [go, onClose]);

  if (!item) return null;
  const external = isExternal(item);
  const embed = external ? embedFor(item) : null;
  const provider = PROVIDER_NAMES[item.type];
  const wide = item.type === 'youtube' || (item.type === 'facebook' && (item.ratio || 1) > 1.2);

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={item.caption || 'Viewer'} onClick={onClose}>
      <div className="lightbox__stage" onClick={(e) => e.stopPropagation()}>
        {item.type === 'video' && item.src && <video key={item.id} src={item.src} poster={item.poster || undefined} controls autoPlay playsInline />}
        {embed && (
          <iframe
            key={item.id}
            src={embed}
            title={item.caption || `${provider} post`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            loading="lazy"
            className={`lightbox__embed ${wide ? 'lightbox__embed--wide' : ''}`}
          />
        )}
        {external && !embed && (
          <a className="lightbox__ig" href={item.src} target="_blank" rel="noreferrer">
            {posterFor(item) && <img src={posterFor(item)} alt="" onError={fallbackTo(item.id, tone, 1.5)} />}
            <span>Watch “{item.caption || 'this post'}” on {provider} ↗</span>
          </a>
        )}
        {item.type === 'image' && <img key={item.id} src={imageSrc(item, tone)} alt={item.caption || ''} />}
      </div>
      <div className="lightbox__bar" onClick={(e) => e.stopPropagation()}>
        <span className="lightbox__count">{String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}</span>
        <span className="lightbox__caption">
          {item.caption}
          {external && <a className="lightbox__iglink" href={item.src} target="_blank" rel="noreferrer">Open on {provider} ↗</a>}
        </span>
        <div className="lightbox__nav">
          <button type="button" onClick={() => go(-1)} aria-label="Previous">←</button>
          <button type="button" onClick={() => go(1)} aria-label="Next">→</button>
          <button type="button" onClick={onClose} aria-label="Close">Close</button>
        </div>
      </div>
    </div>
  );
};
