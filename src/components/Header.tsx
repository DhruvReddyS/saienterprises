import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import saiLogo from '@/assets/sai-logo-cmyk.png';
import BrandImage from '@/components/BrandImage';
import { productCategories } from '@/data/products';
import { openAgentSai } from '@/lib/agentSaiEvents';

const navLinks = [
  { label: 'Home',      to: '/' },
  { label: 'Machinery', to: '/machinery' },
  { label: 'About',     to: '/about' },
  { label: 'HPM',  to: '/hpm' },
  { label: 'Brochure',  to: '/brochure' },
  { label: 'Contact Us', shortLabel: 'Contact', to: '/contact' },
];

/* The machines buyers come for first in each stage. Anything missing an
   image or renamed in the catalogue falls back to the stage's own order. */
const FEATURED: Record<string, string[]> = {
  'pre-press': ['Fully Automatic CTCP', 'CTP', 'Plate Processor'],
  press: ['Sheet Fed Offset', 'Komori Printing Machine', 'Mini Offset'],
  'post-press': ['HPM Programmable Paper Cutter System', 'Perfect Binder', 'Thermal & Water Base Laminator with Sheeter'],
  corrugation: ['Double Profile Paper Corrugation Machine', 'Fully Automatic Flute Laminator', 'Eccentric Slotter'],
};

const featuredFor = (cat: (typeof productCategories)[number]) => {
  const withImages = cat.products.filter((p) => p.image);
  const picks = (FEATURED[cat.slug] ?? [])
    .map((name) => withImages.find((p) => p.name === name))
    .filter((p): p is (typeof withImages)[number] => Boolean(p));
  return [...picks, ...withImages.filter((p) => !picks.includes(p))].slice(0, 3);
};

