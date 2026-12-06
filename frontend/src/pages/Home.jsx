import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useContent } from '../lib/content';
import { coverOf, imageSrc } from '../lib/media';
import { useParallax, Words } from '../lib/useParallax';
import { prefersReducedMotion } from '../lib/useSmoothScroll';
import { MediaTile } from '../components/MediaTile';
import { Lightbox } from '../components/Lightbox';
import { Footer } from '../components/Footer';

gsap.registerPlugin(ScrollTrigger);

const Chars = ({ text }) =>
  [...text].map((c, i) => (
    <span className="ch" key={i} aria-hidden="true">{c === ' ' ? ' ' : c}</span>
  ));

const Hero = ({ profile, image }) => {
  const ref = useRef(null);
  const [first, ...rest] = profile.name.split(' ');

  useLayoutEffect(() => {
    const reduced = prefersReducedMotion();
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.from('.hero__media', { clipPath: 'inset(18% 22% 18% 22%)', duration: reduced ? 0 : 1.8 })
        .from('.hero__media img', { scale: 1.35, duration: reduced ? 0 : 2.2 }, 0)
        .from('.hero__name .ch', { yPercent: 110, duration: reduced ? 0 : 1.4, stagger: 0.035 }, 0.35)
        .from('.hero__meta > *', { y: 20, opacity: 0, duration: 1, stagger: 0.1 }, 0.9);

      if (reduced) return;
      const st = { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true };
      gsap.to('.hero__media img', { yPercent: 22, scale: 1.12, ease: 'none', scrollTrigger: st });
      gsap.to('.hero__line--a', { xPercent: -18, ease: 'none', scrollTrigger: st });
      gsap.to('.hero__line--b', { xPercent: 14, ease: 'none', scrollTrigger: st });
      gsap.to('.hero__meta', { opacity: 0, y: -40, ease: 'none', scrollTrigger: { ...st, end: '40% top' } });
    }, ref);
    return () => ctx.revert();
  }, []);

  return (
    <section className="hero" ref={ref}>
      <div className="hero__media">
        <img src={image} alt="" />
        <div className="hero__shade" />
      </div>
      <h1 className="hero__name" aria-label={profile.name}>
        <span className="hero__line hero__line--a"><Chars text={first} /></span>
        <span className="hero__line hero__line--b"><em><Chars text={rest.join(' ')} /></em></span>
      </h1>
      <div className="hero__meta">
        <p>{profile.tagline}</p>
        <p className="hero__roles">Photography · Wildlife · Aerial · Sport</p>
        <span className="hero__cue">Scroll</span>
      </div>
    </section>
  );
};

const Marquee = ({ words }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      const track = ref.current.querySelector('.marquee__track');
      const loop = gsap.to(track, { xPercent: -50, repeat: -1, duration: 38, ease: 'none' });
      ScrollTrigger.create({
        trigger: ref.current,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (self) => {
          const v = Math.min(Math.abs(self.getVelocity()) / 400, 5);
          gsap.to(loop, { timeScale: (self.direction || 1) * (1 + v), duration: 0.3, overwrite: true });
        },
      });
    }, ref);
    return () => ctx.revert();
  }, []);
  const row = words.map((w) => <span key={w}>{w}<i>✦</i></span>);
  return (
    <div className="marquee" ref={ref} aria-label={words.join(', ')}>
      <div className="marquee__track" aria-hidden="true">{row}{row}</div>
    </div>
  );
};

const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const countWord = (n) => WORDS[n] || String(n);

const WorkIndex = ({ categories }) => {
  const [active, setActive] = useState(-1);
  const previewRef = useRef(null);
  const onMove = (e) => {
    if (!previewRef.current) return;
    gsap.to(previewRef.current, { x: e.clientX, y: e.clientY, duration: 0.6, ease: 'power3.out' });
  };
  return (
    <section className="index" id="work" onMouseMove={onMove} onMouseLeave={() => setActive(-1)}>
      <div className="section-head" data-rise>
        <p className="eyebrow">The work</p>
        <h2>{countWord(categories.length)} ways of<br /><em>seeing the world.</em></h2>
      </div>
      <ol className="index__list">
        {categories.map((c, i) => (
          <li key={c.slug} data-rise>
            <Link to={`/work/${c.slug}`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)}>
              <span className="index__num">{String(i + 1).padStart(2, '0')}</span>
              <span className="index__title">{c.title}</span>
              <span className="index__desc">{c.kicker.split('—')[1]?.trim()}</span>
              <span className="index__count">{c.items.length} works</span>
            </Link>
          </li>
        ))}
      </ol>
      <div className={`index__preview ${active >= 0 ? 'is-on' : ''}`} ref={previewRef} aria-hidden="true">
        {categories.map((c, i) => (
          <img key={c.slug} src={coverOf(c)} alt="" className={i === active ? 'is-on' : ''} />
        ))}
      </div>
    </section>
  );
};

