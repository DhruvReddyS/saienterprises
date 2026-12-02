import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import hpmLane from '@/assets/machine_png/Sai & HPM/HPM Lane.png';
import hpm115 from '@/assets/machine_png/Sai & HPM/HPM 115.png';
import hpmDigital from '@/assets/machine_png/Sai & HPM/HPM Digital Paper Cutter.png';
import hpmThreeKnife from '@/assets/machine_png/Sai & HPM/Three Knife Trimmer.png';
import hpmPileTurner from '@/assets/machine_png/Sai & HPM/Pile Turner.png';
import hpmLogo from '@/assets/optimized/hpm-logo.webp';
import badge24 from '@/assets/optimized/badge-24.webp';
import badgeLargest from '@/assets/optimized/badge-largest.webp';
import BrandImage from '@/components/BrandImage';
import { getCatalogueDocument } from '@/data/catalogueDocuments';

type HeroMachine = {
  eyebrow: string;
  title: string;
  shortTitle: string;
  description: string;
  image: string;
  imageClass: string;
  productId: string;
  /** Figures from Sai's catalogue sheet for this machine, biggest first. */
  figures: { value: string; label: string }[];
};

const machines: HeroMachine[] = [
  {
    eyebrow: 'Automated cutting ecosystem',
    title: 'HPM Cutting Line',
    shortTitle: 'Cutting line',
    description: 'Connected loading, programmable cutting and unloading for high-output print floors.',
    image: hpmLane,
    imageClass: 'clean-machine--lane',
    productId: 'hpm-programmable-paper-cutter-system',
    figures: [
      { value: '110 × 128 cm', label: 'max. loading size' },
      { value: '160 cm', label: 'max. stacking height' },
      { value: '350 kg', label: 'max. loading weight' },
    ],
  },
  {
    eyebrow: 'Industrial programmable cutter',
    title: 'HPM 115 Series',
    shortTitle: '115 series',
    description: 'Heavy-duty programmable precision with touch-led control and production-grade stability.',
    image: hpm115,
    imageClass: 'clean-machine--115',
    productId: 'hpm-fully-automatic-paper-cutting-machine',
    figures: [
      { value: '45–46 /min', label: 'max. cutting speed' },
      { value: '40,000 N', label: 'max. clamp pressure' },
      { value: '16-inch', label: 'touch-screen programming' },
    ],
  },
  {
    eyebrow: 'Compact digital precision',
    title: 'HPM 66Y S16',
    shortTitle: '66Y digital',
    description: 'A compact hydraulic cutter engineered for accurate digital and short-run finishing.',
    image: hpmDigital,
    imageClass: 'clean-machine--digital',
    productId: 'hpm-heavy-duty-digital-programmable-paper-cutter',
    figures: [
      { value: '670 mm', label: 'max. cutting width' },
      { value: '86 mm', label: 'max. cutting height' },
      { value: '20 /min', label: 'cutting speed' },
    ],
  },
  {
    eyebrow: 'Book-block finishing',
    title: 'HPM Three-Knife Trimmer',
    shortTitle: '3-knife trim',
    description: 'Controlled three-edge trimming for consistent book-block finishing in one production cycle.',
    image: hpmThreeKnife,
    imageClass: 'clean-machine--trimmer',
    productId: 'automatic-feeding-three-knife-trimmer',
    figures: [
      { value: '3 edges', label: 'trimmed square in one cycle' },
      { value: 'Auto-feed', label: 'book blocks loaded automatically' },
    ],
  },
  {
    eyebrow: 'Intelligent material handling',
    title: 'HPM Pile Turner',
    shortTitle: 'Pile turner',
    description: 'Automated pile turning, aeration and alignment for cleaner, more stable paper handling.',
    image: hpmPileTurner,
    imageClass: 'clean-machine--turner',
    productId: 'pile-turner',
    figures: [
      { value: '2,000 kg', label: 'max. layer weight' },
      { value: '1200 × 900 mm', label: 'max. paper size' },
      { value: '1600 mm', label: 'max. layer height' },
    ],
  },
];

const CYCLE_MS = 5600;

/* "IN MOTION." inks in with the logo's four process colours only, in the
   logo's own order: C, M, Y, then K. No blended shades in between. The
   letters are drawn from data attributes, so the heading's real text stays a
   single, clean "PRECISION IN MOTION." */
const LOGO_INKS = { c: '#00AEEF', m: '#EC008C', y: '#FFF200', k: '#000000' } as const;
const INK_PLAN: (keyof typeof LOGO_INKS)[] = ['c', 'c', 'c', 'm', 'm', 'y', 'y', 'k', 'k', 'k'];
const INK_LETTERS = [...'IN MOTION.'].map((ch, index) => ({
  ch: ch === ' ' ? '\u00a0' : ch,
  plate: INK_PLAN[index],
  ink: LOGO_INKS[INK_PLAN[index]],
}));

/* Ink for each figure row, in the logo's process order. */
const ROW_INKS = ['#00AEEF', '#EC008C', '#FFE600'];

/* Counts a figure up once, the first time the hero is on screen. */
const CountUp = ({ to, suffix = '' }: { to: number; suffix?: string }) => {
  const [value, setValue] = useState(to);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / 1600, 1);
      setValue(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <>{value.toLocaleString('en-IN')}{suffix}</>;
};

