import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { clearEnquiryList } from '@/lib/agentSaiEnquiry';
import { setPageMeta } from '@/lib/seo';
import { motion, AnimatePresence } from 'framer-motion';
import Header from '@/components/Header';
import { CinematicFooter } from '@/components/ui/motion-footer';
import PageTransition from '@/components/PageTransition';
import { productCategories } from '@/data/products';
import { contactInquirySchema, submitContactInquiry } from '@/lib/contactSubmission';
import { Mail, Phone } from 'lucide-react';

/* ── inquiry data: categories + their machines ── */
const INQUIRY_CATS = [
  ...productCategories.map((c) => ({
    id: c.slug,
    name: c.name,
    machines: c.products.map((p) => p.name),
  })),
  {
    id: 'hpm',
    name: 'HPM Paper Cutters',
    machines: [
      'HPM 115 Programmable Cutter',
      'HPM 66 Paper Cutter',
      'HPM Cutting Machine',
      'Digital Paper Cutter',
      'HPM Lane Feeder',
      'Pile Turner',
      'Pile Lifter',
      'Three Knife Trimmer',
      'Semi-Auto Three Knife Trimmer',
    ],
  },
];

function normaliseCat(raw: string): string {
  if (!raw) return '';
  const bySlug = INQUIRY_CATS.find((c) => c.id === raw.toLowerCase().replace(/\s+/g, '-'));
  if (bySlug) return bySlug.id;
  const byName = INQUIRY_CATS.find((c) => c.name.toLowerCase() === raw.toLowerCase());
  return byName?.id ?? raw;
}

/* ── icons ── */
const IcoPhone = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.5 12 19.79 19.79 0 0 1 1.21 3.18 2 2 0 0 1 3.22 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.09a16 16 0 0 0 6 6l.56-.56a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
  </svg>
);
const IcoMail = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
  </svg>
);
const IcoPin = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 21s-6-5.33-6-11a6 6 0 1 1 12 0c0 5.67-6 11-6 11z"/><circle cx="12" cy="10" r="2.5"/>
  </svg>
);
const IcoArrow = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h14M12 5l7 7-7 7"/>
  </svg>
);
const IcoCheck = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2E90FF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 6L9 17l-5-5"/>
  </svg>
);
const IcoChevron = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M6 9l6 6 6-6"/>
  </svg>
);

/* ── floating-label text input ── */
const FloatField = ({
  label, name, type = 'text', value, onChange, required = false, autoComplete, maxLength = 120, error,
}: {
  label: string; name: string; type?: string; value: string; onChange: (v: string) => void;
  required?: boolean; autoComplete?: string; maxLength?: number; error?: string;
}) => {
  const [focused, setFocused] = useState(false);
  const active = focused || value.length > 0;
  return (
    <div style={{ position: 'relative', marginBottom: 16 }}>
      <input
        id={name} name={name} type={type} value={value} onChange={(e) => onChange(e.target.value)}
        required={required} placeholder=" "
        autoComplete={autoComplete} maxLength={maxLength}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={{
          width: '100%', background: 'transparent', border: 'none',
          borderBottom: `1.5px solid ${error ? '#DC2626' : focused ? '#2E90FF' : 'rgba(6,10,16,0.13)'}`,
          padding: '14px 0 9px', fontSize: 15, color: '#05080E',
          fontFamily: "'Manrope', sans-serif", outline: 'none', transition: 'border-color 0.25s',
        }}
      />
      <label htmlFor={name} style={{
        position: 'absolute', top: active ? 0 : 14, left: 0,
        fontFamily: "'Manrope', sans-serif", fontSize: active ? 10 : 13,
        letterSpacing: active ? '0.18em' : '0.04em', textTransform: 'uppercase',
        color: focused ? '#2E90FF' : 'rgba(6,10,16,0.35)',
        pointerEvents: 'none', transition: 'all 0.2s cubic-bezier(0.16,1,0.3,1)', fontWeight: 600,
      }}>
        {label}
      </label>
      {error && <div id={`${name}-error`} role="alert" style={{ marginTop: 6, color: '#B91C1C', fontSize: 11 }}>{error}</div>}
    </div>
  );
};