const Chapter = ({ category, index, onOpen }) => {
  const navigate = useNavigate();
  const images = category.items.filter((i) => i.type !== 'instagram');
  const cover = images.find((i) => i.id === category.cover) || images[0] || category.items[0];
  const extras = category.items.filter((i) => i !== cover).slice(0, 6);
  const flip = index % 2 === 1;

  return (
    <article className={`chapter ${flip ? 'chapter--flip' : ''}`}>
      <div className="chapter__text">
        <p className="eyebrow" data-rise>{category.kicker}</p>
        <h3 data-rise>{category.title}</h3>
        <p className="chapter__desc" data-rise>{category.description}</p>
        <button type="button" className="link-arrow" data-rise onClick={() => navigate(`/work/${category.slug}`)}>
          View the collection <span aria-hidden="true">→</span>
        </button>
      </div>
      {cover && (
        <MediaTile item={{ ...cover, ratio: 1.25 }} tone={category.tone} onOpen={() => onOpen(category, cover)} className="chapter__main" speed={0.94} />
      )}
      <div className="chapter__scatter">
        {extras.map((item, i) => (
          <MediaTile
            key={item.id}
            item={item}
            tone={category.tone}
            onOpen={() => onOpen(category, item)}
            className={`chapter__thumb chapter__thumb--${i}`}
            speed={[1.08, 1.14, 1.05, 1.12, 1.07, 1.16][i]}
          />
        ))}
      </div>
    </article>
  );
};

const Reels = ({ reels }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (prefersReducedMotion() || window.innerWidth < 760) return undefined;
    const ctx = gsap.context(() => {
      const track = ref.current.querySelector('.reels__track');
      const distance = () => track.scrollWidth - window.innerWidth + 64;
      gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top top',
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 1,
          invalidateOnRefresh: true,
        },
      });
    }, ref);
    return () => ctx.revert();
  }, [reels.length]);

  if (!reels.length) return null;
  return (
    <section className="reels" id="reels" ref={ref}>
      <div className="reels__head">
        <p className="eyebrow">In motion</p>
        <h2>Reels from<br /><em>the road.</em></h2>
        <p className="reels__note">Straight from his Instagram. Tap a reel to watch it there.</p>
      </div>
      <div className="reels__track">
        {reels.map((reel) => (
          <a key={reel.id} className="reel" href={reel.src} target="_blank" rel="noreferrer" data-cursor="Watch">
            <img src={reel.poster || imageSrc({ id: reel.id, ratio: 0.8, type: 'image' }, 'dune')} alt="" loading="lazy" />
            <span className="reel__play" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
            </span>
            <span className="reel__label">
              <em>{reel.tag}</em>
              {reel.caption}
              <small>Watch on Instagram ↗</small>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
};

export const Home = () => {
  const { content } = useContent();
  const { profile, categories } = content;
  const ref = useRef(null);
  const [viewer, setViewer] = useState(null);

  useParallax(ref, [content]);

  const heroImage = useMemo(() => {
    if (profile.heroImage) return profile.heroImage;
    const first = categories[0];
    return first ? coverOf(first) : imageSrc({ id: 'hero', ratio: 1.78, type: 'image' }, 'dune');
  }, [profile.heroImage, categories]);

  // The curated reel list wins; older content falls back to every reel in the sections.
  const reels = useMemo(
    () => (content.reels?.length
      ? content.reels
      : categories.flatMap((c) => c.items.filter((i) => i.type === 'instagram').map((i) => ({ ...i, tag: c.title })))),
    [content.reels, categories],
  );

  const open = (category, item) => {
    const items = category.items;
    setViewer({ items, tone: category.tone, index: Math.max(0, items.indexOf(item)) });
  };

  const portrait = profile.portrait || imageSrc({ id: 'portrait', ratio: 0.8, type: 'image' }, 'steel');

  return (
    <main ref={ref}>
      <Hero profile={profile} image={heroImage} />

      <section className="about" id="about">
        <div className="about__portrait" data-speed="0.88">
          <div className="about__frame" data-reveal><img data-inner src={portrait} alt={`Portrait of ${profile.name}`} /></div>
        </div>
        <div className="about__copy">
          <p className="eyebrow" data-rise>About</p>
          <p className="about__lead" data-words><Words text={profile.intro} /></p>
          <p className="about__bio" data-rise>{profile.bio}</p>
        </div>
      </section>

      <Marquee words={profile.passions} />

      <WorkIndex categories={categories} />

      <section className="chapters">
        {categories.map((c, i) => (
          <Chapter key={c.slug} category={c} index={i} onOpen={open} />
        ))}
      </section>

      <Reels reels={reels} />

      <Footer />

      {viewer && (
        <Lightbox
          items={viewer.items}
          index={viewer.index}
          tone={viewer.tone}
          onClose={() => setViewer(null)}
          onIndex={(index) => setViewer((v) => ({ ...v, index }))}
        />
      )}
    </main>
  );
};
