import { useLayoutEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { gsap } from 'gsap';
import { useContent } from '../lib/content';
import { coverOf } from '../lib/media';
import { groupSlug } from '../lib/defaults';
import { prefersReducedMotion } from '../lib/useSmoothScroll';
import { Footer } from '../components/Footer';

/** A group heading's own page, e.g. Sports Photography: one card per section in it. */
export const Group = () => {
  const { slug } = useParams();
  const { content, labels } = useContent();
  const cats = content.categories.filter((c) => !c.hidden && c.group && groupSlug(c.group) === slug);
  const ref = useRef(null);

  useLayoutEffect(() => {
    if (!cats.length) return undefined;
    const reduced = prefersReducedMotion();
    const ctx = gsap.context(() => {
      gsap.from('.group-hero > *', { opacity: 0, y: 30, duration: reduced ? 0 : 1, ease: 'expo.out', stagger: 0.08 });
      gsap.from('.group-card', { opacity: 0, y: 60, duration: reduced ? 0 : 1.1, ease: 'expo.out', stagger: 0.08, delay: 0.2 });
    }, ref);
    return () => ctx.revert();
  }, [slug, cats.length]);

  if (!cats.length) {
    return (
      <main className="notfound">
        <h1>Nothing here yet.</h1>
        <Link to="/" className="link-arrow">Back home <span>→</span></Link>
      </main>
    );
  }

  const total = cats.reduce((n, c) => n + c.items.length, 0);
  return (
    <main ref={ref} className="group-page">
      <section className="group-hero">
        <p className="eyebrow">{labels.groupEyebrow}</p>
        <h1 className="group-hero__title">{cats[0].group.trim()}</h1>
        <p className="group-hero__meta">{cats.length} {labels.groupSections} · {total} {labels.worksSuffix}</p>
      </section>
      <div className="group-grid">
        {cats.map((c) => (
          <Link key={c.slug} to={`/work/${c.slug}`} className="group-card">
            <span className="group-card__img"><img src={coverOf(c)} alt="" loading="lazy" /></span>
            <span className="group-card__kicker">{c.kicker}</span>
            <span className="group-card__title">{c.title} <span aria-hidden="true">→</span></span>
            <span className="group-card__count">{c.items.length} {labels.worksSuffix}</span>
          </Link>
        ))}
      </div>
      <Footer />
    </main>
  );
};