/* ── Searchable multi-select used by category and machine fields ── */
type SelectOption = { value: string; label: string };
const SearchMultiSelect = ({ label, options, values, onChange, placeholder, searchPlaceholder }: {
  label: string; options: SelectOption[]; values: string[]; onChange: (values: string[]) => void;
  placeholder: string; searchPlaceholder: string;
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const matched = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));
  const selected = values.map((value) => options.find((option) => option.value === value) ?? { value, label: value });

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const toggle = (value: string) => onChange(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

  return (
    <div ref={root} style={{ marginBottom: 15, position: 'relative' }}>
      <label style={{ display: 'block', font: '700 10px/1 var(--font-mono)', letterSpacing: '.17em', textTransform: 'uppercase', color: values.length ? '#2379dd' : 'rgba(6,10,16,.45)', marginBottom: 8 }}>{label}</label>
      <button type="button" aria-label={`${label}, ${values.length} selected`} aria-expanded={open} onClick={() => { setOpen(!open); setQuery(''); }}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '11px 14px', background: '#fff', border: `1px solid ${open ? '#2E90FF' : 'rgba(6,10,16,.15)'}`, color: values.length ? '#071321' : 'rgba(6,10,16,.45)', cursor: 'pointer', textAlign: 'left', fontSize: 12.5, boxShadow: open ? '0 0 0 3px rgba(46,144,255,.1)' : 'none', transition: 'border-color .2s, box-shadow .2s' }}>
        <span>{values.length ? `${selected[0].label}${values.length > 1 ? ` + ${values.length - 1} more` : ''}` : placeholder}</span>
        <span style={{ color: '#2E90FF', display: 'flex', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}><IcoChevron /></span>
      </button>
      {values.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 7 }}>{selected.map((item) => <button key={item.value} type="button" onClick={() => toggle(item.value)} aria-label={`Remove ${item.label}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, border: '1px solid rgba(46,144,255,.18)', background: 'rgba(46,144,255,.07)', color: '#125ca8', padding: '4px 7px', fontSize: 10, cursor: 'pointer' }}>{item.label}<span aria-hidden="true" style={{ fontSize: 14, lineHeight: .8 }}>×</span></button>)}</div>}
      <AnimatePresence>
        {open && <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: .18 }}
          onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}
          style={{ position: 'absolute', zIndex: 60, top: values.length ? 'calc(100% + 4px)' : '100%', left: 0, right: 0, background: '#fff', border: '1px solid rgba(46,144,255,.3)', boxShadow: '0 18px 38px rgba(4,18,40,.17)', padding: 9 }}>
          <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} aria-label={`Search ${label.toLowerCase()}`}
            style={{ width: '100%', border: '1px solid rgba(6,10,16,.12)', outlineColor: '#2E90FF', background: '#f7faff', color: '#071321', padding: '10px 12px', fontSize: 12 }} />
          <div style={{ maxHeight: 216, overflowY: 'auto', marginTop: 6 }}>
            {matched.length ? matched.map((option) => <label key={option.value} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', cursor: 'pointer', color: '#152538', fontSize: 12, lineHeight: 1.3 }} className="contact-select-option">
              <input type="checkbox" checked={values.includes(option.value)} onChange={() => toggle(option.value)} style={{ accentColor: '#2E90FF', width: 15, height: 15, flex: 'none' }} />
              <span>{option.label}</span>
            </label>) : <p style={{ padding: '10px', margin: 0, fontSize: 12, color: '#788696' }}>No matching options</p>}
          </div>
          <div style={{ borderTop: '1px solid rgba(6,10,16,.1)', marginTop: 5, padding: '8px 2px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10, color: '#738091' }}><span>{values.length} selected</span><button type="button" onClick={() => setOpen(false)} style={{ border: 0, background: 'none', color: '#2379dd', fontWeight: 700, cursor: 'pointer' }}>DONE</button></div>
        </motion.div>}
      </AnimatePresence>
    </div>
  );
};

/* ── Message field ── */
const MessageField = ({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) => {
  const [focused, setFocused] = useState(false);
  const active = focused || value.length > 0;
  return (
    <div style={{ position: 'relative', marginBottom: 18 }}>
      <textarea
        id="message" name="message" value={value} onChange={(e) => onChange(e.target.value)}
        required rows={3} maxLength={3000} aria-invalid={Boolean(error)} aria-describedby={error ? 'message-error' : undefined}
        style={{
          width: '100%', background: 'transparent', border: 'none',
          borderBottom: `1.5px solid ${error ? '#DC2626' : focused ? '#2E90FF' : 'rgba(6,10,16,0.13)'}`,
          padding: '16px 0 7px', fontSize: 15, color: '#05080E',
          fontFamily: "'Manrope', sans-serif", outline: 'none', resize: 'none',
          transition: 'border-color 0.25s',
        }}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      />
      <label htmlFor="message" style={{
        position: 'absolute', top: active ? 0 : 22, left: 0,
        fontFamily: "'Manrope', sans-serif",
        fontSize: active ? 10 : 13, letterSpacing: active ? '0.18em' : '0.04em',
        textTransform: 'uppercase',
        color: focused ? '#2E90FF' : 'rgba(6,10,16,0.35)',
        pointerEvents: 'none', transition: 'all 0.2s cubic-bezier(0.16,1,0.3,1)', fontWeight: 600,
      }}>
        Your Requirement
      </label>
      {error && <div id="message-error" role="alert" style={{ marginTop: 6, color: '#B91C1C', fontSize: 11 }}>{error}</div>}
    </div>
  );
};

/* ── Submit button ── */
const SubmitButton = ({ isSubmitting }: { isSubmitting: boolean }) => {
  const [hov, setHov] = useState(false);
  return (
    <button
      type="submit"
      disabled={isSubmitting}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        background: hov ? '#2563EB' : '#05080E', border: 'none', cursor: isSubmitting ? 'wait' : 'pointer',
        padding: '16px 36px', display: 'inline-flex', alignItems: 'center', gap: 12,
        fontFamily: "'Manrope', sans-serif", fontSize: 10, fontWeight: 800,
        letterSpacing: '0.2em', textTransform: 'uppercase', color: '#fff',
        transition: 'all 0.28s cubic-bezier(0.16,1,0.3,1)',
        transform: hov ? 'translateY(-2px)' : 'none',
        boxShadow: hov ? '0 20px 48px rgba(37,99,235,0.28)' : '0 8px 28px rgba(6,10,16,0.18)',
        opacity: isSubmitting ? 0.7 : 1,
      }}
    >
      {isSubmitting ? 'Sending…' : 'Send Inquiry'}
      <span style={{ transform: hov ? 'translateX(3px)' : 'none', transition: 'transform 0.2s' }}>
        <IcoArrow />
      </span>
    </button>
  );
};

/* ── Success state ── */
const SuccessState = ({ onReset }: { onReset: () => void }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.96 }}
    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    style={{
      padding: '60px 40px', background: '#05080E',
      border: '1px solid rgba(46,144,255,0.2)', textAlign: 'left',
    }}
  >
    <style>{`
      @keyframes draw-check { from { stroke-dashoffset: 60 } to { stroke-dashoffset: 0 } }
      @keyframes pop-ring { from { transform: scale(0.6); opacity: 0 } to { transform: scale(1); opacity: 1 } }
    `}</style>
    <svg width="56" height="56" viewBox="0 0 56 56" fill="none" style={{ marginBottom: 28, display: 'block' }}>
      <circle cx="28" cy="28" r="25" stroke="#2E90FF" strokeWidth="1.5" fill="none"
        style={{ animation: 'pop-ring 0.4s ease forwards' }} />
      <path d="M16 28l9 9 16-16" stroke="#2E90FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        fill="none" strokeDasharray="60"
        style={{ animation: 'draw-check 0.5s ease 0.35s forwards', strokeDashoffset: 60 }} />
    </svg>
    <div style={{ fontFamily: "'Manrope', sans-serif", fontSize: 48, fontWeight: 600, color: '#fff', lineHeight: 1, marginBottom: 14 }}>
      Inquiry sent.
    </div>
    <p style={{ fontFamily: "'Manrope', sans-serif", fontSize: 13.5, color: 'rgba(255,255,255,0.4)', lineHeight: 1.75, marginBottom: 40 }}>
      We'll respond within 24 business hours.
    </p>
    <button onClick={onReset} style={{
      background: 'none', border: '1px solid rgba(46,144,255,0.4)',
      color: '#66B5FF', cursor: 'pointer', padding: '11px 22px',
      fontFamily: "'Manrope', sans-serif", fontSize: 10, letterSpacing: '0.18em',
      textTransform: 'uppercase', fontWeight: 700, transition: 'all 0.2s',
    }}
      onMouseEnter={(e) => { const el = e.currentTarget as HTMLElement; el.style.background = 'rgba(46,144,255,0.1)'; }}
      onMouseLeave={(e) => { const el = e.currentTarget as HTMLElement; el.style.background = 'none'; }}
    >
      Send another →
    </button>
  </motion.div>
);

/* ── Contact method row ── */
const ContactRow = ({ icon, label, lines, href, delay, on }: {
  icon: React.ReactNode; label: string; lines: string[]; href?: string; delay: number; on: boolean;
}) => {
  const [hov, setHov] = useState(false);
  const Tag = href ? 'a' : 'div';
  return (
    <Tag href={href} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 16, padding: '10px 0',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        textDecoration: 'none', cursor: href ? 'pointer' : 'default',
        opacity: on ? 1 : 0, transform: on ? 'none' : 'translateY(10px)',
        transition: `all 0.6s cubic-bezier(0.16,1,0.3,1) ${delay}s`,
      } as React.CSSProperties}
    >
      <div style={{
        width: 34, height: 34, flexShrink: 0,
        background: hov ? '#2E90FF' : 'rgba(255,255,255,0.06)',
        border: '1px solid rgba(255,255,255,0.1)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: hov ? '#fff' : '#66B5FF', transition: 'all 0.25s', marginTop: 2,
      }}>
        {icon}
      </div>
      <div>
        <div style={{ fontFamily: "'Manrope', sans-serif", fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.28)', marginBottom: 4, fontWeight: 700 }}>
          {label}
        </div>
        {lines.map((l) => (
          <div key={l} style={{ fontFamily: "'Manrope', sans-serif", fontSize: 13, color: hov ? '#fff' : 'rgba(255,255,255,0.62)', lineHeight: 1.55, transition: 'color 0.2s' }}>
            {l}
          </div>
        ))}
      </div>
    </Tag>
  );
};

/* ── Offices strip ── */
const OfficesStrip = () => {
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setOn(true); obs.disconnect(); }
    }, { threshold: 0.1 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  const offices = [
    { name: 'Hyderabad', role: 'HQ', country: 'India', accent: '#FACC15', isHQ: true },
    { name: 'New Delhi', role: 'Sales', country: 'India', accent: null, isHQ: false },
    { name: 'Mumbai', role: 'Sales', country: 'India', accent: null, isHQ: false },
    { name: 'Meerut', role: 'Sales', country: 'India', accent: null, isHQ: false },
    { name: 'Pune', role: 'Sales', country: 'India', accent: null, isHQ: false },
    { name: 'Vijayawada', role: 'Sales', country: 'India', accent: null, isHQ: false },
    { name: 'Nairobi', role: 'Overseas', country: 'Kenya', accent: '#2E90FF', isHQ: false },
    { name: 'Addis Ababa', role: 'Overseas', country: 'Ethiopia', accent: '#2E90FF', isHQ: false },
    { name: 'Colombo', role: 'Overseas', country: 'Sri Lanka', accent: '#2E90FF', isHQ: false },
  ];

  return (
    <div ref={ref} style={{
      background: '#05080E', padding: '60px 64px',
      borderTop: '1px solid rgba(255,255,255,0.05)', position: 'relative', overflow: 'hidden',
    }} className="max-md:!px-7 max-md:!py-10 max-[767px]:!px-4">
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 1,
        background: 'linear-gradient(90deg, transparent, rgba(46,144,255,0.3) 40%, transparent)', pointerEvents: 'none',
      }} />
      <div style={{ maxWidth: 1400, margin: '0 auto' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28,
          fontFamily: "'Manrope', sans-serif", fontSize: 10, letterSpacing: '0.3em',
          textTransform: 'uppercase', color: 'rgba(255,255,255,0.22)', fontWeight: 700,
        }}>
          <div style={{ width: 20, height: 1, background: 'rgba(255,255,255,0.2)' }} />
          9 Offices · 15+ Countries
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 1, background: 'rgba(255,255,255,0.04)' }}
          className="max-xl:!grid-cols-5 max-md:!grid-cols-3 max-sm:!grid-cols-2"
        >
          {offices.map((o, i) => (
            <div key={o.name} style={{
              padding: '22px 18px', background: '#05080E',
              borderBottom: `2px solid ${o.isHQ ? '#FACC15' : o.accent === '#2E90FF' ? '#2E90FF' : 'rgba(255,255,255,0.06)'}`,
              opacity: on ? 1 : 0, transform: on ? 'none' : 'translateY(14px)',
              transition: `all 0.65s cubic-bezier(0.16,1,0.3,1) ${i * 0.05}s`,
            }}>
              <div style={{ fontFamily: "'Manrope', sans-serif", fontSize: 17, fontWeight: 600, color: o.isHQ ? '#fff' : 'rgba(255,255,255,0.7)', marginBottom: 4, lineHeight: 1.1 }}>
                {o.name}
              </div>
              <div style={{ fontFamily: "'Manrope', sans-serif", fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: o.isHQ ? '#FACC15' : o.accent === '#2E90FF' ? '#66B5FF' : 'rgba(255,255,255,0.28)', marginBottom: 2 }}>
                {o.role}
              </div>
              <div style={{ fontFamily: "'Manrope', sans-serif", fontSize: 10, color: 'rgba(255,255,255,0.18)' }}>
                {o.country}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ── main page ── */
const ContactPage = () => {
  const [params] = useSearchParams();
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [on, setOn] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const formStartedAt = useRef(Date.now());

  useEffect(() => {
    setPageMeta(
      'Contact Sai Enterprises | Machinery Enquiries & Support',
      'Contact Sai Enterprises for printing and packaging machinery enquiries, quotations, installation, spares and service support across India and East Africa.',
    );
  }, []);

  const [form, setForm] = useState(() => {
    return {
      name: '',
      email: '',
      company: '',
      phone: '',
      message: params.get('message') ?? '',
      website: '',
    };
  });
  /* Agent Sai's enquiry list can hand over several machines and categories. */
  const [categoryIds, setCategoryIds] = useState<string[]>(() => [...new Set(
    params.getAll('category').map(normaliseCat).filter((id) => INQUIRY_CATS.some((category) => category.id === id)),
  )]);
  const [machineNames, setMachineNames] = useState<string[]>(() => [...new Set(
    params.getAll('machine').map((name) => name.trim().slice(0, 120)).filter(Boolean),
  )].slice(0, 12));
  const availableMachines = [...new Set(INQUIRY_CATS.filter((category) => !categoryIds.length || categoryIds.includes(category.id)).flatMap((category) => category.machines))]
    .map((machine) => ({ value: machine, label: machine }));

  useEffect(() => {
    const t = setTimeout(() => setOn(true), 60);
    return () => clearTimeout(t);
  }, []);

  const setCategories = (ids: string[]) => {
    setCategoryIds(ids);
    const allowed = new Set(INQUIRY_CATS.filter((category) => !ids.length || ids.includes(category.id)).flatMap((category) => category.machines));
    setMachineNames((names) => names.filter((name) => allowed.has(name)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setFieldErrors({});

    const categoryNames = categoryIds.map((id) => INQUIRY_CATS.find((category) => category.id === id)?.name).filter(Boolean).join(', ');
    const validated = contactInquirySchema.safeParse({ ...form, category: categoryNames, machine: machineNames.join(', ') });
    if (!validated.success) {
      const nextErrors: Record<string, string> = {};
      validated.error.issues.forEach((issue) => {
        const field = String(issue.path[0] ?? 'form');
        if (!nextErrors[field]) nextErrors[field] = issue.message;
      });
      setFieldErrors(nextErrors);
      setSubmitError('Please check the highlighted fields and try again.');
      return;
    }

    setIsSubmitting(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);

    try {
      await submitContactInquiry(validated.data, { startedAt: formStartedAt.current, signal: controller.signal });

      setSubmitted(true);
      clearEnquiryList();
      setForm({ name: '', email: '', company: '', phone: '', message: '', website: '' });
      setCategoryIds([]);
      setMachineNames([]);
      formStartedAt.current = Date.now();
    } catch (error) {
      console.error('Contact form submission failed:', error);
      setSubmitError('We could not send your inquiry. Please try again, or email venkat@saienterprises.info directly.');
    } finally {
      window.clearTimeout(timeout);
      setIsSubmitting(false);
    }
  };

  /* if arriving from a machine page, scroll form into view */
  useEffect(() => {
    if (params.get('machine') && formRef.current) {
      setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
    }
  }, [params]);

  const isFromMachine = !!(params.get('machine'));

  return (
    <PageTransition>
      <Header />

      {/* ── MAIN SPLIT ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', minHeight: 'calc(100dvh - 70px)' }}
        className="max-lg:!grid-cols-1"
      >
        {/* ── LEFT, dark info panel ── */}
        <div style={{
          background: '#05080E', padding: '82px clamp(28px,4vw,64px) 30px',
          position: 'relative', overflow: 'hidden',
          display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        }} className="max-lg:!px-10 max-lg:!pt-28 max-md:!px-6 max-md:!pt-24 max-md:!pb-10 max-[767px]:!pt-8 max-[767px]:!px-4">
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', backgroundImage: 'radial-gradient(circle, rgba(46,144,255,0.06) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none', background: 'radial-gradient(ellipse at 10% 40%, rgba(46,144,255,0.12) 0%, transparent 55%)' }} />
          <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 1, background: 'linear-gradient(to bottom, transparent, rgba(46,144,255,0.2) 30%, rgba(46,144,255,0.08) 70%, transparent)', pointerEvents: 'none' }} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <style>{`
              .contact-office{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px 22px;padding:16px 0;border-top:1px solid rgba(125,181,245,.2)}
              .contact-office__title{grid-column:1/-1;display:flex;align-items:center;gap:12px;font:700 11px/1.2 var(--font-display);letter-spacing:.08em;text-transform:uppercase;color:#eaf4ff}
              .contact-office__index{font:700 10px/1 var(--font-mono);color:#60aaff;letter-spacing:0}
              .contact-office__title::after{content:'';height:1px;flex:1;background:linear-gradient(90deg,rgba(82,161,255,.45),transparent)}
              .contact-office__label{display:block;margin-bottom:7px;font:700 10px/1 var(--font-mono);letter-spacing:.14em;text-transform:uppercase;color:#6fabee}
              .contact-office address,.contact-office__person{font:400 11.5px/1.5 var(--font-body);color:rgba(255,255,255,.66);font-style:normal}
              .contact-office__person+.contact-office__person{margin-top:11px}
              .contact-office__person strong{display:block;color:#fff;font-weight:700;margin-bottom:2px}
              .contact-office__person a{display:flex;align-items:center;gap:7px;width:fit-content;max-width:100%;color:rgba(255,255,255,.64);text-decoration:none;transition:color .2s;overflow-wrap:anywhere}
              .contact-office__person a svg{width:12px;height:12px;flex:none;color:#5da5f4}
              .contact-office__person a:hover{color:#83bdff;text-decoration:underline;text-underline-offset:3px}
              .contact-office__person a:focus-visible{outline:2px solid #83bdff;outline-offset:2px}
              .contact-select-option:hover{background:#edf5ff}
              .contact-office__meta{padding-top:12px;border-top:1px solid rgba(255,255,255,.13)}
              .contact-office__meta p{margin:0 0 6px;font:400 11px/1.5 var(--font-body);color:rgba(255,255,255,.62)}
              .contact-office__meta strong{color:#83bdff;font-weight:700}
              @media(max-width:1250px) and (min-width:1024px){.contact-office{gap:11px}.contact-office address,.contact-office__person{font-size:10.5px}}
              @media(max-width:560px){.contact-office{grid-template-columns:1fr;gap:10px}.contact-office__title{grid-column:auto}}
            `}</style>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={on ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.6 }}
              style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, fontFamily: "'Manrope', sans-serif", fontSize: 9.5, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#2E90FF', fontWeight: 700 }}>
              <div style={{ width: 24, height: 1, background: '#2E90FF' }} />
              Reach Sai Enterprises
            </motion.div>

            <motion.h1 initial={{ opacity: 0, y: 28 }} animate={on ? { opacity: 1, y: 0 } : {}} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.06 }}
              style={{ fontFamily: "'Manrope', sans-serif", fontSize: 'clamp(38px,4.3vw,60px)', fontWeight: 600, lineHeight: 1, letterSpacing: '-0.035em', color: '#fff', marginBottom: 15 }}>
              Let's find your<br />
              <span className="text-gradient-brand" style={{ fontWeight: 600 }}>right machine.</span>
            </motion.h1>

            <motion.p initial={{ opacity: 0, y: 14 }} animate={on ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.14 }}
              style={{ fontFamily: "'Manrope', sans-serif", fontSize: 13, fontWeight: 300, color: 'rgba(255,255,255,0.55)', lineHeight: 1.6, maxWidth: 420, marginBottom: 18 }}>
              Tell us what you make and what you need next. A real machinery specialist will help you plan the right solution.
            </motion.p>

            <motion.div initial={{ opacity: 0, y: 16 }} animate={on ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8, delay: 0.22 }}>
              <section className="contact-office" aria-labelledby="contact-hyderabad">
                <div className="contact-office__title" id="contact-hyderabad"><span className="contact-office__index">01 /</span> Hyderabad · Head Office</div>
                <div>
                  <span className="contact-office__label">Address</span>
                  <address>Sai Arcade, Plot No. 99,<br />H. No. 7-1-307/14/G/6/5,<br />Near A.K. Goud Garden,<br />Lingaiah Nagar, Balkampet,<br />Hyderabad, India.</address>
                </div>
                <div>
                  <span className="contact-office__label">Contacts</span>
                  <div className="contact-office__person"><strong>S. Dayaker Reddy</strong><a href="tel:+917021220085"><Phone aria-hidden="true" />+91 70212 20085</a><a href="mailto:reddydayaker@gmail.com"><Mail aria-hidden="true" />reddydayaker@gmail.com</a></div>
                  <div className="contact-office__person"><strong>S. Venkat</strong><a href="tel:+919397678950"><Phone aria-hidden="true" />+91 93976 78950</a><a href="mailto:venkat@saienterprises.info"><Mail aria-hidden="true" />venkat@saienterprises.info</a></div>
                </div>
              </section>
              <section className="contact-office" aria-labelledby="contact-delhi">
                <div className="contact-office__title" id="contact-delhi"><span className="contact-office__index">02 /</span> Delhi · Office</div>
                <div>
                  <span className="contact-office__label">Address</span>
                  <address>G-20, Vikas Surya, Janak Plaza,<br />Plot-C6B Market, Janakpuri,<br />New Delhi – 110058, India.</address>
                </div>
                <div>
                  <span className="contact-office__label">Contact</span>
                  <div className="contact-office__person"><strong>M.S. Rao</strong><a href="tel:+919312175513"><Phone aria-hidden="true" />+91 93121 75513</a><a href="mailto:msrao@saienterprises.info"><Mail aria-hidden="true" />msrao@saienterprises.info</a></div>
                </div>
              </section>
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0, y: 10 }} animate={on ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.7, delay: 0.44 }}
            style={{ position: 'relative', zIndex: 1, marginTop: 10 }}>
            <style>{`@keyframes ctc-pulse { 0%,100% { opacity:1; transform:scale(1) } 50% { opacity:0.4; transform:scale(1.8) } }`}</style>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 13 }}>
              <div style={{ position: 'relative', width: 8, height: 8, flexShrink: 0 }}>
                <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: '#22C55E', animation: 'ctc-pulse 2.2s ease-in-out infinite' }} />
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#22C55E' }} />
              </div>
              <span style={{ fontFamily: "'Manrope', sans-serif", fontSize: 11, color: 'rgba(255,255,255,0.32)', letterSpacing: '0.06em' }}>
                Available Mon–Sat · Response within 24 hrs
              </span>
            </div>
            <div className="contact-office__meta">
              <p><strong>Business categories</strong> &nbsp; Pre Press · Press · Post Press · Allied Machinery</p>
              <p><strong>Locations</strong> &nbsp; Hyderabad · Delhi · Vijayawada · Pune · Kenya</p>
            </div>
          </motion.div>
        </div>

        {/* ── RIGHT, form panel ── */}
        <div ref={formRef} style={{
          background: '#F8FAFD', padding: '95px clamp(28px,4vw,64px) 35px',
          display: 'flex', flexDirection: 'column', justifyContent: 'center', position: 'relative',
        }} className="max-md:!px-8 max-md:!pt-12 max-md:!pb-16 max-[767px]:!px-5 max-[767px]:!pt-8 max-[767px]:!pb-10">
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', backgroundImage: 'linear-gradient(rgba(6,10,16,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(6,10,16,0.02) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: 'linear-gradient(90deg, transparent, rgba(46,144,255,0.4) 40%, transparent)', pointerEvents: 'none' }} />

          <div style={{ position: 'relative', maxWidth: 520, width: '100%' }}>
            <motion.div initial={{ opacity: 0, x: 16 }} animate={on ? { opacity: 1, x: 0 } : {}} transition={{ duration: 0.7, delay: 0.3 }}
              style={{ fontFamily: "'Manrope', sans-serif", fontSize: 9.5, letterSpacing: '0.28em', textTransform: 'uppercase', color: '#2E90FF', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22 }}>
              <div style={{ width: 22, height: 1, background: '#2E90FF' }} />
              Send an Inquiry
            </motion.div>

            <motion.h2 initial={{ opacity: 0, y: 18 }} animate={on ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.36 }}
              style={{ fontFamily: "'Manrope', sans-serif", fontSize: 'clamp(30px,3.6vw,46px)', fontWeight: 600, lineHeight: 1.0, color: '#05080E', letterSpacing: '-0.025em', marginBottom: 16 }}>
              Tell us about your<br />
              <span className="text-gradient-blue-light" style={{ fontWeight: 600 }}>production goals.</span>
            </motion.h2>

            {/* Pre-fill notice when arriving from machine page */}
            <AnimatePresence>
              {isFromMachine && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  transition={{ duration: 0.4 }}
                  style={{
                    marginBottom: 24, padding: '12px 16px',
                    background: 'rgba(46,144,255,0.06)', border: '1px solid rgba(46,144,255,0.2)',
                    display: 'flex', alignItems: 'center', gap: 10,
                  }}
                >
                  <IcoCheck />
                  <span style={{ fontFamily: "'Manrope', sans-serif", fontSize: 11.5, color: '#2E90FF', fontWeight: 600 }}>
                    Machine details pre-filled from your selection
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* FORM */}
            <AnimatePresence mode="wait">
              {submitted ? (
                <SuccessState key="success" onReset={() => { setSubmitted(false); formStartedAt.current = Date.now(); }} />
              ) : (
                <motion.form key="form" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.6, delay: 0.5 }} onSubmit={handleSubmit} noValidate>
                  <div aria-hidden="true" style={{ position: 'absolute', left: -10000, width: 1, height: 1, overflow: 'hidden' }}>
                    <label htmlFor="website">Website</label>
                    <input id="website" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }} className="max-sm:!grid-cols-1 max-sm:!gap-0">
                    <FloatField label="Name" name="name" autoComplete="name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required error={fieldErrors.name} />
                    <FloatField label="Email" name="email" type="email" autoComplete="email" maxLength={254} value={form.email} onChange={(v) => setForm({ ...form, email: v })} required error={fieldErrors.email} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }} className="max-sm:!grid-cols-1 max-sm:!gap-0">
                    <FloatField label="Company" name="company" autoComplete="organization" value={form.company} onChange={(v) => setForm({ ...form, company: v })} error={fieldErrors.company} />
                    <FloatField label="Phone" name="phone" type="tel" autoComplete="tel" maxLength={30} value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} error={fieldErrors.phone} />
                  </div>

                  <SearchMultiSelect label="Categories" options={INQUIRY_CATS.map((category) => ({ value: category.id, label: category.name }))} values={categoryIds} onChange={setCategories} placeholder="Search and select categories" searchPlaceholder="Search categories..." />
                  <SearchMultiSelect label="Machines of interest" options={availableMachines} values={machineNames} onChange={setMachineNames} placeholder="Search and select machines" searchPlaceholder="Search machines..." />

                  <MessageField value={form.message} onChange={(v) => setForm({ ...form, message: v })} error={fieldErrors.message} />
                  {submitError && (
                    <div role="alert" style={{
                      marginBottom: 18, padding: '12px 14px', color: '#B91C1C',
                      background: '#FEF2F2', border: '1px solid #FECACA',
                      fontFamily: "'Manrope', sans-serif", fontSize: 12, lineHeight: 1.6,
                    }}>
                      {submitError}
                    </div>
                  )}
                  <SubmitButton isSubmitting={isSubmitting} />
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <CinematicFooter hideCta />
    </PageTransition>
  );
};

export default ContactPage;
