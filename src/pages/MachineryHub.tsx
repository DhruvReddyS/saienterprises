import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, FileText } from 'lucide-react';
import { setPageMeta } from '@/lib/seo';
import Header from '@/components/Header';
import { CinematicFooter } from '@/components/ui/motion-footer';
import PageTransition from '@/components/PageTransition';
import { productCategories, type Product } from '@/data/products';
import { getCatalogueDocument } from '@/data/catalogueDocuments';
import MachinePreviewModal from '@/components/ui/MachinePreviewModal';
import { emitAgentSaiInteraction } from '@/lib/agentSaiEvents';

const CATS = [
  { id: 'all', label: 'All', icon: '⊞', color: '#2E90FF', desc: 'Browse everything' },
  { id: 'pre-press',  label: 'Pre-Press',   icon: '◈', color: '#387DCF', desc: 'Plate & exposure' },
  { id: 'press',      label: 'Press',        icon: '◉', color: '#2E90FF', desc: 'Offset & printing' },
  { id: 'post-press', label: 'Post-Press',   icon: '◧', color: '#257FC7', desc: 'Cutting & finishing' },
  { id: 'corrugation',label: 'Corrugation',  icon: '▦', color: '#2E77B6', desc: 'Board & packaging' },
  { id: 'allied',     label: 'Allied',       icon: '◈', color: '#5687C5', desc: 'Accessories' },
];

