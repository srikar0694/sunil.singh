import { useContent } from '../lib/content';
import { fill } from '../lib/defaults';

export const Footer = () => {
  const { content, labels } = useContent();
  const p = content.profile;
  return (
    <footer className="footer" id="contact">
      <p className="eyebrow">{labels.footerEyebrow}</p>
      <h2 className="footer__title">
        {labels.footerTitle}<br /><em>{labels.footerTitleAccent}</em>
      </h2>
      <div className="footer__links">
        {p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}
        {p.instagram && <a href={p.instagram} target="_blank" rel="noreferrer">Instagram ↗</a>}
        {p.facebook && <a href={p.facebook} target="_blank" rel="noreferrer">Facebook ↗</a>}
      </div>
      <div className="footer__base">
        <span>© {new Date().getFullYear()} {p.name}</span>
        <span>{fill(labels.footerNote, { name: p.name })}</span>
      </div>
    </footer>
  );
};
