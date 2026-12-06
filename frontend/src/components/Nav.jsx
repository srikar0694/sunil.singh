import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useContent } from '../lib/content';
import { coverOf } from '../lib/media';

export const Nav = () => {
  const { content } = useContent();
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (open) window.__lenis?.stop(); else window.__lenis?.start();
  }, [open]);

  const cats = content.categories;

  return (
    <>
      <header className={`nav ${scrolled ? 'nav--scrolled' : ''} ${open ? 'nav--open' : ''}`}>
        <Link to="/" className="nav__logo" aria-label="Home">
          <span>Sunil</span> <em>Singh</em>
        </Link>
        <nav className="nav__links" aria-label="Primary">
          <Link to="/#work">Work</Link>
          <Link to="/#about">About</Link>
          <Link to="/#reels">Reels</Link>
          <Link to="/#contact">Contact</Link>
        </nav>
        <button type="button" className="nav__menu" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span>{open ? 'Close' : 'Index'}</span>
          <i aria-hidden="true" />
        </button>
      </header>

      <div className={`menu ${open ? 'menu--open' : ''}`} aria-hidden={!open}>
        <div className="menu__preview" aria-hidden="true">
          {cats.map((c, i) => (
            <img key={c.slug} src={coverOf(c)} alt="" className={i === hover ? 'is-on' : ''} />
          ))}
        </div>
        <ol className="menu__list">
          {cats.map((c, i) => (
            <li key={c.slug} style={{ '--i': i }}>
              <Link to={`/work/${c.slug}`} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={open ? 0 : -1}>
                <span className="menu__num">{String(i + 1).padStart(2, '0')}</span>
                <span className="menu__title">{c.title}</span>
                <span className="menu__count">{c.items.length}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
};
