import { imageSrc, instagramEmbed } from '../lib/media';

const PlayBadge = ({ label }) => (
  <span className="tile__badge" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="14" height="14"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
    {label}
  </span>
);

/** One photo, video or Instagram reel inside a parallax mask. */
export const MediaTile = ({ item, tone, onOpen, speed, reveal = true, className = '', style }) => {
  // Instagram's embed shows the media above a white footer; 0.8 crops to the media.
  // Never taller than 4:5, so phone-shaped frames do not read as screenshots on wide screens.
  const ratio = item.type === 'instagram' && !item.poster ? 0.8 : Math.max(0.8, item.ratio || 1.5);
  const open = () => onOpen?.(item);

  let media;
  if (item.type === 'video' && item.src) {
    media = (
      <video
        data-inner
        src={item.src}
        poster={item.poster || undefined}
        muted
        loop
        playsInline
        preload="metadata"
        onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
        onMouseLeave={(e) => e.currentTarget.pause()}
      />
    );
  } else if (item.type === 'instagram') {
    const embed = instagramEmbed(item.src);
    media = item.poster || !embed
      ? <img data-inner src={item.poster || imageSrc({ id: item.id, ratio, type: 'image' }, tone)} alt="" loading="lazy" />
      : <iframe className="tile__embed" src={embed} title={item.caption || 'Instagram reel'} loading="lazy" tabIndex={-1} scrolling="no" />;
  } else {
    media = <img data-inner src={imageSrc(item, tone)} alt={item.caption || ''} loading="lazy" />;
  }

  return (
    <figure className={`tile ${className}`} data-speed={speed} style={style}>
      <button
        type="button"
        className="tile__frame"
        style={{ aspectRatio: ratio }}
        data-reveal={reveal ? '' : undefined}
        onClick={open}
        aria-label={`Open ${item.caption || 'image'}`}
        data-cursor="View"
      >
        {media}
        {item.type === 'video' && <PlayBadge label="Video" />}
        {item.type === 'instagram' && instagramEmbed(item.src) && <PlayBadge label="Reel" />}
        {item.type === 'image' && !item.src && <span className="tile__soon">Photo coming soon</span>}
      </button>
      {item.caption && <figcaption className="tile__caption">{item.caption}</figcaption>}
    </figure>
  );
};