const HeroSection = () => {
  const heroRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [visible, setVisible] = useState(true);
  const current = machines[active];
  const currentCatalogue = getCatalogueDocument(current.productId);

  /* Park the hero while it is off screen: no carousel re-renders and no CSS
     animation, so scrolling the rest of the page has the main thread to itself. */
  useEffect(() => {
    const node = heroRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: '120px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(
      () => setActive((value) => (value + 1) % machines.length),
      CYCLE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [active, visible]);

  const selectMachine = (index: number) => {
    setActive((index + machines.length) % machines.length);
  };

  /* Each of these custom properties invalidates style for the whole hero
     subtree, so a raw pointermove handler recalculated it dozens of times a
     second. One coalesced write per frame is plenty for a parallax this subtle. */
  const pointerFrame = useRef<number>();
  const moveMachine = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return;
    const node = event.currentTarget;
    const clientX = event.clientX;
    const clientY = event.clientY;
    if (pointerFrame.current) return;
    pointerFrame.current = requestAnimationFrame(() => {
      pointerFrame.current = undefined;
      const bounds = node.getBoundingClientRect();
      const x = (clientX - bounds.left) / bounds.width - 0.5;
      const y = (clientY - bounds.top) / bounds.height - 0.5;
      node.style.setProperty('--hero-shift-x', `${(x * 18).toFixed(2)}px`);
      node.style.setProperty('--hero-shift-y', `${(y * 12).toFixed(2)}px`);
      node.style.setProperty('--hero-rotate-x', `${(y * -3).toFixed(2)}deg`);
      node.style.setProperty('--hero-rotate-y', `${(x * 5).toFixed(2)}deg`);
      node.style.setProperty('--hero-pointer-x', `${((x + 0.5) * 100).toFixed(1)}%`);
      node.style.setProperty('--hero-pointer-y', `${((y + 0.5) * 100).toFixed(1)}%`);
    });
  };

  const resetMachine = () => {
    if (pointerFrame.current) {
      cancelAnimationFrame(pointerFrame.current);
      pointerFrame.current = undefined;
    }
    const hero = heroRef.current;
    if (!hero) return;
    hero.style.setProperty('--hero-shift-x', '0px');
    hero.style.setProperty('--hero-shift-y', '0px');
    hero.style.setProperty('--hero-rotate-x', '0deg');
    hero.style.setProperty('--hero-rotate-y', '0deg');
    hero.style.setProperty('--hero-pointer-x', '50%');
    hero.style.setProperty('--hero-pointer-y', '42%');
  };

  return (
    <section
      ref={heroRef}
      className={`clean-hero${visible ? '' : ' is-dormant'}`}
      onPointerMove={moveMachine}
      onPointerLeave={resetMachine}
    >
      <div className="clean-hero__glow" aria-hidden="true" />
      <div className="clean-hero__grid" aria-hidden="true" />

      <div className="clean-hero__top">
        <div className="clean-partnership">
          <BrandImage src={hpmLogo} alt="HPM" />
          <i />
          <p>Exclusive Indian partner <strong>Sai Enterprises</strong></p>
        </div>
      </div>

      <h1 className="clean-headline" aria-label="Precision in motion">
        <span>PRECISION</span>{' '}
        <strong>
          IN MOTION.
          {/* A pass of process ink across the outline each time the machine changes. */}
          <i className="clean-ink-wash" key={`wash-${active}`} aria-hidden="true"><b /><b /><b /></i>
          <i className="clean-ink" key={`ink-${active}`} aria-hidden="true">
            {INK_LETTERS.map((letter, index) => (
              <b key={index} data-ch={letter.ch} data-plate={letter.plate} style={{ '--i': index, '--ink': letter.ink } as CSSProperties} />
            ))}
          </i>
        </strong>
      </h1>

      <div className="clean-machine-stage" key={current.title}>
        <div className="clean-machine-halo" aria-hidden="true" />
        <img
          className={`clean-machine ${current.imageClass}`}
          src={current.image}
          alt={current.title}
          loading="eager"
          decoding="async"
        />
        <div className="clean-machine-shadow" aria-hidden="true" />
      </div>

      {/* Either side of the machine: what this one does, and who stands behind it. */}
      <aside className="hero-side hero-side--left" key={`figures-${active}`} aria-label={`${current.title} figures`}>
        <span className="hero-side__label">{current.eyebrow}</span>
        <dl className="hero-plate">
          {current.figures.map((figure, index) => (
            <div key={figure.label} style={{ animationDelay: `${140 + index * 110}ms`, '--ink': ROW_INKS[index % ROW_INKS.length] } as CSSProperties}>
              <dt>{figure.value}</dt>
              <dd>{figure.label}</dd>
            </div>
          ))}
        </dl>
        <span className="hero-side__source">From the HPM spec sheet</span>
      </aside>

      <aside className="hero-side hero-side--right" aria-label="Why buy through Sai">
        <span className="hero-side__label">Why buy through Sai</span>
        <div className="hero-proof__seals">
          <img src={badge24} alt="24 years in graphic machinery" loading="lazy" decoding="async" />
          <img src={badgeLargest} alt="India's largest paper cutter distributor" loading="lazy" decoding="async" />
        </div>
        <dl className="hero-proof">
          <div><dt><CountUp to={4000} suffix="+" /></dt><dd>machines installed on print floors</dd></div>
          <div><dt><CountUp to={2000} suffix="+" /></dt><dd>clients across India and East Africa</dd></div>
          <div className="hero-proof__hpm"><dt><BrandImage src={hpmLogo} alt="HPM" /></dt><dd>sole agent in India, 490+ cutters placed</dd></div>
        </dl>
      </aside>

      {/* The machine, said simply: its name on the left; two lines about it
          and what you can do next on the right. */}
      <div className="hero-bar">
        <div className="hero-bar__left">
          <div className="hero-bar__meta">
            <span><b>{String(active + 1).padStart(2, '0')}</b> / {String(machines.length).padStart(2, '0')}</span>
            <button type="button" onClick={() => selectMachine(active - 1)} aria-label="Previous HPM machine"><ChevronLeft size={15} /></button>
            <button type="button" onClick={() => selectMachine(active + 1)} aria-label="Next HPM machine"><ChevronRight size={15} /></button>
          </div>
          <h2 key={`name-${active}`}>{current.title}</h2>
        </div>
        <div className="hero-bar__right" key={`text-${active}`}>
          <p>{current.description}</p>
          <div className="hero-bar__actions">
            <Link className="hero-bar__primary" to={`/machinery?category=post-press&preview=${current.productId}`}>
              View details <ArrowUpRight size={14} />
            </Link>
            {currentCatalogue && (
              <a className="hero-bar__ghost" href={currentCatalogue.url} download={currentCatalogue.file} aria-label={`Download technical PDF for ${current.title}`}>
                <Download size={14} /> PDF
              </a>
            )}
          </div>
        </div>
      </div>

      <style>{`
        /* The hero animates continuously. Once it is off screen that work is
           pure cost, and it was competing with scrolling further down the page. */
        .clean-hero.is-dormant,
        .clean-hero.is-dormant * {
          animation-play-state: paused !important;
        }

        .clean-hero {
          --hero-shift-x: 0px;
          --hero-shift-y: 0px;
          --hero-rotate-x: 0deg;
          --hero-rotate-y: 0deg;
          --hero-pointer-x: 50%;
          --hero-pointer-y: 42%;
          position: relative;
          height: 100svh;
          min-height: 800px;
          overflow: hidden;
          isolation: isolate;
          color: #fff;
          background:
            radial-gradient(circle at 50% 41%, rgba(37,99,235,.13), transparent 31%),
            linear-gradient(135deg, #04070c 0%, #08111d 52%, #03060a 100%);
        }

        .clean-hero::after {
          content: '';
          position: absolute;
          z-index: 0;
          inset: 0;
          opacity: 0;
          pointer-events: none;
          background: radial-gradient(
            330px circle at var(--hero-pointer-x) var(--hero-pointer-y),
            rgba(102,181,255,.075),
            transparent 68%
          );
          transition: opacity .45s ease;
        }

        .clean-hero__glow {
          position: absolute;
          z-index: 0;
          left: 50%;
          top: 43%;
          width: min(760px, 62vw);
          height: 430px;
          border-radius: 50%;
          transform: translate(-50%, -50%);
          background: radial-gradient(ellipse, rgba(46,144,255,.13), rgba(24,53,86,.045) 48%, transparent 72%);
          filter: blur(14px);
          pointer-events: none;
          animation: clean-ambient-breathe 9s ease-in-out infinite;
        }

        .clean-hero__grid {
          position: absolute;
          z-index: 0;
          left: 14%;
          right: 14%;
          bottom: -20%;
          height: 46%;
          opacity: .18;
          background-image:
            linear-gradient(rgba(147,197,253,.17) 1px, transparent 1px),
            linear-gradient(90deg, rgba(147,197,253,.17) 1px, transparent 1px);
          background-size: 68px 48px;
          transform: perspective(650px) rotateX(64deg);
          mask-image: linear-gradient(to bottom, transparent 4%, #000 44%, transparent 88%);
          pointer-events: none;
          animation: clean-grid-drift 18s linear infinite;
          transition: opacity .4s ease;
        }

        .clean-hero__top {
          position: absolute;
          z-index: 8;
          top: 132px;
          left: clamp(24px, 5vw, 78px);
          right: clamp(24px, 5vw, 78px);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .clean-partnership {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .clean-partnership img {
          width: 64px;
          height: 27px;
          object-fit: contain;
        }

        .clean-partnership > i {
          width: 1px;
          height: 28px;
          background: rgba(255,255,255,.16);
        }

        .clean-partnership p {
          color: rgba(255,255,255,.38);
          font-size: 10px;
          font-weight: 650;
          line-height: 1.5;
          letter-spacing: .13em;
          text-transform: uppercase;
        }

        .clean-partnership strong {
          display: block;
          color: rgba(255,255,255,.78);
          font-size: 10px;
        }

        .clean-headline {
          position: absolute;
          z-index: 1;
          left: 0;
          right: 0;
          top: max(13.5%, 176px);
          text-align: center;
          perspective: 900px;
          pointer-events: none;
          user-select: none;
        }

        .clean-headline span,
        .clean-headline strong {
          position: relative;
          display: block;
          transform-style: preserve-3d;
          font-family: 'Manrope', sans-serif;
          font-size: clamp(42px, 9.5vw, 176px);
          font-weight: 820;
          line-height: .78;
          letter-spacing: -.067em;
          white-space: nowrap;
        }

        .clean-headline span > b,
        .clean-headline strong > b {
          position: relative;
          z-index: 1;
          display: inline-block;
          isolation: isolate;
          transform:
            translate3d(0, var(--letter-y), var(--letter-z))
            rotateZ(var(--letter-r))
            rotateY(var(--letter-ry));
          transform-origin: 50% 78%;
          transform-style: preserve-3d;
          font: inherit;
          font-style: normal;
          transition: transform .7s cubic-bezier(.16,1,.3,1);
          will-change: transform;
        }

        .clean-headline span > b {
          color: transparent;
          background:
            linear-gradient(
              112deg,
              #fff 4%,
              #fff 42%,
              #dbeafe 51%,
              #fff 61%,
              #fff 100%
            );
          background-size: 220% 100%;
          background-position: 120% center;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          -webkit-text-stroke: 1px rgba(255,255,255,.18);
          text-shadow:
            0 1px rgba(255,255,255,.25),
            0 10px 22px rgba(0,0,0,.28);
          animation: clean-type-shimmer 8.5s ease-in-out -1.1s infinite;
        }

        .clean-headline strong > b {
          color: rgba(255,255,255,.025);
          -webkit-text-fill-color: rgba(255,255,255,.025);
          -webkit-text-stroke: inherit;
          text-shadow: inherit;
        }

        .clean-headline span > b::after,
        .clean-headline strong > b::after {
          content: attr(data-letter);
          position: absolute;
          z-index: -1;
          inset: 0;
          color: transparent;
          pointer-events: none;
          transform: translate3d(0, 7px, -4px);
        }

        .clean-headline span > b::after {
          -webkit-text-stroke: 1.35px rgba(102,181,255,.32);
          text-shadow:
            0 2px 0 rgba(46,144,255,.14),
            0 7px 13px rgba(0,0,0,.3);
        }

        .clean-headline strong > b::after {
          -webkit-text-stroke: 1.2px rgba(102,181,255,.42);
          transform: translate3d(4px, 7px, -4px);
          filter: blur(.15px);
        }

        /* The scan sweep is drawn per letter. A single full-string ghost
           cannot line up with the individually curved <b> glyphs, and its
           overhang used to bleed past the left edge of the viewport. */
        .clean-headline span > b::before,
        .clean-headline strong > b::before {
          content: attr(data-letter);
          position: absolute;
          z-index: 2;
          inset: 0;
          color: transparent;
          -webkit-text-stroke: 1px rgba(191,219,254,.72);
          filter: drop-shadow(0 0 8px rgba(46,144,255,.38));
          clip-path: inset(0 0 94% 0);
          opacity: .72;
          animation: clean-type-scan 5.6s cubic-bezier(.4,0,.2,1) infinite;
        }

        .clean-headline span {
          font-size: clamp(46px, 9.7vw, 184px);
          letter-spacing: -.045em;
          animation: clean-precision-depth 7.2s ease-in-out infinite;
        }

        .clean-headline strong {
          margin-top: .12em;
          font-size: clamp(44px, 9.3vw, 166px);
          font-weight: 760;
          letter-spacing: .035em;
          color: rgba(255,255,255,.025);
          background: none;
          -webkit-background-clip: border-box;
          background-clip: border-box;
          -webkit-text-fill-color: rgba(255,255,255,.025);
          -webkit-text-stroke: clamp(2px, .18vw, 3px) rgba(255,255,255,.96);
          opacity: 1;
          text-shadow:
            0 0 2px rgba(255,255,255,.42),
            0 16px 30px rgba(0,0,0,.58),
            0 0 22px rgba(102,181,255,.15);
          animation: clean-motion-drift 6.2s cubic-bezier(.45,0,.55,1) infinite;
          transition: -webkit-text-stroke-color .35s ease, text-shadow .35s ease;
        }

        .clean-headline strong > b::before {
          animation-delay: .34s;
        }

        .clean-machine-stage {
          position: absolute;
          z-index: 3;
          left: 50%;
          top: max(38%, 352px);
          width: min(940px, 66vw);
          height: 52%;
          display: grid;
          place-items: center;
          transform: translateX(-50%);
          animation: clean-machine-enter 1.05s cubic-bezier(.16,1,.3,1) both;
          perspective: 1200px;
          pointer-events: none;
        }

        .clean-machine {
          position: relative;
          z-index: 2;
          width: 94%;
          height: 94%;
          object-fit: contain;
          filter: drop-shadow(0 30px 30px rgba(0,0,0,.5));
          animation: clean-machine-float 6.4s ease-in-out infinite;
          transform-style: preserve-3d;
          will-change: transform, filter;
          transition: filter .35s ease;
        }

        .clean-machine--lane { width: 106%; }
        .clean-machine--115 { width: 82%; }
        .clean-machine--digital { width: 64%; }
        .clean-machine--trimmer { width: 92%; }
        .clean-machine--turner { width: 58%; }

        .clean-hero:hover .clean-machine {
          filter:
            drop-shadow(0 34px 36px rgba(0,0,0,.54))
            drop-shadow(0 0 16px rgba(102,181,255,.08))
            brightness(1.035)
            saturate(1.035);
        }

        .clean-machine-halo {
          position: absolute;
          z-index: 0;
          width: 70%;
          height: 54%;
          border: 1px solid rgba(102,181,255,.13);
          border-radius: 50%;
          background: radial-gradient(ellipse, rgba(46,144,255,.12), transparent 68%);
          transform: perspective(600px) rotateX(63deg);
          box-shadow: 0 0 80px rgba(37,99,235,.08);
          animation: clean-halo-breathe 5.6s ease-in-out infinite;
        }

        .clean-machine-shadow {
          position: absolute;
          z-index: 1;
          left: 24%;
          right: 24%;
          bottom: 9%;
          height: 28px;
          border-radius: 50%;
          background: rgba(0,0,0,.58);
          filter: blur(18px);
        }

        /* Each machine comes up like a sheet off the press: revealed from the
           bottom, from soft and grey to sharp and full colour. */
        @keyframes clean-machine-enter {
          0% { opacity: 0; transform: translateX(-50%) translateY(28px) scale(.96); filter: blur(10px) saturate(.3); clip-path: inset(100% -50% -50% -50%); }
          55% { opacity: 1; filter: blur(1.5px) saturate(.9); clip-path: inset(0 -50% -50% -50%); }
          100% { opacity: 1; transform: translateX(-50%); filter: none; clip-path: inset(-50% -50% -50% -50%); }
        }

        /* Ink taking to the type letter by letter, left to right as a roller
           would lay it: each letter comes up soft, then settles sharp in the
           logo's colours. The word holds, then lifts back to the outline. */
        .clean-ink {
          position: absolute; inset: 0; z-index: 3;
          font: inherit; font-style: normal; letter-spacing: inherit; white-space: nowrap;
          pointer-events: none;
        }
        .clean-ink > b { font: inherit; letter-spacing: inherit; }
        .clean-ink > b::before {
          content: attr(data-ch);
          /* The outline text above uses a transparent fill; the ink sets its own. */
          color: var(--ink); -webkit-text-fill-color: var(--ink); -webkit-text-stroke: 0;
          display: inline-block; opacity: 0;
          animation: clean-ink-take 3.6s cubic-bezier(.22,.8,.3,1) both;
          animation-delay: calc(.25s + var(--i) * 75ms);
        }
        /* Black ink on a dark page keeps a fine light edge so it still reads as ink. */
        .clean-ink > b[data-plate="k"]::before { -webkit-text-stroke: 1px rgba(232,237,245,.55); }

        /* The light from each ink blooms behind its letters and blends into the
           hero (screen mode mixes it with the background and the machine).
           Black has no light of its own, so it casts none. */
        .clean-ink-wash {
          position: absolute; z-index: -1; left: -14%; right: -14%; top: -90%; bottom: -110%;
          pointer-events: none; font-style: normal;
        }
        .clean-ink-wash > b {
          position: absolute; top: 0; bottom: 0; width: 46%;
          border-radius: 50%;
          mix-blend-mode: screen; filter: blur(46px);
          opacity: 0;
          animation: clean-ink-wash 2.6s cubic-bezier(.3,.7,.3,1) both;
        }
        .clean-ink-wash > b:nth-child(1) { left: 0%;  background: radial-gradient(closest-side, rgba(0,174,239,.55), transparent); animation-delay: .3s; }
        .clean-ink-wash > b:nth-child(2) { left: 27%; background: radial-gradient(closest-side, rgba(236,0,140,.5), transparent);  animation-delay: .52s; }
        .clean-ink-wash > b:nth-child(3) { left: 50%; background: radial-gradient(closest-side, rgba(255,242,0,.38), transparent); animation-delay: .68s; }
        @keyframes clean-ink-wash {
          0%   { opacity: 0; transform: scale(.7); }
          35%  { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(1.15); }
        }

        @keyframes clean-ink-take {
          0%   { opacity: 0; filter: blur(7px); transform: translateY(2px) scale(1.04); }
          16%  { opacity: 1; filter: blur(0);   transform: none; }
          72%  { opacity: 1; filter: blur(0);   transform: none; }
          100% { opacity: 0; filter: blur(2px); transform: none; }
        }

        .clean-machine-halo::after {
          content: ''; position: absolute; inset: -6%; border-radius: 50%;
          border: 1px solid rgba(140,198,255,.6);
          animation: clean-land-ring 1.3s .45s cubic-bezier(.16,1,.3,1) both;
        }
        @keyframes clean-land-ring {
          from { transform: scale(.55); opacity: .95; }
          to { transform: scale(1.3); opacity: 0; }
        }

        @keyframes clean-type-shimmer {
          0%, 27% { background-position: 120% center; }
          50%, 100% { background-position: -115% center; }
        }

        @keyframes clean-precision-depth {
          0%, 100% { transform: translateZ(-8px) scaleX(1.035) scaleY(.992); }
          50%      { transform: translateZ(12px) scaleX(1.052) scaleY(1.012); }
        }

        @keyframes clean-motion-drift {
          0%, 100% { transform: translateX(-.65%) translateZ(-3px) scaleX(.97); }
          50%      { transform: translateX(.65%) translateZ(7px) scaleX(.985); }
        }

        @keyframes clean-type-scan {
          0%, 8% {
            clip-path: inset(0 0 94% 0);
            opacity: 0;
          }
          14% { opacity: .75; }
          48% {
            clip-path: inset(92% 0 0 0);
            opacity: .42;
          }
          54%, 100% {
            clip-path: inset(100% 0 0 0);
            opacity: 0;
          }
        }

        @keyframes clean-machine-float {
          0%, 100% {
            transform:
              translate3d(var(--hero-shift-x), var(--hero-shift-y), 0)
              rotateX(var(--hero-rotate-x))
              rotateY(var(--hero-rotate-y));
          }
          50% {
            transform:
              translate3d(var(--hero-shift-x), calc(var(--hero-shift-y) - 8px), 14px)
              rotateX(var(--hero-rotate-x))
              rotateY(var(--hero-rotate-y));
          }
        }

        @keyframes clean-halo-breathe {
          0%, 100% {
            opacity: .72;
            transform: perspective(600px) rotateX(63deg) scale(.96);
          }
          50% {
            opacity: 1;
            transform: perspective(600px) rotateX(63deg) scale(1.035);
          }
        }

        @keyframes clean-ambient-breathe {
          0%, 100% {
            opacity: .75;
            transform: translate(-50%, -50%) scale(.94);
          }
          50% {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1.04);
          }
        }

        @keyframes clean-grid-drift {
          from {
            background-position: 0 0, 0 0;
            transform: perspective(650px) rotateX(64deg) translateY(0);
          }
          to {
            background-position: 0 48px, 68px 0;
            transform: perspective(650px) rotateX(64deg) translateY(4px);
          }
        }

        @media (hover: hover) and (pointer: fine) {
          .clean-hero:hover::after {
            opacity: 1;
          }

          .clean-hero:hover .clean-hero__grid {
            opacity: .25;
          }

          .clean-hero:hover .clean-headline span::after {
            transform: translateY(11px) scaleX(1.024);
            opacity: .94;
          }

          .clean-hero:hover .clean-headline span > b {
            transform:
              translate3d(0, calc(var(--letter-y) - 3px), calc(var(--letter-z) + 13px))
              rotateZ(var(--letter-r))
              rotateY(var(--letter-ry));
            filter:
              drop-shadow(0 1px 0 rgba(255,255,255,.3))
              drop-shadow(0 18px 20px rgba(0,0,0,.28))
              drop-shadow(0 0 8px rgba(147,197,253,.1));
          }

          .clean-hero:hover .clean-headline strong {
            -webkit-text-stroke-color: #fff;
            text-shadow:
              0 0 2px rgba(255,255,255,.48),
              0 16px 30px rgba(0,0,0,.58),
              0 0 28px rgba(102,181,255,.23);
          }

          .clean-hero:hover .clean-headline strong::after {
            transform: translate(7px, 12px) scaleX(.995);
            opacity: 1;
          }

          .clean-hero:hover .clean-headline strong > b {
            transform:
              translate3d(0, calc(var(--letter-y) + 2px), calc(var(--letter-z) + 9px))
              rotateZ(var(--letter-r))
              rotateY(var(--letter-ry));
            filter:
              drop-shadow(0 16px 20px rgba(0,0,0,.32))
              drop-shadow(0 0 10px rgba(102,181,255,.13));
          }

        }

        @media (max-width: 1100px) {
          .clean-machine-stage { width: 70vw; }
        }

        @media (max-width: 820px) {
          .clean-hero {
            height: 810px;
            min-height: 810px;
          }

          .clean-hero__grid,
          .clean-hero__glow {
            animation: none;
          }

          .clean-hero__top {
            top: 94px;
            left: 20px;
            right: 20px;
          }

          .clean-headline {
            top: max(14.5%, 132px);
          }

          .clean-headline span,
          .clean-headline strong {
            font-size: clamp(42px, 13vw, 100px);
          }

          .clean-headline span {
            font-size: clamp(46px, 13.6vw, 108px);
          }

          .clean-headline strong {
            margin-top: .1em;
            font-size: clamp(41px, 12.6vw, 96px);
            letter-spacing: .028em;
          }

          .clean-machine-stage {
            top: 32%;
            width: min(790px, 116vw);
            height: 44%;
          }

          .clean-machine--lane { width: 99%; }
          .clean-machine--115 { width: 72%; }
          .clean-machine--digital { width: 57%; }
          .clean-machine--trimmer { width: 82%; }
          .clean-machine--turner { width: 50%; }

        }

        @media (max-width: 560px) {
          .clean-hero {
            height: 780px;
            min-height: 780px;
          }

          .clean-hero__top {
            top: 70px;
            left: 16px;
            right: 16px;
          }

          .clean-partnership img {
            width: 53px;
            height: 23px;
          }

          .clean-partnership > i {
            height: 23px;
          }

          .clean-partnership p {
            font-size: 6px;
          }

          .clean-partnership strong {
            font-size: 10px;
          }

          .clean-headline {
            top: max(11.5%, 104px);
          }

          .clean-headline span,
          .clean-headline strong {
            font-size: 14vw;
            line-height: .82;
          }

          .clean-headline span {
            font-size: 15vw;
          }

          .clean-headline strong {
            margin-top: .1em;
            font-size: 13.4vw;
            letter-spacing: .024em;
          }

          .clean-machine-stage {
            top: 31%;
            width: 122vw;
            height: 40%;
          }

        }

        @media (max-width: 360px) {
          .clean-hero {
            height: max(690px, calc(100svh - 58px));
            min-height: 690px;
          }

          .clean-hero__top {
            top: 62px;
            left: 12px;
            right: 12px;
          }

          .clean-headline {
            top: 11%;
          }

          .clean-headline strong {
            margin-top: .08em;
          }

          .clean-machine-stage {
            top: 30%;
            width: 120vw;
            height: 36%;
          }

        }

        @media (prefers-reduced-motion: reduce) {
          .clean-machine-stage,.clean-machine,.clean-machine-halo,.clean-headline span,.clean-headline strong,.clean-headline span::before,.clean-headline strong::before,.clean-hero__glow,.clean-hero__grid {
            animation: none;
          }

          .clean-headline span {
            transform: scaleX(1.04);
          }

          .clean-headline strong {
            transform: scaleX(.98);
          }

          .clean-headline span > b,
          .clean-headline strong > b {
            transition: none;
          }
        }

        /* Quiet editorial framing keeps the machinery at the centre. */
        .clean-headline {
          top: max(15%, 178px);
          display: flex;
          flex-direction: column;
          align-items: center;
          perspective: none;
        }
        .clean-headline span,
        .clean-headline strong {
          display: block;
          font-family: var(--font-display);
          font-size: clamp(52px, 8.6vw, 152px);
          font-weight: 750;
          line-height: .82;
          letter-spacing: -.06em;
          transform: none;
          animation: none;
          text-shadow: none;
        }
        .clean-headline span {
          color: #f8fafc;
          background: none;
          -webkit-text-fill-color: #f8fafc;
          -webkit-text-stroke: 0;
        }
        .clean-headline strong {
          margin-top: .13em;
          color: transparent;
          -webkit-text-fill-color: transparent;
          -webkit-text-stroke: 1.5px rgba(203,224,248,.72);
          letter-spacing: -.045em;
        }
        .clean-headline span::before,
        .clean-headline span::after,
        .clean-headline strong::before,
        .clean-headline strong::after { display:none; }
        .clean-headline span,.clean-headline strong { pointer-events:auto; cursor:default; will-change:transform,opacity; }
        .clean-headline span { animation:clean-word-arrive .9s cubic-bezier(.16,1,.3,1) both; transition:filter .35s ease,letter-spacing .5s cubic-bezier(.16,1,.3,1),transform .5s cubic-bezier(.16,1,.3,1); }
        .clean-headline strong { animation:clean-word-arrive .95s .16s cubic-bezier(.16,1,.3,1) both; transition:filter .35s ease,letter-spacing .5s cubic-bezier(.16,1,.3,1),transform .5s cubic-bezier(.16,1,.3,1),-webkit-text-stroke-color .35s ease,-webkit-text-fill-color .35s ease; }
        .clean-headline span:hover { transform:translateY(-4px); letter-spacing:-.034em; filter:drop-shadow(0 0 24px rgba(107,181,255,.4)); }
        .clean-headline strong:hover { transform:translateY(-4px); letter-spacing:-.035em; -webkit-text-stroke-color:#add7ff; -webkit-text-fill-color:rgba(87,159,239,.15); filter:drop-shadow(0 0 22px rgba(78,161,252,.46)); }
        @keyframes clean-word-arrive { from { opacity:0; transform:translateY(28px); filter:blur(6px); } to { opacity:1; transform:translateY(0); filter:blur(0); } }

        /* ── Hero bar: name left, two lines and actions right ───────── */
        .hero-bar {
          position: absolute; z-index: 6; left: 0; right: 0; bottom: 0;
          display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 460px); align-items: end; gap: 48px;
          /* The right edge keeps clear of Agent Sai's button in the corner. */
          padding: 48px max(clamp(25px,4.5vw,70px), 120px) 34px clamp(25px,4.5vw,70px);
          background: linear-gradient(180deg, transparent, rgba(4,8,14,.72) 45%, rgba(4,8,14,.92));
        }

        .hero-bar__meta { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; color: rgba(214,229,246,.55); font: 600 11px/1 var(--font-mono); letter-spacing: .08em; }
        .hero-bar__meta span { margin-right: 8px; }
        .hero-bar__meta b { color: #fff; }
        .hero-bar__meta button { display: grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: 50%; background: rgba(255,255,255,.06); color: rgba(255,255,255,.75); cursor: pointer; transition: background .2s, color .2s; }
        .hero-bar__meta button:hover { background: rgba(255,255,255,.16); color: #fff; }
        .hero-bar__left h2 { margin: 0; color: #fff; font: 600 clamp(34px,4vw,60px)/.98 var(--font-display); letter-spacing: -.045em; animation: hero-bar-in .6s cubic-bezier(.16,1,.3,1) both; }

        .hero-bar__right { padding-bottom: 4px; animation: hero-bar-in .6s .08s cubic-bezier(.16,1,.3,1) both; }
        .hero-bar__right p { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin: 0; color: rgba(222,234,248,.8); font-size: 15px; line-height: 1.5; }
        .hero-bar__actions { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
        .hero-bar__primary, .hero-bar__ghost {
          display: inline-flex; align-items: center; gap: 8px; height: 46px; padding: 0 22px;
          border-radius: 999px; font: 700 11px/1 var(--font-text); letter-spacing: .12em; text-transform: uppercase;
          text-decoration: none; cursor: pointer;
          transition: transform .2s, background .2s, border-color .2s, color .2s;
        }
        .hero-bar__primary { border: 0; background: #fff; color: #0b1018; }
        .hero-bar__primary:hover { transform: translateY(-1px); background: #e8f2ff; }
        .hero-bar__ghost { border: 1px solid rgba(255,255,255,.22); background: transparent; color: #fff; }
        .hero-bar__ghost:hover { border-color: rgba(255,255,255,.6); }
        @keyframes hero-bar-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }

        /* ── Either side of the machine ─────────────────────────────── */
        .hero-side { position: absolute; z-index: 5; top: 41%; width: var(--side-w); }
        .hero-side--left { left: clamp(25px,4.5vw,70px); }
        .hero-side--right { right: clamp(25px,4.5vw,70px); text-align: right; }
        .hero-side__label { display: block; margin-bottom: 16px; color: #8cc6ff; font: 600 10.5px/1.3 var(--font-mono); letter-spacing: .12em; text-transform: uppercase; }
        .hero-side--left .hero-side__label { max-width: 210px; }

        /* Left: the machine's data plate */
        .hero-plate { margin: 0; display: grid; gap: 4px; }
        .hero-plate > div {
          position: relative; padding: 8px 0 8px 16px;
          animation: hero-bar-in .55s cubic-bezier(.16,1,.3,1) both;
        }
        .hero-plate > div::before {
          content: ''; position: absolute; left: 0; top: 13px; bottom: 13px; width: 3px; border-radius: 2px;
          background: var(--ink); box-shadow: 0 0 12px var(--ink);
        }
        .hero-plate dt { color: #fff; font: 600 clamp(22px, 1.9vw, 30px)/1.05 var(--font-display); letter-spacing: -.035em; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .hero-plate dd { margin: 5px 0 0; color: rgba(214,229,246,.62); font-size: 12.5px; line-height: 1.35; }
        .hero-side__source { display: block; margin-top: 14px; color: rgba(160,190,222,.45); font: 500 10px/1 var(--font-mono); letter-spacing: .08em; text-transform: uppercase; }

        /* Right: proof, with Sai's own seals */
        .hero-proof__seals { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 8px; }
        .hero-proof__seals img { width: 48px; height: 48px; object-fit: contain; filter: drop-shadow(0 6px 14px rgba(0,0,0,.45)); transition: transform .3s cubic-bezier(.16,1,.3,1); }
        .hero-proof__seals img:hover { transform: rotate(-8deg) scale(1.06); }
        .hero-proof { margin: 0; display: grid; gap: 2px; }
        .hero-proof > div { padding: 8px 0; border-top: 1px solid rgba(160,202,248,.12); }
        .hero-proof dt { color: #fff; font: 600 clamp(22px, 1.85vw, 30px)/1 var(--font-display); letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
        .hero-proof dd { margin: 5px 0 0; color: rgba(214,229,246,.62); font-size: 12.5px; line-height: 1.35; }
        .hero-proof__hpm dt img { height: 34px; width: auto; margin-left: auto; display: block; filter: brightness(1.15); }

        @media (max-width: 1000px) {
          .hero-bar { grid-template-columns: 1fr; gap: 14px; }
        }
        /* Shorter laptop screens: the seals step aside so the columns never
           reach the bar at the bottom. */
        @media (max-height: 820px) {
          .hero-proof__seals { display: none; }
          .hero-side { top: 39%; }
          .hero-plate > div, .hero-proof > div { padding: 6px 0 6px 16px; }
          .hero-proof > div { padding: 6px 0; }
        }
        /* With the sides showing, the machine keeps to the space between them. */
        .clean-hero { --side-w: clamp(180px, 15vw, 230px); --side-edge: clamp(25px, 4.5vw, 70px); }
        @media (min-width: 1181px) {
          .clean-machine-stage { width: min(940px, 66vw, calc(100vw - 2 * (var(--side-edge) + var(--side-w) + 28px))); }
          .clean-machine { max-width: 100%; }
        }
        /* Below this the machine needs the width; the sides step aside. */
        @media (max-width: 1180px) {
          .hero-side { display: none; }
        }

        @media (max-width: 700px) {
          .clean-headline { top: max(12%, 105px); }
          .hero-bar { padding: 40px 20px 22px; gap: 10px; }
          .hero-bar__left h2 { font-size: 32px; }
          .hero-bar__right p { font-size: 13.5px; }
          .hero-bar__actions { margin-top: 12px; }
          .hero-bar__primary, .hero-bar__ghost { height: 42px; padding: 0 16px; font-size: 10.5px; }
          .clean-headline span,
          .clean-headline strong { font-size: clamp(43px, 14vw, 78px); }
          .clean-machine-stage { top:22%; width:124vw; height:33%; }
        }
        @media (prefers-reduced-motion: reduce) { .clean-headline span,.clean-headline strong,.hero-bar__left h2,.hero-bar__right,.hero-plate > div,.clean-machine-stage,.clean-ink,.clean-machine-halo::after { animation:none; } .clean-ink, .clean-ink-wash { display:none; } }
      `}</style>
    </section>
  );
};

export default HeroSection;
