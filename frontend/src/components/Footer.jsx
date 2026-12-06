import { useContent } from '../lib/content';

export const Footer = () => {
  const { content } = useContent();
  const p = content.profile;
  return (
    <footer className="footer" id="contact">
      <p className="eyebrow">Say hello</p>
      <h2 className="footer__title">
        Let’s go for<br /><em>a ride.</em>
      </h2>
      <div className="footer__links">
        {p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}
        {p.instagram && <a href={p.instagram} target="_blank" rel="noreferrer">Instagram ↗</a>}
        {p.facebook && <a href={p.facebook} target="_blank" rel="noreferrer">Facebook ↗</a>}
      </div>
      <div className="footer__base">
        <span>© {new Date().getFullYear()} {p.name}</span>
        <span>All photographs by {p.name}. Please ask before reuse.</span>
      </div>
    </footer>
  );
};
