import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useContent } from '../lib/content';
import { DEMO, deleteMedia, isLoggedIn, logout, publishContent, resetDemoContent, uploadFile } from '../lib/api';
import { imageSrc, isInstagramUrl } from '../lib/media';

const TONES = ['forest', 'sea', 'dawn', 'dune', 'turf', 'ember', 'spice', 'steel'];
const MAX_IMAGE = 40 * 1024 * 1024;
const MAX_VIDEO = 1024 * 1024 * 1024;

const uid = () => Math.random().toString(36).slice(2, 10);
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40);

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

const Thumb = ({ item, tone }) => {
  if (item.type === 'video' && item.src) return <video src={item.src} muted preload="metadata" />;
  if (item.type === 'instagram') {
    return <div className="ed-thumb__ig"><span>Instagram</span><small>{item.src.replace(/^https?:\/\/(www\.)?/, '')}</small></div>;
  }
  return <img src={imageSrc(item, tone)} alt="" />;
};

const Field = ({ label, children, hint }) => (
  <label className="ed-field">
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

/** Single-image picker used for the hero and portrait. */
const ImagePick = ({ label, value, onChange, folder, onError }) => {
  const [progress, setProgress] = useState(null);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { url } = await uploadFile(file, folder, setProgress);
      onChange(url);
    } catch (err) { onError(err.message); } finally { setProgress(null); }
  };
  return (
    <div className="ed-pick">
      <span className="ed-pick__label">{label}</span>
      <div className="ed-pick__box">
        {value ? <img src={value} alt="" /> : <span>Using a gallery cover</span>}
        {progress !== null && <i style={{ width: `${progress}%` }} />}
      </div>
      <div className="ed-pick__actions">
        <label className="btn btn--ghost btn--sm">Upload<input type="file" accept="image/*" hidden onChange={pick} /></label>
        {value && <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange('')}>Remove</button>}
      </div>
    </div>
  );
};

