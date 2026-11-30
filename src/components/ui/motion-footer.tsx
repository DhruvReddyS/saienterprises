import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { productCategories } from '@/data/products';
import saiLogo from '@/assets/sai-logo-cmyk.png';
import hpmLogo from '@/assets/optimized/hpm-logo.webp';

const NAV = [
  { label: 'Home',       to: '/' },
  { label: 'Machinery',  to: '/machinery' },
  { label: 'About Us',   to: '/about' },
  { label: 'HPM',        to: '/hpm' },
  { label: 'E-Brochure', to: '/brochure' },
  { label: 'Contact',    to: '/contact' },
];

/* Phone numbers live on the contact page only. */
const CONTACTS = [
  { label: 'msrao@saienterprises.info',  href: 'mailto:msrao@saienterprises.info',  kind: 'mail' as const, note: 'Sales' },
  { label: 'venkat@saienterprises.info', href: 'mailto:venkat@saienterprises.info', kind: 'mail' as const, note: 'Service' },
];

const IcoMail = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
);

export const CinematicFooter = (_props: { hideCta?: boolean }) => {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const frame = useRef<number>();

  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold: 0.04 },
    );
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  useEffect(() => () => { if (frame.current) cancelAnimationFrame(frame.current); }, []);

  /* Pointer glow, driven by transform and coalesced to one write per frame. */
  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const node = ref.current;
    if (!node || frame.current) return;
    const x = e.clientX;
    const y = e.clientY;
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined;
      const rect = node.getBoundingClientRect();
      node.style.setProperty('--fx', `${x - rect.left}px`);
      node.style.setProperty('--fy', `${y - rect.top}px`);
    });
  };

  return (
    <footer ref={ref} onMouseMove={handleMouseMove} className={`ftr${visible ? ' is-in' : ''}`}>
      <div className="ftr__grid-bg" aria-hidden="true" />
      <div className="ftr__glow" aria-hidden="true" />

      {/* ══ DIRECTORY ══ */}
      <div className="ftr__body">
        <div className="ftr__cols">
          <div className="ftr__col ftr__col--brand">
            <Link to="/" className="ftr__brand">
              <img src={saiLogo} alt="" aria-hidden="true" loading="lazy" decoding="async" />
              <span>
                <strong>Sai Enterprises</strong>
                <small>Graphic Machinery · Est. 2000</small>
              </span>
            </Link>

            <p className="ftr__blurb">
              India's trusted graphic machinery supplier — pre-press to post-press,
              corrugation and allied finishing, handled end to end by one team.
            </p>

            <div className="ftr__contacts">
              {CONTACTS.map((c) => (
                <a key={c.href} href={c.href} className="ftr__contact">
                  <span className="ftr__contact-ico"><IcoMail /></span>
                  <span className="ftr__contact-tx">
                    {c.label}
                    {c.note && <em>{c.note}</em>}
                  </span>
                </a>
              ))}
            </div>
          </div>

          <div className="ftr__col">
            <h3 className="ftr__h">Navigate</h3>
            <ul className="ftr__list">
              {NAV.map((l) => (
                <li key={l.to}><Link to={l.to}>{l.label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="ftr__col">
            <h3 className="ftr__h">Machinery</h3>
            <ul className="ftr__list">
              {productCategories.map((cat) => (
                <li key={cat.slug}>
                  <Link to={`/machinery?category=${cat.slug}`}>
                    {cat.name}
                    <b>{cat.products.length}</b>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="ftr__col">
            <h3 className="ftr__h">HPM</h3>
            <Link to="/hpm" className="ftr__hpm">
              <img src={hpmLogo} alt="HPM" loading="lazy" decoding="async" />
              <strong>Sole agent in India</strong>
              <span>Machines, spares and service — direct from the manufacturer.</span>
              <em>
                Explore HPM
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </em>
            </Link>
          </div>
        </div>

      </div>

      {/* ══ WORDMARK ══ */}
      <div className="ftr__mark" aria-hidden="true">
        <span>SAI ENTERPRISES</span>
      </div>

      {/* ══ LEGAL ══ */}
      <div className="ftr__legal">
        <span>© {new Date().getFullYear()} Sai Enterprises · Hyderabad, India</span>
        <span className="ftr__legal-mid">Graphic machinery · India &amp; East Africa</span>
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          Back to top
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6" /></svg>
        </button>
      </div>

      <style>{`
        .ftr {
          position: relative;
          overflow: hidden;
          isolation: isolate;
          background: #050a12;
          color: rgb(var(--fg-2));
        }
        .ftr__grid-bg { display: none; }
        .ftr__glow {
          position: absolute; left: 0; top: 0; z-index: 0;
          width: 640px; height: 640px;
          margin: -320px 0 0 -320px;
          pointer-events: none;
          transform: translate3d(var(--fx, 50%), var(--fy, 30%), 0);
          background: radial-gradient(circle, rgba(46,144,255,0.1) 0%, rgba(46,144,255,0.03) 36%, transparent 68%);
          transition: transform .45s cubic-bezier(0.16,1,0.3,1);
          will-change: transform;
        }
        @media (max-width: 767px) { .ftr__glow { display: none; } }

        .ftr > *:not(.ftr__grid-bg):not(.ftr__glow) { position: relative; z-index: 1; }

        /* ══ CTA ══════════════════════════════════════════════ */
        .ftr__cta {
          border-bottom: 1px solid rgb(var(--line-1));
          background: #0a1423;
        }
        .ftr__cta-in {
          max-width: 1300px; margin: 0 auto;
          padding: clamp(56px, 7vw, 96px) clamp(18px, 4vw, 56px);
          display: grid;
          grid-template-columns: 1.35fr 1fr;
          gap: clamp(32px, 5vw, 72px);
          align-items: end;
        }
        @media (max-width: 900px) { .ftr__cta-in { grid-template-columns: 1fr; align-items: start; } }

        .ftr__eyebrow {
          display: inline-flex; align-items: center; gap: 9px;
          font-size: 10px; font-weight: 700;
          letter-spacing: 0.24em; text-transform: uppercase;
          color: hsl(var(--brand-lift));
          margin-bottom: 20px;
        }
        .ftr__eyebrow i {
          width: 22px; height: 2px; border-radius: 2px;
          background: linear-gradient(90deg, hsl(var(--brand)), hsl(var(--accent-cy)));
        }
        .ftr__cta-title {
          font-size: clamp(32px, 4.6vw, 62px);
          font-weight: 760; line-height: 1.02; letter-spacing: -0.038em;
          color: #fff; margin: 0 0 18px;
        }
        .ftr__cta-title span {
          background: linear-gradient(100deg, hsl(var(--brand-lift)), hsl(var(--accent-cy)));
          -webkit-background-clip: text; background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .ftr__cta-sub {
          font-size: 14.5px; line-height: 1.72;
          color: rgb(var(--fg-3)); max-width: 460px; margin: 0;
        }

        .ftr__cta-actions { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
        .ftr__btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 9px;
          padding: 15px 26px;
          border-radius: 4px;
          font-size: 11.5px; font-weight: 700;
          letter-spacing: 0.1em; text-transform: uppercase;
          text-decoration: none; white-space: nowrap;
          transition: transform .3s var(--ease-out-expo), box-shadow .3s ease,
                      filter .3s ease, border-color .3s ease, background .3s ease, color .3s ease;
        }
        .ftr__btn svg { width: 14px; height: 14px; transition: transform .3s var(--ease-out-expo); }
        .ftr__btn--solid {
          color: #fff;
          border: 1px solid hsl(var(--brand) / 0.9);
          background: linear-gradient(180deg, hsl(var(--brand-lift)) -25%, hsl(var(--brand)) 48%, hsl(var(--brand-deep)) 155%);
          box-shadow: var(--rim-strong), 0 10px 26px -9px hsl(var(--brand) / 0.65);
        }
        .ftr__btn--solid:hover {
          transform: translateY(-2px); filter: brightness(1.08);
          box-shadow: var(--rim-strong), 0 18px 38px -10px hsl(var(--brand) / 0.8);
        }
        .ftr__btn--solid:hover svg { transform: translate(2px, -2px); }
        .ftr__btn--ghost {
          color: rgb(var(--fg-2));
          border: 1px solid rgb(var(--line-2));
          background: hsl(var(--s-2) / 0.7);
          box-shadow: var(--rim);
        }
        .ftr__btn--ghost:hover { color: #fff; border-color: hsl(var(--brand) / 0.5); transform: translateY(-2px); }
        .ftr__cta-note {
          font-size: 10px; font-weight: 600;
          letter-spacing: 0.16em; text-transform: uppercase;
          color: rgb(var(--fg-4)); margin-top: 2px;
        }

        /* ══ DIRECTORY ════════════════════════════════════════ */
        .ftr__body {
          max-width: 1300px; margin: 0 auto;
          padding: clamp(44px, 5vw, 68px) clamp(18px, 4vw, 56px) 0;
        }
        .ftr__cols {
          display: grid;
          grid-template-columns: 1.7fr 1fr 1.15fr 1.25fr;
          gap: clamp(26px, 3.4vw, 52px);
        }
        @media (max-width: 1000px) { .ftr__cols { grid-template-columns: 1fr 1fr; gap: 36px; } }
        @media (max-width: 560px)  { .ftr__cols { grid-template-columns: 1fr; gap: 32px; } }

        .ftr__col { opacity: 0; transform: translateY(16px); transition: opacity .7s ease, transform .7s var(--ease-out-expo); }
        .ftr.is-in .ftr__col { opacity: 1; transform: none; }
        .ftr.is-in .ftr__col:nth-child(2) { transition-delay: .07s; }
        .ftr.is-in .ftr__col:nth-child(3) { transition-delay: .14s; }
        .ftr.is-in .ftr__col:nth-child(4) { transition-delay: .21s; }

        .ftr__brand { display: flex; align-items: center; gap: 12px; text-decoration: none; margin-bottom: 18px; }
        .ftr__brand img { height: 46px; width: auto; object-fit: contain; }
        .ftr__brand strong { display: block; font-size: 18px; font-weight: 760; color: #fff; letter-spacing: -0.022em; line-height: 1; }
        .ftr__brand small {
          display: block; margin-top: 4px;
          font-size: 8px; font-weight: 600;
          letter-spacing: 0.2em; text-transform: uppercase;
          color: rgb(var(--fg-4));
        }
        .ftr__blurb { font-size: 13px; line-height: 1.75; color: rgb(var(--fg-3)); max-width: 350px; margin: 0 0 22px; }

        .ftr__contacts { display: flex; flex-direction: column; gap: 10px; }
        .ftr__contact {
          display: inline-flex; align-items: center; gap: 10px;
          text-decoration: none; color: rgb(var(--fg-2));
          font-size: 13px;
          transition: color .22s ease, transform .22s var(--ease-out-expo);
          width: fit-content;
        }
        .ftr__contact-ico {
          width: 28px; height: 28px; flex-shrink: 0;
          display: inline-flex; align-items: center; justify-content: center;
          border-radius: 3px;
          color: hsl(var(--brand-lift));
          background: hsl(var(--brand) / 0.09);
          border: 1px solid hsl(var(--brand) / 0.18);
          transition: background .22s ease, border-color .22s ease;
        }
        .ftr__contact-ico svg { width: 13px; height: 13px; }
        .ftr__contact-tx em { font-style: normal; color: rgb(var(--fg-4)); font-size: 11px; margin-left: 7px; }
        .ftr__contact:hover { color: #fff; transform: translateX(3px); }
        .ftr__contact:hover .ftr__contact-ico { background: hsl(var(--brand) / 0.18); border-color: hsl(var(--brand) / 0.4); }

        .ftr__h {
          font-size: 9.5px; font-weight: 700;
          letter-spacing: 0.24em; text-transform: uppercase;
          color: hsl(var(--brand-lift));
          margin: 0 0 18px;
        }

        .ftr__list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1px; }
        .ftr__list a {
          display: flex; align-items: center; justify-content: space-between; gap: 12px;
          padding: 8px 0;
          font-size: 13.5px;
          color: rgb(var(--fg-3));
          text-decoration: none;
          border-bottom: 1px solid transparent;
          transition: color .22s ease, padding-left .28s var(--ease-out-expo), border-color .22s ease;
        }
        .ftr__list a:hover { color: #fff; padding-left: 8px; border-bottom-color: rgb(var(--line-1)); }
        .ftr__list b {
          font-size: 10px; font-weight: 700;
          color: rgb(var(--fg-4));
          font-variant-numeric: tabular-nums;
          padding: 2px 7px;
          border-radius: 3px;
          background: rgb(255 255 255 / 0.05);
          transition: background .22s ease, color .22s ease;
        }
        .ftr__list a:hover b { background: hsl(var(--brand) / 0.2); color: hsl(var(--brand-lift)); }

        .ftr__hpm {
          display: flex; flex-direction: column; align-items: flex-start; gap: 11px;
          padding: 2px 0 0;
          border: 0;
          background: none;
          box-shadow: none;
          text-decoration: none;
          transition: transform .3s var(--ease-out-expo);
        }
        .ftr__hpm:hover { transform: translateY(-3px); }
        .ftr__hpm img { width: 90px; height: auto; object-fit: contain; }
        .ftr__hpm strong { font-size: 14px; font-weight: 740; color: #fff; letter-spacing: -0.02em; }
        .ftr__hpm span { font-size: 12.5px; line-height: 1.6; color: rgb(var(--fg-4)); }
        .ftr__hpm em {
          font-style: normal; margin-top: 4px;
          display: inline-flex; align-items: center; gap: 7px;
          font-size: 9.5px; font-weight: 700;
          letter-spacing: 0.14em; text-transform: uppercase;
          color: hsl(var(--brand-lift));
          transition: gap .25s ease;
        }
        .ftr__hpm em svg { width: 12px; height: 12px; }
        .ftr__hpm:hover em { gap: 11px; }

        /* ══ WORDMARK ═════════════════════════════════════════ */
        .ftr__mark {
          margin-top: clamp(36px, 4vw, 52px);
          padding: 0 clamp(18px, 4vw, 56px);
          overflow: hidden;
          text-align: center;
          line-height: 0.8;
        }
        .ftr__mark span {
          display: block;
          font-size: clamp(42px, 10vw, 150px);
          font-weight: 780;
          letter-spacing: -0.045em;
          white-space: nowrap;
          user-select: none;
          color: transparent;
          background: linear-gradient(180deg,
            rgba(255,255,255,0.2) 0%,
            rgba(46,144,255,0.15) 46%,
            rgba(255,255,255,0) 92%);
          -webkit-background-clip: text;
          background-clip: text;
          opacity: 0;
          transform: translateY(18%);
          transition: opacity 1s ease .15s, transform 1.1s var(--ease-out-expo) .15s;
        }
        .ftr.is-in .ftr__mark span { opacity: 1; transform: translateY(8%); }

        /* ══ LEGAL ════════════════════════════════════════════ */
        .ftr__legal {
          max-width: 1300px; margin: 0 auto;
          padding: 22px clamp(18px, 4vw, 56px) 30px;
          border-top: 1px solid rgb(var(--line-1));
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px; flex-wrap: wrap;
          font-size: 10.5px;
          color: rgb(var(--fg-4));
        }
        .ftr__legal button {
          display: inline-flex; align-items: center; gap: 8px;
          background: none; border: none; cursor: pointer;
          font-size: 9.5px; font-weight: 700;
          letter-spacing: 0.16em; text-transform: uppercase;
          color: rgb(var(--fg-3));
          transition: color .22s ease;
        }
        .ftr__legal button svg { width: 13px; height: 13px; transition: transform .28s var(--ease-out-expo); }
        .ftr__legal button:hover { color: #fff; }
        .ftr__legal button:hover svg { transform: translateY(-3px); }
        @media (max-width: 680px) {
          .ftr__legal { flex-direction: column; align-items: flex-start; gap: 12px; }
          .ftr__legal-mid { display: none; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ftr__col, .ftr__mark span, .ftr__glow { transition: none !important; }
        }
      `}</style>
    </footer>
  );
};

export default CinematicFooter;
