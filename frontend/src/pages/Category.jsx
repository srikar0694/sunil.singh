import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { gsap } from 'gsap';
import { useContent } from '../lib/content';
import { coverOf } from '../lib/media';
import { groupSlug } from '../lib/defaults';
import { prefersReducedMotion } from '../lib/useSmoothScroll';
import { StaggerGallery } from '../components/StaggerGallery';
import { Lightbox } from '../components/Lightbox';
import { Footer } from '../components/Footer';

export const Category = () => {
  const { slug } = useParams();
  const { content, labels } = useContent();
  const cats = content.categories.filter((c) => !c.hidden);
  const idx = cats.findIndex((c) => c.slug === slug);
  const category = cats[idx];
  const next = cats[(idx + 1) % cats.length];
  const [viewer, setViewer] = useState(null);
  const ref = useRef(null);

  useLayoutEffect(() => {
    if (!category) return undefined;
    const reduced = prefersReducedMotion();
    const ctx = gsap.context(() => {
      gsap.from('.cat-hero__title .ch', { yPercent: 110, duration: reduced ? 0 : 1.3, ease: 'expo.out', stagger: 0.03 });
      gsap.from('.cat-hero__meta > *', { opacity: 0, y: 24, duration: 1, delay: 0.4, stagger: 0.1 });
      if (!reduced) {
        gsap.to('.cat-hero__bg img', {
          yPercent: 25, ease: 'none',
          scrollTrigger: { trigger: '.cat-hero', start: 'top top', end: 'bottom top', scrub: true },
        });
      }
    }, ref);
    return () => ctx.revert();
  }, [category]);

  if (!category) {
    return (
      <main className="notfound">
        <h1>Nothing here yet.</h1>
        <Link to="/" className="link-arrow">Back home <span>→</span></Link>
      </main>
    );
  }

  return (
    <main ref={ref} key={slug}>
      <section className="cat-hero">
        <div className="cat-hero__bg"><img src={coverOf(category)} alt="" /></div>
        <div className="cat-hero__inner">
          {category.group?.trim() && (
            <Link to={`/group/${groupSlug(category.group)}`} className="cat-hero__group">← {category.group.trim()}</Link>
          )}
          <p className="eyebrow">{category.kicker}</p>
          <h1 className="cat-hero__title" aria-label={category.title}>
            {[...category.title].map((c, i) => <span className="ch" key={i} aria-hidden="true">{c === ' ' ? ' ' : c}</span>)}
          </h1>
          <div className="cat-hero__meta">
            <p>{category.description}</p>
            <span>{category.items.length} {labels.worksSuffix}</span>
          </div>
        </div>
      </section>

      <StaggerGallery
        items={category.items}
        tone={category.tone}
        onOpen={(item) => setViewer(category.items.indexOf(item))}
      />

      {next && next !== category && (
        <Link to={`/work/${next.slug}`} className="next-cat">
          <span className="eyebrow">{labels.nextCollection}</span>
          <span className="next-cat__title">{next.title} <span aria-hidden="true">→</span></span>
          <img src={coverOf(next)} alt="" />
        </Link>
      )}

      <Footer />

      {viewer !== null && (
        <Lightbox items={category.items} index={viewer} tone={category.tone} onClose={() => setViewer(null)} onIndex={setViewer} />
      )}
    </main>
  );
};
