import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useContent } from '../lib/content';
import { DEMO, deleteMedia, isLoggedIn, logout, publishContent, resetDemoContent, uploadFile } from '../lib/api';
import { imageSrc, isExternal, parseLink, posterFor, PROVIDER_NAMES } from '../lib/media';
import { DEFAULT_LABELS, LABEL_GROUPS, formatRange, sortEvents } from '../lib/defaults';
import { TILE_SIZE_LABELS } from '../components/StaggerGallery';

const TONES = ['forest', 'sea', 'dawn', 'dune', 'turf', 'ember', 'spice', 'steel'];
const MAX_IMAGE = 40 * 1024 * 1024;
const MAX_VIDEO = 1024 * 1024 * 1024;
const LINK_HELP = 'Paste a YouTube, Instagram or Facebook link, e.g. https://youtu.be/abc123 or https://www.instagram.com/reel/ABC123/';

const uid = () => Math.random().toString(36).slice(2, 10);
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40);
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const measure = (file) =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const done = (w, h) => { URL.revokeObjectURL(url); resolve(w && h ? +(w / h).toFixed(3) : 1.5); };
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => done(v.videoWidth, v.videoHeight);
      v.onerror = () => done();
      v.src = url;
    } else {
      const img = new Image();
      img.onload = () => done(img.naturalWidth, img.naturalHeight);
      img.onerror = () => done();
      img.src = url;
    }
  });

const reorder = (list, from, to) => {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
};

/** Mouse drag-and-drop for a list. Returns props to spread on each item. */
const useDragSort = (onMove) => {
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  return (i) => ({
    draggable: true,
    onDragStart: (e) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); },
    onDragOver: (e) => { if (drag === null) return; e.preventDefault(); if (over !== i) setOver(i); },
    onDrop: (e) => { e.preventDefault(); if (drag !== null && drag !== i) onMove(drag, i); setDrag(null); setOver(null); },
    onDragEnd: () => { setDrag(null); setOver(null); },
    'data-dragging': drag === i ? '' : undefined,
    'data-over': over === i && drag !== i ? '' : undefined,
  });
};

const Thumb = ({ item, tone }) => {
  if (item.type === 'video' && item.src) return <video src={item.src} poster={item.poster || undefined} muted preload="metadata" />;
  if (isExternal(item)) {
    const poster = posterFor(item);
    if (poster) return <img src={poster} alt="" />;
    return (
      <div className={`ed-thumb__ig ed-thumb__ig--${item.type}`}>
        <span>{PROVIDER_NAMES[item.type]}</span>
        <small>{String(item.src).replace(/^https?:\/\/(www\.)?/, '')}</small>
      </div>
    );
  }
  return <img src={imageSrc(item, tone)} alt="" />;
};

const Field = ({ label, children, hint, wide }) => (
  <label className={`ed-field ${wide ? 'ed-field--wide' : ''}`}>
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

/** Upload button that sends one file to storage and returns its URL. */
const UploadButton = ({ label = 'Upload', accept = 'image/*', folder, onDone, onError, className = 'ed-item__upload' }) => {
  const [pct, setPct] = useState(null);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const [ratio, res] = await Promise.all([measure(file), uploadFile(file, folder, setPct)]);
      onDone({ ...res, ratio, file });
    } catch (err) { onError(err.message); } finally { setPct(null); }
  };
  return (
    <label className={className}>
      {pct !== null ? `${pct}%` : label}
      <input type="file" accept={accept} hidden onChange={pick} />
    </label>
  );
};

/** Single-image picker used for the hero, portrait and events. */
const ImagePick = ({ label, value, onChange, folder, onError, empty = 'Using a gallery cover' }) => (
  <div className="ed-pick">
    <span className="ed-pick__label">{label}</span>
    <div className="ed-pick__box">{value ? <img src={value} alt="" /> : <span>{empty}</span>}</div>
    <div className="ed-pick__actions">
      <UploadButton className="btn btn--ghost btn--sm" folder={folder} onError={onError} onDone={({ url }) => onChange(url)} />
      {value && <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange('')}>Remove</button>}
    </div>
  </div>
);

