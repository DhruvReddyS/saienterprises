import { Link } from 'react-router-dom';
import Header from '@/components/Header';
import { CinematicFooter } from '@/components/ui/motion-footer';
import PageTransition from '@/components/PageTransition';
import BookViewer from '@/components/brochure/BookViewer';
import brochurePdf from '@/assets/Sai Enterprises-2026.pdf';
import { useEffect, useState } from 'react';
import { setPageMeta } from '@/lib/seo';

const BrochurePage = () => {
  const [revealed, setRevealed] = useState(false);
  useEffect(() => { setTimeout(() => setRevealed(true), 80); }, []);
  useEffect(() => {
    setPageMeta(
      'Graphic Machinery Brochure | Sai Enterprises',
      'View or download the Sai Enterprises machinery brochure covering printing, paper cutting, binding, finishing, corrugation and packaging equipment.',
    );
  }, []);

  return (
    <PageTransition>
      <Header />

      {/* Hero header */}
      <div style={{
        background: '#05080E', padding: '140px 64px 72px',
        position: 'relative', overflow: 'hidden',
      }} className="max-md:!px-7 max-md:!pt-28 max-md:!pb-12 max-[767px]:!pt-24 max-[767px]:!px-5 max-[767px]:!pb-10">
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: 'radial-gradient(circle at 70% 40%, rgba(46,144,255,0.08) 0%, transparent 60%)',
          pointerEvents: 'none',
        }} />

        <div style={{
          maxWidth: 1300, margin: '0 auto',
          opacity: revealed ? 1 : 0, transform: revealed ? 'none' : 'translateY(20px)',
          transition: 'all 0.9s cubic-bezier(0.16,1,0.3,1)',
          overflowX: 'hidden',
        }}>
          <div style={{
            fontFamily: "'Manrope', sans-serif", fontSize: 10, letterSpacing: '0.3em',
            textTransform: 'uppercase', color: '#2E90FF', marginBottom: 16,
          }}>
            E-Brochure 2026
          </div>
          <h1 style={{
            fontFamily: "'Manrope', sans-serif",
            fontSize: 'clamp(44px,6vw,80px)', fontWeight: 700,
            lineHeight: 0.9, letterSpacing: '-0.02em',
            color: '#fff', marginBottom: 24,
          }}>
            The full production<br />
            <span style={{ fontWeight: 500, color: '#77bfff' }}>
              picture, in one place.
            </span>
          </h1>
          <p style={{
            fontFamily: "'Manrope', sans-serif", fontSize: 14,
            color: 'rgba(255,255,255,0.45)', lineHeight: 1.8, maxWidth: 560, marginBottom: 32,
          }}>
            Explore the machinery behind a complete print floor. Turn pages, jump by thumbnail, or download the full catalogue for your team.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <a
              href={brochurePdf}
              download="Sai-Enterprises-Catalogue-2026.pdf"
              style={{
                fontFamily: "'Manrope', sans-serif", fontSize: 11, letterSpacing: '0.18em',
                textTransform: 'uppercase', fontWeight: 600,
                padding: '12px 28px', background: '#2E90FF',
                border: 'none', color: '#fff', cursor: 'pointer',
                textDecoration: 'none', display: 'inline-block',
                transition: 'opacity 0.2s',
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = '0.85'; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = '1'; }}
            >
              Download PDF
            </a>
            <Link
              to="/contact"
              style={{
                fontFamily: "'Manrope', sans-serif", fontSize: 11, letterSpacing: '0.18em',
                textTransform: 'uppercase', fontWeight: 600,
                padding: '12px 28px', background: 'transparent',
                border: '1px solid rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.7)',
                textDecoration: 'none', display: 'inline-block',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => { const el = e.currentTarget as HTMLElement; el.style.borderColor = '#2E90FF'; el.style.color = '#2E90FF'; }}
              onMouseLeave={(e) => { const el = e.currentTarget as HTMLElement; el.style.borderColor = 'rgba(255,255,255,0.18)'; el.style.color = 'rgba(255,255,255,0.7)'; }}
            >
              Contact Us
            </Link>
          </div>
          <div style={{display:'flex',gap:0,flexWrap:'wrap',marginTop:44,borderTop:'1px solid rgba(255,255,255,.12)'}}>
            {[['36','Catalogue pages'],['04','Production stages'],['24','Years of experience']].map(([value,label])=><div key={label} style={{minWidth:165,padding:'18px 28px 0 0',marginRight:28,borderRight:'1px solid rgba(255,255,255,.1)'}}><strong style={{display:'block',fontSize:28,lineHeight:1,color:'#fff'}}>{value}</strong><span style={{display:'block',marginTop:6,fontSize:10,letterSpacing:'.15em',textTransform:'uppercase',color:'#79a9d2'}}>{label}</span></div>)}
          </div>
        </div>
      </div>

      {/* Book viewer */}
      <BookViewer />

      <CinematicFooter />
    </PageTransition>
  );
};

export default BrochurePage;
