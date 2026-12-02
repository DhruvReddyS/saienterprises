import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import Header from '@/components/Header';
import { CinematicFooter } from '@/components/ui/motion-footer';
import PageTransition from '@/components/PageTransition';
import { setPageMeta } from '@/lib/seo';
import { openAgentSai } from '@/lib/agentSaiEvents';

/* A page that isn't there, said the way the rest of the site talks: plainly,
   with the three places people were most likely heading. */
const NotFound = () => {
  useEffect(() => {
    setPageMeta({ title: 'Page not found | Sai Enterprises', description: 'This page has moved or never existed. Browse machinery or talk to the Sai team.', index: false });
    document.getElementById('page-jsonld')?.remove();
  }, []);

  return (
    <PageTransition>
      <Header />
      <main className="nf">
        <div className="nf__in">
          <span className="nf__eyebrow">Error 404</span>
          <h1>This page isn’t<br /><em>on the floor.</em></h1>
          <p>The link may be old, or the page has moved. Here’s where most people are heading:</p>
          <div className="nf__actions">
            <Link to="/machinery" className="nf__btn nf__btn--primary">Browse machinery <ArrowUpRight size={14} /></Link>
            <Link to="/contact" className="nf__btn">Contact Sai</Link>
            <button type="button" className="nf__btn" onClick={() => openAgentSai({ wizard: true })}>Ask Agent Sai</button>
          </div>
          <Link to="/" className="nf__home">← Back to the home page</Link>
        </div>
        <span className="nf__ghost" aria-hidden="true">404</span>
      </main>
      <CinematicFooter />
      <style>{`
        .nf { position: relative; min-height: 78vh; display: grid; place-items: center; overflow: hidden; padding: 150px 24px 110px; background: radial-gradient(80% 60% at 50% 0%, rgba(46,144,255,.12), transparent 60%), #05080e; color: #fff; }
        .nf__in { position: relative; z-index: 1; width: min(640px, 100%); }
        .nf__eyebrow { display: inline-flex; align-items: center; gap: 10px; color: #66b5ff; font: 700 11px/1 var(--font-mono); letter-spacing: .2em; text-transform: uppercase; }
        .nf__eyebrow::before { content: ''; width: 28px; height: 1px; background: #66b5ff; }
        .nf h1 { margin: 18px 0 16px; font: 600 clamp(40px, 6vw, 76px)/1.02 var(--font-display); letter-spacing: -.045em; }
        .nf h1 em { font-style: normal; color: #66b5ff; }
        .nf p { max-width: 460px; margin: 0; color: rgba(222,234,248,.72); font-size: 16px; line-height: 1.6; }
        .nf__actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 30px; }
        .nf__btn { display: inline-flex; align-items: center; gap: 8px; height: 50px; padding: 0 24px; border: 1px solid rgba(255,255,255,.2); border-radius: 999px; background: transparent; color: #fff; font: 700 11px/1 var(--font-text); letter-spacing: .12em; text-transform: uppercase; text-decoration: none; cursor: pointer; transition: border-color .2s, background .2s, transform .2s; }
        .nf__btn:hover { border-color: rgba(255,255,255,.6); transform: translateY(-1px); }
        .nf__btn--primary { border-color: hsl(var(--brand)); background: hsl(var(--brand)); }
        .nf__btn--primary:hover { background: hsl(var(--brand-deep)); border-color: hsl(var(--brand-deep)); }
        .nf__home { display: inline-block; margin-top: 26px; color: rgba(214,229,246,.6); font-size: 13px; text-decoration: none; }
        .nf__home:hover { color: #fff; }
        .nf__ghost { position: absolute; right: -2vw; bottom: -6vw; font: 700 clamp(180px, 32vw, 460px)/1 var(--font-display); letter-spacing: -.06em; color: transparent; -webkit-text-stroke: 1px rgba(102,181,255,.14); pointer-events: none; user-select: none; }
        @media (max-width: 640px) { .nf { padding: 120px 20px 90px; } .nf__btn { height: 46px; padding: 0 18px; } }
      `}</style>
    </PageTransition>
  );
};

export default NotFound;
