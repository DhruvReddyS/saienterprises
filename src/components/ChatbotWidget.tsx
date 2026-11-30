import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, ClipboardList, Compass, Headphones, Layers3, MessageCircle, Mic, RotateCcw, Send, X } from 'lucide-react';
import { companyInfo } from '@/data/products';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  getMachineCardById,
  quickMatches,
  type AdvisorStep,
  type ChatbotReply,
  type ChatbotSessionState,
  type ChatbotSuggestion,
  type CompareRow,
  type MachineCard,
} from '@/lib/chatbotEngine';
import { getChatbotRAGReply } from '@/lib/chatbotRAG';
import { buildEnquiryUrl, useEnquiryList } from '@/lib/agentSaiEnquiry';
import SaiAvatar, { type SaiAvatarAnimation } from '@/components/SaiAvatar';
import { AdvisorChoices, AnswerTrail, CompareCard, ContactActions, LineFlow, MachineCards, RichText } from '@/components/AgentSaiBlocks';
import { AGENT_SAI_EVENT, AGENT_SAI_OPEN, type AgentMachine, type AgentSaiInteraction, type AgentSaiOpenRequest } from '@/lib/agentSaiEvents';
import './ChatbotWidget.css';

type SpeechRecognitionResultLike = { 0: { transcript: string }; isFinal: boolean };
type SpeechRecognitionLike = {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onstart: (() => void) | null; onend: (() => void) | null; onerror: (() => void) | null;
  onresult: ((event: { results: ArrayLike<SpeechRecognitionResultLike> }) => void) | null;
  start: () => void; stop: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
const speechWindow = window as Window & { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor };
const SpeechRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;

type Msg = {
  id: string;
  role: 'bot' | 'user';
  text: string;
  suggestions?: ChatbotSuggestion[];
  cards?: MachineCard[];
  compare?: { left: MachineCard; right: MachineCard; rows: CompareRow[] };
  advisorStep?: AdvisorStep;
  line?: MachineCard[];
  /** Choices already made in the wizard, shown on its card. */
  answers?: string[];
  contactActions?: boolean;
};
type Guide = { label: string; tip: string; action: string; route?: string; selector?: string };
type Insight = {
  kind: 'machine' | 'category' | 'search';
  title: string;
  body: string;
  action: string;
  machine?: AgentMachine;
  categorySlug?: string;
  category?: string;
};

const getGuide = (path: string, heading: string): Guide => {
  const title = heading.toLowerCase();
  if (path === '/' && title.includes('production line')) return { label: 'The print workflow', tip: 'Four stages, from plate to finished pack.', action: 'View this section', selector: '#workflow-title' };
  if (path === '/' && title.includes('machinery partner')) return { label: 'The Sai service cycle', tip: 'See how we select, install and support.', action: 'View this section', selector: '.services-cycle-section h2' };
  if (path === '/' && title.includes('sole hpm')) return { label: 'HPM in India', tip: 'Cutters, handling and support from Sai.', action: 'Explore HPM', route: '/hpm' };
  if (path === '/machinery') return { label: 'Machinery', tip: 'Browse by production stage and compare.', action: 'Browse machines', selector: 'h1' };
  if (path === '/about') return { label: 'Our story', tip: 'Meet the team behind the machines.', action: 'Explore the story', selector: 'h1' };
  if (path === '/hpm') return { label: 'HPM machinery', tip: 'Explore the range and our support.', action: 'See HPM machines', route: '/machinery?category=post-press' };
  if (path === '/brochure') return { label: 'The brochure', tip: 'See the range, then ask for a shortlist.', action: 'Browse machines', route: '/machinery' };
  if (path === '/contact') return { label: 'Talk to Sai', tip: 'Tell our team about your production needs.', action: 'Go to the form', selector: 'form' };
  return { label: 'Explore Sai', tip: 'Find the right machine and the people behind it.', action: 'View the workflow', ...(path === '/' ? { selector: '#workflow-title' } : { route: '/' }) };
};

/* Starter questions follow the page, so the first tap is relevant. */
const getStarters = (path: string): string[] => {
  if (path === '/hpm') return ['Which paper cutter is right for me?', 'What goes with an HPM cutter?', 'Do you install and service machines?'];
  if (path === '/brochure') return ['Show corrugation machines', 'Book finishing line', 'Compare CTP vs CTCP'];
  if (path === '/contact') return ['Where can I meet your team?', 'How long does delivery take?', 'Do you install and service machines?'];
  if (path === '/about') return ['Where can I meet your team?', 'Do you install and service machines?', 'Which paper cutter is right for me?'];
  if (path.startsWith('/machinery')) return ['Compare CTP vs CTCP', 'Recommend a laminator', 'Machines for corrugated boxes'];
  return ['Which paper cutter is right for me?', 'Compare CTP vs CTCP', 'Do you install and service machines?', 'Where can I meet your team?'];
};

/* The conversation survives page changes and reloads within the tab. */
const CHAT_KEY = 'agent-sai-chat-v2';
const MAX_STORED = 40;
const loadChat = (): { msgs: Msg[]; state: ChatbotSessionState } => {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(CHAT_KEY) ?? 'null');
    if (parsed && Array.isArray(parsed.msgs)) return { msgs: parsed.msgs.slice(-MAX_STORED), state: parsed.state ?? {} };
  } catch { /* corrupt or blocked storage: start fresh */ }
  return { msgs: [], state: {} };
};

