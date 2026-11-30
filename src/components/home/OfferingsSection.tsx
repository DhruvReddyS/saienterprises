import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { productCategories } from '@/data/products';
import prepressImage from '@/assets/optimized/offering-prepress.webp';
import pressImage from '@/assets/optimized/offering-press.webp';
import postpressImage from '@/assets/optimized/offering-postpress.webp';
import corrugationImage from '@/assets/optimized/offering-corrugation.webp';

const stages = [
  { id: 'pre-press', number: '01', name: 'Pre-Press', kicker: 'Prepare the plate', description: 'Imaging, exposure and processing that make every run press-ready.', image: prepressImage },
  { id: 'press', number: '02', name: 'Press', kicker: 'Bring ideas to life', description: 'Dependable print systems for accurate output at production scale.', image: pressImage },
  { id: 'post-press', number: '03', name: 'Post-Press', kicker: 'Finish with precision', description: 'Cutting, binding and finishing that turn print into product.', image: postpressImage },
  { id: 'corrugation', number: '04', name: 'Corrugation', kicker: 'Build for volume', description: 'Machinery for consistent packaging and high-volume production.', image: corrugationImage },
];

const OfferingsSection = () => {
  const [active, setActive] = useState(0);

  return (
    <section id="offerings" className="workflow" aria-labelledby="workflow-title">
      <div className="workflow__heading">
        <div>
          <p>COMPLETE PRINT WORKFLOW</p>
          <h2 id="workflow-title">One production line.<br /><span>Four connected stages.</span></h2>
        </div>
        <p className="workflow__aside">Explore each stage of production, from the first plate to the finished pack.</p>
      </div>
      <div className="workflow__gallery" aria-label="Production stages">
        {stages.map((stage, index) => {
          const count = productCategories.find((category) => category.slug === stage.id)?.products.length ?? 0;
          return (
            <article key={stage.id} className={`workflow__panel${active === index ? ' is-active' : ''}`}>
              <button type="button" className="workflow__select" onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)} onClick={() => setActive(index)} aria-expanded={active === index} aria-label={`Show ${stage.name} stage`}>
                <span className="workflow__panel-head"><span>{stage.number} / 04</span><span>{String(count).padStart(2, '0')} MACHINES</span></span>
                <span className="workflow__image"><img src={stage.image} alt="" loading="lazy" decoding="async" /></span>
                <span className="workflow__panel-foot">
                  <span className="workflow__kicker">{stage.kicker}</span>
                  <strong>{stage.name}</strong>
                  <span className="workflow__description">{stage.description}</span>
                </span>
              </button>
              <Link className="workflow__link" to={`/machinery?category=${stage.id}`} tabIndex={active === index ? 0 : -1} aria-hidden={active !== index}>Explore machinery <ArrowUpRight size={16} /></Link>
            </article>
          );
        })}
      </div>
      <style>{`
        .workflow{padding:clamp(80px,8vw,124px) clamp(16px,5vw,72px);background:radial-gradient(circle at 87% 12%,rgba(137,188,243,.2),transparent 24%),linear-gradient(180deg,#f5f9fe,#eaf2fb);color:#12253c}
        .workflow__heading{max-width:1360px;margin:0 auto 42px;display:flex;align-items:end;justify-content:space-between;gap:32px}
        .workflow__heading>div>p{color:#2674c9;font:700 10px/1 var(--font-mono);letter-spacing:.22em}
        .workflow__heading h2{margin:17px 0 0;color:#12253c;font:650 clamp(38px,4.6vw,68px)/.98 var(--font-display);letter-spacing:-.05em}
        .workflow__heading h2 span{color:#2674c9;background:linear-gradient(105deg,#15549b 0%,#2379d2 58%,#4b9fee 100%);background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent}
        .workflow__aside{max-width:255px;margin:0 0 4px;color:#52667e;font-size:14px;line-height:1.6}
        .workflow__gallery{max-width:1360px;margin:auto;display:flex;gap:0;height:clamp(450px,43vw,580px);border-block:1px solid #cfdeee;background:rgba(255,255,255,.63);box-shadow:0 22px 60px rgba(49,101,153,.09)}
        .workflow__panel{position:relative;min-width:0;flex:1;overflow:hidden;border-right:1px solid #d5e1ee;background:linear-gradient(180deg,#f9fcff,#eef5fc);transition:flex .55s cubic-bezier(.16,1,.3,1),background .3s,box-shadow .3s}
        .workflow__panel:last-child{border-right:0}
        .workflow__panel::before{content:'';position:absolute;z-index:2;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,#2379dd,#69baff);transform:scaleX(0);transform-origin:left;transition:transform .45s cubic-bezier(.16,1,.3,1)}
        .workflow__panel.is-active::before{transform:scaleX(1)}
        .workflow__panel.is-active{flex:1.9;background:linear-gradient(180deg,#fff,#e9f3fd);box-shadow:inset 0 0 0 1px rgba(69,141,219,.12)}
        .workflow__panel:hover{background:linear-gradient(180deg,#fff,#eaf4ff)}
        .workflow__select:focus-visible{outline:2px solid #317ed1;outline-offset:-4px}
        .workflow__select{display:flex;width:100%;height:100%;flex-direction:column;align-items:stretch;padding:0;border:0;background:none;color:inherit;text-align:left;cursor:pointer}
        .workflow__panel-head{display:flex;justify-content:space-between;gap:8px;min-height:55px;padding:21px 19px 0;color:#2674c9;font:700 10px/1 var(--font-mono);letter-spacing:.12em}
        .workflow__panel-head>span:last-child{color:#7589a0;white-space:nowrap}
        .workflow__image{position:relative;flex:1;min-height:0;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 50% 58%,rgba(124,177,234,.2),rgba(221,237,251,.17) 51%,transparent 78%)}
        .workflow__image::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,transparent 72%,rgba(235,245,254,.6));pointer-events:none}
        .workflow__image img{width:95%;height:95%;object-fit:contain;filter:drop-shadow(0 20px 23px rgba(48,73,107,.2));transition:transform .7s cubic-bezier(.16,1,.3,1),filter .45s ease}
        .workflow__panel.is-active .workflow__image img,.workflow__panel:hover .workflow__image img{transform:scale(1.05);filter:drop-shadow(0 24px 25px rgba(44,91,145,.25))}
        .workflow__panel-foot{display:flex;flex-direction:column;min-height:150px;padding:17px 19px 44px}
        .workflow__kicker{color:#3981ca;font:700 10px/1 var(--font-mono);letter-spacing:.13em;text-transform:uppercase}
        .workflow__panel-foot strong{margin-top:10px;color:#14283f;font:650 clamp(23px,2.2vw,34px)/1 var(--font-display);letter-spacing:-.035em;white-space:nowrap}
        .workflow__description{max-width:350px;max-height:0;overflow:hidden;opacity:0;color:#52677e;font-size:12px;line-height:1.5;transition:max-height .4s,opacity .3s,margin .3s}
        .workflow__panel.is-active .workflow__description{max-height:70px;opacity:1;margin-top:10px}
        .workflow__link{position:absolute;right:19px;bottom:17px;display:flex;align-items:center;gap:7px;color:#206cbd;font:700 10px/1 var(--font-mono);letter-spacing:.07em;text-decoration:none;text-transform:uppercase;opacity:0;transform:translateY(5px);transition:opacity .3s,transform .3s,gap .2s}
        .workflow__panel.is-active .workflow__link{opacity:1;transform:none}.workflow__link:hover{color:#0e4d94;gap:11px}
        @media(max-width:1050px){.workflow__gallery{height:490px}.workflow__panel-head{padding-inline:12px}.workflow__panel-head>span:last-child{display:none}.workflow__panel-foot{padding-inline:12px}.workflow__panel-foot strong{font-size:22px}.workflow__link{right:12px}}
        @media(max-width:700px){.workflow__heading{display:block}.workflow__aside{max-width:450px;margin-top:17px}.workflow__gallery{height:auto;flex-direction:column}.workflow__panel{flex:none;height:94px;transition:height .5s cubic-bezier(.16,1,.3,1)}.workflow__panel.is-active{flex:none;height:395px}.workflow__select{position:relative}.workflow__panel-head{position:absolute;z-index:2;top:0;left:0;right:0;min-height:0;padding:14px}.workflow__panel-head>span:last-child{display:block}.workflow__image{position:absolute;inset:45px 0 130px;opacity:0;transition:opacity .3s}.workflow__panel.is-active .workflow__image{opacity:1}.workflow__panel-foot{position:absolute;left:0;right:0;bottom:0;min-height:0;padding:16px 15px 40px}.workflow__panel:not(.is-active) .workflow__panel-foot{bottom:0;padding:30px 15px 12px}.workflow__panel:not(.is-active) .workflow__kicker{display:none}.workflow__panel-foot strong{font-size:26px}.workflow__panel:not(.is-active) .workflow__panel-foot strong{margin:0}.workflow__description{font-size:12px}.workflow__link{right:15px;bottom:14px}}
        @media(prefers-reduced-motion:reduce){.workflow__panel,.workflow__image,.workflow__image img,.workflow__description,.workflow__link{transition:none}}
      `}</style>
    </section>
  );
};

export default OfferingsSection;