const MachineryHub = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedCategory = searchParams.get('category') ?? 'all';
  const initialCategory = CATS.some((category) => category.id === requestedCategory)
    ? requestedCategory
    : 'all';
  const [filter, setFilter] = useState(initialCategory);
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(20);
  const [selectedMachine, setSelectedMachine] = useState<(Product & { categoryName: string; categorySlug: string }) | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const categoryStripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPageMeta(
      'Printing & Packaging Machinery Catalogue | Sai Enterprises',
      'Browse pre-press, printing, post-press, paper cutting, binding, corrugation and allied machinery from Sai Enterprises.',
    );
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelectedMachine(null); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const allMachines = useMemo(
    () =>
      productCategories.flatMap((c) =>
        c.products.map((p) => ({ ...p, categoryName: c.name, categorySlug: c.slug })),
      ),
    [],
  );

  const countByCat = Object.fromEntries(productCategories.map((c) => [c.slug, c.products.length]));

  useEffect(() => {
    const nextCategory = searchParams.get('category') ?? 'all';
    setFilter(CATS.some((category) => category.id === nextCategory) ? nextCategory : 'all');

    const previewId = searchParams.get('preview');
    if (previewId) {
      const found = allMachines.find((machine) => machine.id === previewId) ?? null;
      setSelectedMachine(found);
      /* Opened from a link (menu, chat, search): still counts as viewed. */
      if (found) emitAgentSaiInteraction({ type: 'machine-preview', machine: { id: found.id, name: found.name, categoryName: found.categoryName, categorySlug: found.categorySlug, description: found.description ?? '' } });
    }
  }, [allMachines, searchParams]);

  useEffect(() => {
    categoryStripRef.current
      ?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [filter]);

  const selectCategory = (categoryId: string) => {
    setFilter(categoryId);
    const category = CATS.find((item) => item.id === categoryId);
    if (category && categoryId !== 'all') emitAgentSaiInteraction({ type: 'category', category: category.label, categorySlug: category.id, count: countByCat[category.id] ?? 0 });
    const next = new URLSearchParams(searchParams);
    if (categoryId === 'all') next.delete('category');
    else next.set('category', categoryId);
    next.delete('preview');
    setSearchParams(next, { replace: true });
  };

  const filtered = allMachines.filter((m) => {
    const matchesCat = filter === 'all' || m.categorySlug === filter;
    const q = search.toLowerCase().trim();
    const matchesSearch = !q
      || m.name.toLowerCase().includes(q)
      || m.categoryName.toLowerCase().includes(q)
      || (m.description ?? '').toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const activeCat = CATS.find((c) => c.id === filter) ?? CATS[0];
  const visibleMachines = filtered.slice(0, visibleCount);

  useEffect(() => {
    if (search.trim().length < 3 || filtered.length > 0) return;
    const timer = window.setTimeout(() => emitAgentSaiInteraction({ type: 'search-empty', query: search.trim() }), 650);
    return () => window.clearTimeout(timer);
  }, [search, filtered.length]);

  useEffect(() => {
    setVisibleCount(20);
  }, [filter, search]);

  return (
    <PageTransition>
      <Header />

      {/* ── HERO ── */}
      <div style={{
        background: 'linear-gradient(160deg, #05080E 0%, #0A1628 60%, #05080E 100%)',
        padding: 'clamp(40px,8vw,110px) clamp(16px,5vw,64px) clamp(32px,5vw,64px)',
        position: 'relative', overflow: 'hidden',
      }} className="min-[768px]:!pt-32">
        {/* Grid overlay */}
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          backgroundImage: 'linear-gradient(rgba(46,144,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(46,144,255,0.04) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }} />
        <div style={{
          position: 'absolute', top: '20%', right: '-5%', width: 400, height: 400, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(46,144,255,0.08) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />

        <div style={{ maxWidth: 1300, margin: '0 auto', position: 'relative' }}>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}
          >
            <div style={{ width: 24, height: 1.5, background: '#2E90FF' }} />
            <span style={{ fontSize: 10, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#2E90FF', fontWeight: 700, fontFamily: "'Manrope', sans-serif" }}>
              Machinery Catalogue
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.95, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            style={{
            fontFamily: "'Manrope', sans-serif",
            fontSize: 'clamp(29px,7vw,90px)',
            fontWeight: 700, lineHeight: 0.92, color: '#fff',
            letterSpacing: '-0.045em', marginBottom: 28,
            whiteSpace: 'nowrap',
          }} className="max-[767px]:!whitespace-normal max-[767px]:!text-[42px]">
            Find your <span style={{ color: '#66B5FF', fontStyle: 'italic', fontWeight: 400 }}>machine.</span>
          </motion.h1>

          {/* Search bar */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
            style={{ maxWidth: 560, position: 'relative' }}
          >
            <svg style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.3)', pointerEvents: 'none' }}
              width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <input
              ref={searchRef}
              type="text"
              placeholder="Search by name, type or use case…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 8,
                padding: '14px 44px 14px 44px',
                fontSize: 14, color: '#fff',
                fontFamily: "'Manrope', sans-serif",
                outline: 'none', transition: 'all 0.25s',
              }}
              onFocus={(e) => { e.target.style.borderColor = '#2E90FF'; e.target.style.background = 'rgba(46,144,255,0.07)'; }}
              onBlur={(e) => { e.target.style.borderColor = 'rgba(255,255,255,0.12)'; e.target.style.background = 'rgba(255,255,255,0.06)'; }}
            />
            {search && (
              <button onClick={() => setSearch('')} style={{
                position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                background: 'rgba(255,255,255,0.1)', border: 'none', cursor: 'pointer',
                color: 'rgba(255,255,255,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                borderRadius: '50%', width: 22, height: 22,
              }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            )}
          </motion.div>

        </div>
      </div>

      {/* ── CATEGORY SELECTOR ── */}
      <div style={{
        background: '#0E141F',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        padding: '0 clamp(16px,5vw,64px)',
        position: 'sticky', top: 0, zIndex: 30,
        backdropFilter: 'blur(16px)',
      }} className="min-[768px]:!top-[72px]">
        <div style={{ maxWidth: 1300, margin: '0 auto' }}>
          <div style={{
            display: 'flex', gap: 6, overflowX: 'auto',
            padding: '14px 0',
            scrollbarWidth: 'none',
          }} className="hide-scrollbar" ref={categoryStripRef} role="tablist" aria-label="Machinery categories">
            {CATS.map((cat) => {
              const isActive = filter === cat.id;
              const count = cat.id === 'all' ? allMachines.length : (countByCat[cat.id] ?? 0);
              return (
                <button
                  key={cat.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => selectCategory(cat.id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '9px 18px',
                    background: isActive ? cat.color : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${isActive ? cat.color : 'rgba(255,255,255,0.08)'}`,
                    borderRadius: 40, cursor: 'pointer',
                    transition: 'all 0.25s cubic-bezier(0.16,1,0.3,1)',
                    whiteSpace: 'nowrap', flexShrink: 0,
                  }}
                  onMouseEnter={(e) => { if (!isActive) { (e.currentTarget as HTMLElement).style.borderColor = `${cat.color}60`; (e.currentTarget as HTMLElement).style.background = `${cat.color}15`; } }}
                  onMouseLeave={(e) => { if (!isActive) { (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.08)'; (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)'; } }}
                >
                  <span style={{
                    fontFamily: "'Manrope', sans-serif",
                    fontSize: 11, fontWeight: 700, letterSpacing: '0.06em',
                    color: isActive ? '#fff' : 'rgba(255,255,255,0.5)',
                    transition: 'color 0.2s',
                  }}>
                    {cat.label}
                  </span>
                  <span style={{
                    fontFamily: "'Manrope', sans-serif",
                    fontSize: 10, fontWeight: 700,
                    color: isActive ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.2)',
                    background: isActive ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.06)',
                    padding: '2px 8px', borderRadius: 20,
                    transition: 'all 0.2s',
                    minWidth: 24, textAlign: 'center',
                  }}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <style>{`.hide-scrollbar::-webkit-scrollbar { display: none; }`}</style>
      </div>

      {/* ── MACHINE GRID ── */}
      <div style={{ background: '#F4F7FF', padding: 'clamp(20px,3vw,48px) clamp(16px,5vw,48px) clamp(48px,6vw,80px)' }} className="max-[767px]:!pb-24">
        <div style={{ maxWidth: 1400, margin: '0 auto' }}>

          {/* Result bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 3, height: 16, background: activeCat.color, borderRadius: 2 }} />
              <span style={{ fontFamily: "'Manrope', sans-serif", fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(6,10,16,0.45)', fontWeight: 700 }}>
                {filtered.length} {filter !== 'all' ? activeCat.label : 'machines'}
                {search && ` · "${search}"`}
              </span>
            </div>
            {(filter !== 'all' || search) && (
              <button onClick={() => { setFilter('all'); setSearch(''); }} style={{
                display: 'flex', alignItems: 'center', gap: 5, fontFamily: "'Manrope', sans-serif",
                fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase',
                color: '#2563EB', background: 'rgba(46,144,255,0.07)', border: '1px solid rgba(46,144,255,0.18)',
                cursor: 'pointer', fontWeight: 700, padding: '6px 12px', borderRadius: 6,
              }}>
                Clear ×
              </button>
            )}
          </div>

          <AnimatePresence mode="wait">
            {filtered.length === 0 ? (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{ padding: '80px 0', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Manrope', sans-serif", fontSize: 36, color: 'rgba(6,10,16,0.18)', marginBottom: 12 }}>
                  No machines found.
                </div>
                <div style={{ fontFamily: "'Manrope', sans-serif", fontSize: 12, color: 'rgba(6,10,16,0.3)' }}>
                  Try a different search or category
                </div>
              </motion.div>
            ) : (
              <motion.div key={`${filter}-${search}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 16,
                }}
                className="machine-grid max-xl:!grid-cols-3 max-lg:!grid-cols-2 max-[767px]:!grid-cols-1 max-[767px]:!gap-4"
              >
                {visibleMachines.map((m, i) => (
                  <MachineCard
                    key={m.id}
                    m={m}
                    i={i}
                    onSelect={(machine) => {
                      emitAgentSaiInteraction({ type: 'machine-preview', machine: { id: m.id, name: m.name, categoryName: m.categoryName, categorySlug: m.categorySlug, description: m.description ?? '' } });
                      setSelectedMachine(machine);
                      const next = new URLSearchParams(searchParams);
                      next.set('category', m.categorySlug);
                      next.set('preview', machine.id);
                      setSearchParams(next, { replace: true });
                    }}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {visibleCount < filtered.length && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 32 }}>
              <button
                type="button"
                onClick={() => setVisibleCount((count) => Math.min(count + 20, filtered.length))}
                style={{
                  border: '1px solid rgba(37,99,235,.28)', borderRadius: 999,
                  background: '#fff', color: '#1D4ED8', cursor: 'pointer',
                  padding: '12px 22px', fontFamily: "'Manrope', sans-serif",
                  fontSize: 10, fontWeight: 800, letterSpacing: '.16em', textTransform: 'uppercase',
                  boxShadow: '0 10px 28px rgba(37,99,235,.09)',
                }}
              >
                Load 20 more · {filtered.length - visibleCount} remaining
              </button>
            </div>
          )}
        </div>
      </div>

      {selectedMachine && (
        <MachinePreviewModal
          product={selectedMachine}
          onClose={() => {
            emitAgentSaiInteraction({ type: 'preview-closed', machine: { id: selectedMachine.id, name: selectedMachine.name, categoryName: selectedMachine.categoryName, categorySlug: selectedMachine.categorySlug, description: selectedMachine.description ?? '' } });
            setSelectedMachine(null);
            const next = new URLSearchParams(searchParams);
            next.delete('preview');
            setSearchParams(next, { replace: true });
          }}
        />
      )}

      <CinematicFooter />
    </PageTransition>
  );
};

/* ── Card ── */
const CAT_COLORS: Record<string, string> = {
  'pre-press': '#387DCF', press: '#2E90FF', 'post-press': '#257FC7',
  corrugation: '#2E77B6', allied: '#5687C5',
};

const MachineCard = ({
  m, i, onSelect,
}: {
  m: Product & { categoryName: string; categorySlug: string };
  i: number;
  onSelect: (m: Product & { categoryName: string; categorySlug: string }) => void;
}) => {
  const [hov, setHov] = useState(false);
  const accent = CAT_COLORS[m.categorySlug] ?? '#2E90FF';
  const catalogue = getCatalogueDocument(m.id);
  const cardDescription = catalogue?.summary ?? m.description;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(i * 0.03, 0.3), ease: [0.16, 1, 0.3, 1] }}
      onClick={() => onSelect(m)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(m);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`View details for ${m.name}`}
      onMouseEnter={() => {
        setHov(true);
        emitAgentSaiInteraction({ type: 'machine-hover', machine: { id: m.id, name: m.name, categoryName: m.categoryName, categorySlug: m.categorySlug, description: m.description ?? '' } });
      }}
      onMouseLeave={() => { setHov(false); emitAgentSaiInteraction({ type: 'machine-leave' }); }}
      onFocus={() => setHov(true)}
      onBlur={() => setHov(false)}
      style={{
        background: '#fff',
        border: `1px solid ${hov ? accent + '66' : '#dfe7f1'}`,
        borderRadius: 8,
        overflow: 'hidden', cursor: 'pointer',
        transition: 'all 0.25s cubic-bezier(0.16,1,0.3,1)',
        transform: hov ? 'translateY(-6px)' : 'none',
        boxShadow: hov
          ? `0 22px 44px rgba(31,72,120,0.15), 0 0 0 1px ${accent}1c`
          : '0 5px 18px rgba(42,75,112,0.055)',
        display: 'flex', flexDirection: 'column',
      }}
    >
      {/* Top color bar */}
      <div style={{
        height: 3,
        background: accent,
        opacity: hov ? 1 : 0.35,
        transition: 'opacity 0.25s',
        flexShrink: 0,
      }} />

      {/* Image */}
      <div style={{
        aspectRatio: '4/3', overflow: 'hidden',
        background: 'radial-gradient(ellipse at 50% 65%,#ffffff,#edf4fb 85%)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
        borderBottom: '1px solid rgba(6,10,16,0.05)',
        position: 'relative',
      }}>
        {m.image ? (
          <img
            src={m.image} alt={m.name} loading="lazy" decoding="async"
            style={{
              width: '100%', height: '100%',
              objectFit: m.image.endsWith('.png') ? 'contain' : 'cover',
              padding: m.image.endsWith('.png') ? '12px' : undefined,
              transform: hov ? 'scale(1.06) translateY(-3px)' : 'scale(1)',
              transition: 'transform 0.55s cubic-bezier(0.16,1,0.3,1)',
            }}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${accent}14`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={accent} strokeWidth="1.5">
                <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
                <path d="m21 15-5-5L5 21"/>
              </svg>
            </div>
            <span style={{ fontSize: 10, color: 'rgba(6,10,16,0.25)', letterSpacing: '0.14em', textTransform: 'uppercase', fontFamily: "'Manrope', sans-serif" }}>
              On request
            </span>
          </div>
        )}

        {catalogue && (
          <div style={{
            position: 'absolute', top: 10, right: 10, zIndex: 2,
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '7px 9px', borderRadius: 999,
            color: '#fff', background: 'rgba(9,24,43,.88)',
            border: '1px solid rgba(255,255,255,.18)',
            boxShadow: '0 8px 20px rgba(6,10,16,.18)',
            backdropFilter: 'blur(10px)',
            fontFamily: "'Manrope', sans-serif",
            fontSize: 10, fontWeight: 800, letterSpacing: '.13em',
            textTransform: 'uppercase',
          }}>
            <FileText size={12} />
            Technical PDF
          </div>
        )}
      </div>

      {/* Content */}
      <div style={{ padding: '12px 14px 14px', display: 'flex', flexDirection: 'column', flex: 1 }}>
        {/* Category pill */}
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 4, width: 'fit-content',
          fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase',
          color: accent, background: 'transparent', borderRadius: 0,
          padding: '0 0 0 7px', marginBottom: 9, borderLeft: `2px solid ${accent}`,
          fontFamily: "'Manrope', sans-serif", fontWeight: 700,
        }}>
          {m.categoryName}
        </div>

        {/* Name */}
        <div style={{
          fontFamily: "'Manrope', sans-serif",
          fontSize: 'clamp(12px,2.5vw,14px)', fontWeight: 700,
          color: '#05080E', lineHeight: 1.3, marginBottom: 6,
          letterSpacing: '-0.01em',
        }}>
          {m.name}
        </div>

        {/* Description, 2 lines */}
        {cardDescription && (
          <p style={{
            fontFamily: "'Manrope', sans-serif",
            fontSize: 11, color: 'rgba(6,10,16,0.44)', lineHeight: 1.55,
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const,
            overflow: 'hidden', margin: '0 0 8px', flex: 1,
          }}>
            {cardDescription}
          </p>
        )}

        {catalogue && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 7,
            marginBottom: 9, padding: '7px 9px',
            border: `1px solid ${accent}18`,
            borderRadius: 8, background: `${accent}08`,
            color: 'rgba(6,10,16,.52)',
            fontFamily: "'Manrope', sans-serif",
            fontSize: 10, fontWeight: 650, letterSpacing: '.05em',
          }}>
            <FileText size={12} color={accent} />
            Official specifications available
          </div>
        )}

        {/* Footer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 'auto', paddingTop: 8, borderTop: '1px solid rgba(6,10,16,0.06)' }}>
          {m.sizes && m.sizes.length > 0 ? (
            <span style={{ fontFamily: "'Manrope', sans-serif", fontSize: 10, color: 'rgba(6,10,16,0.35)', letterSpacing: '0.08em' }}>
              {m.sizes.length} size{m.sizes.length > 1 ? 's' : ''}
            </span>
          ) : <span />}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{
              fontFamily: "'Manrope', sans-serif", fontSize: 10, fontWeight: 700,
              letterSpacing: '0.12em', textTransform: 'uppercase',
              color: accent, opacity: hov ? 1 : 0.58, transition: 'opacity 0.2s',
              display: 'flex', alignItems: 'center', gap: 4,
            }}>
              View <span style={{ transform: hov ? 'translateX(3px)' : 'none', transition: 'transform 0.2s', display: 'inline-block' }}>→</span>
            </span>
            {catalogue && (
              <a
                href={catalogue.url}
                download={catalogue.file}
                aria-label={`Download technical PDF for ${m.name}`}
                title={`Download ${catalogue.label}`}
                onClick={(event) => event.stopPropagation()}
                style={{
                  minWidth: 34, minHeight: 34,
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  padding: '7px 9px', borderRadius: 8,
                  color: '#fff', background: accent,
                  boxShadow: `0 7px 16px ${accent}28`,
                  fontFamily: "'Manrope', sans-serif",
                  fontSize: 10, fontWeight: 800, letterSpacing: '.1em',
                  textTransform: 'uppercase',
                  transition: 'transform .2s ease, box-shadow .2s ease',
                }}
                onMouseEnter={(event) => {
                  event.currentTarget.style.transform = 'translateY(-2px)';
                  event.currentTarget.style.boxShadow = `0 10px 20px ${accent}38`;
                }}
                onMouseLeave={(event) => {
                  event.currentTarget.style.transform = 'none';
                  event.currentTarget.style.boxShadow = `0 7px 16px ${accent}28`;
                }}
              >
                <Download size={13} />
                <span>PDF</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default MachineryHub;
