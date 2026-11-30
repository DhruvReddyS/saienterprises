import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, Compass, Headphones, Layers3, Mic, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { type ChatbotSessionState, type ChatbotSuggestion } from '@/lib/chatbotEngine';
import { getChatbotRAGReply } from '@/lib/chatbotRAG';
import SaiAvatar, { type SaiAvatarAnimation } from '@/components/SaiAvatar';
import { AGENT_SAI_EVENT, type AgentMachine, type AgentSaiInteraction } from '@/lib/agentSaiEvents';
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

type Msg = { id: string; role: 'bot' | 'user'; text: string; suggestions?: ChatbotSuggestion[] };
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

const starters = [
  'Which paper cutter is right for me?',
  'Do you install and service machines?',
  'Where can I meet your team?',
];

const quickAnswers: Record<string, { text: string; suggestions: ChatbotSuggestion[] }> = {
  [starters[0]]: {
    text: 'The right cutter depends on your sheet size, daily volume and level of automation. Sai carries HPM cutters and connected paper handling systems. Share those three details and I can help narrow the options.',
    suggestions: [
      { label: 'Browse paper cutters', categorySlug: 'post-press' },
      { label: 'Ask Sai to recommend one', route: 'contact' },
    ],
  },
  [starters[1]]: {
    text: 'Yes. Sai helps with machine selection, installation, operator training and support after purchase. Tell us what you run and where your floor is located so the right team can advise you.',
    suggestions: [
      { label: 'See how Sai works', route: 'about' },
      { label: 'Contact the service team', route: 'contact' },
    ],
  },
  [starters[2]]: {
    text: 'Sai is headquartered in Hyderabad, with a Delhi office and teams across Vijayawada, Pune and Kenya. The contact page has the office details and people to reach for your enquiry.',
    suggestions: [
      { label: 'View contact details', route: 'contact' },
      { label: 'Explore Sai’s story', route: 'about' },
    ],
  },
};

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

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'guide' | 'chat'>('guide');
  const [input, setInput] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [state, setState] = useState<ChatbotSessionState>({});
  const [responding, setResponding] = useState(false);
  const [listening, setListening] = useState(false);
  const [activeHeading, setActiveHeading] = useState('');
  const [hintVisible, setHintVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [mood, setMood] = useState<SaiAvatarAnimation | null>(null);
  const [insight, setInsight] = useState<Insight | null>(null);
  const [dockSide, setDockSide] = useState<'left' | 'right'>(location.pathname === '/brochure' ? 'left' : 'right');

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
  const runGuide = () => {
    setOpen(false); setHintVisible(false); cue('searching');
    if (guide.route) navigate(guide.route);
    else if (guide.selector) spotlight(guide.selector);
  };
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

  const openMachineChat = useCallback((machine: AgentMachine) => {
    setInsight(null); setHintVisible(false); setView('chat'); setOpen(true);
    setState(previous => ({ ...previous, lastMachineId: machine.id, lastCategorySlug: machine.categorySlug, lastIntent: 'machine' }));
    setMsgs(previous => [...previous, {
      id: `machine-${Date.now()}`, role: 'bot',
      text: `You're looking at ${machine.name}. ${machine.description} To check whether it fits your floor, what do you produce, what size do you run, and roughly how much per day?`,
      suggestions: [
        { label: 'View this machine', categorySlug: machine.categorySlug, productId: machine.id },
        { label: 'Ask Sai for a recommendation', route: 'contact', contactMachine: machine.name, contactCategory: machine.categoryName },
      ],
    }]);
    cue('curious', 2200);
  }, [cue]);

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
          body: `${detail.count} machines in this range. Tell me what you produce and I'll help narrow the list.`,
          action: 'Help me shortlist',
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

  const actOnInsight = () => {
    if (!insight) return;
    if (insight.kind === 'machine' && insight.machine) { openMachineChat(insight.machine); return; }
    setInsight(null); setHintVisible(false); setView('chat'); setOpen(true); cue('curious');
    if (insight.kind === 'category') {
      setState(previous => ({ ...previous, lastCategorySlug: insight.categorySlug, lastIntent: 'category' }));
      setMsgs(previous => [...previous, { id: `category-${Date.now()}`, role: 'bot', text: `Let's narrow ${insight.category}. What do you make, what output do you need, and which step is slowing you down?`, suggestions: [{ label: `Browse ${insight.category}`, categorySlug: insight.categorySlug }, { label: 'Talk to the Sai team', route: 'contact' }] }]);
    } else {
      setMsgs(previous => [...previous, { id: `search-${Date.now()}`, role: 'bot', text: 'Tell me what material you handle and what the machine needs to do. A product name is optional; the workflow is enough to start.', suggestions: [{ label: 'Browse all machinery', route: 'machinery' }, { label: 'Ask the Sai team', route: 'contact' }] }]);
    }
  };

  const send = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text || responding) return;
    setView('chat'); setInput('');
    setMsgs(previous => [...previous, { id: `u-${Date.now()}`, role: 'user', text }]);
    setResponding(true);
    try {
      const reply = quickAnswers[text] ?? await getChatbotRAGReply(text, state);
      setMsgs(previous => [...previous, { id: `b-${Date.now()}`, role: 'bot', text: reply.text, suggestions: reply.suggestions }]);
      setState('state' in reply && reply.state ? reply.state : state);
      cue('happy', 2000);
    } catch {
      setMsgs(previous => [...previous, { id: `e-${Date.now()}`, role: 'bot', text: 'I lost that thread. Try again, or I can connect you directly with Sai.' }]);
      cue('confused', 1800);
    } finally { setResponding(false); }
  }, [responding, state, cue]);

  const handleSuggestion = useCallback((suggestion: ChatbotSuggestion) => {
    if (suggestion.contactMachine && suggestion.route === 'contact') {
      goTo(`/contact?${new URLSearchParams({ category: suggestion.contactCategory ?? '', machine: suggestion.contactMachine, message: suggestion.contactMessage ?? '' })}`); return;
    }
    if (suggestion.productId && suggestion.categorySlug) { goTo(`/machinery/${suggestion.categorySlug}?preview=${suggestion.productId}`); return; }
    if (suggestion.categorySlug) { goTo(`/machinery/${suggestion.categorySlug}`); return; }
    const routes: Record<string, string> = { contact: '/contact', machinery: '/machinery', partners: '/hpm', hpm: '/hpm', about: '/about', brochure: '/brochure' };
    if (suggestion.route && routes[suggestion.route]) { goTo(routes[suggestion.route]); return; }
    send(suggestion.label);
  }, [goTo, send]);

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
      if (event.results[event.results.length - 1].isFinal) rec.stop();
    };
    recognitionRef.current = rec; rec.start();
  }, [listening]);

  const lastBotId = [...msgs].reverse().find(message => message.role === 'bot')?.id;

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
            <span className="sai-agent-insight-label"><Sparkles size={13} /> AGENT SAI NOTICED</span>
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
            <Sparkles size={14} strokeWidth={1.8} />
            <span>{guide.label}</span>
            <ArrowRight size={13} strokeWidth={1.8} />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.section
            className={`sai-agent-panel sai-agent-panel--${dockSide}`}
            aria-label="Agent Sai"
            initial={{ opacity: 0, y: 14, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: .98 }}
            transition={{ duration: .25, ease: [.22, 1, .36, 1] }}
          >
            <header className="sai-agent-header">
              {view === 'chat' && <button className="sai-agent-icon-button" type="button" onClick={() => setView('guide')} aria-label="Back to guide"><ArrowLeft size={17} /></button>}
              <span className="sai-agent-mini-avatar"><SaiAvatar animation={animation} size={32} /></span>
              <span className="sai-agent-header-title"><strong>Agent Sai</strong><small>Here to help you find your way</small></span>
              {view === 'chat' && <button className="sai-agent-icon-button" type="button" onClick={() => { setMsgs([]); setState({}); setView('guide'); }} aria-label="Start over"><RotateCcw size={15} /></button>}
              <button className="sai-agent-icon-button" type="button" onClick={() => setOpen(false)} aria-label="Close Agent Sai"><X size={17} /></button>
            </header>

            {view === 'guide' ? (
              <div className="sai-agent-guide">
                <div className="sai-agent-intro">
                  <div className="sai-agent-eyebrow"><span className="sai-agent-status" /> YOUR SITE GUIDE</div>
                  <h2>Where can I take you?</h2>
                  <p>Find machinery, learn how Sai works, or reach the right person.</p>
                </div>
                <button className="sai-agent-context" type="button" onClick={insight ? actOnInsight : runGuide}>
                  <span className="sai-agent-context-icon"><Sparkles size={16} strokeWidth={1.8} /></span>
                  <span><small>{insight ? 'YOUR CURRENT FOCUS' : 'ON THIS PAGE'}</small><strong>{insight?.title ?? guide.label}</strong><em>{insight?.body ?? guide.tip}</em></span>
                  <ArrowUpRight size={16} strokeWidth={1.8} />
                </button>
                <div className="sai-agent-section-label">QUICK PATHS</div>
                <div className="sai-agent-paths">
                  <button type="button" onClick={() => goTo('/machinery')}><Layers3 size={17} strokeWidth={1.8} /><span>Explore machines</span><ArrowUpRight size={15} /></button>
                  <button type="button" onClick={showWorkflow}><Compass size={17} strokeWidth={1.8} /><span>How it works</span><ArrowUpRight size={15} /></button>
                  <button type="button" onClick={connect}><Headphones size={17} strokeWidth={1.8} /><span>Talk to Sai</span><ArrowUpRight size={15} /></button>
                </div>
                <div className="sai-agent-section-label">POPULAR QUESTIONS</div>
                <div className="sai-agent-questions">
                  {starters.map(question => <button type="button" key={question} onClick={() => send(question)}><span>{question}</span><ArrowRight size={14} /></button>)}
                </div>
                <div className="sai-agent-compose sai-agent-compose--guide">
                  <textarea ref={inputRef} rows={1} value={input} onChange={event => setInput(event.target.value.slice(0, 1000))} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(input); } }} placeholder="Ask Sai anything…" aria-label="Ask Agent Sai" />
                  <button type="button" onClick={() => send(input)} disabled={!input.trim() || responding} aria-label="Send message"><ArrowUpRight size={17} /></button>
                </div>
              </div>
            ) : (
              <>
                <div className="sai-agent-chat" ref={scrollRef}>
                  <p className="sai-agent-chat-note">Ask about machines, support or your next step.</p>
                  {msgs.map(message => (
                    <div className={`sai-agent-message sai-agent-message--${message.role}`} key={message.id}>
                      <div className="sai-agent-message-text">{message.text}</div>
                      {message.role === 'bot' && message.id === lastBotId && message.suggestions?.length ? (
                        <div className="sai-agent-suggestions">{message.suggestions.map(suggestion => <button type="button" key={suggestion.label} onClick={() => handleSuggestion(suggestion)}>{suggestion.label}<ArrowUpRight size={12} /></button>)}</div>
                      ) : null}
                    </div>
                  ))}
                  {responding && <div className="sai-agent-message sai-agent-message--bot"><div className="sai-agent-typing"><i /><i /><i /></div></div>}
                </div>
                <div className="sai-agent-chat-footer">
                  <div className="sai-agent-compose">
                    <textarea ref={inputRef} rows={1} value={input} onChange={event => setInput(event.target.value.slice(0, 1000))} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(input); } }} placeholder="Ask a follow-up…" aria-label="Message Agent Sai" />
                    {SpeechRecognition && <button type="button" onClick={toggleVoice} className={listening ? 'is-listening' : ''} aria-label={listening ? 'Stop voice input' : 'Start voice input'}><Mic size={17} /></button>}
                    <button type="button" onClick={() => send(input)} disabled={!input.trim() || responding} aria-label="Send message"><Send size={16} /></button>
                  </div>
                  <button type="button" className="sai-agent-contact-link" onClick={connect}>Prefer a person? Contact Sai <ArrowRight size={13} /></button>
                </div>
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <motion.button
        className="sai-agent-trigger" type="button"
        aria-label={open ? 'Close Agent Sai' : 'Open Agent Sai'} aria-expanded={open}
        onClick={() => { if (!isDraggingRef.current) { setOpen(previous => !previous); setHintVisible(false); setView('guide'); } }}
        onMouseEnter={() => setHovering(true)} onMouseLeave={() => setHovering(false)}
        whileHover={{ scale: 1.045 }} whileTap={{ scale: .96 }}
      >
        <SaiAvatar animation={animation} size={48} />
      </motion.button>
    </motion.div>
  );
};

export default ChatbotWidget;