/** Where a menu link can point. Free text is allowed too. */
const linkTargets = (categories) => [
  ['#work', 'Home: work index'], ['#about', 'Home: about'], ['#events', 'Home: events'], ['#reels', 'Home: reels'], ['#contact', 'Home: contact'],
  ...categories.map((c) => [`/work/${c.slug}`, `Section: ${c.title}`]),
];

export const Admin = () => {
  const navigate = useNavigate();
  const { content, setContent } = useContent();
  const [draft, setDraft] = useState(() => structuredClone(content));
  const [section, setSection] = useState('profile');
  const [queue, setQueue] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [positionDraft, setPositionDraft] = useState({});
  const fileRef = useRef(null);
  const removedKeys = useRef([]);

  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => { setLinkUrl(''); setPositionDraft({}); }, [section]);

  const catIndex = draft.categories.findIndex((c) => c.slug === section);
  const cat = draft.categories[catIndex];
  const uploading = queue.some((q) => q.state === 'uploading');

  const update = (fn) => {
    setDraft((d) => { const next = structuredClone(d); fn(next); return next; });
    setDirty(true);
    setStatus('');
  };
  const updateCat = (fn) => update((d) => fn(d.categories.find((c) => c.slug === section)));
  const forget = (key) => key && removedKeys.current.push(key);

  const itemDrag = useDragSort((from, to) => updateCat((c) => reorder(c.items, from, to)));
  const reelDrag = useDragSort((from, to) => update((d) => reorder(d.reels, from, to)));
  const sectionDrag = useDragSort((from, to) => update((d) => reorder(d.categories, from, to)));
  const navDrag = useDragSort((from, to) => update((d) => reorder(d.nav, from, to)));
  const indexDrag = useDragSort((from, to) => update((d) => reorder(d.categories, from, to)));
  const extraDrag = useDragSort((from, to) => update((d) => reorder(d.indexLinks, from, to)));
  const eventDrag = useDragSort((from, to) => update((d) => reorder(d.events, from, to)));

  /* ---------- section items ---------- */

  const placeAt = (i, value) => {
    const n = parseInt(value, 10);
    setPositionDraft({});
    if (!Number.isFinite(n)) return;
    updateCat((c) => reorder(c.items, i, Math.min(Math.max(n, 1), c.items.length) - 1));
  };

  const handleFiles = async (files) => {
    setError('');
    const list = [...files].filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));
    if (!list.length) { setError('Only photos and videos can be uploaded.'); return; }
    const target = section;
    for (const file of list) {
      const isVideo = file.type.startsWith('video/');
      const id = uid();
      if (file.size > (isVideo ? MAX_VIDEO : MAX_IMAGE)) {
        setQueue((q) => [...q, { id, name: file.name, state: 'error', message: `Too large (max ${isVideo ? '1 GB' : '40 MB'})` }]);
        continue;
      }
      setQueue((q) => [...q, { id, name: file.name, state: 'uploading', progress: 0 }]);
      try {
        const [ratio, uploaded] = await Promise.all([
          measure(file),
          uploadFile(file, target, (progress) => setQueue((q) => q.map((x) => (x.id === id ? { ...x, progress } : x)))),
        ]);
        update((d) => {
          d.categories.find((x) => x.slug === target)?.items.unshift({
            id, type: isVideo ? 'video' : 'image', src: uploaded.url, key: uploaded.key, ratio, size: 'auto',
            caption: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
          });
        });
        setQueue((q) => q.map((x) => (x.id === id ? { ...x, state: 'done', progress: 100 } : x)));
      } catch (err) {
        setQueue((q) => q.map((x) => (x.id === id ? { ...x, state: 'error', message: err.message } : x)));
      }
    }
    setTimeout(() => setQueue((q) => q.filter((x) => x.state !== 'done')), 2500);
  };

  const addLink = (e) => {
    e.preventDefault();
    const found = parseLink(linkUrl);
    if (!found) { setError(LINK_HELP); return; }
    setError('');
    updateCat((c) => c.items.unshift({ id: `${found.type}-${uid()}`, type: found.type, src: linkUrl.trim(), ratio: found.ratio, poster: '', caption: '', size: 'auto' }));
    setLinkUrl('');
  };

  const editLink = (i, url) => updateCat((c) => {
    const it = c.items[i];
    it.src = url;
    const found = parseLink(url);
    if (found) { it.type = found.type; if (!it.poster) it.ratio = found.ratio; }
  });

  const replaceFile = (i) => ({ url, key, ratio, file }) => updateCat((c) => {
    const it = c.items[i];
    forget(it.key);
    Object.assign(it, { type: file.type.startsWith('video/') ? 'video' : 'image', src: url, key, ratio });
  });

  const setPoster = (i) => ({ url, key, ratio }) => updateCat((c) => {
    const it = c.items[i];
    forget(it.posterKey);
    Object.assign(it, { poster: url, posterKey: key, ...(isExternal(it) ? { ratio } : {}) });
  });

  const move = (i, d) => updateCat((c) => reorder(c.items, i, i + d));

  const remove = (i) => {
    const item = cat.items[i];
    if (!window.confirm(`Delete “${item.caption || 'this item'}” from ${cat.title}?`)) return;
    forget(item.key); forget(item.posterKey);
    updateCat((c) => { c.items.splice(i, 1); if (c.cover === item.id) c.cover = ''; });
  };

  const moveTo = (i, slug) => update((d) => {
    const from = d.categories.find((c) => c.slug === section);
    const to = d.categories.find((c) => c.slug === slug);
    const [item] = from.items.splice(i, 1);
    to.items.unshift(item);
  });

  /* ---------- sections ---------- */

  const addSection = () => {
    const title = 'New section';
    let slug = slugify(title) || `section-${uid()}`;
    while (draft.categories.some((c) => c.slug === slug)) slug += '-2';
    const n = draft.categories.length + 1;
    update((d) => d.categories.push({ slug, title, kicker: `${String(n).padStart(2, '0')} — ${title}`, description: '', tone: TONES[n % TONES.length], cover: '', items: [] }));
    setSection(slug);
  };

  const removeSection = (index = catIndex) => {
    const c = draft.categories[index];
    if (!window.confirm(`Delete the whole “${c.title}” section and its ${c.items.length} items?`)) return;
    c.items.forEach((i) => { forget(i.key); forget(i.posterKey); });
    update((d) => { d.categories.splice(index, 1); });
    if (section === c.slug) setSection('profile');
  };

  /* ---------- reels ---------- */

  const addReel = (e) => {
    e.preventDefault();
    const found = parseLink(linkUrl);
    if (!found) { setError(LINK_HELP); return; }
    setError('');
    update((d) => { d.reels.unshift({ id: `reel-${uid()}`, type: found.type, src: linkUrl.trim(), poster: '', caption: '', tag: '' }); });
    setLinkUrl('');
  };

  /* ---------- events ---------- */

  const addEvent = () => {
    const id = `ev-${uid()}`;
    update((d) => { d.events.unshift({ id, title: 'New event', start: todayIso(), end: '', time: '', location: '', description: '', image: '', link: '', linkLabel: '' }); });
  };
  const setEv = (i, k) => (e) => update((d) => { d.events[i][k] = e.target.value; });

  /* ---------- publish ---------- */

  const publish = async () => {
    setError('');
    setStatus('Publishing…');
    try {
      const saved = await publishContent(draft);
      setContent(saved);
      const keys = removedKeys.current.splice(0);
      await Promise.allSettled(keys.map(deleteMedia));
      setDirty(false);
      setStatus(DEMO ? 'Saved in this browser (preview mode).' : 'Published. Live on the site within a minute.');
    } catch (err) {
      setStatus('');
      setError(err.message);
      if (!isLoggedIn()) navigate('/login');
    }
  };

  const signOut = () => {
    if (dirty && !window.confirm('You have unpublished changes. Sign out anyway?')) return;
    logout();
    navigate('/');
  };

  const counts = useMemo(() => draft.categories.reduce((n, c) => n + c.items.length, 0), [draft]);
  const eventStatus = useMemo(() => {
    const { live, next } = sortEvents(draft.events);
    return (e) => (live.includes(e) ? 'live' : next.includes(e) ? 'upcoming' : 'past');
  }, [draft.events]);

  if (!isLoggedIn()) return <Navigate to="/login" replace />;

  const p = draft.profile;
  const setP = (k) => (e) => update((d) => { d.profile[k] = e.target.value; });
  const targets = linkTargets(draft.categories);
  const panelBtn = (id, label, count) => (
    <button type="button" className={section === id ? 'is-on' : ''} onClick={() => setSection(id)}>
      {label}{count !== undefined && <span>{count}</span>}
    </button>
  );

  return (
    <div className="editor">
      <header className="editor__bar">
        <div className="editor__brand">
          <strong>Editor</strong>
          <span>{draft.categories.length} sections · {counts} items{DEMO ? ' · preview mode' : ''}</span>
        </div>
        <div className="editor__actions">
          {status && <span className="editor__status">{status}</span>}
          {dirty && !status && <span className="editor__status editor__status--warn">Unpublished changes</span>}
          <Link to="/" className="btn btn--ghost btn--sm" target="_blank">View site ↗</Link>
          <button type="button" className="btn btn--sm" onClick={publish} disabled={!dirty || uploading}>{uploading ? 'Uploading…' : 'Publish'}</button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={signOut}>Sign out</button>
        </div>
      </header>

      <div className="editor__body">
        <aside className="editor__side">
          {panelBtn('profile', 'Profile & home page')}
          {panelBtn('events', 'Events', draft.events.length)}
          {panelBtn('menu', 'Menu & index')}
          {panelBtn('labels', 'Labels & text')}
          {panelBtn('reels', 'Reels strip', draft.reels.length)}
          <p className="editor__side-label">Sections</p>
          {draft.categories.map((c, i) => (
            <button type="button" key={c.slug} className={`ed-side-item ${section === c.slug ? 'is-on' : ''} ${c.hidden ? 'is-hidden' : ''}`} onClick={() => setSection(c.slug)} {...sectionDrag(i)} title="Drag to reorder sections">
              <i className="ed-grip" aria-hidden="true">⋮⋮</i>{c.title}<span>{c.hidden ? 'hidden' : c.items.length}</span>
            </button>
          ))}
          <button type="button" className="editor__add" onClick={addSection}>+ Add section</button>
          {DEMO && <button type="button" className="editor__reset" onClick={() => { resetDemoContent(); window.location.reload(); }}>Reset preview content</button>}
        </aside>

        <section className="editor__main">
          {error && <p className="editor__error" role="alert">{error} <button type="button" onClick={() => setError('')}>Dismiss</button></p>}

          {/* ---------------- Profile ---------------- */}
          {section === 'profile' && (
            <div className="ed-panel">
              <h2>Profile & home page</h2>
              <div className="ed-grid">
                <Field label="Name"><input value={p.name} onChange={setP('name')} /></Field>
                <Field label="Tagline"><input value={p.tagline} onChange={setP('tagline')} /></Field>
                <Field label="Introduction" hint="The large paragraph that lights up as visitors scroll."><textarea rows={4} value={p.intro} onChange={setP('intro')} /></Field>
                <Field label="Short bio"><textarea rows={3} value={p.bio} onChange={setP('bio')} /></Field>
                <Field label="Passions" hint="Comma separated. These scroll across the page.">
                  <input value={p.passions.join(', ')} onChange={(e) => update((d) => { d.profile.passions = e.target.value.split(',').map((s) => s.trim()).filter(Boolean); })} />
                </Field>
                <Field label="Email"><input type="email" value={p.email} onChange={setP('email')} /></Field>
                <Field label="Instagram"><input value={p.instagram} onChange={setP('instagram')} /></Field>
                <Field label="Facebook"><input value={p.facebook} onChange={setP('facebook')} /></Field>
              </div>
              <div className="ed-hero">
                <div className="ed-hero__head">
                  <span className="ed-pick__label">Opening gallery</span>
                  <span className="ed-hint">These photos run across the opening screen, in this order. With fewer than two, the single opening image below is shown instead.</span>
                </div>
                <div className="ed-hero__list">
                  {(p.heroGallery || []).map((src, i, all) => (
                    <figure key={`${src}-${i}`} className="ed-hero__item">
                      <img src={src} alt="" />
                      <figcaption>
                        <button type="button" disabled={i === 0} aria-label="Move left" onClick={() => update((d) => { const g = d.profile.heroGallery; [g[i - 1], g[i]] = [g[i], g[i - 1]]; })}>←</button>
                        <button type="button" disabled={i === all.length - 1} aria-label="Move right" onClick={() => update((d) => { const g = d.profile.heroGallery; [g[i + 1], g[i]] = [g[i], g[i + 1]]; })}>→</button>
                        <button type="button" aria-label="Remove" onClick={() => update((d) => { d.profile.heroGallery.splice(i, 1); })}>✕</button>
                      </figcaption>
                    </figure>
                  ))}
                  <UploadButton className="ed-hero__add" label="+ Add photo" folder="site" onError={setError} onDone={({ url }) => update((d) => { d.profile.heroGallery = [...(d.profile.heroGallery || []), url]; })} />
                </div>
              </div>
              <div className="ed-picks">
                <ImagePick label="Opening image" folder="site" value={p.heroImage} onError={setError} onChange={(v) => update((d) => { d.profile.heroImage = v; })} />
                <ImagePick label="Portrait" folder="site" value={p.portrait} onError={setError} onChange={(v) => update((d) => { d.profile.portrait = v; })} />
              </div>
            </div>
          )}

          {/* ---------------- Events ---------------- */}
          {section === 'events' && (
            <div className="ed-panel">
              <div className="ed-panel__head">
                <h2>Events</h2>
                <button type="button" className="btn btn--sm" onClick={addEvent}>+ Add event</button>
              </div>
              <p className="ed-hint">Ongoing events get a large highlighted card and a “Live now” banner at the top of every page. Upcoming events are listed by date. Past events disappear from the site automatically but stay here until you delete them.</p>
              <div className="ed-grid">
                <Field label="Where the Events section appears">
                  <select value={draft.eventsPlacement} onChange={(e) => update((d) => { d.eventsPlacement = e.target.value; })}>
                    <option value="top">At the top, right after the opening image</option>
                    <option value="afterAbout">After the About section</option>
                    <option value="beforeFooter">Near the bottom, before Contact</option>
                    <option value="hidden">Hidden</option>
                  </select>
                </Field>
              </div>
              {draft.events.length === 0 && <p className="ed-empty">No events yet. Add one to show it on the site.</p>}
              <ul className="ed-events">
                {draft.events.map((ev, i) => {
                  const st = eventStatus(ev);
                  return (
                    <li key={ev.id} className={`ed-event is-${st}`} {...eventDrag(i)}>
                      <div className="ed-event__head">
                        <i className="ed-grip" aria-hidden="true">⋮⋮</i>
                        <span className={`ed-event__status is-${st}`}>{st === 'live' ? 'Happening now' : st === 'upcoming' ? 'Upcoming' : 'Past, not shown'}</span>
                        <span className="ed-event__when">{formatRange(ev.start, ev.end)}</span>
                        <button type="button" className="btn btn--danger btn--sm" onClick={() => window.confirm(`Delete “${ev.title}”?`) && update((d) => { d.events.splice(i, 1); })}>Delete</button>
                      </div>
                      <div className="ed-event__body">
                        <ImagePick label="Image" folder="events" value={ev.image} empty="No image" onError={setError} onChange={(v) => update((d) => { d.events[i].image = v; })} />
                        <div className="ed-grid ed-grid--tight">
                          <Field label="Title" wide><input value={ev.title} onChange={setEv(i, 'title')} /></Field>
                          <Field label="Starts"><input type="date" value={ev.start} onChange={setEv(i, 'start')} /></Field>
                          <Field label="Ends" hint="Leave empty for a one-day event."><input type="date" value={ev.end} min={ev.start} onChange={setEv(i, 'end')} /></Field>
                          <Field label="Time"><input placeholder="e.g. 3:00 PM – 5:00 PM" value={ev.time} onChange={setEv(i, 'time')} /></Field>
                          <Field label="Location"><input placeholder="e.g. Anna Nagar, Chennai" value={ev.location} onChange={setEv(i, 'location')} /></Field>
                          <Field label="Description" wide><textarea rows={2} value={ev.description} onChange={setEv(i, 'description')} /></Field>
                          <Field label="Link (optional)"><input placeholder="https://…" value={ev.link} onChange={setEv(i, 'link')} /></Field>
                          <Field label="Link text"><input placeholder="Details" value={ev.linkLabel} onChange={setEv(i, 'linkLabel')} /></Field>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* ---------------- Menu ---------------- */}
          {section === 'menu' && (
            <div className="ed-panel">
              <h2>Menu & index</h2>

              <h3 className="ed-sub">Top menu links</h3>
              <p className="ed-hint">The links across the top of the site (inside the Index menu on phones). Drag to reorder. A link can point to a part of the home page, a section, or any web address.</p>
              <ul className="ed-rows">
                {draft.nav.map((n, i) => (
                  <li key={n.id} className="ed-row" {...navDrag(i)}>
                    <i className="ed-grip" aria-hidden="true">⋮⋮</i>
                    <input aria-label="Label" placeholder="Label" value={n.label} onChange={(e) => update((d) => { d.nav[i].label = e.target.value; })} />
                    <input aria-label="Link" list="ed-targets" placeholder="#about, /work/wildlife or https://…" value={n.href} onChange={(e) => update((d) => { d.nav[i].href = e.target.value; })} />
                    <button type="button" className="danger" onClick={() => update((d) => { d.nav.splice(i, 1); })} aria-label="Remove link">✕</button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => update((d) => { d.nav.push({ id: `nav-${uid()}`, label: 'New link', href: '#work' }); })}>+ Add menu link</button>

              <h3 className="ed-sub">Index menu</h3>
              <p className="ed-hint">The full-screen list that opens from the Index button. Sections appear here in the same order as on the site; drag to reorder, or untick to leave one out of the menu while keeping it on the page.</p>
              <ul className="ed-rows">
                {draft.categories.map((c, i) => (
                  <li key={c.slug} className="ed-row" {...indexDrag(i)}>
                    <i className="ed-grip" aria-hidden="true">⋮⋮</i>
                    <input aria-label="Section name" value={c.title} onChange={(e) => update((d) => { d.categories[i].title = e.target.value; })} />
                    <label className="ed-check"><input type="checkbox" checked={!c.hideInIndex} onChange={(e) => update((d) => { d.categories[i].hideInIndex = !e.target.checked; })} /> In menu</label>
                    <label className="ed-check"><input type="checkbox" checked={!c.hidden} onChange={(e) => update((d) => { d.categories[i].hidden = !e.target.checked; })} /> On site</label>
                    <button type="button" className="danger" onClick={() => removeSection(i)} aria-label="Delete section">✕</button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn--ghost btn--sm" onClick={addSection}>+ Add section</button>

              <h3 className="ed-sub">Extra index links</h3>
              <p className="ed-hint">Optional entries shown after the sections, for example a link to a YouTube channel or a past event.</p>
              <ul className="ed-rows">
                {draft.indexLinks.map((l, i) => (
                  <li key={l.id} className="ed-row" {...extraDrag(i)}>
                    <i className="ed-grip" aria-hidden="true">⋮⋮</i>
                    <input aria-label="Label" placeholder="Label" value={l.label} onChange={(e) => update((d) => { d.indexLinks[i].label = e.target.value; })} />
                    <input aria-label="Link" list="ed-targets" placeholder="https://…" value={l.href} onChange={(e) => update((d) => { d.indexLinks[i].href = e.target.value; })} />
                    <button type="button" className="danger" onClick={() => update((d) => { d.indexLinks.splice(i, 1); })} aria-label="Remove link">✕</button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => update((d) => { d.indexLinks.push({ id: `ix-${uid()}`, label: 'New link', href: 'https://' }); })}>+ Add index link</button>
              <datalist id="ed-targets">{targets.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</datalist>
            </div>
          )}

          {/* ---------------- Labels ---------------- */}
          {section === 'labels' && (
            <div className="ed-panel">
              <div className="ed-panel__head">
                <h2>Labels & text</h2>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => window.confirm('Put every label back to its original text?') && update((d) => { d.labels = { ...DEFAULT_LABELS }; })}>Reset all labels</button>
              </div>
              <p className="ed-hint">Every fixed piece of text on the site. Section titles and descriptions are edited in each section; menu links in Menu & index.</p>
              {LABEL_GROUPS.map(([group, fields]) => (
                <fieldset key={group} className="ed-group">
                  <legend>{group}</legend>
                  <div className="ed-grid ed-grid--tight">
                    {fields.map(([key, hint]) => (
                      <Field key={key} label={hint}>
                        <input value={draft.labels[key] ?? ''} placeholder={DEFAULT_LABELS[key]} onChange={(e) => update((d) => { d.labels[key] = e.target.value; })} />
                      </Field>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          )}

          {/* ---------------- Reels ---------------- */}
          {section === 'reels' && (
            <div className="ed-panel">
              <h2>Reels strip</h2>
              <p className="ed-hint">The sideways-scrolling row on the home page. Each card opens the post on Instagram, YouTube or Facebook. Drag to reorder. YouTube links get a cover automatically; for others, upload a cover image.</p>
              <form className="ed-ig" onSubmit={addReel}>
                <input placeholder="Paste a YouTube, Instagram or Facebook link" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
                <button type="submit" className="btn btn--ghost btn--sm">Add reel</button>
              </form>
              <ul className="ed-items">
                {draft.reels.map((r, i) => (
                  <li key={r.id} className="ed-item" {...reelDrag(i)}>
                    <div className="ed-thumb"><span className="ed-thumb__pos">{i + 1}</span><Thumb item={r} tone="dune" /><span className="ed-thumb__type">{PROVIDER_NAMES[r.type] || r.type}</span></div>
                    <input className="ed-item__caption" placeholder="Caption" value={r.caption} onChange={(e) => update((d) => { d.reels[i].caption = e.target.value; })} />
                    <input className="ed-item__caption" placeholder="Label, e.g. Drone" value={r.tag || ''} onChange={(e) => update((d) => { d.reels[i].tag = e.target.value; })} />
                    <input className="ed-item__caption ed-item__link" placeholder="Link" value={r.src} onChange={(e) => update((d) => { d.reels[i].src = e.target.value; const f = parseLink(e.target.value); if (f) d.reels[i].type = f.type; })} />
                    <div className="ed-item__tools">
                      <button type="button" onClick={() => update((d) => reorder(d.reels, i, i - 1))} disabled={i === 0} aria-label="Move earlier">↑</button>
                      <button type="button" onClick={() => update((d) => reorder(d.reels, i, i + 1))} disabled={i === draft.reels.length - 1} aria-label="Move later">↓</button>
                      <UploadButton label="Cover" folder="reels" onError={setError} onDone={({ url, key }) => update((d) => { forget(d.reels[i].posterKey); d.reels[i].poster = url; d.reels[i].posterKey = key; })} />
                      <a href={r.src} target="_blank" rel="noreferrer" className="ed-item__open">Open ↗</a>
                      <button type="button" className="danger" onClick={() => window.confirm('Remove this reel from the strip?') && update((d) => { forget(d.reels[i].posterKey); d.reels.splice(i, 1); })} aria-label="Remove">✕</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* ---------------- A section ---------------- */}
          {cat && (
            <div className="ed-panel">
              <div className="ed-panel__head">
                <h2>{cat.title}</h2>
                <div>
                  <Link className="btn btn--ghost btn--sm" to={`/work/${cat.slug}`} target="_blank">Preview ↗</Link>
                  <button type="button" className="btn btn--danger btn--sm" onClick={() => removeSection()}>Delete section</button>
                </div>
              </div>

              <div className="ed-grid">
                <Field label="Title"><input value={cat.title} onChange={(e) => updateCat((c) => { c.title = e.target.value; })} /></Field>
                <Field label="Kicker" hint="Small label above the title, e.g. “02 — Drone”."><input value={cat.kicker} onChange={(e) => updateCat((c) => { c.kicker = e.target.value; })} /></Field>
                <Field label="Group" hint="Sections with the same group name are listed together under one heading in the Index, e.g. “Sports Photography”. Leave empty for a section that stands on its own.">
                  <input list="ed-groups" value={cat.group || ''} placeholder="No group" onChange={(e) => updateCat((c) => { c.group = e.target.value; })} />
                  <datalist id="ed-groups">
                    {[...new Set(draft.categories.map((c) => c.group?.trim()).filter(Boolean))].map((g) => <option key={g} value={g} />)}
                  </datalist>
                </Field>
                <Field label="Description"><textarea rows={3} value={cat.description} onChange={(e) => updateCat((c) => { c.description = e.target.value; })} /></Field>
                <Field label="Visibility">
                  <label className="ed-check"><input type="checkbox" checked={!cat.hidden} onChange={(e) => updateCat((c) => { c.hidden = !e.target.checked; })} /> Show this section on the site</label>
                  <label className="ed-check"><input type="checkbox" checked={!cat.hideInIndex} onChange={(e) => updateCat((c) => { c.hideInIndex = !e.target.checked; })} /> List it in the Index menu</label>
                </Field>
                <Field label="Placeholder colour" hint="Used only for tiles that do not have a photo yet.">
                  <select value={cat.tone} onChange={(e) => updateCat((c) => { c.tone = e.target.value; })}>
                    {TONES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
              </div>

              <div
                className={`ed-drop ${dragOver ? 'is-over' : ''}`}
                onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragOver(true); } }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
                onClick={() => fileRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
              >
                <strong>Drop photos or videos here</strong>
                <span>or click to choose from this device · JPG, PNG, WebP, HEIC, MP4, MOV · several at once</span>
                <input ref={fileRef} type="file" multiple accept="image/*,video/*" hidden onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }} />
              </div>

              {queue.length > 0 && (
                <ul className="ed-queue">
                  {queue.map((q) => (
                    <li key={q.id} className={`is-${q.state}`}>
                      <span>{q.name}</span>
                      {q.state === 'uploading' && <i style={{ width: `${q.progress}%` }} />}
                      <em>{q.state === 'error' ? q.message : q.state === 'done' ? 'Added' : `${q.progress}%`}</em>
                    </li>
                  ))}
                </ul>
              )}

              <form className="ed-ig" onSubmit={addLink}>
                <input placeholder="…or paste a YouTube, Instagram or Facebook link" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
                <button type="submit" className="btn btn--ghost btn--sm">Add from link</button>
              </form>

              {cat.items.length === 0 && <p className="ed-empty">No photos in this section yet.</p>}
              {cat.items.length > 1 && <p className="ed-hint">Drag cards to rearrange, or type a position number. Size sets how big a photo appears on the section page.</p>}
              <ul className="ed-items">
                {cat.items.map((item, i) => {
                  const external = isExternal(item);
                  return (
                    <li key={item.id} className="ed-item" {...itemDrag(i)}>
                      <div className="ed-thumb" title="Drag to rearrange">
                        <span className="ed-thumb__pos">{i + 1}</span>
                        <Thumb item={item} tone={cat.tone} />
                        {cat.cover === item.id && <span className="ed-thumb__cover">Cover</span>}
                        <span className="ed-thumb__type">{PROVIDER_NAMES[item.type] || item.type}</span>
                      </div>
                      <input className="ed-item__caption" placeholder="Caption" value={item.caption} onChange={(e) => updateCat((c) => { c.items[i].caption = e.target.value; })} />
                      {external && (
                        <input className="ed-item__caption ed-item__link" placeholder="Link" value={item.src} onChange={(e) => editLink(i, e.target.value)} />
                      )}
                      <div className="ed-item__tools">
                        <input
                          className="ed-pos"
                          type="number"
                          min={1}
                          max={cat.items.length}
                          aria-label="Position"
                          title="Type a position and press Enter"
                          value={positionDraft[item.id] ?? i + 1}
                          onChange={(e) => setPositionDraft({ [item.id]: e.target.value })}
                          onBlur={(e) => placeAt(i, e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                        />
                        <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier">↑</button>
                        <button type="button" onClick={() => move(i, 1)} disabled={i === cat.items.length - 1} aria-label="Move later">↓</button>
                        <select aria-label="Size" title="Size on the section page" value={item.size || 'auto'} onChange={(e) => updateCat((c) => { c.items[i].size = e.target.value; })}>
                          {Object.entries(TILE_SIZE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </select>
                      </div>
                      <div className="ed-item__tools">
                        {external
                          ? <UploadButton label={item.poster ? 'New cover' : 'Add cover'} folder={cat.slug} onError={setError} onDone={setPoster(i)} />
                          : <UploadButton label="Replace" accept="image/*,video/*" folder={cat.slug} onError={setError} onDone={replaceFile(i)} />}
                        {item.type === 'video' && <UploadButton label="Poster" folder={cat.slug} onError={setError} onDone={setPoster(i)} />}
                        <button type="button" onClick={() => updateCat((c) => { c.cover = item.id; })} disabled={cat.cover === item.id} title="Use as the section's main photo">Cover</button>
                        <select aria-label="Move to section" value="" onChange={(e) => e.target.value && moveTo(i, e.target.value)}>
                          <option value="">Move to…</option>
                          {draft.categories.filter((c) => c.slug !== cat.slug).map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
                        </select>
                        <button type="button" className="danger" onClick={() => remove(i)} aria-label="Delete">✕</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