const Header = () => {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [activeCat, setActiveCat] = useState(productCategories[0]?.slug ?? '');
  const closeTimer = useRef<number>();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setMegaOpen(false);
    document.body.style.overflow = '';
  }, [location]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setMegaOpen(false); setMobileOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const openMega = () => { window.clearTimeout(closeTimer.current); setMegaOpen(true); };
  /* Grace period so the pointer can travel from the trigger down into the panel. */
  const closeMega = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setMegaOpen(false), 150);
  };

  const isActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  const totalMachines = productCategories.reduce((n, c) => n + c.products.length, 0);

  return (
    <>
      {/* ══ PHONE BOTTOM NAV (<768px) ══ */}
      <nav className="pnav min-[768px]:!hidden" aria-label="Primary">
        {navLinks.map((link) => {
          const active = isActive(link.to);
          const icons: Record<string, JSX.Element> = {
            '/':          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
            '/machinery': <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="12" y1="12" x2="12" y2="16"/><line x1="10" y1="14" x2="14" y2="14"/></svg>,
            '/about':     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>,
            '/hpm':  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4v16M20 4v16M4 12h16M8 20V4M16 20V4"/></svg>,
            '/brochure':  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>,
            '/contact':   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.41 2 2 0 0 1 3.58 1.22h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 8.96a16 16 0 0 0 6 6l.62-.62a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 21.27 16.92z"/></svg>,
          };
          return (
            <Link key={link.to} to={link.to} className={`pnav__item${active ? ' is-active' : ''}`}>
              <span className="pnav__ico">{icons[link.to]}</span>
              <span className="pnav__label">{'shortLabel' in link ? link.shortLabel : link.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* ══ DESKTOP / TABLET HEADER ══ */}
      <header className={`hdr max-[767px]:!hidden${scrolled ? ' is-scrolled' : ''}`}>
        <div className="hdr__main">
          <div className="hdr__main-in">
            <Link to="/" className="hdr__brand">
              <BrandImage src={saiLogo} alt="Sai Enterprises" style={{ height: 34 }} />
              <span className="hdr__brand-tx">
                <strong>Sai Enterprises</strong>
                <small>Graphic Machinery · Est. 2000</small>
              </span>
            </Link>

            <nav className="hdr__nav !hidden min-[960px]:!flex" aria-label="Main">
              {navLinks.filter((l) => l.to !== '/contact').map((link) => {
                const isMachinery = link.to === '/machinery';
                return (
                  <div
                    key={link.to}
                    className="hdr__nav-slot"
                    onMouseEnter={isMachinery ? openMega : closeMega}
                    onMouseLeave={isMachinery ? closeMega : undefined}
                  >
                    <Link
                      to={link.to}
                      className={`hdr__link${isActive(link.to) ? ' is-active' : ''}${isMachinery && megaOpen ? ' is-open' : ''}`}
                      aria-expanded={isMachinery ? megaOpen : undefined}
                    >
                      {link.label}
                      {isMachinery && (
                        <svg className="hdr__caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                      )}
                    </Link>
                  </div>
                );
              })}
            </nav>

            <div className="hdr__actions">
              <Link to="/contact" className="hdr__cta !hidden min-[960px]:!inline-flex">
                Request a quote
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 17 17 7M9 7h8v8" />
                </svg>
              </Link>

              <button
                className="hdr__burger min-[960px]:!hidden"
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-label="Toggle menu"
                aria-expanded={mobileOpen}
              >
                <span style={{ transform: mobileOpen ? 'rotate(45deg) translate(4px,4px)' : 'none' }} />
                <span style={{ opacity: mobileOpen ? 0 : 1, transform: mobileOpen ? 'translateX(-8px)' : 'none' }} />
                <span style={{ transform: mobileOpen ? 'rotate(-45deg) translate(4px,-4px)' : 'none' }} />
              </button>
            </div>
          </div>
        </div>

        {/* ── MACHINERY PANEL ──
            Two panes: stages on the left, a live preview of the hovered stage
            on the right (photo, what it covers, three machines to jump into). */}
        <div
          className={`mega${megaOpen ? ' is-open' : ''}`}
          onMouseEnter={openMega}
          onMouseLeave={closeMega}
          aria-hidden={!megaOpen}
        >
          <div className="mega__in">
            <div className="mega__list">
              <div className="mega__eyebrow">Browse by stage</div>
              {productCategories.map((cat, i) => (
                <Link
                  key={cat.id}
                  to={`/machinery?category=${cat.slug}`}
                  className={`mega__row${activeCat === cat.slug ? ' is-active' : ''}`}
                  onMouseEnter={() => setActiveCat(cat.slug)}
                  onFocus={() => setActiveCat(cat.slug)}
                  tabIndex={megaOpen ? 0 : -1}
                  style={{ transitionDelay: megaOpen ? `${30 + i * 30}ms` : '0ms' }}
                >
                  <span className="mega__row-ico" aria-hidden="true">
                    {cat.heroImage ? <img src={cat.heroImage} alt="" loading="lazy" decoding="async" /> : <span>0{i + 1}</span>}
                  </span>
                  <span className="mega__row-tx">
                    <strong>{cat.name}</strong>
                    <small>{cat.products.length} machines</small>
                  </span>
                  <svg className="mega__row-go" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                </Link>
              ))}
              <Link to="/machinery" className="mega__all" tabIndex={megaOpen ? 0 : -1}>
                View all {totalMachines} machines
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
              </Link>
            </div>

            {productCategories.filter((cat) => cat.slug === activeCat).map((cat) => {
              const featured = featuredFor(cat);
              return (
                <div className="mega__preview" key={cat.slug}>
                  <Link to={`/machinery?category=${cat.slug}`} className="mega__hero" tabIndex={megaOpen ? 0 : -1}>
                    {cat.heroImage && <img src={cat.heroImage} alt="" loading="lazy" decoding="async" />}
                    <span className="mega__hero-tx">
                      <small>{cat.products.length} machines</small>
                      <strong>{cat.name}</strong>
                      <em>{cat.description}</em>
                    </span>
                  </Link>
                  {featured.length > 0 && (
                    <>
                      <div className="mega__eyebrow">Popular in {cat.name}</div>
                      <div className="mega__featured">
                        {featured.map((p) => (
                          <Link key={p.id} to={`/machinery?category=${cat.slug}&preview=${p.id}`} className="mega__machine" tabIndex={megaOpen ? 0 : -1}>
                            <span className="mega__machine-img"><img src={p.image} alt="" loading="lazy" decoding="async" /></span>
                            <span className="mega__machine-name">{p.name}</span>
                          </Link>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}

            <div className="mega__foot">
              <button
                type="button"
                className="mega__ask"
                tabIndex={megaOpen ? 0 : -1}
                onClick={() => { setMegaOpen(false); openAgentSai({ wizard: true }); }}
              >
                <span className="mega__ask-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z" /></svg>
                </span>
                <span><strong>Not sure where to start?</strong><small>Agent Sai shortlists machines for your job in 3 questions</small></span>
              </button>
              <div className="mega__foot-links">
                <Link to="/brochure" tabIndex={megaOpen ? 0 : -1}>E-brochure</Link>
                <Link to="/contact" tabIndex={megaOpen ? 0 : -1}>Talk to Sai →</Link>
              </div>
            </div>
          </div>
        </div>

        <style>{`
          /* ══ HEADER ══════════════════════════════════════════════ */
          .hdr {
            position: fixed;
            top: 0; left: 0; right: 0;
            z-index: 200;
          }
          .hdr::before {
            content: '';
            position: absolute;
            inset: 0;
            background: rgba(5,10,18,.96);
            backdrop-filter: blur(20px) saturate(165%);
            -webkit-backdrop-filter: blur(20px) saturate(165%);
            border-bottom: 1px solid transparent;
            transition: background .4s ease, border-color .4s ease, box-shadow .4s ease;
          }
          .hdr.is-scrolled::before {
            background: rgba(5,10,18,.98);
            border-bottom-color: rgb(var(--line-1));
            box-shadow: 0 10px 30px -12px rgb(2 6 14 / 0.8);
          }

          .hdr__main { position: relative; }
          .hdr__main-in {
            width: 100%; margin: 0 auto;
            height: 70px;
            padding: 0 clamp(18px, 2.2vw, 32px);
            display: grid; grid-template-columns: minmax(0,1fr) auto minmax(0,1fr); align-items: center;
            gap: 18px;
            transition: height .42s var(--ease-out-expo);
          }
          .hdr.is-scrolled .hdr__main-in { height: 62px; }

          .hdr__brand { display: flex; align-items: center; gap: 12px; text-decoration: none; justify-self: start; min-width: 0; }
          .hdr__brand-tx { display: flex; flex-direction: column; gap: 3px; }
          .hdr__brand-tx strong {
            font-family: var(--font-display);
            font-size: 17px; font-weight: 700; letter-spacing: -0.03em;
            color: #fff; line-height: 1;
          }
          .hdr__brand-tx small {
            font-family: var(--font-mono);
            font-size: 8.5px; font-weight: 500; line-height: 1;
            letter-spacing: 0.16em; text-transform: uppercase;
            color: rgb(var(--fg-4));
          }

          .hdr__nav { align-items: center; justify-self: center; gap: 4px; }
          .hdr__nav-slot { position: relative; }
          .hdr__link {
            position: relative;
            display: inline-flex; align-items: center; gap: 5px;
            padding: 9px 13px;
            border-radius: var(--r-sm);
            font-family: var(--font-mono);
            font-size: 10.5px; font-weight: 500;
            letter-spacing: 0.1em; text-transform: uppercase;
            text-decoration: none; color: rgb(var(--fg-3));
            white-space: nowrap;
            transition: color .22s ease, background .22s ease;
          }
          .hdr__link.is-active,
          .hdr__link.is-open { font-weight: 700; }
          .hdr__link:hover,
          .hdr__link.is-open { color: #fff; background: rgb(255 255 255 / 0.06); }
          .hdr__link.is-active { color: #fff; }
          /* A measured tick, not a generic underline. */
          .hdr__link.is-active::after {
            content: '';
            position: absolute; left: 50%; bottom: 1px;
            width: 14px; height: 2px; margin-left: -7px;
            border-radius: 2px;
            background: linear-gradient(90deg, hsl(var(--brand)), hsl(var(--accent-cy)));
            box-shadow: 0 0 10px hsl(var(--brand) / 0.8);
          }
          .hdr__caret { width: 11px; height: 11px; transition: transform .28s var(--ease-out-expo); }
          .hdr__link.is-open .hdr__caret { transform: rotate(180deg); }

          .hdr__actions { display: flex; align-items: center; justify-self: end; gap: 8px; flex-shrink: 0; }
          .hdr__cta {
            align-items: center; gap: 8px;
            padding: 11px 19px;
            font-family: var(--font-mono);
            border-radius: var(--r-pill);
            border: 1px solid hsl(var(--brand) / 0.9);
            background: linear-gradient(180deg, hsl(var(--brand-lift)) -25%, hsl(var(--brand)) 48%, hsl(var(--brand-deep)) 155%);
            color: #fff;
            font-size: 10px; font-weight: 700;
            letter-spacing: 0.1em; text-transform: uppercase;
            text-decoration: none; white-space: nowrap;
            box-shadow: var(--rim-strong), 0 6px 18px -7px hsl(var(--brand) / 0.6);
            transition: transform .3s var(--ease-out-expo), box-shadow .3s ease, filter .3s ease;
          }
          .hdr__cta svg { width: 13px; height: 13px; transition: transform .3s var(--ease-out-expo); }
          .hdr__cta:hover {
            transform: translateY(-2px); filter: brightness(1.08);
            box-shadow: var(--rim-strong), 0 14px 30px -9px hsl(var(--brand) / 0.75);
          }
          .hdr__cta:hover svg { transform: translate(2px, -2px); }
          .hdr__cta:active { transform: translateY(0); }

          .hdr__burger {
            background: none; border: none; cursor: pointer;
            display: flex; flex-direction: column; gap: 4.5px;
            width: 42px; height: 42px;
            align-items: center; justify-content: center; padding: 0;
          }
          .hdr__burger span {
            display: block; width: 20px; height: 1.5px;
            background: #fff; border-radius: 2px;
            transition: transform .3s var(--ease-out-expo), opacity .3s ease;
          }

          /* ══ MACHINERY PANEL ════════════════════════════════════ */
          .mega {
            position: absolute; top: 100%; left: 50%;
            width: min(860px, calc(100vw - 32px));
            padding-top: 8px;
            opacity: 0; visibility: hidden; pointer-events: none;
            transform: translate(-50%, -6px) scale(.985);
            transform-origin: top center;
            transition: opacity .22s ease, transform .32s var(--ease-out-expo), visibility .22s;
          }
          .mega.is-open { opacity: 1; visibility: visible; pointer-events: auto; transform: translate(-50%, 0) scale(1); }
          .mega__in {
            display: grid; grid-template-columns: 300px minmax(0, 1fr);
            overflow: hidden;
            border: 1px solid rgba(140,180,230,.16);
            border-radius: 20px;
            background:
              radial-gradient(120% 80% at 100% 0%, rgba(46,144,255,.10), transparent 55%),
              linear-gradient(180deg, rgba(13,22,36,.97), rgba(8,14,24,.98));
            backdrop-filter: blur(24px) saturate(150%);
            -webkit-backdrop-filter: blur(24px) saturate(150%);
            box-shadow: 0 30px 80px -20px rgba(0,0,0,.65), 0 0 0 1px rgba(255,255,255,.03) inset;
          }
          .mega__eyebrow {
            padding: 0 10px 10px;
            font: 700 9px/1 var(--font-mono); letter-spacing: .16em; text-transform: uppercase;
            color: #6f8eae;
          }

          /* Left: stages */
          .mega__list { padding: 18px 10px 12px; border-right: 1px solid rgba(140,180,230,.1); }
          .mega__row {
            display: flex; align-items: center; gap: 12px;
            padding: 8px 10px; margin-bottom: 2px;
            border-radius: 12px; text-decoration: none;
            opacity: 0; transform: translateX(-6px);
            transition: opacity .3s ease, transform .35s var(--ease-out-expo), background .2s ease;
          }
          .mega.is-open .mega__row { opacity: 1; transform: none; }
          .mega__row-ico {
            flex: 0 0 40px; height: 40px; display: grid; place-items: center; overflow: hidden;
            border-radius: 10px; background: #eef3f9;
            box-shadow: 0 0 0 1px rgba(255,255,255,.06);
          }
          .mega__row-ico img { width: 100%; height: 100%; object-fit: contain; padding: 3px; }
          .mega__row-ico span { font: 700 11px/1 var(--font-mono); color: #4d7fb3; }
          .mega__row-tx { flex: 1; min-width: 0; display: grid; gap: 3px; }
          .mega__row-tx strong { font: 600 13.5px/1.15 var(--font-display); letter-spacing: -.015em; color: #e9f1fb; }
          .mega__row-tx small { font: 500 10px/1 var(--font-mono); color: #7590ab; letter-spacing: .02em; }
          .mega__row-go { width: 14px; height: 14px; color: #6aa7ee; opacity: 0; transform: translateX(-4px); transition: opacity .2s, transform .2s; }
          .mega__row.is-active { background: rgba(255,255,255,.06); }
          .mega__row.is-active .mega__row-tx strong { color: #fff; }
          .mega__row.is-active .mega__row-go { opacity: 1; transform: none; }
          .mega__row:focus-visible { outline: 2px solid #4f9cf5; outline-offset: -2px; }
          .mega__all {
            display: flex; align-items: center; justify-content: space-between;
            margin: 10px 10px 0; padding: 11px 13px;
            border: 1px solid rgba(110,170,240,.28); border-radius: 11px;
            font: 700 10px/1 var(--font-mono); letter-spacing: .08em; text-transform: uppercase;
            color: #9ecbff; text-decoration: none;
            transition: background .2s, border-color .2s, color .2s;
          }
          .mega__all svg { width: 13px; height: 13px; }
          .mega__all:hover { background: hsl(var(--brand)); border-color: hsl(var(--brand)); color: #fff; }

          /* Right: preview of the hovered stage */
          .mega__preview { padding: 18px 18px 14px; animation: mega-fade .28s ease; }
          @keyframes mega-fade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
          .mega__hero {
            position: relative; display: grid; grid-template-columns: 150px minmax(0,1fr); align-items: center; gap: 16px;
            margin-bottom: 16px; padding: 12px; overflow: hidden;
            border-radius: 16px; text-decoration: none;
            background: linear-gradient(135deg, rgba(46,144,255,.14), rgba(46,144,255,.03));
            border: 1px solid rgba(110,170,240,.18);
            transition: border-color .2s;
          }
          .mega__hero:hover { border-color: rgba(110,170,240,.45); }
          .mega__hero img { width: 150px; height: 104px; object-fit: contain; border-radius: 10px; background: #eef3f9; padding: 6px; transition: transform .35s var(--ease-out-expo); }
          .mega__hero:hover img { transform: scale(1.04); }
          .mega__hero-tx { display: grid; gap: 5px; }
          .mega__hero-tx small { font: 700 9px/1 var(--font-mono); letter-spacing: .14em; text-transform: uppercase; color: #6fb0ff; }
          .mega__hero-tx strong { font: 650 21px/1.1 var(--font-display); letter-spacing: -.03em; color: #fff; }
          .mega__hero-tx em { font-style: normal; font-size: 12px; line-height: 1.45; color: #9fb2c8; }
          .mega__preview .mega__eyebrow { padding: 0 2px 9px; }
          .mega__featured { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
          .mega__machine {
            display: grid; gap: 7px; padding: 8px; border-radius: 13px; text-decoration: none;
            border: 1px solid rgba(140,180,230,.1); background: rgba(255,255,255,.025);
            transition: border-color .2s, background .2s, transform .25s var(--ease-out-expo);
          }
          .mega__machine:hover { border-color: rgba(110,170,240,.4); background: rgba(46,144,255,.08); transform: translateY(-2px); }
          .mega__machine-img { display: grid; place-items: center; height: 74px; border-radius: 9px; background: #eef3f9; overflow: hidden; }
          .mega__machine-img img { max-width: 92%; max-height: 66px; object-fit: contain; }
          .mega__machine-name {
            display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
            font: 600 11.5px/1.3 var(--font-display); color: #dbe7f5; letter-spacing: -.01em;
          }

          /* Footer across both panes */
          .mega__foot {
            grid-column: 1 / -1;
            display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;
            padding: 12px 18px;
            border-top: 1px solid rgba(140,180,230,.1);
            background: rgba(255,255,255,.02);
          }
          .mega__ask {
            display: flex; align-items: center; gap: 11px;
            padding: 6px 14px 6px 6px; border: 1px solid rgba(110,170,240,.25); border-radius: 999px;
            background: rgba(46,144,255,.08); color: #e6f0fb; text-align: left; cursor: pointer;
            transition: background .2s, border-color .2s;
          }
          .mega__ask:hover { background: rgba(46,144,255,.18); border-color: rgba(110,170,240,.5); }
          .mega__ask-ico { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: hsl(var(--brand)); color: #fff; }
          .mega__ask-ico svg { width: 15px; height: 15px; }
          .mega__ask > span:last-child { display: grid; gap: 2px; }
          .mega__ask strong { font: 650 12px/1.1 var(--font-display); }
          .mega__ask small { font-size: 10.5px; color: #8fa6bf; }
          .mega__foot-links { display: flex; align-items: center; gap: 18px; }
          .mega__foot-links a {
            font: 700 9.5px/1 var(--font-mono); letter-spacing: .1em; text-transform: uppercase;
            color: #8ea5bd; text-decoration: none; padding-bottom: 2px; border-bottom: 1px solid transparent;
            transition: color .2s, border-color .2s;
          }
          .mega__foot-links a:hover { color: #fff; border-bottom-color: hsl(var(--brand)); }

          @media (max-width: 1100px) {
            .mega { width: min(760px, calc(100vw - 32px)); }
            .mega__in { grid-template-columns: 260px minmax(0,1fr); }
            .mega__hero { grid-template-columns: 1fr; }
            .mega__hero img { width: 100%; height: 96px; }
          }

          /* ══ PHONE BOTTOM NAV ══════════════════════════════════ */
          .pnav {
            position: fixed; bottom: 0; left: 0; right: 0; z-index: 200;
            display: flex; align-items: stretch;
            background: hsl(var(--s-0) / 0.94);
            backdrop-filter: blur(22px) saturate(160%);
            -webkit-backdrop-filter: blur(22px) saturate(160%);
            border-top: 1px solid rgb(var(--line-1));
            padding-bottom: env(safe-area-inset-bottom, 0px);
          }
          .pnav__item {
            flex: 1; position: relative;
            display: flex; flex-direction: column;
            align-items: center; justify-content: center; gap: 4px;
            padding: 9px 3px 7px;
            text-decoration: none; color: rgb(var(--fg-4));
            transition: color .22s ease;
          }
          .pnav__item.is-active { color: hsl(var(--brand-lift)); }
          .pnav__item.is-active::before {
            content: '';
            position: absolute; top: 0; left: 50%;
            width: 22px; height: 2px; margin-left: -11px;
            border-radius: 0 0 2px 2px;
            background: linear-gradient(90deg, hsl(var(--brand)), hsl(var(--accent-cy)));
            box-shadow: 0 0 10px hsl(var(--brand) / 0.8);
          }
          .pnav__ico, .pnav__ico svg { display: block; width: 20px; height: 20px; }
          .pnav__label { font-size: 8.5px; font-weight: 650; letter-spacing: 0.08em; line-height: 1; }
          .pnav__item.is-active .pnav__label { font-weight: 750; }

          @media (prefers-reduced-motion: reduce) {
            .hdr__main-in, .mega, .mega__row, .mega__preview { transition: none !important; animation: none !important; }
          }
        `}</style>
      </header>

      {/* ══ TABLET DRAWER (768–959px) ══ */}
      <div
        className="drawer max-[767px]:!hidden min-[960px]:!hidden"
        data-open={mobileOpen}
        aria-hidden={!mobileOpen}
      >
        <div className="drawer__in">
          <div className="drawer__head">
            <BrandImage src={saiLogo} alt="Sai Enterprises" style={{ height: 32 }} />
            <div>
              <div className="drawer__name">Sai Enterprises</div>
              <div className="drawer__sub">Graphic Machinery · Est. 2000</div>
            </div>
          </div>

          {navLinks.map((link, i) => (
            <Link
              key={link.to}
              to={link.to}
              className={`drawer__link${isActive(link.to) ? ' is-active' : ''}`}
              style={{ transitionDelay: mobileOpen ? `${70 + i * 55}ms` : '0ms' }}
            >
              <span className="drawer__idx">0{i + 1}</span>
              <span className="drawer__label">{link.label}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </Link>
          ))}

          <div className="drawer__contact" style={{ transitionDelay: mobileOpen ? '420ms' : '0ms' }}>
            <Link to="/contact">Request a quote</Link>
            <Link to="/machinery">Browse machinery</Link>
          </div>
        </div>

        <style>{`
          .drawer {
            position: fixed; inset: 0; z-index: 190;
            background: linear-gradient(165deg, hsl(var(--s-1)) 0%, hsl(var(--s-0)) 60%);
            transform: translateX(100%);
            transition: transform .5s var(--ease-out-expo);
            overflow-y: auto;
            padding: 118px 34px calc(40px + env(safe-area-inset-bottom, 0px));
          }
          .drawer[data-open='true'] { transform: translateX(0); }
          .drawer__in { max-width: 620px; margin: 0 auto; }
          .drawer__head {
            display: flex; align-items: center; gap: 13px;
            padding-bottom: 22px; margin-bottom: 14px;
            border-bottom: 1px solid rgb(var(--line-1));
          }
          .drawer__name { font-size: 18px; font-weight: 760; color: #fff; letter-spacing: -0.02em; }
          .drawer__sub {
            font-size: 8.5px; letter-spacing: 0.2em; text-transform: uppercase;
            color: rgb(var(--fg-4)); margin-top: 3px;
          }
          .drawer__link {
            display: flex; align-items: center; gap: 16px;
            padding: 18px 2px;
            border-bottom: 1px solid rgb(var(--line-1));
            text-decoration: none; color: #fff;
            opacity: 0; transform: translateX(26px);
            transition: opacity .45s ease, transform .5s var(--ease-out-expo), color .22s ease;
          }
          .drawer[data-open='true'] .drawer__link { opacity: 1; transform: translateX(0); }
          .drawer__idx {
            font-family: var(--font-mono);
            font-size: 9.5px; font-weight: 700; letter-spacing: 0.16em;
            color: hsl(var(--brand-lift)); font-variant-numeric: tabular-nums;
            width: 20px; flex-shrink: 0;
          }
          .drawer__label { font-family: var(--font-display); font-size: clamp(26px, 5vw, 38px); font-weight: 700; letter-spacing: -0.035em; flex: 1; }
          .drawer__link.is-active .drawer__label { color: hsl(var(--brand-lift)); }
          .drawer__link svg { width: 19px; height: 19px; color: rgb(var(--fg-4)); transition: transform .3s var(--ease-out-expo); }
          .drawer__link:hover svg { transform: translateX(4px); color: #fff; }
          .drawer__contact {
            margin-top: 26px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
            opacity: 0; transform: translateY(16px);
            transition: opacity .45s ease, transform .5s var(--ease-out-expo);
          }
          .drawer[data-open='true'] .drawer__contact { opacity: 1; transform: translateY(0); }
          .drawer__contact a, .drawer__contact a:link {
            padding: 14px 16px; text-align: center;
            border-radius: var(--r-pill);
            border: 1px solid rgb(var(--line-2));
            background: hsl(var(--s-2));
            box-shadow: var(--rim);
            color: rgb(var(--fg-2)); text-decoration: none;
            font-size: 10.5px; font-weight: 700;
            letter-spacing: 0.1em; text-transform: uppercase;
          }
          .drawer__contact a:hover { color: #fff; border-color: hsl(var(--brand) / 0.5); }
        `}</style>
      </div>
    </>
  );
};

export default Header;
