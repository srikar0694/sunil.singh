import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

/** Soft follower cursor that grows and shows a label over [data-cursor] targets. */
export const Cursor = () => {
  const ref = useRef(null);
  const [label, setLabel] = useState('');

  useEffect(() => {
    if (window.matchMedia('(pointer: coarse)').matches) return undefined;
    const el = ref.current;
    const xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3' });
    const move = (e) => {
      xTo(e.clientX);
      yTo(e.clientY);
      const target = e.target.closest?.('[data-cursor]');
      setLabel(target ? target.dataset.cursor : '');
    };
    window.addEventListener('pointermove', move);
    document.documentElement.classList.add('has-cursor');
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.classList.remove('has-cursor');
    };
  }, []);

  return <div ref={ref} className={`cursor ${label ? 'cursor--label' : ''}`} aria-hidden="true"><span>{label}</span></div>;
};
