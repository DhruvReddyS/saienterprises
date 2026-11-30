import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { ArrowUpRight, Check, Mail, MessageCircle, Phone, Plus } from 'lucide-react';
import { companyInfo } from '@/data/products';
import type { AdvisorStep, CompareRow, MachineCard } from '@/lib/chatbotEngine';

/* Rich message parts for Agent Sai. Text is rendered as React nodes only;
   nothing here uses innerHTML, so bot or user text can never inject markup. */

const renderInline = (line: string) =>
  line.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : <Fragment key={index}>{part}</Fragment>,
  );

export const RichText = ({ text }: { text: string }) => (
  <>
    {text.split('\n').map((line, index) => (
      line.trim() === ''
        ? <span className="sai-rt-gap" key={index} />
        : /^_.+_$/.test(line.trim())
          ? <span className="sai-rt-note" key={index} style={{ '--i': index } as CSSProperties}>{line.trim().slice(1, -1)}</span>
        : <span className="sai-rt-line" key={index} style={{ '--i': index } as CSSProperties}>{renderInline(line)}</span>
    ))}
  </>
);

type CardProps = {
  card: MachineCard;
  added: boolean;
  onOpen: (card: MachineCard) => void;
  onToggle: (card: MachineCard) => void;
};

const MachineCardView = ({ card, added, onOpen, onToggle }: CardProps) => (
  <article className="sai-card">
    <button type="button" className="sai-card-media" onClick={() => onOpen(card)} aria-label={`Open ${card.name}`}>
      {card.image ? <img src={card.image} alt="" loading="lazy" decoding="async" /> : <span className="sai-card-fallback">{card.categoryName}</span>}
      {card.tag && <span className={`sai-card-tag ${card.tag === 'Best match' || card.tag === 'Start here' ? 'is-primary' : ''}`}>{card.tag}</span>}
    </button>
    <div className="sai-card-body">
      <small>{card.categoryName}</small>
      <strong title={card.name}>{card.name}</strong>
      {card.sizes?.length ? <em>{card.sizes.slice(0, 2).join(' · ')}</em> : <em>{card.brand}</em>}
    </div>
    <div className="sai-card-actions">
      <button type="button" onClick={() => onOpen(card)}>View <ArrowUpRight size={12} /></button>
      <button type="button" className={added ? 'is-added' : ''} onClick={() => onToggle(card)} aria-pressed={added} aria-label={added ? `Remove ${card.name} from enquiry` : `Add ${card.name} to enquiry`}>
        {added ? <><Check size={12} /> Added</> : <><Plus size={12} /> Enquiry</>}
      </button>
    </div>
  </article>
);

export const MachineCards = ({ cards, has, onOpen, onToggle }: { cards: MachineCard[]; has: (id: string) => boolean; onOpen: CardProps['onOpen']; onToggle: CardProps['onToggle'] }) => (
  <div className={`sai-cards ${cards.length === 1 ? 'is-single' : ''}`} role="list">
    {cards.map((card) => (
      <div role="listitem" key={card.id}>
        <MachineCardView card={card} added={has(card.id)} onOpen={onOpen} onToggle={onToggle} />
      </div>
    ))}
  </div>
);

export const CompareCard = ({ left, right, rows, has, onOpen, onToggle }: {
  left: MachineCard; right: MachineCard; rows: CompareRow[];
  has: (id: string) => boolean; onOpen: CardProps['onOpen']; onToggle: CardProps['onToggle'];
}) => (
  <div className="sai-compare">
    <div className="sai-compare-head">
      {[left, right].map((card) => (
        <div key={card.id}>
          <button type="button" className="sai-compare-media" onClick={() => onOpen(card)} aria-label={`Open ${card.name}`}>
            {card.image ? <img src={card.image} alt="" loading="lazy" decoding="async" /> : null}
          </button>
          <strong>{card.name}</strong>
          <button type="button" className={`sai-compare-add ${has(card.id) ? 'is-added' : ''}`} onClick={() => onToggle(card)} aria-pressed={has(card.id)}>
            {has(card.id) ? <><Check size={11} /> Added</> : <><Plus size={11} /> Enquiry</>}
          </button>
        </div>
      ))}
    </div>
    <dl>
      {rows.map((row) => (
        <div className="sai-compare-row" key={row.label}>
          <dt>{row.label}</dt>
          <dd>{row.left}</dd>
          <dd>{row.right}</dd>
        </div>
      ))}
    </dl>
  </div>
);

