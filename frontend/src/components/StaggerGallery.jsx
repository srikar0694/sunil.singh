import { useRef } from 'react';
import { MediaTile } from './MediaTile';
import { useParallax } from '../lib/useParallax';

// Editorial scatter: tiles sit at different widths and column offsets and
// drift at slightly different speeds, so the page never reads as a grid.
const PATTERN = [
  { start: 2, span: 6, speed: 0.92 },
  { start: 9, span: 3, speed: 1.18, offset: '22vh' },
  { start: 4, span: 4, speed: 1.06 },
  { start: 9, span: 4, speed: 0.9, offset: '-6vh' },
  { start: 1, span: 4, speed: 1.14, offset: '8vh' },
  { start: 6, span: 6, speed: 0.96 },
  { start: 3, span: 3, speed: 1.2 },
  { start: 7, span: 5, speed: 0.94, offset: '14vh' },
];

/** Sizes the editor offers, as columns out of 12. */
export const TILE_SIZES = { s: 3, m: 4, l: 6, xl: 8, full: 12 };
export const TILE_SIZE_LABELS = { auto: 'Auto', s: 'Small', m: 'Medium', l: 'Large', xl: 'Extra large', full: 'Full width' };

const placeFor = (item, i) => {
  const p = PATTERN[i % PATTERN.length];
  const span = TILE_SIZES[item.size] || p.span;
  if (span === 12) return { ...p, col: '1 / -1', speed: 0.96, offset: '0px' };
  // Keep the pattern's position, but pull the tile left if a bigger size would overflow.
  const start = Math.max(1, Math.min(p.start, 13 - span));
  return { ...p, col: `${start} / span ${span}` };
};

export const StaggerGallery = ({ items, tone, onOpen }) => {
  const ref = useRef(null);
  useParallax(ref, [items]);

  return (
    <div className="stagger" ref={ref}>
      {items.map((item, i) => {
        const p = placeFor(item, i);
        return (
          <MediaTile
            key={item.id}
            item={item}
            tone={tone}
            onOpen={onOpen}
            speed={p.speed}
            className={`stagger__item ${item.size && item.size !== 'auto' ? `stagger__item--${item.size}` : ''}`}
            style={{ '--col': p.col, '--offset': p.offset || '0px' }}
          />
        );
      })}
    </div>
  );
};
