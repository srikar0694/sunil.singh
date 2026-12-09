import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useContent } from '../lib/content';
import { coverOf, fallbackTo, imageSrc, posterFor } from '../lib/media';
import { fill, groupRows } from '../lib/defaults';
import { Events } from '../components/Events';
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

const Hero = ({ profile, image, gallery, labels }) => {
  const ref = useRef(null);
  const running = gallery.length > 1;
  // Six or more photos run in two rows going opposite ways; fewer run in one full-height row.
  const rows = gallery.length >= 6 ? [gallery.filter((_, i) => i % 2 === 0), gallery.filter((_, i) => i % 2 === 1)] : [gallery];
  const [first, ...rest] = profile.name.split(' ');

  useLayoutEffect(() => {
    const reduced = prefersReducedMotion();
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.from('.hero__media', { clipPath: 'inset(18% 22% 18% 22%)', duration: reduced ? 0 : 1.8 })
        .from('.hero__layer', { scale: 1.35, duration: reduced ? 0 : 2.2 }, 0)
        .from('.hero__name .ch', { yPercent: 110, duration: reduced ? 0 : 1.4, stagger: 0.035 }, 0.35)
        .from('.hero__meta > *', { y: 20, opacity: 0, duration: 1, stagger: 0.1 }, 0.9);

      if (reduced) return;
      // The strip runs on its own clock: the track holds the photos twice, so -50% loops seamlessly.
      if (running) {
        gsap.utils.toArray('.hero__track').forEach((track, i) => {
          const n = rows[i]?.length || 1;
          if (i % 2) gsap.fromTo(track, { xPercent: -50 }, { xPercent: 0, ease: 'none', duration: n * 7, repeat: -1 });
          else gsap.to(track, { xPercent: -50, ease: 'none', duration: n * 7, repeat: -1 });
        });
      }
      const st = { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true };
      gsap.to('.hero__layer', { yPercent: 22, scale: 1.12, ease: 'none', scrollTrigger: st });
      gsap.to('.hero__line--a', { xPercent: -18, ease: 'none', scrollTrigger: st });
      gsap.to('.hero__line--b', { xPercent: 14, ease: 'none', scrollTrigger: st });
      gsap.to('.hero__meta', { opacity: 0, y: -40, ease: 'none', scrollTrigger: { ...st, end: '40% top' } });
    }, ref);
    return () => ctx.revert();
  }, [running, gallery.length]);

  return (
    <section className="hero" ref={ref}>
      <div className={`hero__media ${running ? 'hero__media--run' : ''}`}>
        {running ? (
          <div className={`hero__layer hero__run hero__run--${rows.length}`}>
            {rows.map((row, r) => (
              <div className="hero__track" key={r}>
                {[...row, ...row].map((src, i) => <img key={i} src={src} alt="" aria-hidden="true" />)}
              </div>
            ))}
          </div>
        ) : (
          <img className="hero__layer" src={image} alt="" />
        )}
        <div className="hero__shade" />
      </div>
      <h1 className="hero__name" aria-label={profile.name}>
        <span className="hero__line hero__line--a"><Chars text={first} /></span>
        <span className="hero__line hero__line--b"><em><Chars text={rest.join(' ')} /></em></span>
      </h1>
      <div className="hero__meta">
        <p>{profile.tagline}</p>
        <p className="hero__roles">{labels.heroRoles}</p>
        <span className="hero__cue">{labels.scrollCue}</span>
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

const WorkIndex = ({ categories, labels }) => {
  const [active, setActive] = useState('');
  const [openGroups, setOpenGroups] = useState({});
  const previewRef = useRef(null);
  const rows = useMemo(() => groupRows(categories), [categories]);
  const onMove = (e) => {
    if (!previewRef.current) return;
    gsap.to(previewRef.current, { x: e.clientX, y: e.clientY, duration: 0.6, ease: 'power3.out' });
  };
  const hoverProps = (key) => ({ onMouseEnter: () => setActive(key), onFocus: () => setActive(key) });
  return (
    <section className="index" id="work" onMouseMove={onMove} onMouseLeave={() => setActive('')}>
      <div className="section-head" data-rise>
        <p className="eyebrow">{labels.workEyebrow}</p>
        <h2>{fill(labels.workTitle, { count: countWord(rows.length) })}<br /><em>{labels.workTitleAccent}</em></h2>
      </div>
      <ol className="index__list">
        {rows.map((r, i) => (r.kind === 'section' ? (
          <li key={r.key} data-rise>
            <Link to={`/work/${r.cat.slug}`} {...hoverProps(r.cat.slug)}>
              <span className="index__num">{String(i + 1).padStart(2, '0')}</span>
              <span className="index__title">{r.cat.title}</span>
              <span className="index__desc">{r.cat.kicker.split('—')[1]?.trim()}</span>
              <span className="index__count">{r.cat.items.length} <span className="index__unit">{labels.worksSuffix}</span></span>
            </Link>
          </li>
        ) : (
          <li key={r.key} data-rise className="index__group">
            <button
              type="button"
              className="index__row"
              aria-expanded={!!openGroups[r.key]}
              onClick={() => setOpenGroups((g) => ({ ...g, [r.key]: !g[r.key] }))}
              {...hoverProps(r.cats[0].slug)}
            >
              <span className="index__num">{String(i + 1).padStart(2, '0')}</span>
              <span className="index__title">{r.title}</span>
              <span className="index__desc">{r.cats.length} {labels.groupSections}</span>
              <span className="index__count">{r.cats.reduce((n, c) => n + c.items.length, 0)} <span className="index__unit">{labels.worksSuffix}</span><i className="acc-icon" aria-hidden="true" /></span>
            </button>
            <div className={`acc ${openGroups[r.key] ? 'is-open' : ''}`}>
              <ul className="index__sub">
                {r.cats.map((c) => (
                  <li key={c.slug}>
                    <Link to={`/work/${c.slug}`} tabIndex={openGroups[r.key] ? 0 : -1} {...hoverProps(c.slug)}>
                      <span aria-hidden="true" />
                      <span className="index__sub-title">{c.title}</span>
                      <span className="index__desc">{c.kicker.split('—')[1]?.trim()}</span>
                      <span className="index__count">{c.items.length} <span className="index__unit">{labels.worksSuffix}</span></span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link to={`/group/${r.slug}`} className="index__all" tabIndex={openGroups[r.key] ? 0 : -1}>
                    <span aria-hidden="true" />
                    <span>{labels.groupViewAll} {r.title} →</span>
                  </Link>
                </li>
              </ul>
            </div>
          </li>
        )))}
      </ol>
      <div className={`index__preview ${active ? 'is-on' : ''}`} ref={previewRef} aria-hidden="true">
        {categories.map((c) => (
          <img key={c.slug} src={coverOf(c)} alt="" className={c.slug === active ? 'is-on' : ''} />
        ))}
      </div>
    </section>
  );
};

const Chapter = ({ category, index, onOpen, labels }) => {
  const navigate = useNavigate();
  const images = category.items.filter((i) => i.type === 'image' || i.type === 'video' || posterFor(i));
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
          {labels.viewCollection} <span aria-hidden="true">→</span>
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

const Reels = ({ reels, labels }) => {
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
        <p className="eyebrow">{labels.reelsEyebrow}</p>
        <h2>{labels.reelsTitle}<br /><em>{labels.reelsTitleAccent}</em></h2>
        <p className="reels__note">{labels.reelsNote}</p>
      </div>
      <div className="reels__track">
        {reels.map((reel) => (
          <a key={reel.id} className="reel" href={reel.src} target="_blank" rel="noreferrer" data-cursor="Watch">
            <img src={posterFor(reel) || imageSrc({ id: reel.id, ratio: 0.8, type: 'image' }, 'dune')} alt="" loading="lazy" onError={fallbackTo(reel.id, 'dune', 0.8)} />
            <span className="reel__play" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
            </span>
            <span className="reel__label">
              <em>{reel.tag}</em>
              {reel.caption}
              <small>{labels.reelsWatch}</small>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
};

export const Home = () => {
  const { content, labels } = useContent();
  const { profile } = content;
  const categories = useMemo(() => content.categories.filter((c) => !c.hidden), [content.categories]);
  const placement = content.eventsPlacement;
  const events = <Events events={content.events} labels={labels} />;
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
      <Hero profile={profile} image={heroImage} gallery={(profile.heroGallery || []).filter(Boolean)} labels={labels} />

      {placement === 'top' && events}

      <section className="about" id="about">
        <div className="about__portrait" data-speed="0.88">
          <div className="about__frame" data-reveal><img data-inner src={portrait} alt={`Portrait of ${profile.name}`} /></div>
        </div>
        <div className="about__copy">
          <p className="eyebrow" data-rise>{labels.aboutEyebrow}</p>
          <p className="about__lead" data-words><Words text={profile.intro} /></p>
          <p className="about__bio" data-rise>{profile.bio}</p>
        </div>
      </section>

      {placement === 'afterAbout' && events}

      <Marquee words={profile.passions} />

      <WorkIndex categories={categories} labels={labels} />

      <section className="chapters">
        {categories.map((c, i) => (
          <Chapter key={c.slug} category={c} index={i} onOpen={open} labels={labels} />
        ))}
      </section>

      <Reels reels={reels} labels={labels} />

      {placement === 'beforeFooter' && events}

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
