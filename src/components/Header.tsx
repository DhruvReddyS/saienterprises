import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import saiLogo from '@/assets/sai-logo-cmyk.png';
import BrandImage from '@/components/BrandImage';
import { productCategories } from '@/data/products';
import { openAgentSai } from '@/lib/agentSaiEvents';
import { useRecentMachines } from '@/lib/recentMachines';
import type { MachineCard } from '@/lib/chatbotEngine';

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

/* Each production stage carries one of the logo's four process inks, in
   workflow order: cyan plates, magenta press, yellow finishing, key boxes. */
const STAGE_INK: Record<string, string> = {
  'pre-press': '#00AEEF',
  press: '#EC008C',
  'post-press': '#FFE600',
  corrugation: '#14171D',
  allied: '#A7AFBA',
};

const machineIndex = productCategories.flatMap((cat) => cat.products.map((product) => ({ product, cat })));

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
  const [menuQuery, setMenuQuery] = useState('');
  const [menuResults, setMenuResults] = useState<MachineCard[]>([]);
  const recentIds = useRecentMachines();
  const recent = recentIds
    .map((id) => machineIndex.find((entry) => entry.product.id === id))
    .filter((entry): entry is (typeof machineIndex)[number] => Boolean(entry))
    .slice(0, 4);

  /* The search engine loads only once someone types in the menu. */
  useEffect(() => {
    const query = menuQuery.trim();
    if (query.length < 2) { setMenuResults([]); return; }
    let live = true;
    import('@/lib/chatbotEngine').then(({ quickMatches }) => { if (live) setMenuResults(quickMatches(query, 5)); });
    return () => { live = false; };
  }, [menuQuery]);
  const closeTimer = useRef<number>();
  const megaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setMegaOpen(false);
    setMenuQuery('');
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
    closeTimer.current = window.setTimeout(() => {
      /* Someone typing in the menu's search keeps it open until they leave it. */
      if (megaRef.current?.contains(document.activeElement)) return;
      setMegaOpen(false);
    }, 180);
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
            Set like a press sheet pulled for checking: crop marks, the CMYK
            control strip, and the stages in the order a job runs through them. */}
        <div
          ref={megaRef}
          className={`mega${megaOpen ? ' is-open' : ''}`}
          onBlur={(event) => { if (!megaRef.current?.contains(event.relatedTarget as Node)) closeMega(); }}
          onMouseEnter={openMega}
          onMouseLeave={closeMega}
          aria-hidden={!megaOpen}
        >
          <div className="mega__sheet">
            <i className="mega__crop mega__crop--tl" /><i className="mega__crop mega__crop--tr" />
            <i className="mega__crop mega__crop--bl" /><i className="mega__crop mega__crop--br" />
            <div className="mega__strip" aria-hidden="true">
              {['#00AEEF', '#EC008C', '#FFE600', '#14171D', '#7FD6F7', '#F57FC5', '#FFF27F', '#8A8D92', '#00AEEF', '#EC008C', '#FFE600', '#14171D'].map((ink, i) => <span key={i} style={{ background: ink }} />)}
            </div>

            <div className="mega__head">
              <div>
                <span className="mega__kicker">Machinery · {totalMachines} machines · {productCategories.length} stages</span>
                <strong>Every machine a print floor runs on.</strong>
              </div>
              <svg className="mega__reg" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="9" /><circle cx="16" cy="16" r="4.5" /><path d="M16 1v30M1 16h30" /></svg>
            </div>

            <div className="mega__body">
              <ol className="mega__flow">
                {productCategories.map((cat, i) => {
                  const isAllied = cat.slug === 'allied';
                  return (
                    <li key={cat.id} className={isAllied ? 'is-aside' : undefined}>
                      <Link
                        to={`/machinery?category=${cat.slug}`}
                        className={`mega__stage${activeCat === cat.slug && !menuQuery ? ' is-active' : ''}`}
                        onMouseEnter={() => { setActiveCat(cat.slug); setMenuQuery(''); }}
                        onFocus={() => setActiveCat(cat.slug)}
                        tabIndex={megaOpen ? 0 : -1}
                      >
                        <span className="mega__stage-no">{isAllied ? '+' : String(i + 1).padStart(2, '0')}</span>
                        <span className="mega__stage-ink" style={{ background: STAGE_INK[cat.slug] ?? '#A7AFBA' }} />
                        <span className="mega__stage-name">{cat.name.replace(' Machinery', '').replace('Allied / Consumables', 'Allied & spares')}</span>
                        <span className="mega__stage-count">{cat.products.length}</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>

              <div className="mega__pane">
                <label className="mega__search">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                  <input
                    type="search"
                    value={menuQuery}
                    onChange={(event) => setMenuQuery(event.target.value.slice(0, 60))}
                    placeholder="Search a machine, a job or a size. Try “cartons”"
                    aria-label="Search machinery"
                    tabIndex={megaOpen ? 0 : -1}
                  />
                </label>

                {menuQuery.trim().length >= 2 ? (
                  <div className="mega__results">
                    {menuResults.length ? menuResults.map((card) => (
                      <Link key={card.id} to={`/machinery?category=${card.categorySlug}&preview=${card.id}`} className="mega__line" tabIndex={megaOpen ? 0 : -1}>
                        <span className="mega__line-img">{card.image && <img src={card.image} alt="" loading="lazy" decoding="async" />}</span>
                        <span className="mega__line-tx"><strong>{card.name}</strong><small>{card.categoryName}{card.sizes?.[0] ? ` · ${card.sizes[0]}` : ''}</small></span>
                        <span className="mega__line-go" aria-hidden="true">→</span>
                      </Link>
                    )) : (
                      <p className="mega__empty">
                        Nothing listed under “{menuQuery.trim()}”.{' '}
                        <button type="button" onClick={() => { setMegaOpen(false); openAgentSai({ prompt: menuQuery.trim() }); }}>Ask Agent Sai instead →</button>
                      </p>
                    )}
                  </div>
                ) : productCategories.filter((cat) => cat.slug === activeCat).map((cat) => (
                  <div className="mega__preview" key={cat.slug}>
                    <Link to={`/machinery?category=${cat.slug}`} className="mega__plate" tabIndex={megaOpen ? 0 : -1}>
                      <span className="mega__plate-img">{cat.heroImage && <img src={cat.heroImage} alt="" loading="lazy" decoding="async" />}</span>
                      <span className="mega__plate-tx">
                        <strong>{cat.name}</strong>
                        <em>{cat.description}</em>
                        <span className="mega__plate-cta">Open all {cat.products.length} →</span>
                      </span>
                    </Link>
                    <div className="mega__label">Most asked for</div>
                    {featuredFor(cat).map((p) => (
                      <Link key={p.id} to={`/machinery?category=${cat.slug}&preview=${p.id}`} className="mega__line" tabIndex={megaOpen ? 0 : -1}>
                        <span className="mega__line-img"><img src={p.image} alt="" loading="lazy" decoding="async" /></span>
                        <span className="mega__line-tx"><strong>{p.name}</strong><small>{p.sizes?.slice(0, 2).join(' · ') || p.features?.[0] || p.brand || cat.name}</small></span>
                        <span className="mega__line-go" aria-hidden="true">→</span>
                      </Link>
                    ))}
                  </div>
                ))}

                {recent.length > 0 && !menuQuery && (
                  <div className="mega__recent">
                    <span className="mega__label">You looked at</span>
                    <div>
                      {recent.map(({ product, cat }) => (
                        <Link key={product.id} to={`/machinery?category=${cat.slug}&preview=${product.id}`} tabIndex={megaOpen ? 0 : -1}>{product.name}</Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mega__slug">
              <button type="button" className="mega__ask" tabIndex={megaOpen ? 0 : -1} onClick={() => { setMegaOpen(false); openAgentSai({ wizard: true }); }}>
                <b>Don’t know the machine name?</b> Tell Agent Sai what you make. Three questions, one shortlist. →
              </button>
              <span className="mega__slug-links">
                <Link to="/brochure" tabIndex={megaOpen ? 0 : -1}>E-brochure</Link>
                <Link to="/contact" tabIndex={megaOpen ? 0 : -1}>Talk to Sai</Link>
              </span>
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
          /* Bridges the gap between the nav link and the menu below it. */
          .hdr__nav-slot:nth-child(2)::after { content: ''; position: absolute; left: -24px; right: -24px; top: 100%; height: 26px; }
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

          /* ══ MACHINERY PANEL — a press sheet ═══════════════════ */
          .mega {
            position: absolute; top: 100%; left: 50%;
            width: min(920px, calc(100vw - 40px));
            padding: 16px 14px 14px;
            opacity: 0; visibility: hidden; pointer-events: none;
            transform: translate(-50%, -6px);
            transition: opacity .2s ease, transform .3s var(--ease-out-expo), visibility .2s;
          }
          .mega.is-open { opacity: 1; visibility: visible; pointer-events: auto; transform: translate(-50%, 0); }
          .mega__sheet {
            --paper: #F4F1EA; --ink: #14171D; --ink-2: #4A5160; --ink-3: #868C96; --rule: #D9D4C7;
            position: relative;
            background: var(--paper);
            color: var(--ink);
            border-radius: 3px;
            box-shadow: 0 1px 0 rgba(255,255,255,.6) inset, 0 28px 60px -18px rgba(0,0,0,.7), 0 2px 6px rgba(0,0,0,.3);
          }
          /* Crop marks sit just outside the sheet, as they do on a real pull. */
          .mega__crop { position: absolute; width: 12px; height: 12px; pointer-events: none; }
          .mega__crop::before, .mega__crop::after { content: ''; position: absolute; background: rgba(255,255,255,.42); }
          .mega__crop::before { width: 12px; height: 1px; }
          .mega__crop::after { width: 1px; height: 12px; }
          .mega__crop--tl { top: -14px; left: -14px; }
          .mega__crop--tl::before { bottom: 0; right: 0; } .mega__crop--tl::after { bottom: 0; right: 0; }
          .mega__crop--tr { top: -14px; right: -14px; }
          .mega__crop--tr::before { bottom: 0; left: 0; } .mega__crop--tr::after { bottom: 0; left: 0; }
          .mega__crop--bl { bottom: -14px; left: -14px; }
          .mega__crop--bl::before { top: 0; right: 0; } .mega__crop--bl::after { top: 0; right: 0; }
          .mega__crop--br { bottom: -14px; right: -14px; }
          .mega__crop--br::before { top: 0; left: 0; } .mega__crop--br::after { top: 0; left: 0; }

          .mega__strip { display: flex; height: 7px; }
          .mega__strip span { flex: 1; }
          .mega__strip span:nth-child(n+5):nth-child(-n+8) { flex: .6; }

          .mega__head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; padding: 18px 24px 16px; border-bottom: 1px solid var(--rule); }
          .mega__kicker { display: block; margin-bottom: 7px; font: 600 9.5px/1 var(--font-mono); letter-spacing: .14em; text-transform: uppercase; color: var(--ink-3); }
          .mega__head strong { font: 600 22px/1.05 var(--font-display); letter-spacing: -.035em; color: var(--ink); }
          .mega__reg { width: 26px; height: 26px; flex: none; fill: none; stroke: var(--ink); stroke-width: 1.2; opacity: .55; }

          .mega__body { display: grid; grid-template-columns: 250px minmax(0, 1fr); }

          /* The workflow: numbered, inked, connected by the rule between rows. */
          .mega__flow { list-style: none; margin: 0; padding: 10px 0 12px; border-right: 1px solid var(--rule); counter-reset: none; }
          .mega__flow li.is-aside { margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--rule); }
          .mega__stage {
            display: grid; grid-template-columns: 26px 4px minmax(0,1fr) auto; align-items: center; gap: 12px;
            padding: 11px 18px 11px 22px; text-decoration: none; color: var(--ink-2);
            transition: background .15s, color .15s;
          }
          .mega__stage-no { font: 600 11px/1 var(--font-mono); color: var(--ink-3); }
          .mega__stage-ink { width: 4px; height: 22px; border-radius: 1px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.08); }
          .mega__stage-name { font: 600 15px/1.1 var(--font-display); letter-spacing: -.02em; }
          .mega__stage-count { font: 500 10.5px/1 var(--font-mono); color: var(--ink-3); font-variant-numeric: tabular-nums; }
          .mega__stage.is-active { background: #fff; color: var(--ink); box-shadow: inset 0 1px var(--rule), inset 0 -1px var(--rule); }
          .mega__stage.is-active .mega__stage-no { color: var(--ink); }
          .mega__stage:focus-visible { outline: 2px solid var(--ink); outline-offset: -2px; }

          .mega__pane { padding: 16px 22px 14px; min-width: 0; min-height: 360px; background: #fff; }
          .mega__search {
            display: flex; align-items: center; gap: 9px; margin-bottom: 16px; padding: 0 2px 9px;
            border-bottom: 1.5px solid var(--ink); color: var(--ink-2);
          }
          .mega__search svg { width: 16px; height: 16px; flex: none; }
          .mega__search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--ink); font: 500 14px/1.3 var(--font-text); }
          .mega__search input::placeholder { color: var(--ink-3); }
          .mega__search input::-webkit-search-cancel-button { cursor: pointer; }

          .mega__preview { animation: mega-in .22s ease; }
          @keyframes mega-in { from { opacity: 0; } to { opacity: 1; } }
          .mega__plate { display: grid; grid-template-columns: 168px minmax(0,1fr); gap: 18px; align-items: center; margin-bottom: 16px; text-decoration: none; color: inherit; }
          .mega__plate-img { display: grid; place-items: center; height: 112px; background: var(--paper); border: 1px solid var(--rule); }
          .mega__plate-img img { max-width: 90%; max-height: 100px; object-fit: contain; mix-blend-mode: multiply; transition: transform .3s var(--ease-out-expo); }
          .mega__plate:hover .mega__plate-img img { transform: scale(1.04); }
          .mega__plate-tx { display: grid; gap: 6px; }
          .mega__plate-tx strong { font: 600 20px/1.1 var(--font-display); letter-spacing: -.03em; color: var(--ink); }
          .mega__plate-tx em { font-style: normal; font-size: 12.5px; line-height: 1.5; color: var(--ink-2); }
          .mega__plate-cta { font: 600 10.5px/1 var(--font-mono); letter-spacing: .06em; color: var(--ink); text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
          .mega__plate:hover .mega__plate-cta { text-decoration-thickness: 2px; }

          .mega__label { display: block; margin: 0 0 4px; font: 600 9.5px/1 var(--font-mono); letter-spacing: .14em; text-transform: uppercase; color: var(--ink-3); }
          .mega__line {
            display: grid; grid-template-columns: 44px minmax(0,1fr) 16px; align-items: center; gap: 13px;
            padding: 8px 4px; border-bottom: 1px solid #ECE8DE; text-decoration: none; color: var(--ink);
            transition: background .15s;
          }
          .mega__line:hover, .mega__line:focus-visible { background: var(--paper); outline: 0; }
          .mega__line-img { display: grid; place-items: center; width: 44px; height: 34px; background: var(--paper); }
          .mega__line-img img { max-width: 40px; max-height: 30px; object-fit: contain; mix-blend-mode: multiply; }
          .mega__line-tx { display: grid; gap: 2px; min-width: 0; }
          .mega__line-tx strong { overflow: hidden; font: 600 13px/1.2 var(--font-display); letter-spacing: -.01em; text-overflow: ellipsis; white-space: nowrap; }
          .mega__line-tx small { overflow: hidden; font: 500 10px/1.2 var(--font-mono); color: var(--ink-3); text-overflow: ellipsis; white-space: nowrap; }
          .mega__line-go { color: var(--ink-3); transition: transform .2s, color .2s; }
          .mega__line:hover .mega__line-go { color: var(--ink); transform: translateX(3px); }
          .mega__empty { margin: 8px 0; font-size: 13px; color: var(--ink-2); }
          .mega__empty button { border: 0; padding: 0; background: none; color: var(--ink); font-weight: 650; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }

          .mega__recent { margin-top: 14px; }
          .mega__recent > div { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px; }
          .mega__recent a { padding: 5px 9px; border: 1px solid var(--rule); border-radius: 2px; font-size: 11px; color: var(--ink-2); text-decoration: none; transition: border-color .15s, color .15s; }
          .mega__recent a:hover { border-color: var(--ink); color: var(--ink); }

          /* The slug line printers run along the foot of a sheet. */
          .mega__slug { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 12px 22px; border-top: 1px solid var(--rule); }
          .mega__ask { border: 0; padding: 0; background: none; text-align: left; font-size: 12px; color: var(--ink-2); cursor: pointer; }
          .mega__ask b { color: var(--ink); font-weight: 650; margin-right: 4px; }
          .mega__ask:hover { color: var(--ink); }
          .mega__ask:hover b { text-decoration: underline; text-underline-offset: 3px; }
          .mega__slug-links { display: flex; gap: 18px; flex: none; }
          .mega__slug-links a { font: 600 10px/1 var(--font-mono); letter-spacing: .1em; text-transform: uppercase; color: var(--ink-2); text-decoration: none; }
          .mega__slug-links a:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }

          @media (max-width: 1100px) {
            .mega__body { grid-template-columns: 220px minmax(0,1fr); }
            .mega__plate { grid-template-columns: 1fr; }
            .mega__plate-img { height: 96px; }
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
            .hdr__main-in, .mega, .mega__preview, .mega__line-go { transition: none !important; animation: none !important; }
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