const describeSetup = (state: ChatbotSessionState) => {
  const advisor = state.advisor;
  if (!advisor?.application) return undefined;
  return [advisor.application, advisor.volume && `${advisor.volume} volume`, advisor.automation].filter(Boolean).join(', ');
};

const toMsg = (reply: ChatbotReply, id: string, answers?: string[]): Msg => ({
  id, role: 'bot', text: reply.text, suggestions: reply.suggestions, cards: reply.cards, line: reply.line,
  compare: reply.compare, advisorStep: reply.advisorStep, contactActions: reply.contactActions, answers,
});

const ChatbotWidget = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const seenHints = useRef(new Set<string>());
  const moodTimer = useRef<number>();
  const interactionTimer = useRef<number>();
  const insightTimer = useRef<number>();
  const dismissUntil = useRef(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const initial = useRef(loadChat()).current;

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'guide' | 'chat'>('guide');
  const [input, setInput] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>(initial.msgs);
  const [state, setState] = useState<ChatbotSessionState>(initial.state);
  const [responding, setResponding] = useState(false);
  const [listening, setListening] = useState(false);
  const [activeHeading, setActiveHeading] = useState('');
  const [hintVisible, setHintVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [mood, setMood] = useState<SaiAvatarAnimation | null>(null);
  const [insight, setInsight] = useState<Insight | null>(null);
  const [trayOpen, setTrayOpen] = useState(false);
  const [dockSide, setDockSide] = useState<'left' | 'right'>(location.pathname === '/brochure' ? 'left' : 'right');
  const enquiry = useEnquiryList();
  const typeahead = input.trim().length >= 2 && !responding ? quickMatches(input) : [];
  const starters = getStarters(location.pathname);
  const dayGreeting = (() => { const hour = new Date().getHours(); return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'; })();
  const lastSeen = state.lastMachineId ? getMachineCardById(state.lastMachineId) : undefined;

  const isBrochurePage = location.pathname === '/brochure';
  const guide = getGuide(location.pathname, activeHeading);
  const hintKey = `${location.pathname}:${guide.label}`;
  const animation: SaiAvatarAnimation = listening ? 'listening' : responding ? 'thinking' : mood ?? (hovering ? 'excited' : open ? 'curious' : hintVisible ? 'playful' : 'idle');

  const cue = useCallback((next: SaiAvatarAnimation, duration = 1700) => {
    window.clearTimeout(moodTimer.current);
    setMood(next);
    moodTimer.current = window.setTimeout(() => setMood(null), duration);
  }, []);

  useEffect(() => () => {
    window.clearTimeout(moodTimer.current);
    window.clearTimeout(interactionTimer.current);
    window.clearTimeout(insightTimer.current);
  }, []);
  useEffect(() => { setDockSide(location.pathname === '/brochure' ? 'left' : 'right'); }, [location.pathname]);

  useEffect(() => {
    try { sessionStorage.setItem(CHAT_KEY, JSON.stringify({ msgs: msgs.slice(-MAX_STORED), state })); } catch { /* ignore */ }
  }, [msgs, state]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const headings = [...document.querySelectorAll<HTMLElement>('h1, h2')];
        const current = headings.filter((node) => {
          const rect = node.getBoundingClientRect();
          return rect.top < window.innerHeight * .63 && rect.bottom > 70;
        }).at(-1);
        const text = current?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
        setActiveHeading(previous => previous === text ? previous : text);
      });
    };
    update();
    const timer = window.setTimeout(update, 450);
    window.addEventListener('scroll', update, { passive: true });
    return () => { window.clearTimeout(timer); window.removeEventListener('scroll', update); cancelAnimationFrame(frame); };
  }, [location.pathname]);

  useEffect(() => {
    if (open || insight || seenHints.current.has(hintKey) || seenHints.current.size >= 2) return;
    const timer = window.setTimeout(() => {
      seenHints.current.add(hintKey);
      setHintVisible(true);
      cue('curious', 1300);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [hintKey, open, cue, insight]);

  useEffect(() => {
    if (!hintVisible) return;
    const timer = window.setTimeout(() => setHintVisible(false), 5200);
    return () => window.clearTimeout(timer);
  }, [hintVisible, hintKey]);

  useEffect(() => {
    window.clearTimeout(insightTimer.current);
    if (!insight || open) return;
    insightTimer.current = window.setTimeout(() => setInsight(null), 16000);
    return () => window.clearTimeout(insightTimer.current);
  }, [insight, open]);

  useEffect(() => {
    if (view === 'chat' && open) requestAnimationFrame(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; });
  }, [view, open, msgs, responding]);

  /* Escape closes the panel, as people expect from any popover. */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const spotlight = useCallback((selector: string) => {
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target.classList.add('agent-sai-spotlight');
    window.setTimeout(() => target.classList.remove('agent-sai-spotlight'), 2400);
  }, []);

  const goTo = useCallback((route: string) => {
    setOpen(false); setHintVisible(false); cue('searching'); navigate(route);
  }, [cue, navigate]);
  const connect = () => {
    setOpen(false); setHintVisible(false); cue('celebrate');
    if (location.pathname === '/contact') spotlight('form');
    else navigate('/contact');
  };
  const showWorkflow = () => {
    setOpen(false); setHintVisible(false); cue('searching');
    if (location.pathname === '/') spotlight('#workflow-title');
    else {
      navigate('/');
      window.setTimeout(() => spotlight('#workflow-title'), 350);
    }
  };

  const freshIds = useRef(new Set<string>());
  const pushBot = useCallback((reply: ChatbotReply, id = `b-${Date.now()}`) => {
    freshIds.current.add(id);
    setMsgs(previous => [...previous, toMsg(reply, id)]);
  }, []);

  const openCard = useCallback((card: MachineCard) => {
    goTo(`/machinery?category=${encodeURIComponent(card.categorySlug)}&preview=${encodeURIComponent(card.id)}`);
  }, [goTo]);

  const toggleEnquiry = useCallback((card: MachineCard) => {
    const adding = !enquiry.has(card.id);
    enquiry.toggle(card);
    if (adding) { cue('celebrate', 1400); setTrayOpen(false); }
  }, [enquiry, cue]);

  const sendEnquiry = useCallback(() => {
    if (!enquiry.items.length) return;
    cue('celebrate');
    goTo(buildEnquiryUrl(enquiry.items, describeSetup(state)));
  }, [enquiry.items, state, goTo, cue]);

  const openMachineChat = useCallback((machine: AgentMachine) => {
    setInsight(null); setHintVisible(false); setView('chat'); setOpen(true);
    setState(previous => ({ ...previous, lastMachineId: machine.id, lastCategorySlug: machine.categorySlug, lastIntent: 'machine', advisorActive: false }));
    const card = getMachineCardById(machine.id);
    pushBot({
      text: `Let’s check whether **${machine.name}** fits your floor. What do you produce, what size do you run, and roughly how much per day?`,
      cards: card ? [card] : undefined,
      suggestions: [{ label: 'What else do I need with it?' }, { label: 'Show similar machines' }, { label: 'Find my machine' }],
    }, `machine-${Date.now()}`);
    cue('curious', 2200);
  }, [cue, pushBot]);

  useEffect(() => {
    if (location.pathname !== '/machinery') { setInsight(null); return; }
    const onInteraction = (event: Event) => {
      const detail = (event as CustomEvent<AgentSaiInteraction>).detail;
      window.clearTimeout(interactionTimer.current);
      if (detail.type === 'machine-leave') return;
      if (detail.type === 'machine-ask') { openMachineChat(detail.machine); return; }
      if (detail.type === 'machine-preview') { setInsight(null); return; }
      if (open || Date.now() < dismissUntil.current) return;
      setHintVisible(false);
      const show = (next: Insight) => { setInsight(next); cue('curious', 1700); };
      if (detail.type === 'machine-hover' || detail.type === 'preview-closed') {
        const machine = detail.machine;
        interactionTimer.current = window.setTimeout(() => show({
          kind: 'machine', machine,
          title: detail.type === 'preview-closed' ? 'Want to compare this machine?' : `Considering ${machine.name}?`,
          body: 'Tell me your production needs. I can help you assess the fit before you enquire.',
          action: 'Help me assess it',
        }), detail.type === 'machine-hover' ? 800 : 350);
      } else if (detail.type === 'category') {
        interactionTimer.current = window.setTimeout(() => show({
          kind: 'category', category: detail.category, categorySlug: detail.categorySlug,
          title: `Exploring ${detail.category}?`,
          body: `${detail.count} machines in this range. Answer 3 quick questions and I'll shortlist the right ones.`,
          action: 'Shortlist for me',
        }), 450);
      } else if (detail.type === 'search-empty') {
        interactionTimer.current = window.setTimeout(() => show({
          kind: 'search', title: `No exact match for “${detail.query}”.`,
          body: 'Describe the job instead. I can point you toward the closest machinery.',
          action: 'Help me find it',
        }), 350);
      }
    };
    window.addEventListener(AGENT_SAI_EVENT, onInteraction);
    return () => { window.removeEventListener(AGENT_SAI_EVENT, onInteraction); window.clearTimeout(interactionTimer.current); };
  }, [location.pathname, open, cue, openMachineChat]);

  const send = useCallback(async (raw: string) => {
    const text = raw.trim().slice(0, 500);
    if (!text || responding) return;
    setView('chat'); setInput(''); setTrayOpen(false);
    setMsgs(previous => [...previous, { id: `u-${Date.now()}`, role: 'user', text }]);
    setResponding(true);
    try {
      /* A short beat reads as Sai thinking rather than a canned instant reply. */
      const [reply] = await Promise.all([getChatbotRAGReply(text, state), new Promise(resolve => window.setTimeout(resolve, 380))]);
      pushBot(reply);
      setState(reply.state ?? state);
      cue(reply.cards?.length || reply.compare ? 'excited' : 'happy', 1800);
    } catch {
      pushBot({ text: 'I lost that thread. Try again, or reach the Sai team directly.', contactActions: true }, `e-${Date.now()}`);
      cue('confused', 1800);
    } finally { setResponding(false); }
  }, [responding, state, cue, pushBot]);

  /* Answering the wizard updates its one card in place, rather than piling
     up "Got it." replies; the choices made so far ride along on the card. */
  const pickAdvisor = useCallback(async (choice: string) => {
    if (responding) return;
    const wizard = [...msgs].reverse().find(message => message.advisorStep);
    const answers = [...(wizard?.answers ?? []), choice.replace(/,? skip$/i, '')];
    setResponding(true); setTrayOpen(false);
    try {
      const [reply] = await Promise.all([getChatbotRAGReply(choice, state), new Promise(resolve => window.setTimeout(resolve, 320))]);
      const id = `b-${Date.now()}`;
      freshIds.current.add(id);
      setMsgs(previous => [...previous.filter(message => message.id !== wizard?.id), toMsg(reply, id, answers)]);
      setState(reply.state ?? state);
      cue(reply.line ? 'celebrate' : 'happy', 1800);
    } catch {
      pushBot({ text: 'I lost that thread. Try again, or reach the Sai team directly.', contactActions: true }, `e-${Date.now()}`);
    } finally { setResponding(false); }
  }, [responding, msgs, state, cue, pushBot]);

  const startAdvisor = useCallback(() => {
    setInsight(null); setHintVisible(false); setOpen(true);
    send('Find my machine');
  }, [send]);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<AgentSaiOpenRequest>).detail ?? {};
      setInsight(null); setHintVisible(false); setOpen(true); cue('excited');
      if (detail.wizard) startAdvisor();
      else if (detail.prompt) send(detail.prompt);
      else setView(msgs.length ? 'chat' : 'guide');
    };
    window.addEventListener(AGENT_SAI_OPEN, onOpen);
    return () => window.removeEventListener(AGENT_SAI_OPEN, onOpen);
  }, [startAdvisor, send, cue, msgs.length]);

  const pickTypeahead = (card: MachineCard) => { setInput(''); send(card.name); };
  const typeaheadList = typeahead.length > 0 && (
    <div className="sai-typeahead" role="listbox" aria-label="Matching machines">
      {typeahead.map(card => (
        <button type="button" role="option" aria-selected="false" key={card.id} onClick={() => pickTypeahead(card)}>
          {card.image ? <img src={card.image} alt="" loading="lazy" /> : <span className="sai-typeahead-dot" />}
          <span><strong>{card.name}</strong><small>{card.categoryName}</small></span>
          <ArrowUpRight size={13} />
        </button>
      ))}
    </div>
  );

  const actOnInsight = () => {
    if (!insight) return;
    if (insight.kind === 'machine' && insight.machine) { openMachineChat(insight.machine); return; }
    if (insight.kind === 'category') { startAdvisor(); return; }
    setInsight(null); setHintVisible(false); setView('chat'); setOpen(true); cue('curious');
    pushBot({ text: 'Tell me what material you handle and what the machine needs to do. A product name is optional; the job is enough to start.', suggestions: [{ label: 'Find my machine' }, { label: 'Browse all machinery', route: 'machinery' }] }, `search-${Date.now()}`);
  };

  const handleSuggestion = useCallback((suggestion: ChatbotSuggestion) => {
    if (suggestion.addToEnquiry?.length) {
      const fresh = suggestion.addToEnquiry.filter(card => !enquiry.has(card.id));
      fresh.forEach(card => enquiry.toggle(card));
      cue('celebrate', 1600);
      setMsgs(previous => [...previous, { id: `u-${Date.now()}`, role: 'user', text: suggestion.label }]);
      pushBot({
        text: fresh.length
          ? `Done. ${fresh.length === 1 ? 'It’s' : `All ${fresh.length} are`} on your job ticket below. Send it whenever you’re ready, or keep adding.`
          : 'They’re already on your job ticket. Send it whenever you’re ready.',
        suggestions: [{ label: 'Talk to the Sai team' }],
      });
      setTrayOpen(true);
      return;
    }
    if (suggestion.contactMachine && suggestion.route === 'contact') {
      goTo(`/contact?${new URLSearchParams({ category: suggestion.contactCategory ?? '', machine: suggestion.contactMachine, message: suggestion.contactMessage ?? '' })}`); return;
    }
    if (suggestion.productId && suggestion.categorySlug) { goTo(`/machinery?category=${suggestion.categorySlug}&preview=${suggestion.productId}`); return; }
    if (suggestion.categorySlug && !suggestion.label.toLowerCase().startsWith('show')) { goTo(`/machinery?category=${suggestion.categorySlug}`); return; }
    const routes: Record<string, string> = { contact: '/contact', machinery: '/machinery', partners: '/hpm', hpm: '/hpm', about: '/about', brochure: '/brochure' };
    if (suggestion.route && routes[suggestion.route]) { goTo(routes[suggestion.route]); return; }
    send(suggestion.label);
  }, [goTo, send, enquiry, cue, pushBot]);

  const toggleVoice = useCallback(() => {
    if (!SpeechRecognition) return;
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN'; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = event => {
      const transcript = Array.from(event.results).map(result => result[0].transcript).join('');
      setInput(transcript);
      if (event.results[event.results.length - 1].isFinal) { rec.stop(); send(transcript); }
    };
    recognitionRef.current = rec; rec.start();
  }, [listening, send]);

  const resetChat = () => { setMsgs([]); setState({}); setView('guide'); setTrayOpen(false); };
  const lastBotId = [...msgs].reverse().find(message => message.role === 'bot')?.id;
  const enquiryCount = enquiry.items.length;

  /* A stable ticket number for this set of machines, like a job docket. */
  const ticketNo = String(enquiry.items.reduce((sum, item) => (sum * 31 + [...item.id].reduce((a, c) => a + c.charCodeAt(0), 0)) % 9000, 7) + 1000);
  const whatsappEnquiry = `https://wa.me/${companyInfo.phones[0].replace(/\D/g, '')}?text=${encodeURIComponent(
    `Hi Sai Enterprises, I'd like a quote for:\n${enquiry.items.map((item, index) => `${index + 1}. ${item.name}`).join('\n')}${describeSetup(state) ? `\nMy setup: ${describeSetup(state)}` : ''}\n(Job ticket ${ticketNo} from your website)`,
  )}`;

  const enquiryTray = enquiryCount > 0 && (
    <div className={`sai-tray ${trayOpen ? 'is-open' : ''}`}>
      <button type="button" className="sai-tray-toggle" onClick={() => setTrayOpen(value => !value)} aria-expanded={trayOpen}>
        <span className="sai-tray-no">Job ticket {ticketNo}</span>
        <span className="sai-tray-count"><strong>{enquiryCount}</strong> machine{enquiryCount > 1 ? 's' : ''}</span>
        <small>{trayOpen ? 'Hide' : 'Review'}</small>
      </button>
      {trayOpen && (
        <ol className="sai-tray-list">
          {enquiry.items.map(item => (
            <li key={item.id}>
              <button type="button" className="sai-tray-name" onClick={() => openCard(item)}>{item.name}</button>
              <button type="button" className="sai-tray-remove" onClick={() => enquiry.remove(item.id)} aria-label={`Remove ${item.name}`}><X size={12} /></button>
            </li>
          ))}
        </ol>
      )}
      <div className="sai-tray-actions">
        <button type="button" className="sai-tray-send" onClick={sendEnquiry}>Send to Sai <ArrowRight size={14} /></button>
        <a className="sai-tray-wa" href={whatsappEnquiry} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> WhatsApp</a>
      </div>
    </div>
  );

  return (
    <motion.div
      id="chatbot-anchor"
      className={`sai-agent-anchor ${isBrochurePage ? 'sai-agent-anchor--left' : ''}`}
      drag dragMomentum={false} dragElastic={0}
      dragConstraints={isBrochurePage
        ? { left: 0, right: Math.max(0, window.innerWidth - 86), top: -Math.min(190, Math.max(0, window.innerHeight - 500)), bottom: 0 }
        : { left: -Math.max(0, window.innerWidth - 86), right: 0, top: -Math.min(190, Math.max(0, window.innerHeight - 500)), bottom: 0 }}
      onDragStart={() => { isDraggingRef.current = true; setOpen(false); setHintVisible(false); }}
      onDragEnd={(_, info) => { setDockSide(info.point.x < window.innerWidth / 2 ? 'left' : 'right'); window.setTimeout(() => { isDraggingRef.current = false; }, 60); }}
    >
      <AnimatePresence>
        {!open && insight ? (
          <motion.div
            className={`sai-agent-insight sai-agent-insight--${dockSide}`}
            initial={{ opacity: 0, y: 10, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: .98 }}
            transition={{ duration: .24, ease: [.22, 1, .36, 1] }}
            onMouseEnter={() => { window.clearTimeout(insightTimer.current); setHovering(true); }}
            onMouseLeave={() => { setHovering(false); insightTimer.current = window.setTimeout(() => setInsight(null), 3200); }}
          >
            <button type="button" className="sai-agent-insight-close" onClick={() => { setInsight(null); dismissUntil.current = Date.now() + 20000; }} aria-label="Dismiss Agent Sai suggestion"><X size={13} /></button>
            <span className="sai-agent-insight-label">Agent Sai</span>
            <strong>{insight.title}</strong>
            <p>{insight.body}</p>
            <div className="sai-agent-insight-actions">
              <button type="button" onClick={actOnInsight}>{insight.action} <ArrowUpRight size={15} /></button>
              {insight.machine && <button type="button" onClick={() => goTo(`/machinery?category=${insight.machine!.categorySlug}&preview=${insight.machine!.id}`)}>Details <ArrowRight size={14} /></button>}
            </div>
          </motion.div>
        ) : !open && hintVisible && (
          <motion.button
            className={`sai-agent-nudge sai-agent-nudge--${dockSide}`}
            type="button" onClick={() => { setHintVisible(false); setOpen(true); setView('guide'); cue('excited'); }}
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
          >
            <i className="sai-agent-nudge-ink" aria-hidden="true" />
            <span>{guide.label}</span>
            <ArrowRight size={13} strokeWidth={1.8} />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.section
            className={`sai-agent-panel sai-agent-panel--${dockSide}`}
            role="dialog"
            aria-label="Agent Sai"
            initial={{ opacity: 0, y: 14, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: .98 }}
            transition={{ duration: .25, ease: [.22, 1, .36, 1] }}
          >
            <header className="sai-agent-header">
              {view === 'chat' && <button className="sai-agent-icon-button" type="button" onClick={() => setView('guide')} aria-label="Back to guide"><ArrowLeft size={17} /></button>}
              <span className="sai-agent-mini-avatar"><SaiAvatar animation={animation} size={32} /></span>
              <span className="sai-agent-header-title"><strong>Agent Sai</strong><small>{responding ? 'Thinking…' : 'Machinery desk'}</small></span>
              {enquiryCount > 0 && (
                <button className="sai-agent-enquiry-badge" type="button" onClick={() => { setView('chat'); setTrayOpen(true); }} aria-label={`Your enquiry: ${enquiryCount} machines`}>
                  <ClipboardList size={14} /><span>{enquiryCount}</span>
                </button>
              )}
              {view === 'chat' && <button className="sai-agent-icon-button" type="button" onClick={resetChat} aria-label="Start over"><RotateCcw size={15} /></button>}
              <button className="sai-agent-icon-button" type="button" onClick={() => setOpen(false)} aria-label="Close Agent Sai"><X size={17} /></button>
            </header>

            {view === 'guide' ? (
              <div className="sai-agent-guide">
                <div className="sai-agent-intro">
                  <div className="sai-agent-hello">
                    <span className="sai-agent-hello-avatar"><SaiAvatar animation={animation} size={46} /></span>
                    <div>
                      <div className="sai-agent-eyebrow"><span className="sai-agent-status" /> Sai is here to help</div>
                      <h2>{dayGreeting}.</h2>
                    </div>
                  </div>
                  <p>
                    {enquiryCount > 0
                      ? <>Welcome back. Your job ticket has <strong>{enquiryCount} machine{enquiryCount > 1 ? 's' : ''}</strong> waiting. Add more, or send it when you’re ready.</>
                      : <>Tell me what you make. I’ll find the right machines, put them side by side and write up the quote request for you.</>}
                  </p>
                </div>
                {lastSeen && (
                  <button className="sai-agent-lastseen" type="button" onClick={() => openCard(lastSeen)}>
                    {lastSeen.image && <img src={lastSeen.image} alt="" />}
                    <span><small>Pick up where you left off</small><strong>{lastSeen.name}</strong></span>
                    <ArrowRight size={14} />
                  </button>
                )}
                <button className="sai-agent-wizard" type="button" onClick={startAdvisor}>
                  <span className="sai-agent-wizard-steps" aria-hidden="true"><i>1</i><i>2</i><i>3</i></span>
                  <span><strong>Plan my line</strong><em>Three quick questions</em></span>
                  <ArrowRight size={16} />
                </button>
                {msgs.length > 0 && (
                  <button className="sai-agent-resume" type="button" onClick={() => setView('chat')}>
                    Continue our chat <ArrowRight size={13} />
                  </button>
                )}
                {insight && (
                  <button className="sai-agent-hint" type="button" onClick={actOnInsight}>
                    <strong>{insight.title}</strong> {insight.action} <ArrowRight size={13} />
                  </button>
                )}
                <div className="sai-agent-section-label">People often ask</div>
                <div className="sai-agent-chips">
                  {starters.map(question => <button type="button" key={question} onClick={() => send(question)}>{question}</button>)}
                </div>
                <div className="sai-agent-section-label">Or go straight to</div>
                <div className="sai-agent-chips sai-agent-chips--quiet">
                  <button type="button" onClick={() => goTo('/machinery')}><Layers3 size={14} strokeWidth={1.8} /> All machines</button>
                  <button type="button" onClick={showWorkflow}><Compass size={14} strokeWidth={1.8} /> How it works</button>
                  <button type="button" onClick={connect}><Headphones size={14} strokeWidth={1.8} /> Talk to Sai</button>
                </div>
                {enquiryTray && <div className="sai-agent-guide-tray">{enquiryTray}</div>}
                {typeaheadList}
                <div className="sai-agent-compose sai-agent-compose--guide">
                  <textarea ref={inputRef} rows={1} value={input} maxLength={500} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(input); } }} placeholder="Ask about a machine, a job or a size…" aria-label="Ask Agent Sai" />
                  <button type="button" onClick={() => send(input)} disabled={!input.trim() || responding} aria-label="Send message"><ArrowUpRight size={17} /></button>
                </div>
              </div>
            ) : (
              <>
                <div className="sai-agent-chat" ref={scrollRef} aria-live="polite">
                  <p className="sai-agent-chat-note">Add machines to your job ticket with <strong>+ Enquiry</strong>.</p>
                  {msgs.map(message => {
                    const isLatest = message.role === 'bot' && message.id === lastBotId;
                    return (
                      <div className={`sai-agent-message sai-agent-message--${message.role}${freshIds.current.has(message.id) ? ' is-fresh' : ''}`} key={message.id}>
                        {message.answers?.length ? <AnswerTrail answers={message.answers} /> : null}
                        {message.text && <div className="sai-agent-message-text"><RichText text={message.text} /></div>}
                        {message.line?.length ? <LineFlow stations={message.line} has={enquiry.has} onOpen={openCard} onToggle={toggleEnquiry} /> : null}
                        {message.cards?.length ? <MachineCards cards={message.cards} has={enquiry.has} onOpen={openCard} onToggle={toggleEnquiry} /> : null}
                        {message.compare && <CompareCard {...message.compare} has={enquiry.has} onOpen={openCard} onToggle={toggleEnquiry} />}
                        {message.contactActions && <ContactActions context={enquiry.items.map(item => item.name).join(', ') || undefined} />}
                        {isLatest && message.advisorStep && <AdvisorChoices step={message.advisorStep} onPick={pickAdvisor} />}
                        {isLatest && message.suggestions?.length ? (
                          <div className="sai-agent-suggestions">{message.suggestions.map(suggestion => <button type="button" key={suggestion.label} onClick={() => handleSuggestion(suggestion)}>{suggestion.label}<ArrowUpRight size={12} /></button>)}</div>
                        ) : null}
                      </div>
                    );
                  })}
                  {responding && <div className="sai-agent-message sai-agent-message--bot"><div className="sai-agent-typing" aria-label="Agent Sai is typing"><i /><i /><i /></div></div>}
                </div>
                <div className="sai-agent-chat-footer">
                  {typeahead.length ? typeaheadList : enquiryTray}
                  <div className="sai-agent-compose">
                    <textarea ref={inputRef} rows={1} value={input} maxLength={500} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(input); } }} placeholder={listening ? 'Listening…' : 'Ask a follow-up…'} aria-label="Message Agent Sai" />
                    {SpeechRecognition && <button type="button" onClick={toggleVoice} className={listening ? 'is-listening' : ''} aria-label={listening ? 'Stop voice input' : 'Start voice input'}><Mic size={17} /></button>}
                    <button type="button" onClick={() => send(input)} disabled={!input.trim() || responding} aria-label="Send message"><Send size={16} /></button>
                  </div>
                  {!enquiryCount && <button type="button" className="sai-agent-contact-link" onClick={connect}>Prefer a person? Contact Sai <ArrowRight size={13} /></button>}
                </div>
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <motion.button
        className="sai-agent-trigger" type="button"
        aria-label={open ? 'Close Agent Sai' : 'Open Agent Sai'} aria-expanded={open}
        onClick={() => { if (!isDraggingRef.current) { setOpen(previous => !previous); setHintVisible(false); setView(msgs.length ? 'chat' : 'guide'); } }}
        onMouseEnter={() => setHovering(true)} onMouseLeave={() => setHovering(false)}
        whileHover={{ scale: 1.045 }} whileTap={{ scale: .96 }}
      >
        <SaiAvatar animation={animation} size={48} />
      </motion.button>
      {enquiryCount > 0 && !open && <span className="sai-agent-trigger-badge" aria-hidden="true">{enquiryCount}</span>}
    </motion.div>
  );
};

export default ChatbotWidget;