export const AdvisorChoices = ({ step, onPick }: { step: AdvisorStep; onPick: (choice: string) => void }) => (
  <div className="sai-advisor" role="group" aria-label={step.question}>
    <div className="sai-advisor-progress" aria-label={`Question ${step.step} of ${step.total}`}>
      {Array.from({ length: step.total }, (_, index) => <i key={index} className={index < step.step ? 'is-done' : ''} />)}
      <span>{step.step}/{step.total}</span>
    </div>
    <strong>{step.question}</strong>
    <div className="sai-advisor-choices">
      {step.choices.map((choice) => <button type="button" key={choice} onClick={() => onPick(choice)}>{choice}</button>)}
      <button type="button" className="is-ghost" onClick={() => onPick('Not sure, skip')}>Not sure</button>
    </div>
  </div>
);

const digits = (value: string) => value.replace(/\D/g, '');

export const ContactActions = ({ context }: { context?: string }) => {
  const phone = companyInfo.phones[0];
  const email = companyInfo.emails[1] ?? companyInfo.emails[0];
  const text = encodeURIComponent(`Hi Sai Enterprises, I found you on your website.${context ? ` I'm interested in ${context}.` : ''}`);
  const links: Array<{ href: string; label: string; icon: ReactNode; external?: boolean }> = [
    { href: `tel:+${digits(phone)}`, label: 'Call', icon: <Phone size={14} /> },
    { href: `https://wa.me/${digits(phone)}?text=${text}`, label: 'WhatsApp', icon: <MessageCircle size={14} />, external: true },
    { href: `mailto:${email}?subject=${encodeURIComponent('Machinery enquiry')}`, label: 'Email', icon: <Mail size={14} /> },
  ];
  return (
    <div className="sai-contact-actions">
      {links.map((link) => (
        <a key={link.label} href={link.href} {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {link.icon}<span>{link.label}</span>
        </a>
      ))}
    </div>
  );
};

/* A recommended line, drawn the way it stands on a floor: stations in
   order, joined by the conveyor, each one tappable. Station markers use
   the logo's process inks so the line reads as Sai's own. */
const STATION_INKS = ['#00AEEF', '#EC008C', '#FFE600', '#14171D'];

export const LineFlow = ({ stations, has, onOpen, onToggle }: { stations: MachineCard[]; has: (id: string) => boolean; onOpen: CardProps['onOpen']; onToggle: CardProps['onToggle'] }) => (
  <ol className="sai-line" aria-label="Recommended production line">
    {stations.map((card, index) => {
      const added = has(card.id);
      return (
        <li key={card.id} className="sai-line-station" style={{ '--station-ink': STATION_INKS[index % STATION_INKS.length] } as CSSProperties}>
          <span className="sai-line-node" aria-hidden="true">{index + 1}</span>
          <button type="button" className="sai-line-body" onClick={() => onOpen(card)}>
            <span className="sai-line-img">{card.image ? <img src={card.image} alt="" loading="lazy" decoding="async" /> : null}</span>
            <span className="sai-line-tx">
              <small>{index === 0 ? 'Start here' : `Then`}</small>
              <strong>{card.name}</strong>
              {card.sizes?.length ? <em>{card.sizes.slice(0, 2).join(' · ')}</em> : null}
            </span>
          </button>
          <button type="button" className={`sai-line-add${added ? ' is-added' : ''}`} onClick={() => onToggle(card)} aria-pressed={added} aria-label={added ? `Remove ${card.name} from job ticket` : `Add ${card.name} to job ticket`}>
            {added ? <Check size={15} /> : <Plus size={15} />}
          </button>
        </li>
      );
    })}
  </ol>
);

/* What the visitor has told the wizard so far, kept on the card itself. */
export const AnswerTrail = ({ answers }: { answers: string[] }) => (
  <div className="sai-answers" aria-label="Your answers">
    {answers.map((answer) => <span key={answer}><Check size={11} /> {answer}</span>)}
  </div>
);
