import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useContent } from '../lib/content';
import { coverOf } from '../lib/media';
import { groupRows, sortEvents } from '../lib/defaults';

/** Renders a menu link: "#about" scrolls on the home page, "/work/x" is a page, "https://…" opens a new tab. */
const MenuLink = ({ href, children, ...rest }) => {
  const h = String(href || '').trim();
  if (/^https?:\/\//i.test(h)) return <a href={h} target="_blank" rel="noreferrer" {...rest}>{children}</a>;
  if (h.startsWith('#')) return <Link to={`/${h}`} {...rest}>{children}</Link>;
  return <Link to={h.startsWith('/') ? h : `/${h}`} {...rest}>{children}</Link>;
};

export const Nav = () => {
  const { content, labels } = useContent();
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState('');
  const [openGroups, setOpenGroups] = useState({});
  const toggleGroup = (key) => setOpenGroups((g) => ({ ...g, [key]: !g[key] }));
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  const { live, next } = useMemo(() => sortEvents(content.events), [content.events]);
  const hasEvents = live.length + next.length > 0;
  const showBanner = live.length > 0 && content.eventsPlacement !== 'hidden';

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (open) window.__lenis?.stop(); else window.__lenis?.start();
  }, [open]);
  useEffect(() => {
    document.documentElement.classList.toggle('has-banner', showBanner);
  }, [showBanner]);

  // The Events link only shows while there is something to see there.
  const links = content.nav.filter((n) => n.label && (n.href !== '#events' || (hasEvents && content.eventsPlacement !== 'hidden')));
  const section = (c) => ({ key: c.slug, href: `/work/${c.slug}`, title: c.title, count: c.items.length, image: coverOf(c) });
  const rows = [
    ...groupRows(content.categories.filter((c) => !c.hidden && !c.hideInIndex)).map((r) => (r.kind === 'section'
      ? section(r.cat)
      : {
        key: r.key,
        href: `/group/${r.slug}`,
        title: r.title,
        count: r.cats.reduce((n, c) => n + c.items.length, 0),
        image: coverOf(r.cats[0]),
        subs: r.cats.map(section),
      })),
    ...content.indexLinks.filter((l) => l.label).map((l) => ({ key: l.id, href: l.href, title: l.label, count: '', image: l.image || '' })),
  ];
  const previews = rows.flatMap((r) => [r, ...(r.subs || [])]).filter((e) => e.image);
  const shown = hover || rows[0]?.key;

  return (
    <>
      <header className={`nav ${scrolled ? 'nav--scrolled' : ''} ${open ? 'nav--open' : ''}`}>
        {showBanner && (
          <Link to="/#events" className="nav__banner">
            <span className="nav__live"><i aria-hidden="true" />{labels.bannerLive}</span>
            <span className="nav__banner-text">{live[0].title}{live.length > 1 ? ` + ${live.length - 1} more` : ''}</span>
            <span aria-hidden="true">→</span>
          </Link>
        )}
        <div className="nav__row">
          <Link to="/" className="nav__logo" aria-label="Home">
            <span>{content.profile.name.split(' ')[0]}</span> <em>{content.profile.name.split(' ').slice(1).join(' ')}</em>
          </Link>
          <nav className="nav__links" aria-label="Primary">
            {links.map((n) => <MenuLink key={n.id} href={n.href}>{n.label}</MenuLink>)}
          </nav>
          <button type="button" className="nav__menu" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <span>{open ? labels.menuClose : labels.menuButton}</span>
            <i aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className={`menu ${open ? 'menu--open' : ''}`} aria-hidden={!open}>
        <div className="menu__preview" aria-hidden="true">
          {previews.map((e) => <img key={e.key} src={e.image} alt="" className={e.key === shown ? 'is-on' : ''} />)}
        </div>
        <ol className="menu__list">
          {rows.map((e, i) => (
            <li key={e.key} style={{ '--i': i }}>
              {e.subs ? (
                <button
                  type="button"
                  className="menu__row"
                  aria-expanded={!!openGroups[e.key]}
                  onClick={() => toggleGroup(e.key)}
                  onMouseEnter={() => setHover(e.key)}
                  onFocus={() => setHover(e.key)}
                  tabIndex={open ? 0 : -1}
                >
                  <span className="menu__num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="menu__title">{e.title}</span>
                  <span className="menu__count">{e.count}<i className="acc-icon" aria-hidden="true" /></span>
                </button>
              ) : (
                <MenuLink href={e.href} onMouseEnter={() => setHover(e.key)} onFocus={() => setHover(e.key)} tabIndex={open ? 0 : -1}>
                  <span className="menu__num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="menu__title">{e.title}</span>
                  <span className="menu__count">{e.count}</span>
                </MenuLink>
              )}
              {e.subs && (
                <div className={`acc ${openGroups[e.key] ? 'is-open' : ''}`}>
                  <ul className="menu__sub">
                    {e.subs.map((s) => (
                      <li key={s.key}>
                        <MenuLink href={s.href} onMouseEnter={() => setHover(s.key)} onFocus={() => setHover(s.key)} tabIndex={open && openGroups[e.key] ? 0 : -1}>
                          <span aria-hidden="true" />
                          <span className="menu__sub-title">{s.title}</span>
                          <span className="menu__count">{s.count}</span>
                        </MenuLink>
                      </li>
                    ))}
                    <li>
                      <MenuLink href={e.href} className="menu__all" tabIndex={open && openGroups[e.key] ? 0 : -1}>
                        <span aria-hidden="true" />
                        <span>{labels.groupViewAll} {e.title} →</span>
                        <span />
                      </MenuLink>
                    </li>
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ol>
        {links.length > 0 && (
          <nav className="menu__links" aria-label="Menu links">
            {links.map((n) => <MenuLink key={n.id} href={n.href} tabIndex={open ? 0 : -1}>{n.label}</MenuLink>)}
          </nav>
        )}
      </div>
    </>
  );
};
