// Defaults for everything the editor can change beyond photos. Older published
// content is merged with these, so new labels always have a value.

export const DEFAULT_LABELS = {
  heroRoles: 'Photography · Wildlife · Aerial · Sport',
  scrollCue: 'Scroll',
  aboutEyebrow: 'About',
  workEyebrow: 'The work',
  workTitle: '{count} ways of',
  workTitleAccent: 'seeing the world.',
  worksSuffix: 'works',
  viewCollection: 'View the collection',
  eventsEyebrow: 'Events',
  eventsTitle: 'Happening',
  eventsTitleAccent: 'now & next.',
  eventsLive: 'Happening now',
  eventsUpcoming: 'Coming up',
  eventsDetails: 'Details',
  bannerLive: 'Live now',
  reelsEyebrow: 'In motion',
  reelsTitle: 'Reels from',
  reelsTitleAccent: 'the road.',
  reelsNote: 'Straight from his Instagram. Tap a reel to watch it there.',
  reelsWatch: 'Watch ↗',
  nextCollection: 'Next collection',
  groupEyebrow: 'Collection',
  groupSections: 'sections',
  groupViewAll: 'View all',
  footerEyebrow: 'Say hello',
  footerTitle: 'Let’s go for',
  footerTitleAccent: 'a ride.',
  footerNote: 'All photographs by {name}. Please ask before reuse.',
  menuButton: 'Index',
  menuClose: 'Close',
  photoSoon: 'Photo coming soon',
};

/** What each label is, for the editor. Grouped in display order. */
export const LABEL_GROUPS = [
  ['Opening screen', [['heroRoles', 'Line under the tagline'], ['scrollCue', 'Scroll hint']]],
  ['About', [['aboutEyebrow', 'Small label']]],
  ['Work index', [['workEyebrow', 'Small label'], ['workTitle', 'Title, first line ({count} = number of sections)'], ['workTitleAccent', 'Title, highlighted line'], ['worksSuffix', 'Word after each count'], ['viewCollection', 'Button under each section']]],
  ['Events', [['eventsEyebrow', 'Small label'], ['eventsTitle', 'Title, first line'], ['eventsTitleAccent', 'Title, highlighted line'], ['eventsLive', 'Badge for ongoing events'], ['eventsUpcoming', 'Label for upcoming events'], ['eventsDetails', 'Default link text'], ['bannerLive', 'Top banner label']]],
  ['Reels strip', [['reelsEyebrow', 'Small label'], ['reelsTitle', 'Title, first line'], ['reelsTitleAccent', 'Title, highlighted line'], ['reelsNote', 'Note beside the title'], ['reelsWatch', 'Link text on each reel']]],
  ['Section pages', [['nextCollection', 'Label above the next section']]],
  ['Group pages', [['groupEyebrow', 'Small label above a group name'], ['groupSections', 'Word after the number of sections'], ['groupViewAll', 'Link at the end of an open group in the Index']]],
  ['Footer', [['footerEyebrow', 'Small label'], ['footerTitle', 'Big line, first part'], ['footerTitleAccent', 'Big line, highlighted part'], ['footerNote', 'Copyright note ({name} = his name)']]],
  ['Menu', [['menuButton', 'Index button'], ['menuClose', 'Close button']]],
  ['Gallery', [['photoSoon', 'Text on empty photo slots']]],
];

export const DEFAULT_NAV = [
  { id: 'nav-work', label: 'Work', href: '#work' },
  { id: 'nav-about', label: 'About', href: '#about' },
  { id: 'nav-events', label: 'Events', href: '#events' },
  { id: 'nav-reels', label: 'Reels', href: '#reels' },
  { id: 'nav-contact', label: 'Contact', href: '#contact' },
];

export const normalizeContent = (c) => ({
  ...c,
  labels: { ...DEFAULT_LABELS, ...(c.labels || {}) },
  nav: c.nav?.length ? c.nav : DEFAULT_NAV,
  indexLinks: c.indexLinks || [],
  events: c.events || [],
  eventsPlacement: c.eventsPlacement || 'top',
  reels: c.reels || [],
});

export const groupSlug = (name) => String(name || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');

/**
 * Index rows: a section on its own, or a group heading with its sections.
 * Sections sharing a `group` name are gathered where the first of them sits.
 */
export const groupRows = (categories) => {
  const rows = [];
  const groups = new Map();
  for (const c of categories) {
    const name = String(c.group || '').trim();
    if (!name) { rows.push({ kind: 'section', key: c.slug, cat: c }); continue; }
    const id = groupSlug(name);
    if (!groups.has(id)) {
      const row = { kind: 'group', key: `group-${id}`, slug: id, title: name, cats: [] };
      groups.set(id, row);
      rows.push(row);
    }
    groups.get(id).cats.push(c);
  }
  return rows;
};

/** Fills {name}, {count} style tokens. */
export const fill = (text, vars) => String(text ?? '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Splits events into ongoing and upcoming (past ones are dropped), sorted by date. */
export const sortEvents = (events = []) => {
  const t = today();
  const live = [];
  const next = [];
  events.forEach((e) => {
    if (!e.start || e.hidden) return;
    const end = e.end || e.start;
    if (end < t) return;
    (e.start <= t ? live : next).push(e);
  });
  const byStart = (a, b) => a.start.localeCompare(b.start);
  return { live: live.sort(byStart), next: next.sort(byStart) };
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parts = (iso) => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d }; };

/** "6 Dec 2026", or "6–8 Dec 2026", or "28 Dec – 2 Jan 2027". */
export const formatRange = (start, end) => {
  if (!start) return '';
  const a = parts(start);
  if (!end || end === start) return `${a.d} ${MONTHS[a.m - 1]} ${a.y}`;
  const b = parts(end);
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${MONTHS[a.m - 1]} ${a.y}`;
  if (a.y === b.y) return `${a.d} ${MONTHS[a.m - 1]} – ${b.d} ${MONTHS[b.m - 1]} ${a.y}`;
  return `${a.d} ${MONTHS[a.m - 1]} ${a.y} – ${b.d} ${MONTHS[b.m - 1]} ${b.y}`;
};
