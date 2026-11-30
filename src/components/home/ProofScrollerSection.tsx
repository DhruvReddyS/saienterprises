import type { ReactNode } from 'react';
import { Gauge, Globe2, Headphones, MapPin } from 'lucide-react';
import largestSellingBadge from '@/assets/optimized/badge-largest.webp';
import badge24 from '@/assets/optimized/badge-24.webp';
import hpmLogo from '@/assets/optimized/hpm-logo.webp';
import BrandImage from '@/components/BrandImage';

const proofItems: { badge: ReactNode; title: string; subtitle: string }[] = [
  { badge: <img src={badge24} alt="" />, title: '24+ Years', subtitle: 'Industry experience' },
  { badge: <Gauge />, title: '4000+ Machines', subtitle: 'Placed across markets' },
  { badge: <Headphones />, title: '2000+ Clients', subtitle: 'Supported by Sai' },
  { badge: <img src={largestSellingBadge} alt="" />, title: 'India’s Largest', subtitle: 'Paper cutter distributor' },
  { badge: <BrandImage src={hpmLogo} alt="HPM" />, title: 'HPM', subtitle: 'Sole agent in India' },
  { badge: <Globe2 />, title: '15+ Countries', subtitle: 'Global client network' },
  { badge: <MapPin />, title: 'Hyderabad', subtitle: 'India & East Africa' },
];

const ProofScrollerSection = () => (
  <section className="proof-strip" aria-label="Sai Enterprises achievements">
    <div className="proof-strip__viewport">
      <div className="proof-strip__track">
        {[0, 1].map((copy) => (
          <div className="proof-strip__group" key={copy} aria-hidden={copy === 1}>
            {proofItems.map((item, index) => (
              <div className="proof-strip__item" key={`${copy}-${item.title}`}>
                <span className="proof-strip__index">0{index + 1}</span>
                <div className="proof-strip__icon">{item.badge}</div>
                <div className="proof-strip__copy"><strong>{item.title}</strong><span>{item.subtitle}</span></div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
    <style>{`
      .proof-strip{position:relative;z-index:12;background:#07101b;border-block:1px solid rgba(102,181,255,.15);overflow:hidden}
      .proof-strip::before,.proof-strip::after{content:'';position:absolute;z-index:2;top:0;bottom:0;width:min(8vw,110px);pointer-events:none}
      .proof-strip::before{left:0;background:linear-gradient(90deg,#07101b,transparent)}
      .proof-strip::after{right:0;background:linear-gradient(270deg,#07101b,transparent)}
      .proof-strip__viewport{overflow:hidden;padding:22px 0}
      .proof-strip__track{display:flex;width:max-content;animation:proof-flow 48s linear infinite;will-change:transform}
      .proof-strip:hover .proof-strip__track{animation-play-state:paused}
      .proof-strip__group{display:flex;flex:none}
      .proof-strip__item{position:relative;display:flex;align-items:center;gap:15px;flex:0 0 252px;width:252px;padding:13px 22px;border-right:1px solid rgba(255,255,255,.1)}
      .proof-strip__item::after{content:'';position:absolute;left:22px;bottom:1px;width:23px;height:1px;background:#4ca2ff;opacity:.65}
      .proof-strip__index{position:absolute;right:18px;top:1px;color:#528ac1;font:700 8px/1 var(--font-mono);letter-spacing:.16em}
      .proof-strip__icon{width:38px;height:38px;flex:none;display:grid;place-items:center;color:#66b5ff}
      .proof-strip__icon svg{width:23px;height:23px;stroke-width:1.5}
      .proof-strip__icon img{width:38px;height:38px;object-fit:contain}
      .proof-strip__copy strong{display:block;color:#fff;font:650 16px/1.15 var(--font-display);letter-spacing:-.025em;white-space:nowrap}
      .proof-strip__copy span{display:block;margin-top:5px;color:#90a6c2;font:600 8px/1.4 var(--font-mono);letter-spacing:.1em;text-transform:uppercase;white-space:nowrap}
      @keyframes proof-flow{to{transform:translate3d(-50%,0,0)}}
      @media(max-width:640px){.proof-strip__viewport{padding:14px 0}.proof-strip__item{flex-basis:225px;width:225px;padding-inline:16px}.proof-strip__track{animation-duration:42s}}
      @media(prefers-reduced-motion:reduce){.proof-strip__track{animation:none}.proof-strip__viewport{overflow-x:auto}.proof-strip__item{scroll-snap-align:start}}
    `}</style>
  </section>
);

export default ProofScrollerSection;