export const Admin = () => {
  const navigate = useNavigate();
  const { content, setContent } = useContent();
  const [draft, setDraft] = useState(() => structuredClone(content));
  const [section, setSection] = useState('profile');
  const [queue, setQueue] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [igUrl, setIgUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);
  const removedKeys = useRef([]);

  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const catIndex = draft.categories.findIndex((c) => c.slug === section);
  const cat = draft.categories[catIndex];
  const uploading = queue.some((q) => q.state === 'uploading');

  const update = (fn) => {
    setDraft((d) => { const next = structuredClone(d); fn(next); return next; });
    setDirty(true);
    setStatus('');
  };
  const updateCat = (fn) => update((d) => fn(d.categories.find((c) => c.slug === section)));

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
          const c = d.categories.find((x) => x.slug === target);
          c?.items.unshift({
            id,
            type: isVideo ? 'video' : 'image',
            src: uploaded.url,
            key: uploaded.key,
            ratio,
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

  const addInstagram = (e) => {
    e.preventDefault();
    if (!isInstagramUrl(igUrl)) { setError('Paste a link to an Instagram post or reel, e.g. https://www.instagram.com/reel/ABC123/'); return; }
    setError('');
    updateCat((c) => c.items.unshift({ id: `ig-${uid()}`, type: 'instagram', src: igUrl.trim(), ratio: 0.8, caption: '' }));
    setIgUrl('');
  };

  const addReel = (e) => {
    e.preventDefault();
    if (!isInstagramUrl(igUrl)) { setError('Paste a link to an Instagram post or reel, e.g. https://www.instagram.com/reel/ABC123/'); return; }
    setError('');
    update((d) => { d.reels = d.reels || []; d.reels.unshift({ id: `reel-${uid()}`, type: 'instagram', src: igUrl.trim(), poster: '', caption: '', tag: '' }); });
    setIgUrl('');
  };

  const moveReel = (i, dir) => update((d) => {
    const j = i + dir;
    if (j < 0 || j >= d.reels.length) return;
    [d.reels[i], d.reels[j]] = [d.reels[j], d.reels[i]];
  });

  const uploadReelCover = async (i, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { url } = await uploadFile(file, 'reels');
      update((d) => { d.reels[i].poster = url; });
    } catch (err) { setError(err.message); }
  };

  const move = (i, d) => updateCat((c) => {
    const j = i + d;
    if (j < 0 || j >= c.items.length) return;
    [c.items[i], c.items[j]] = [c.items[j], c.items[i]];
  });

  const remove = (i) => {
    const item = cat.items[i];
    if (!window.confirm(`Remove “${item.caption || 'this item'}” from ${cat.title}?`)) return;
    if (item.key) removedKeys.current.push(item.key);
    updateCat((c) => { c.items.splice(i, 1); });
  };

  const moveTo = (i, slug) => update((d) => {
    const from = d.categories.find((c) => c.slug === section);
    const to = d.categories.find((c) => c.slug === slug);
    const [item] = from.items.splice(i, 1);
    to.items.unshift(item);
  });

  const addSection = () => {
    const title = 'New section';
    let slug = slugify(title) || `section-${uid()}`;
    while (draft.categories.some((c) => c.slug === slug)) slug += '-2';
    const n = draft.categories.length + 1;
    update((d) => d.categories.push({
      slug, title, kicker: `${String(n).padStart(2, '0')} — ${title}`, description: '', tone: TONES[n % TONES.length], cover: '', items: [],
    }));
    setSection(slug);
  };

  const removeSection = () => {
    if (!window.confirm(`Delete the whole “${cat.title}” section and its ${cat.items.length} items?`)) return;
    cat.items.forEach((i) => i.key && removedKeys.current.push(i.key));
    update((d) => { d.categories.splice(catIndex, 1); });
    setSection('profile');
  };

  const moveSection = (d) => update((x) => {
    const j = catIndex + d;
    if (j < 0 || j >= x.categories.length) return;
    [x.categories[catIndex], x.categories[j]] = [x.categories[j], x.categories[catIndex]];
  });

  const publish = async () => {
    setError('');
    setStatus('Publishing…');
    try {
      const saved = await publishContent(draft);
      setContent(saved);
      const keys = removedKeys.current.splice(0);
      await Promise.allSettled(keys.map(deleteMedia));
      setDirty(false);
      setStatus(DEMO ? 'Saved in this browser (demo mode).' : 'Published. Live on the site within a minute.');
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

  if (!isLoggedIn()) return <Navigate to="/login" replace />;

  const p = draft.profile;
  const setP = (k) => (e) => update((d) => { d.profile[k] = e.target.value; });

  return (
    <div className="editor">
      <header className="editor__bar">
        <div className="editor__brand">
          <strong>Editor</strong>
          <span>{draft.categories.length} sections · {counts} items{DEMO ? ' · demo mode' : ''}</span>
        </div>
        <div className="editor__actions">
          {status && <span className="editor__status">{status}</span>}
          {dirty && !status && <span className="editor__status editor__status--warn">Unpublished changes</span>}
          <Link to="/" className="btn btn--ghost btn--sm" target="_blank">View site ↗</Link>
          <button type="button" className="btn btn--sm" onClick={publish} disabled={!dirty || uploading}>
            {uploading ? 'Uploading…' : 'Publish'}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={signOut}>Sign out</button>
        </div>
      </header>

      <div className="editor__body">
        <aside className="editor__side">
          <button type="button" className={section === 'profile' ? 'is-on' : ''} onClick={() => setSection('profile')}>
            Profile & home page
          </button>
          <button type="button" className={section === 'reels' ? 'is-on' : ''} onClick={() => setSection('reels')}>
            Reels strip<span>{(draft.reels || []).length}</span>
          </button>
          <p className="editor__side-label">Sections</p>
          {draft.categories.map((c) => (
            <button type="button" key={c.slug} className={section === c.slug ? 'is-on' : ''} onClick={() => setSection(c.slug)}>
              {c.title}<span>{c.items.length}</span>
            </button>
          ))}
          <button type="button" className="editor__add" onClick={addSection}>+ Add section</button>
          {DEMO && (
            <button type="button" className="editor__reset" onClick={() => { resetDemoContent(); window.location.reload(); }}>
              Reset demo content
            </button>
          )}
        </aside>

        <section className="editor__main">
          {error && <p className="editor__error" role="alert">{error} <button type="button" onClick={() => setError('')}>Dismiss</button></p>}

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
              <div className="ed-picks">
                <ImagePick label="Hero image" folder="site" value={p.heroImage} onError={setError} onChange={(v) => update((d) => { d.profile.heroImage = v; })} />
                <ImagePick label="Portrait" folder="site" value={p.portrait} onError={setError} onChange={(v) => update((d) => { d.profile.portrait = v; })} />
              </div>
            </div>
          )}

          {section === 'reels' && (
            <div className="ed-panel">
              <h2>Reels strip</h2>
              <p className="ed-hint">The sideways-scrolling row of reels on the home page. Each card opens the reel on Instagram. Paste a link to add one, and upload a cover image so the card shows a frame from the reel.</p>
              <form className="ed-ig" onSubmit={addReel}>
                <input placeholder="Paste an Instagram reel or post link" value={igUrl} onChange={(e) => setIgUrl(e.target.value)} />
                <button type="submit" className="btn btn--ghost btn--sm">Add reel</button>
              </form>
              <ul className="ed-items">
                {(draft.reels || []).map((r, i) => (
                  <li key={r.id} className="ed-item">
                    <div className="ed-thumb">
                      {r.poster ? <img src={r.poster} alt="" /> : <div className="ed-thumb__ig"><span>Instagram</span><small>{r.src.replace(/^https?:\/\/(www\.)?/, '')}</small></div>}
                    </div>
                    <input className="ed-item__caption" placeholder="Caption" value={r.caption} onChange={(e) => update((d) => { d.reels[i].caption = e.target.value; })} />
                    <input className="ed-item__caption" placeholder="Label, e.g. Drone" value={r.tag || ''} onChange={(e) => update((d) => { d.reels[i].tag = e.target.value; })} />
                    <div className="ed-item__tools">
                      <button type="button" onClick={() => moveReel(i, -1)} disabled={i === 0} aria-label="Move earlier">↑</button>
                      <button type="button" onClick={() => moveReel(i, 1)} disabled={i === draft.reels.length - 1} aria-label="Move later">↓</button>
                      <label className="ed-item__upload">Cover<input type="file" accept="image/*" hidden onChange={(e) => uploadReelCover(i, e)} /></label>
                      <a href={r.src} target="_blank" rel="noreferrer" className="ed-item__open">Open ↗</a>
                      <button type="button" className="danger" onClick={() => update((d) => { d.reels.splice(i, 1); })} aria-label="Remove">✕</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {cat && (
            <div className="ed-panel">
              <div className="ed-panel__head">
                <h2>{cat.title}</h2>
                <div>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => moveSection(-1)} disabled={catIndex === 0}>Move up</button>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => moveSection(1)} disabled={catIndex === draft.categories.length - 1}>Move down</button>
                  <Link className="btn btn--ghost btn--sm" to={`/work/${cat.slug}`} target="_blank">Preview ↗</Link>
                  <button type="button" className="btn btn--danger btn--sm" onClick={removeSection}>Delete section</button>
                </div>
              </div>

              <div className="ed-grid">
                <Field label="Title"><input value={cat.title} onChange={(e) => updateCat((c) => { c.title = e.target.value; })} /></Field>
                <Field label="Kicker" hint="Small label above the title, e.g. “02 — Drone”."><input value={cat.kicker} onChange={(e) => updateCat((c) => { c.kicker = e.target.value; })} /></Field>
                <Field label="Description"><textarea rows={3} value={cat.description} onChange={(e) => updateCat((c) => { c.description = e.target.value; })} /></Field>
                <Field label="Placeholder colour" hint="Used only for tiles that do not have a photo yet.">
                  <select value={cat.tone} onChange={(e) => updateCat((c) => { c.tone = e.target.value; })}>
                    {TONES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
              </div>

              <div
                className={`ed-drop ${dragOver ? 'is-over' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
                onClick={() => fileRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
              >
                <strong>Drop photos or videos here</strong>
                <span>or click to choose · JPG, PNG, WebP, HEIC, MP4, MOV · several at once</span>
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

              <form className="ed-ig" onSubmit={addInstagram}>
                <input placeholder="Paste an Instagram post or reel link" value={igUrl} onChange={(e) => setIgUrl(e.target.value)} />
                <button type="submit" className="btn btn--ghost btn--sm">Add from Instagram</button>
              </form>

              {cat.items.length === 0 && <p className="ed-empty">No photos in this section yet.</p>}
              <ul className="ed-items">
                {cat.items.map((item, i) => (
                  <li key={item.id} className="ed-item">
                    <div className="ed-thumb">
                      <Thumb item={item} tone={cat.tone} />
                      {cat.cover === item.id && <span className="ed-thumb__cover">Cover</span>}
                      <span className="ed-thumb__type">{item.type}</span>
                    </div>
                    <input
                      className="ed-item__caption"
                      placeholder="Caption"
                      value={item.caption}
                      onChange={(e) => updateCat((c) => { c.items[i].caption = e.target.value; })}
                    />
                    <div className="ed-item__tools">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier">↑</button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === cat.items.length - 1} aria-label="Move later">↓</button>
                      {item.type !== 'instagram' && (
                        <button type="button" onClick={() => updateCat((c) => { c.cover = item.id; })} disabled={cat.cover === item.id}>Cover</button>
                      )}
                      <select aria-label="Move to section" value="" onChange={(e) => e.target.value && moveTo(i, e.target.value)}>
                        <option value="">Move to…</option>
                        {draft.categories.filter((c) => c.slug !== cat.slug).map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
                      </select>
                      <button type="button" className="danger" onClick={() => remove(i)} aria-label="Remove">✕</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
