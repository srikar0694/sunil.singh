import { useRef } from 'react';
import { MediaTile } from './MediaTile';
import { useParallax } from '../lib/useParallax';

// Editorial scatter: tiles sit at different widths and column offsets and
// drift at slightly different speeds, so the page never reads as a grid.
const PATTERN = [
  { col: '2 / span 6', speed: 0.92 },
  { col: '9 / span 3', speed: 1.18, offset: '22vh' },
  { col: '4 / span 4', speed: 1.06 },
  { col: '9 / span 4', speed: 0.9, offset: '-6vh' },
  { col: '1 / span 4', speed: 1.14, offset: '8vh' },
  { col: '6 / span 6', speed: 0.96 },
  { col: '3 / span 3', speed: 1.2 },
  { col: '7 / span 5', speed: 0.94, offset: '14vh' },
];

export const StaggerGallery = ({ items, tone, onOpen }) => {
  const ref = useRef(null);
  useParallax(ref, [items]);

  return (
    <div className="stagger" ref={ref}>
      {items.map((item, i) => {
        const p = PATTERN[i % PATTERN.length];
        return (
          <MediaTile
            key={item.id}
            item={item}
            tone={tone}
            onOpen={onOpen}
            speed={p.speed}
            className="stagger__item"
            style={{ '--col': p.col, '--offset': p.offset || '0px' }}
          />
        );
      })}
    </div>
  );
};
