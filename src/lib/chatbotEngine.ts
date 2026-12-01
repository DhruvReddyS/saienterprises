import { companyInfo, consumables, productCategories } from '@/data/products';
import { getCatalogueDocument } from '@/data/catalogueDocuments';
import catalogueKnowledge from '@/data/machineKnowledge.json';
import { getMachineEnquiryMessage } from '@/lib/machineContent';
import {
  flattenMachines,
  recommendMachines,
  searchMachines,
  type SearchableMachine,
} from '@/lib/machineSearch';
import {
  extractAdvisorRequirements,
  getMachineFaqAnswer,
  getWorkflowDependencies,
  type AdvisorRequirements,
} from '@/lib/machineAdvisor';

export type ChatbotSuggestion = {
  label: string;
  categorySlug?: string;
  productId?: string;
  route?: 'machinery' | 'contact' | 'partners' | 'brochure' | 'about';
  contactCategory?: string;
  contactMachine?: string;
  contactMessage?: string;
  /** Adds these machines to the visitor's enquiry list in one tap. */
  addToEnquiry?: MachineCard[];
};

/** A machine as the chat shows it: enough to render a card and build an enquiry. */
export type MachineCard = {
  id: string;
  name: string;
  categoryName: string;
  categorySlug: string;
  description: string;
  brand: string;
  image?: string;
  sizes?: string[];
  /** Why the bot is showing this one, e.g. "Best match" or "Completes the line". */
  tag?: string;
};

export type CompareRow = { label: string; left: string; right: string };

export type AdvisorStep = {
  step: number;
  total: number;
  question: string;
  choices: string[];
};

export type ChatbotSessionState = {
  lastCategorySlug?: string;
  lastMachineId?: string;
  lastIntent?: 'machine' | 'category' | 'contact' | 'general';
  lastQuery?: string;
  advisor?: AdvisorRequirements;
  /** True only while the guided "find my machine" questions are running. */
  advisorActive?: boolean;
};

export type ChatbotReply = {
  text: string;
  suggestions?: ChatbotSuggestion[];
  cards?: MachineCard[];
  compare?: { left: MachineCard; right: MachineCard; rows: CompareRow[] };
  advisorStep?: AdvisorStep;
  /** A recommended production line, drawn as connected stations. */
  line?: MachineCard[];
  contactActions?: boolean;
  state?: ChatbotSessionState;
};

const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/* Whole-word phrase matching. Plain `includes` matched "hi" inside "machine"
   and "call" inside "vertically", which sent real questions to the wrong
   answer. A trailing "s" is allowed so "cutters" still matches "cutter". */
const hasAny = (text: string, values: string[]) => {
  const padded = ` ${text} `;
  return values.some((value) => {
    const term = normalize(value);
    return padded.includes(` ${term} `) || padded.includes(` ${term}s `);
  });
};

const indexedMachines = flattenMachines(productCategories);
const machineById = (id?: string) => (id ? indexedMachines.find((machine) => machine.id === id) : undefined);

export const toMachineCard = (machine: SearchableMachine, tag?: string): MachineCard => ({
  id: machine.id,
  name: machine.name,
  categoryName: machine.categoryName,
  categorySlug: machine.categorySlug,
  description: machine.description,
  brand: machine.resolvedBrand,
  image: machine.image ?? machine.categoryHeroImage,
  sizes: machine.sizes?.slice(0, 3),
  tag,
});

const enquirySuggestion = (machine: SearchableMachine): ChatbotSuggestion => ({
  label: `Enquire about ${machine.name}`,
  route: 'contact',
  contactCategory: machine.categoryName,
  contactMachine: machine.name,
  contactMessage: getMachineEnquiryMessage(machine, machine.categoryName),
});

const categoryKeywords: Record<string, string[]> = {
  'pre-press': ['pre press', 'prepress', 'ctp', 'ctcp', 'plate', 'exposure'],
  'post-press': ['post press', 'postpress', 'cutter', 'trimmer', 'lamination', 'laminator', 'binding', 'wire o', 'spiral', 'finishing'],
  press: ['press', 'offset', 'printing machine', 'variable data'],
  corrugation: ['corrugation', 'corrugated', 'box', 'carton', 'flute', 'slotter'],
  allied: ['allied', 'consumable', 'knife', 'kanefusa', 'glue', 'thermal tape'],
};

export const getMachineCardById = (id: string) => {
  const machine = machineById(id);
  return machine ? toMachineCard(machine) : undefined;
};

/* ── What Sai knows about each machine ───────────────────────────────
   Facts come from Sai's own catalogue PDFs (scripts/extract-catalogue-
   knowledge.py) first, then the product data. Nothing here is invented. */
type MachineKnowledge = { specs: [string, string][]; notes: string[] };
const KNOWLEDGE = catalogueKnowledge as unknown as Record<string, MachineKnowledge>;
const knowledgeOf = (machine: SearchableMachine): MachineKnowledge => KNOWLEDGE[machine.id] ?? { specs: [], notes: [] };

/** Every spec Sai can quote for a machine, catalogue PDF first. */
export const machineSpecs = (machine: SearchableMachine): [string, string][] => {
  const seen = new Set<string>();
  const out: [string, string][] = [];
  const add = (label: string, value: string) => {
    const key = label.toLowerCase();
    if (!seen.has(key) && value) { seen.add(key); out.push([label, value]); }
  };
  knowledgeOf(machine).specs.forEach(([label, value]) => add(label, value));
  Object.entries(machine.specifications ?? {}).forEach(([label, value]) => add(label, value));
  if (machine.sizes?.length) add('Sizes', machine.sizes.slice(0, 5).join(', '));
  return out;
};

/** Four or five plain points about any of the 109 machines. */
export const machinePoints = (machine: SearchableMachine): string[] => {
  const facts = knowledgeOf(machine);
  const specs = machineSpecs(machine).slice(0, 3);
  const highlight = facts.notes.find((note) => note.length < 170 && !note.toLowerCase().includes(machine.name.toLowerCase().slice(0, 12)))
    ?? machine.features?.slice(0, 2).join(' · ');
  const companions = getWorkflowDependencies(machine, indexedMachines);
  const alternatives = companions.length ? [] : alternativesTo(machine, 2);
  const pdf = getCatalogueDocument(machine.id);
  return [
    `**What it does:** ${machine.description}`,
    `**Where it fits:** ${machine.categoryName}, ${machine.resolvedSubcategory.toLowerCase()}.`,
    specs.length ? `**Key specs:** ${specs.map(([label, value]) => `${label} ${value}`).join(' · ')}` : '',
    highlight ? `**Good to know:** ${highlight.replace(/\.$/, '')}.` : '',
    companions.length
      ? `**Works with:** ${companions.map((item) => item.name).join(', ')}.`
      : alternatives.length ? `**Close alternatives:** ${alternatives.map((item) => item.name).join(', ')}.` : '',
    pdf
      ? '**Support:** Full technical sheet available as a PDF. Sai installs, commissions and services it.'
      : '**Support:** Sai installs, commissions and services it, and shares the detailed specs on request.',
  ].filter(Boolean).slice(0, 5);
};

/* ── Compare ─────────────────────────────────────────────────────────── */

const parseCompareQuery = (query: string) => {
  const cleaned = query.replace(/^(compare|difference between)\s+/, '');
  const match = cleaned.match(/(.+?)\s+(?:vs|versus|or|and)\s+(.+)/i);
  return match ? { left: match[1].trim(), right: match[2].trim() } : null;
};

const listOr = (values: string[] | undefined, count: number, fallback: string) =>
  values?.length ? values.slice(0, count).join(', ') : fallback;

const buildCompareRows = (left: SearchableMachine, right: SearchableMachine): CompareRow[] => {
  const leftDeps = getWorkflowDependencies(left, indexedMachines).map((item) => item.name);
  const rightDeps = getWorkflowDependencies(right, indexedMachines).map((item) => item.name);
  const leftSpecs = machineSpecs(left);
  const rightSpecs = machineSpecs(right);
  const specOf = (specs: [string, string][], label: string) => specs.find(([l]) => l.toLowerCase() === label.toLowerCase())?.[1];
  /* Specs both machines list side by side first, then each one's headline figure. */
  const shared = leftSpecs.filter(([label]) => specOf(rightSpecs, label)).slice(0, 3)
    .map(([label, value]) => ({ label, left: value, right: specOf(rightSpecs, label) as string }));
  const headline = shared.length ? [] : [{
    label: 'Key spec',
    left: leftSpecs[0] ? `${leftSpecs[0][0]}: ${leftSpecs[0][1]}` : '—',
    right: rightSpecs[0] ? `${rightSpecs[0][0]}: ${rightSpecs[0][1]}` : '—',
  }];
  return [
    { label: 'Stage', left: left.categoryName, right: right.categoryName },
    { label: 'Type', left: left.resolvedSubcategory, right: right.resolvedSubcategory },
    ...shared,
    ...headline,
    { label: 'Strengths', left: listOr(left.features, 2, knowledgeOf(left).notes[0] ?? '—'), right: listOr(right.features, 2, knowledgeOf(right).notes[0] ?? '—') },
    { label: 'Pairs with', left: listOr(leftDeps, 2, '—'), right: listOr(rightDeps, 2, '—') },
    { label: 'Tech sheet', left: getCatalogueDocument(left.id) ? 'PDF available' : 'On request', right: getCatalogueDocument(right.id) ? 'PDF available' : 'On request' },
  ].filter((row) => row.label === 'Stage' || row.left !== row.right);
};

/* ── Guided advisor ──────────────────────────────────────────────────── */

const ADVISOR_STEPS = 3;

const applicationChoices = [
  'Books & publishing',
  'Commercial printing',
  'Corrugated cartons',
  'Rigid boxes',
  'Paper cutting',
  'Lamination & coating',
  'Plate making',
];
const volumeChoices = ['Just starting / small runs', 'Steady daily work', 'Running flat out'];
const automationChoices = ['Keep it simple and affordable', 'Some automation', 'As automatic as possible'];

/* Each application maps to the stages of a working line, in production
   order. The advisor picks the best machine for each stage, so the shortlist
   is a line someone could actually run, not three variants of one machine. */
const applicationLine: Record<string, string[]> = {
  'book and publishing finishing': ['perfect binder', 'three knife trimmer', 'sewing machine'],
  'corrugated carton production': ['double profile paper corrugation', 'flute laminator', 'slotter'],
  'rigid box production': ['automatic rigid box making', 'corner pasting', 'board cutter'],
  'commercial offset printing': ['sheet fed offset', 'ctp', 'paper cutter'],
  'paper cutting and trimming': ['paper cutter', 'pile lifter', 'pile turner'],
  'lamination and coating': ['thermal water base laminator sheeter', 'uv aqua coater', 'reel to sheet separator'],
  'wire and spiral binding': ['wire o binding', 'spiral binding', 'power punching'],
  'plate making': ['ctcp', 'ctp', 'plate processor'],
  'paper bag and disposable products': ['paper bag making', 'paper cup making', 'paper plate making'],
};

const productionMachines = indexedMachines.filter((machine) => machine.categorySlug !== 'allied');

const nextAdvisorStep = (advisor: AdvisorRequirements): AdvisorStep | null => {
  if (!advisor.application) {
    return { step: 1, total: ADVISOR_STEPS, question: 'What comes off your floor most?', choices: applicationChoices };
  }
  if (!advisor.volume) {
    return { step: 2, total: ADVISOR_STEPS, question: 'How busy is it, roughly?', choices: volumeChoices };
  }
  if (!advisor.automation) {
    return { step: 3, total: ADVISOR_STEPS, question: 'How hands-on should the machines be?', choices: automationChoices };
  }
  return null;
};

/* Alternatives should do the same job: a machine sharing the key name words
   ("perfect binder", "laminator") first, then the same kind, same stage. */
const GENERIC_WORDS = new Set(['machine', 'automatic', 'semi', 'fully', 'auto', 'hpm', 'heavy', 'duty', 'and', 'with', 'the', 'for', 'system']);
const keyWords = (name: string) => normalize(name).split(' ').filter((word) => word.length > 2 && !GENERIC_WORDS.has(word));

const alternativesTo = (machine: SearchableMachine, limit: number) => {
  const words = keyWords(machine.name);
  /* Consumables look among consumables; machines among machines. */
  const pool = machine.categorySlug === 'allied' ? indexedMachines : productionMachines;
  const sameStage = pool.filter((candidate) => candidate.categorySlug === machine.categorySlug);
  return recommendMachines(machine, sameStage, sameStage.length)
    .map((item, index) => {
      const candidate = item.machine;
      const shared = keyWords(candidate.name).filter((word) => words.includes(word)).length;
      const rank = shared * 20 + (candidate.resolvedSubcategory === machine.resolvedSubcategory ? 8 : 0) - index * 0.5;
      return { candidate, rank };
    })
    .filter(({ candidate }) => candidate.categorySlug === machine.categorySlug)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)
    .map(({ candidate }) => candidate);
};

const fitScore = (machine: SearchableMachine, score: number, advisor: AdvisorRequirements) => {
  const name = machine.name.toLowerCase();
  const isSemi = /semi/.test(name);
  const isAutomatic = /automatic/.test(name) && !isSemi;
  /* Past a clear match, a closer name shouldn't outvote what the customer asked for. */
  let adjusted = Math.min(score, 150);
  if (advisor.automation === 'automatic') adjusted += (isAutomatic ? 45 : isSemi ? -15 : 0) + (/fully automatic/.test(name) ? 90 : 0);
  if (advisor.automation === 'semi-automatic') adjusted += isSemi ? 45 : 0;
  if (advisor.automation === 'manual') adjusted += isAutomatic ? -45 : 10;
  if (advisor.volume === 'high' && /heavy|industrial|high speed|web|fully/.test(name)) adjusted += 20;
  if (advisor.volume === 'starter' && /mini|manual|digital|semi/.test(name)) adjusted += 25;
  return adjusted;
};

const rankForAdvisor = (advisor: AdvisorRequirements) => {
  const stages = [...(applicationLine[advisor.application ?? ''] ?? [advisor.application ?? ''])];
  if (advisor.application === 'commercial offset printing' && advisor.volume === 'starter') stages[0] = 'mini offset';
  if (advisor.application === 'commercial offset printing' && advisor.volume === 'high') stages[0] = 'komori printing machine';

  const picked: SearchableMachine[] = [];
  stages.forEach((stage) => {
    const results = searchMachines(stage, productionMachines, 8);
    const floor = Math.max(40, (results[0]?.score ?? 0) * 0.3);
    const best = results
      .filter(({ machine, score }) => score >= floor && !picked.some((item) => item.id === machine.id))
      .map(({ machine, score }) => ({ machine, score: fitScore(machine, score, advisor) }))
      .sort((a, b) => b.score - a.score)[0];
    if (best) picked.push(best.machine);
  });
  return picked;
};

/* How a person would say it: "a busy book floor", not "high-volume book and publishing finishing". */
const FLOOR: Record<string, { floor: string; ack: string }> = {
  'book and publishing finishing': { floor: 'book', ack: 'Books. Good, that narrows it down.' },
  'corrugated carton production': { floor: 'carton', ack: 'Cartons. Lots of good options there.' },
  'rigid box production': { floor: 'rigid box', ack: 'Rigid boxes. Nice, premium work.' },
  'commercial offset printing': { floor: 'print', ack: 'Commercial print. Got it.' },
  'paper cutting and trimming': { floor: 'cutting', ack: 'Cutting. That’s home turf for Sai.' },
  'lamination and coating': { floor: 'finishing', ack: 'Lamination and coating. Got it.' },
  'wire and spiral binding': { floor: 'binding', ack: 'Wire-O and spiral. Got it.' },
  'plate making': { floor: 'plate room', ack: 'Plates. Got it.' },
  'paper bag and disposable products': { floor: 'paper products', ack: 'Bags and cups. Got it.' },
};
const floorOf = (advisor: AdvisorRequirements) => FLOOR[advisor.application ?? '']?.floor ?? 'production';

export const describeAdvisor = (advisor: AdvisorRequirements) => {
  const pace = { starter: 'a small, growing', medium: 'a steady', high: 'a busy' }[advisor.volume ?? 'medium'];
  const hands = { manual: 'kept simple and affordable', 'semi-automatic': 'with some automation', automatic: 'as automatic as it gets' }[advisor.automation ?? 'semi-automatic'];
  return `${pace} ${floorOf(advisor)} floor, ${hands}`;
};

const advisorReply = (advisor: AdvisorRequirements, state: ChatbotSessionState, query: string): ChatbotReply => {
  const step = nextAdvisorStep(advisor);
  if (step) {
    const ack = FLOOR[advisor.application ?? '']?.ack;
    return {
      text: step.step === 1
        ? 'Let’s plan your line. Three quick questions, then I’ll lay the machines out in order.'
        : step.step === 2
          ? (state.advisorActive ? ack ?? 'Got it.' : `Let’s set up your ${floorOf(advisor)} floor. Two quick questions.`)
          : 'Last one.',
      advisorStep: step,
      state: { ...state, advisor, advisorActive: true, lastIntent: 'general', lastQuery: query },
    };
  }

  const shortlist = rankForAdvisor(advisor);
  if (!shortlist.length) {
    return {
      text: `Nothing in the catalogue lines up neatly for ${advisor.application}. The Sai team builds lines beyond what’s listed here, so they’re worth a call.`,
      contactActions: true,
      state: { ...state, advisor, advisorActive: false, lastQuery: query },
    };
  }

  const top = shortlist[0];
  const companions = getWorkflowDependencies(top, indexedMachines).filter(
    (item) => !shortlist.some((pick) => pick.id === item.id || pick.resolvedSubcategory === item.resolvedSubcategory),
  );
  const lineCards = shortlist.map((machine) => toMachineCard(machine));
  return {
    text: `Here’s the line I’d put on ${describeAdvisor(advisor)}. Work flows top to bottom.`,
    line: lineCards,
    cards: companions.length ? companions.slice(0, 2).map((machine) => toMachineCard(machine, 'Worth adding')) : undefined,
    suggestions: [
      { label: `Add the whole line to my job ticket`, addToEnquiry: lineCards },
      { label: 'Show alternatives to the first one' },
      { label: 'Start over with different needs' },
    ],
    state: {
      ...state,
      advisor,
      advisorActive: false,
      lastMachineId: top.id,
      lastCategorySlug: top.categorySlug,
      lastIntent: 'machine',
      lastQuery: query,
    },
  };
};

/* ── Use-case knowledge ──────────────────────────────────────────────── */

const useCaseMap: Array<{ keywords: string[]; categorySlug: string; search: string; reply: string }> = [
  {
    keywords: ['book', 'booklet', 'notebook', 'diary', 'publishing', 'perfect bind', 'hardcover', 'softcover'],
    categorySlug: 'post-press', search: 'perfect binder three knife trimmer sewing',
    reply: 'For book work, a **Perfect Binder**, **Three Knife Trimmer** and **Sewing Machine** form a complete finishing line. The Perfect Binder handles spines up to 70mm at around 700 books an hour.',
  },
  {
    keywords: ['carton', 'box', 'boxes', 'box making', 'pizza box', 'packaging', 'corrugated', 'flute', 'rigid box', 'shipping box'],
    categorySlug: 'corrugation', search: 'corrugation flute laminator rigid box',
    reply: 'It depends on the board. Corrugated cartons run on a **Double Profile Corrugation Machine** with a **Flute Laminator**. Premium rigid gift boxes need the **Automatic Rigid Box Making Machine** with a **Corner Pasting Machine**.',
  },
  {
    keywords: ['lamination', 'laminating', 'laminator', 'gloss', 'matte', 'pouch'],
    categorySlug: 'post-press', search: 'laminator lamination',
    reply: 'Thermal and water-base laminators come in 24" and 32". For high-volume cover lamination, the 32" with sheeter is the pick. If you run both thermal and water-base jobs, the combo model gives you more flexibility.',
  },
  {
    keywords: ['ctp', 'plate making', 'ctcp', 'plate exposure'],
    categorySlug: 'pre-press', search: 'ctp ctcp plate',
    reply: 'CTP comes in violet and thermal. The **Fully Automatic CTCP** images conventional plates, so there’s no special plate cost. If you’re on a conventional workflow today, CTCP is the economical upgrade.',
  },
  {
    keywords: ['cutting', 'paper cutter', 'cutter', 'trim', 'stack cutter', 'guillotine'],
    categorySlug: 'post-press', search: 'hpm paper cutter',
    reply: 'Sai is the sole HPM agent in India, with **490+ HPM cutters** placed. Programmable cutters run from 920mm to 1880mm; most print shops choose 920mm or 1150mm. Pair it with a pile lifter and jogger to cut handling time.',
  },
  {
    keywords: ['wire o', 'spiral binding', 'coil binding', 'punch bind'],
    categorySlug: 'post-press', search: 'wire o spiral binding',
    reply: 'Wire-O gives corporate documents and catalogues a cleaner finish. Spiral is faster for high-volume notebooks. Both pair with a power punching machine.',
  },
  {
    keywords: ['uv coating', 'spot uv', 'aqua coat', 'varnish'],
    categorySlug: 'post-press', search: 'uv aqua coater',
    reply: 'The **UV/Aqua Coater with Dryer** comes in 24", 30" and 32" widths, with UV and IR drying. Most shops pair it with a laminator for a full finishing line.',
  },
  {
    keywords: ['foil', 'hot foil', 'stamping', 'emboss', 'embossing'],
    categorySlug: 'post-press', search: 'hot foil stamping die punching',
    reply: 'The **Hot Foil Stamping Machine** (300×350mm plate) and the **Die Punching** unit with optional foil cover most premium packaging and stationery finishing.',
  },
  {
    keywords: ['offset', 'sheet fed', 'printing press', 'heidelberg', 'komori', 'manroland'],
    categorySlug: 'press', search: 'offset sheet fed komori',
    reply: 'Sai deals in Heidelberg, Komori and manroland, new and pre-owned. A **Mini Offset** 16"×22" is a solid starter; for commercial scale, a verified pre-owned Heidelberg or Komori is often the most cost-effective route.',
  },
];

/* One machine, with the machines that complete its line and one alternative. */
const machineReply = (top: SearchableMachine, state: ChatbotSessionState): ChatbotReply => {
  const companions = getWorkflowDependencies(top, indexedMachines);
  const related = alternativesTo(top, 3).filter((machine) => !companions.some((item) => item.id === machine.id));
  return {
    text: `**${top.name}**\n${machinePoints(top).map((point) => `• ${point}`).join('\n')}`,
    cards: [
      toMachineCard(top, 'Best match'),
      ...companions.slice(0, 2).map((machine) => toMachineCard(machine, 'Completes the line')),
      ...related.slice(0, 1).map((machine) => toMachineCard(machine, 'Alternative')),
    ],
    suggestions: [
      ...(machineSpecs(top).length > 3 ? [{ label: `All specs of ${top.name}` }] : []),
      { label: 'What else do I need with it?' },
      { label: 'Show similar machines' },
    ],
    state: { ...state, lastMachineId: top.id, lastCategorySlug: top.categorySlug },
  };
};

/* The machine a question is about, if it names one: an exact name inside the
   question wins, otherwise search whatever is left once the question words go. */
const QUESTION_WORDS = new Set(['what', 'else', 'do', 'i', 'need', 'with', 'it', 'goes', 'go', 'pair', 'pairs', 'complete', 'line', 'workflow', 'a', 'an', 'the', 'for', 'this', 'that', 'before', 'after', 'my', 'dependencies', 'should', 'buy', 'along', 'machine',
  'speed', 'fast', 'size', 'width', 'length', 'weight', 'power', 'motor', 'pressure', 'clamp', 'dimension', 'dimensions', 'capacity', 'thickness',
  'spec', 'specs', 'specification', 'specifications', 'details', 'technical', 'sheet', 'all', 'tell', 'max', 'maximum', 'min', 'minimum',
  'is', 'are', 'can', 'handle', 'how', 'much', 'kya', 'kitna', 'its', 'of', 'me']);
const namedMachine = (normalized: string) => {
  const padded = ` ${normalized} `;
  const exact = indexedMachines
    .filter((machine) => padded.includes(` ${normalize(machine.name)} `))
    .sort((a, b) => b.name.length - a.name.length)[0];
  if (exact) return exact;
  const rest = normalized.split(' ').filter((word) => !QUESTION_WORDS.has(word)).join(' ');
  if (!rest) return undefined;
  const found = searchMachines(rest, productionMachines, 1)[0];
  return found && found.score >= 60 ? found.machine : undefined;
};

/* ── Main entry ──────────────────────────────────────────────────────── */

const GREETINGS = ['hi', 'hello', 'hey', 'hii', 'namaste', 'good morning', 'good afternoon', 'good evening', 'yo'];

const coreReply = (query: string, state: ChatbotSessionState = {}): ChatbotReply => {
  const normalized = normalize(query);
  const tokens = normalized.split(' ').filter(Boolean);
  const base = (intent: ChatbotSessionState['lastIntent'] = 'general') => ({ ...state, advisorActive: false, lastIntent: intent, lastQuery: query });

  if (!normalized) {
    return { text: 'Ask by machine name, what you produce, a size, or a brand.', state };
  }

  /* An exact machine name (typed in full or picked from type-ahead) always
     opens that machine, even mid-wizard. */
  const exact = indexedMachines.find((machine) => normalize(machine.name) === normalized);
  if (exact) return machineReply(exact, base('machine'));

  /* Guided advisor in progress: feed the answer in, unless the person has
     clearly moved on to something else. */
  if (hasAny(normalized, ['start over with different needs', 'help me choose', 'find my machine', 'which machine', 'suggest a machine', 'recommend a machine', 'help me find', 'new print shop', 'setup for'])) {
    const fresh = extractAdvisorRequirements(query, {});
    return advisorReply(fresh, { ...state, advisor: {} }, query);
  }
  /* "Which cutter is right for me?" is a request for advice, not a lookup. */
  const asksForAdvice = hasAny(normalized, ['which', 'right for me', 'best for me', 'what should i buy', 'recommend', 'suggest']);
  if (asksForAdvice && !parseCompareQuery(normalized)) {
    const known = extractAdvisorRequirements(query, {});
    if (known.application) return advisorReply(known, { ...state, advisor: {}, advisorActive: false }, query);
  }
  if (state.advisorActive) {
    const before = state.advisor ?? {};
    const after = extractAdvisorRequirements(query, before);
    if (JSON.stringify(after) !== JSON.stringify(before)) return advisorReply(after, state, query);
    if (hasAny(normalized, ['skip', 'not sure', 'dont know', 'any']) && !before.application) {
      return {
        text: 'No problem. Describe the job in your own words, like “printing labels” or “making pizza boxes”, or browse by stage.',
        suggestions: productCategories.map((category) => ({ label: category.name, categorySlug: category.slug })),
        state: { ...state, advisorActive: true, lastQuery: query },
      };
    }
    if (hasAny(normalized, ['skip', 'not sure', 'dont know', 'any'])) {
      const filled: AdvisorRequirements = {
        ...before,
        volume: before.application ? before.volume ?? 'medium' : before.volume,
        automation: before.volume ? before.automation ?? 'semi-automatic' : before.automation,
      };
      return advisorReply(filled, state, query);
    }
  }

  if (tokens.length <= 4 && hasAny(normalized, GREETINGS)) {
    return {
      text: 'Hi, I’m Sai. I can shortlist machines for your work, compare models, build an enquiry for you, or connect you to the team.',
      suggestions: [
        { label: 'Find my machine' },
        { label: 'Show HPM paper cutters' },
        { label: 'Compare CTP vs CTCP' },
        { label: 'Talk to the Sai team' },
      ],
      state: base(),
    };
  }

  if (hasAny(normalized, ['thanks', 'thank you', 'thx', 'ty', 'cheers']) && tokens.length <= 5) {
    return {
      text: 'Happy to help. Anything in your enquiry list goes straight to the Sai team when you’re ready.',
      suggestions: [{ label: 'Find my machine' }, { label: 'Talk to the Sai team' }],
      state: base(),
    };
  }

  if (hasAny(normalized, ['reset', 'clear chat', 'start over'])) {
    return {
      text: 'Fresh start. What are you producing?',
      suggestions: [{ label: 'Find my machine' }, { label: 'Show corrugation machines' }, { label: 'Book finishing line' }],
      state: {},
    };
  }

  const faqAnswer = getMachineFaqAnswer(query);
  if (faqAnswer) {
    const lastMachine = machineById(state.lastMachineId);
    return {
      text: faqAnswer,
      suggestions: lastMachine
        ? [enquirySuggestion(lastMachine), { label: 'Talk to the Sai team' }]
        : [{ label: 'Find my machine' }, { label: 'Talk to the Sai team' }],
      state: base(),
    };
  }

  if (hasAny(normalized, ['phone', 'contact', 'email', 'call', 'whatsapp', 'enquiry', 'enquire', 'inquiry', 'talk to', 'sales', 'number', 'reach'])) {
    const lastMachine = machineById(state.lastMachineId);
    return {
      text: `Reach the Sai team directly. Call **${companyInfo.phones[0]}**, WhatsApp the same number, or email **${companyInfo.emails[1] ?? companyInfo.emails[0]}**. The contact form is best when you want a quotation, since it carries your machine list with it.`,
      contactActions: true,
      suggestions: lastMachine ? [enquirySuggestion(lastMachine)] : [{ label: 'Open the contact form', route: 'contact' }],
      state: base('contact'),
    };
  }

  if (hasAny(normalized, ['brochure', 'catalog', 'catalogue', 'pdf'])) {
    return {
      text: 'The e-brochure lists the full range with photos and specs. You can read it online or download the PDF. Every machine card here also has its own technical PDF where one exists.',
      suggestions: [{ label: 'Open the e-brochure', route: 'brochure' }, { label: 'Browse all machinery', route: 'machinery' }],
      state: base(),
    };
  }

  if (hasAny(normalized, ['office', 'location', 'branch', 'address', 'where are you', 'kenya', 'nairobi', 'hyderabad', 'delhi', 'visit', 'meet'])) {
    const hq = companyInfo.locations.headquarters;
    return {
      text: `**Head office:** ${hq.address}.\n**Delhi office:** Janakpuri, New Delhi.\nTeams also cover Vijayawada, Pune and Kenya (Nairobi).`,
      contactActions: true,
      suggestions: [{ label: 'See all offices', route: 'contact' }, { label: 'About Sai', route: 'about' }],
      state: base(),
    };
  }

  if (hasAny(normalized, ['consumable', 'consumables', 'spares', 'knife', 'glue', 'thermal tape'])) {
    return {
      text: `Consumables and allied items include ${consumables.map((item) => item.name).join(', ')}.`,
      suggestions: [{ label: 'Open allied category', categorySlug: 'allied' }, { label: 'Talk to the Sai team' }],
      state: base(),
    };
  }

  const compareQuery = parseCompareQuery(normalized);
  if (compareQuery) {
    const left = searchMachines(compareQuery.left, indexedMachines, 1)[0]?.machine;
    const right = searchMachines(compareQuery.right, indexedMachines, 2).find((item) => item.machine.id !== left?.id)?.machine;
    if (left && right) {
      return {
        text: left.categorySlug === right.categorySlug
          ? 'Same stage of the line. The right pick comes down to your size and daily volume.'
          : `These do different jobs: ${left.name} is ${left.categoryName.toLowerCase()}, ${right.name} is ${right.categoryName.toLowerCase()}. Many shops run both.`,
        compare: { left: toMachineCard(left), right: toMachineCard(right), rows: buildCompareRows(left, right) },
        suggestions: [{ label: 'Find my machine' }, { label: 'Talk to the Sai team' }],
        state: { ...base('machine'), lastMachineId: left.id, lastCategorySlug: left.categorySlug },
      };
    }
  }

  const lastMachine = machineById(state.lastMachineId);
  const asksForLine = hasAny(normalized, ['what else', 'complete line', 'pair with', 'goes with', 'go with', 'workflow', 'dependencies', 'before this', 'after this']);
  /* "What goes with an HPM cutter?" names its subject; otherwise use the last machine discussed. */
  const lineSubject = asksForLine ? (namedMachine(normalized) ?? lastMachine) : undefined;
  if (asksForLine && !lineSubject) {
    return {
      text: 'Which machine are you planning around? Name it, or pick one and I’ll map what goes before and after it.',
      suggestions: [{ label: 'What goes with an HPM cutter?' }, { label: 'What goes with a perfect binder?' }, { label: 'Find my machine' }],
      state: base(),
    };
  }
  if (lineSubject && asksForLine) {
    const lastMachine = lineSubject;
    const companions = getWorkflowDependencies(lastMachine, indexedMachines);
    return {
      text: companions.length
        ? `${lastMachine.name} is usually planned with these. The exact line depends on your input material, finished product and volume.`
        : `Nothing fixed pairs with ${lastMachine.name}. Tell me your input material and finished product and I’ll map the line.`,
      cards: companions.map((machine) => toMachineCard(machine, 'Completes the line')),
      state: base('machine'),
    };
  }

  if (lastMachine && hasAny(normalized, ['similar', 'related', 'alternative', 'alternatives', 'other options', 'cheaper', 'show alternatives to the first one'])) {
    const related = alternativesTo(lastMachine, 4);
    return {
      text: `Alternatives close to ${lastMachine.name}:`,
      cards: related.map((machine) => toMachineCard(machine)),
      state: base('machine'),
    };
  }

  const categoryEntry = Object.entries(categoryKeywords).find(([, terms]) => hasAny(normalized, terms));
  if (categoryEntry && hasAny(normalized, ['show', 'list', 'open', 'all', 'range', 'category', 'browse'])) {
    const category = productCategories.find((item) => item.slug === categoryEntry[0]);
    if (category) {
      const shown = indexedMachines.filter((m) => m.categorySlug === category.slug).slice(0, 4);
      return {
        text: `**${category.name}** has ${category.products.length} machines. Here are good starting points:`,
        cards: shown.map((machine) => toMachineCard(machine)),
        suggestions: [{ label: `Open all ${category.name}`, categorySlug: category.slug }, { label: 'Find my machine' }],
        state: { ...base('category'), lastCategorySlug: category.slug },
      };
    }
  }

  const useCase = useCaseMap.find(({ keywords }) => hasAny(normalized, keywords));
  const wantsConsumables = hasAny(normalized, ['knife', 'knives', 'blade', 'glue', 'tape', 'consumable', 'consumables', 'numbering']);
  const matches = searchMachines(query, wantsConsumables ? indexedMachines : productionMachines, 6);

  /* A specific machine named: show it with what goes around it. */
  if (matches[0] && matches[0].score > 105 && !(useCase && matches[0].score < 140)) {
    return machineReply(matches[0].machine, base('machine'));
  }

  if (useCase) {
    const picks = searchMachines(useCase.search, productionMachines, 3).map((item) => item.machine);
    return {
      text: useCase.reply,
      cards: picks.map((machine, index) => toMachineCard(machine, index === 0 ? 'Start here' : undefined)),
      suggestions: [{ label: 'Find my machine' }, { label: 'Talk to the Sai team' }],
      state: { ...base('general'), lastCategorySlug: useCase.categorySlug, ...(picks[0] ? { lastMachineId: picks[0].id } : {}) },
    };
  }

  if (hasAny(normalized, ['hpm', 'partner', 'brand', 'brands'])) {
    return {
      text: 'Sai is the **sole HPM agent in India**: programmable paper cutters, pile lifters, joggers and handling systems, with installation and service from Sai. Other brands include Heidelberg, Komori and manroland presses.',
      suggestions: [{ label: 'Show HPM paper cutters' }, { label: 'Explore HPM', route: 'partners' }],
      state: base(),
    };
  }

  if (matches.length) {
    return {
      text: 'These are the closest machines in the catalogue. Tap one to open it, or add it to your enquiry.',
      cards: matches.slice(0, 4).map((item) => toMachineCard(item.machine)),
      suggestions: [{ label: 'Find my machine' }],
      state: { ...base('general'), lastMachineId: matches[0].machine.id },
    };
  }

  return {
    text: 'I couldn’t find that in the catalogue. Tell me what you produce, like “cartons” or “book binding”, or let me ask a few questions.',
    suggestions: [
      { label: 'Find my machine' },
      { label: 'Browse all machinery', route: 'machinery' },
      { label: 'Talk to the Sai team' },
    ],
    state: base(),
  };
};

/* ══ The brain: understanding before answering ═════════════════════════
   No language model. Everything below is plain rules over Sai's own
   catalogue, so it is fast, free, private and can't invent a machine. */

/* Hinglish the way customers actually type it. */
const HINGLISH: Record<string, string> = {
  chahiye: 'need', chaiye: 'need', chahie: 'need', chaahiye: 'need', mangta: 'need', mangtha: 'need',
  kitna: 'price', kitne: 'price', kitni: 'price', daam: 'price', dam: 'price', keemat: 'price', kimat: 'price',
  sasta: 'cheap', saste: 'cheap', sasti: 'cheap', sastha: 'cheap',
  bada: 'large', badi: 'large', bade: 'large', chota: 'small', chhota: 'small', choti: 'small', chhoti: 'small',
  dikhao: 'show', dikha: 'show', dikhado: 'show', batao: 'tell', bata: 'tell', bolo: 'tell',
  kahan: 'where', kaha: 'where', kidhar: 'where', kab: 'when', konsa: 'which', kaunsa: 'which', kaun: 'which',
  accha: 'good', acha: 'good', badhiya: 'good', dhanyavad: 'thanks', shukriya: 'thanks',
  machin: 'machine', mashine: 'machine', mechine: 'machine', macine: 'machine',
  hai: '', hain: '', ka: '', ki: '', ke: '', ko: '', ji: '', bhai: '', bro: '', yaar: '', please: '', pls: '', plz: '',
};

/* Words people use that are not in the catalogue but must never be "corrected". */
const KEEP = new Set(('width height length weight speed power motor pressure clamp cutting capacity thickness diameter voltage size sizes specs spec maximum minimum about after again also because before being below between both could does doing during each from have having here into just like more most much need only other over same should some such than that their them then there these they this those through under until very want what when where which while would your yours small large cheap price show tell good thanks hello quote quotation').split(' '));

const INTENT_WORDS = ['compare', 'versus', 'price', 'pricing', 'quotation', 'delivery', 'install', 'installation', 'service', 'maintenance', 'warranty', 'training', 'brochure', 'catalogue', 'contact', 'whatsapp', 'email', 'office', 'address', 'recommend', 'suggest', 'cheap', 'budget', 'automatic', 'manual', 'volume', 'alternative', 'similar', 'spares', 'consumables'];

let vocabulary: string[] | null = null;
const vocab = () => {
  if (vocabulary) return vocabulary;
  const words = new Set<string>(INTENT_WORDS);
  indexedMachines.forEach((machine) => normalize(`${machine.name} ${machine.categoryName} ${machine.resolvedBrand}`).split(' ').forEach((word) => words.add(word)));
  Object.values(categoryKeywords).flat().concat(useCaseMap.flatMap((item) => item.keywords)).forEach((phrase) => normalize(phrase).split(' ').forEach((word) => words.add(word)));
  vocabulary = [...words].filter((word) => word.length >= 3);
  return vocabulary;
};

const editDistance = (a: string, b: string) => {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
};

/* Fix one word if it is clearly a slip of the finger on a catalogue word. */
const correctWord = (word: string) => {
  if (word.length < 5 || KEEP.has(word) || /\d/.test(word)) return word;
  const words = vocab();
  if (words.includes(word) || words.some((known) => known.startsWith(word))) return word;
  /* Plurals are not typos: "machines", "boxes", "cutters" stay as typed. */
  const stem = word.endsWith('es') ? word.slice(0, -2) : word.endsWith('s') ? word.slice(0, -1) : word;
  if (stem !== word && (words.includes(stem) || words.includes(word.slice(0, -1)))) return word;
  const limit = word.length >= 8 ? 2 : 1;
  let best = word;
  let bestDistance = limit + 1;
  for (const known of words) {
    if (known[0] !== word[0] && word.length < 8) continue;
    const distance = editDistance(word, known);
    if (distance < bestDistance) { best = known; bestDistance = distance; }
  }
  return bestDistance <= limit ? best : word;
};

/** What the visitor meant, in words the catalogue understands. */
export const understand = (raw: string) => {
  const words = normalize(raw).split(' ').filter(Boolean)
    .map((word) => (word in HINGLISH ? HINGLISH[word] : word))
    .filter(Boolean);
  const fixed = words.map(correctWord);
  const corrected = fixed.some((word, index) => word !== words[index]);
  return { text: fixed.join(' '), corrected };
};

/* ── Sizes: "1150mm cutter", "32 inch laminator", 24" ─────────────── */
const toMm = (value: number, unit: string) => (unit.startsWith('mm') ? value : unit.startsWith('cm') ? value * 10 : value * 25.4);
const parseSizes = (text: string) =>
  [...text.matchAll(/(\d{2,4}(?:\.\d+)?)\s*(mm|cm|inches|inch|in\b|"|”|'')/gi)].map((match) => toMm(Number(match[1]), match[2].toLowerCase()));

const machineSizesMm = (machine: SearchableMachine) => parseSizes((machine.sizes ?? []).join(' , '));

const sizeReply = (raw: string, cleaned: string, state: ChatbotSessionState): ChatbotReply | null => {
  const wanted = parseSizes(raw)[0];
  if (!wanted) return null;
  const subject = cleaned.replace(/\b\d+(\.\d+)?\s*(mm|cm|inches|inch|in)?\b/g, ' ').replace(/\s+/g, ' ').trim();
  const pool = subject.length >= 3
    ? searchMachines(subject, productionMachines, 20).filter((result) => result.score >= 20).map((result) => result.machine)
    : productionMachines;
  const sized = pool.filter((machine) => machineSizesMm(machine).length);
  if (!sized.length) return null;
  const label = /inch|in\b|"|”/i.test(raw) ? `${Math.round(wanted / 25.4)}"` : `${Math.round(wanted)}mm`;
  const fits = sized.filter((machine) => machineSizesMm(machine).some((size) => Math.abs(size - wanted) / wanted <= 0.06));
  if (fits.length) {
    return {
      text: `${fits.length === 1 ? 'This one comes' : `These ${fits.length} come`} in **${label}**:`,
      cards: fits.slice(0, 6).map((machine, index) => toMachineCard(machine, index === 0 ? 'Fits your size' : undefined)),
      suggestions: [{ label: 'What else do I need with it?' }, { label: 'Talk to the Sai team' }],
      state: { ...state, advisorActive: false, lastMachineId: fits[0].id, lastCategorySlug: fits[0].categorySlug, lastIntent: 'machine', lastQuery: raw },
    };
  }
  const nearest = [...sized].sort((a, b) =>
    Math.min(...machineSizesMm(a).map((size) => Math.abs(size - wanted))) - Math.min(...machineSizesMm(b).map((size) => Math.abs(size - wanted))));
  return {
    text: `Nothing is listed at exactly **${label}**. These are the closest sizes, and the Sai team can check special builds:`,
    cards: nearest.slice(0, 4).map((machine) => toMachineCard(machine)),
    suggestions: [{ label: 'Talk to the Sai team' }],
    state: { ...state, advisorActive: false, lastMachineId: nearest[0].id, lastQuery: raw },
  };
};

/* ── One-shot advice: enough said, skip the questions ─────────────── */
const fillAssumptions = (advisor: AdvisorRequirements) => {
  const filled = { ...advisor };
  const assumed: string[] = [];
  if (!filled.volume) {
    filled.volume = filled.budgetPriority === 'economy' ? 'starter' : filled.budgetPriority === 'premium' ? 'high' : filled.automation === 'automatic' ? 'high' : 'medium';
    assumed.push(`${filled.volume === 'starter' ? 'lower' : filled.volume === 'high' ? 'high' : 'regular'} volume`);
  }
  if (!filled.automation) {
    filled.automation = filled.budgetPriority === 'economy' || filled.volume === 'starter' ? 'manual' : filled.volume === 'high' ? 'automatic' : 'semi-automatic';
    assumed.push(filled.automation === 'automatic' ? 'fully automatic' : filled.automation);
  }
  return { filled, assumed };
};

const tweakChips = (advisor: AdvisorRequirements): ChatbotSuggestion[] => [
  ...(advisor.automation !== 'automatic' ? [{ label: 'Make it fully automatic' }] : []),
  ...(advisor.automation !== 'manual' ? [{ label: 'Make it cheaper' }] : []),
  ...(advisor.volume !== 'high' ? [{ label: 'Higher volume' }] : []),
];

const adviseNow = (advisor: AdvisorRequirements, assumed: string[], state: ChatbotSessionState, query: string): ChatbotReply => {
  const reply = advisorReply(advisor, state, query);
  if (reply.advisorStep) return reply;
  return {
    ...reply,
    text: `${assumed.length ? `I’ve guessed **${assumed.join(' and ')}** from what you said. Tap below to change it.\n\n` : ''}${reply.text}`,
    suggestions: [
      ...(reply.suggestions ?? []).filter((item) => item.addToEnquiry),
      ...tweakChips(advisor),
    ],
  };
};

const smartReply = (raw: string, cleaned: string, state: ChatbotSessionState): ChatbotReply | null => {
  const words = cleaned.split(' ').filter(Boolean);

  if (words.length <= 7 && hasAny(cleaned, ['what can you do', 'help', 'how does this work', 'who are you', 'what are you', 'how to use'])) {
    return {
      text: 'I know every machine Sai sells. Try me with:\n**A job:** “I make cartons”, “book binding line”\n**A size:** “1150mm cutter”, “32 inch laminator”\n**A budget:** “cheap cutter for a small shop”\n**A choice:** “CTP vs CTCP”\n**A follow-up:** “what else do I need with it?”\nAdd machines to your job ticket as we go, then send it to Sai in one tap.',
      suggestions: [{ label: 'Find my machine' }, { label: 'Cheap cutter for a small shop' }, { label: 'CTP vs CTCP' }],
      state: { ...state, advisorActive: false, lastQuery: raw },
    };
  }

  /* Adjust the last recommendation without starting again. */
  if (state.advisor?.application && !state.advisorActive && hasAny(cleaned, ['make it fully automatic', 'fully automatic', 'more automatic', 'make it cheaper', 'cheaper', 'make it manual', 'semi automatic', 'higher volume', 'more volume', 'lower volume', 'smaller'])) {
    const next: AdvisorRequirements = { ...state.advisor };
    if (hasAny(cleaned, ['fully automatic', 'more automatic'])) { next.automation = 'automatic'; next.budgetPriority = undefined; if (next.volume === 'starter') next.volume = 'medium'; }
    if (hasAny(cleaned, ['semi automatic'])) next.automation = 'semi-automatic';
    if (hasAny(cleaned, ['cheaper', 'make it manual'])) { next.automation = 'manual'; next.budgetPriority = 'economy'; if (next.volume === 'high') next.volume = 'medium'; }
    if (hasAny(cleaned, ['higher volume', 'more volume'])) next.volume = 'high';
    if (hasAny(cleaned, ['lower volume', 'smaller'])) next.volume = 'starter';
    return adviseNow(next, [], state, raw);
  }

  const sized = sizeReply(raw, cleaned, state);
  if (sized) return sized;

  /* "Cheap cutter for a small shop": the job and the scale are both there. */
  if (!state.advisorActive && !parseCompareQuery(cleaned)) {
    const advisor = extractAdvisorRequirements(cleaned, {});
    const sayingEnough = advisor.application && (advisor.volume || advisor.automation || advisor.budgetPriority);
    const asking = hasAny(cleaned, ['need', 'want', 'looking', 'recommend', 'suggest', 'best', 'which', 'cheap', 'budget', 'for my', 'for a', 'setup', 'starting']);
    if (sayingEnough && asking) {
      const { filled, assumed } = fillAssumptions(advisor);
      return adviseNow(filled, assumed, { ...state, advisor: {} }, raw);
    }
  }

  /* Spec questions: "speed of the wire-o machine", "all specs of perfect binder". */
  const SPEC_ASPECTS: Array<[string[], string[]]> = [
    [['speed', 'fast', 'output', 'per hour', 'per minute', 'cycles'], ['speed', 'output', 'cycle', 'production']],
    [['size', 'width', 'format', 'length', 'sheet', 'big', 'large'], ['size', 'width', 'format', 'length', 'sheet', 'diameter', 'height']],
    [['weight', 'heavy'], ['weight']],
    [['power', 'motor', 'kw', 'electric', 'electricity'], ['motor', 'power', 'kw', 'voltage', 'electric']],
    [['pressure', 'clamp', 'force'], ['pressure', 'clamp', 'force']],
    [['dimension', 'footprint', 'space', 'floor'], ['dimension', 'footprint', 'overall', 'space']],
    [['thickness', 'spine', 'thick'], ['thickness', 'spine', 'thick']],
    [['capacity', 'load', 'pile'], ['capacity', 'load', 'pile']],
  ];
  const wantsAllSpecs = hasAny(cleaned, ['all specs of', 'specs of', 'specifications of', 'specification of', 'technical details', 'tech specs', 'full specs', 'spec sheet']);
  const aspect = SPEC_ASPECTS.find(([asks]) => hasAny(cleaned, asks));
  const namedForSpecs = (wantsAllSpecs || aspect) ? namedMachine(cleaned) : undefined;
  const asksAboutIt = hasAny(cleaned, ['what', 'how', 'which', 'tell', 'max', 'min', 'maximum', 'minimum', 'of', 'kya', 'kitna', 'it', 'its']);
  if (wantsAllSpecs || (aspect && (namedForSpecs || asksAboutIt))) {
    const subject = namedForSpecs ?? (state.lastMachineId ? indexedMachines.find((m) => m.id === state.lastMachineId) : undefined);
    if (subject) {
      const specs = machineSpecs(subject);
      /* A rate in the value ("20 pcs/min", "700 B/H") is a speed even when the label doesn't say so. */
      const isRate = (value: string) => /\/\s?(min|minute|hour|hr|h)\b|per (min|minute|hour)|b\/h|cuts|cycles/i.test(value);
      const matching = aspect && !wantsAllSpecs
        ? specs.filter(([label, value]) => aspect[1].some((word) => label.toLowerCase().includes(word)) || (aspect[1].includes('speed') && isRate(value)))
        : specs;
      const shown = (matching.length ? matching : specs).slice(0, 8);
      const pdf = getCatalogueDocument(subject.id);
      return {
        text: shown.length
          ? `**${subject.name}**${matching.length || wantsAllSpecs ? '' : ' (that exact figure isn’t listed; here’s what is)'}\n${shown.map(([label, value]) => `• **${label}:** ${value}`).join('\n')}${pdf ? '\n\nThe full technical sheet is in the PDF on its page.' : ''}`
          : `Sai’s catalogue doesn’t list detailed specs for **${subject.name}** yet. The team shares the full sheet on request.`,
        cards: [toMachineCard(subject)],
        suggestions: [{ label: 'What else do I need with it?' }, { label: 'Talk to the Sai team' }],
        state: { ...state, advisorActive: false, lastMachineId: subject.id, lastCategorySlug: subject.categorySlug, lastIntent: 'machine', lastQuery: raw },
      };
    }
  }

  /* A price question about a named machine: answer, and show the machine. */
  if (hasAny(cleaned, ['price', 'pricing', 'cost', 'quotation', 'quote', 'rate'])) {
    const machine = namedMachine(cleaned);
    const faq = getMachineFaqAnswer(cleaned);
    if (machine && faq) {
      const card = toMachineCard(machine);
      return {
        text: `${faq}\n\nAdd **${machine.name}** to your job ticket and the Sai team will come back with a figure for your setup.`,
        cards: [card],
        suggestions: [{ label: `Add it to my job ticket`, addToEnquiry: [card] }, { label: 'Talk to the Sai team' }],
        state: { ...state, advisorActive: false, lastMachineId: machine.id, lastCategorySlug: machine.categorySlug, lastIntent: 'machine', lastQuery: raw },
      };
    }
  }
  return null;
};

const greetingForNow = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};

/* Small touches after the answer is chosen. */
const polish = (reply: ChatbotReply, corrected: string | null): ChatbotReply => {
  let text = reply.text;
  if (reply.contactActions && new Date().getDay() === 0) {
    text += '\n\nIt’s Sunday, so the team will pick this up on Monday. WhatsApp is the quickest way to reach them.';
  }
  if (text.startsWith('Hi, I’m Sai.')) text = text.replace('Hi, I’m Sai.', `${greetingForNow()}, I’m Sai.`);
  if (corrected) text = `_Reading that as “${corrected}”._\n${text}`;
  return { ...reply, text };
};

export const getChatbotReply = (query: string, state: ChatbotSessionState = {}): ChatbotReply => {
  const { text: cleaned, corrected } = understand(query);
  const correctedNote = corrected && cleaned ? cleaned : null;
  const smart = cleaned ? smartReply(query, cleaned, state) : null;
  return polish(smart ?? coreReply(cleaned || query, state), correctedNote);
};

/** Live type-ahead and menu search: the machines a query is heading towards.
    Plurals are folded ("cartons" → "carton"), and a job word with no machine
    of that name ("cartons", "books") falls back to the machines for that job. */
export const quickMatches = (query: string, limit = 3): MachineCard[] => {
  const normalized = normalize(query);
  if (normalized.length < 2) return [];
  const singular = normalized.split(' ').map((word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word)).join(' ');
  const seen = new Set<string>();
  const picks: SearchableMachine[] = [];
  const add = (machines: SearchableMachine[]) => machines.forEach((machine) => {
    if (!seen.has(machine.id)) { seen.add(machine.id); picks.push(machine); }
  });

  add(searchMachines(singular, productionMachines, limit).filter((result) => result.score >= 40).map((result) => result.machine));
  if (picks.length < limit) {
    const useCase = useCaseMap.find(({ keywords }) => hasAny(normalized, keywords) || hasAny(singular, keywords));
    if (useCase) add(searchMachines(useCase.search, productionMachines, limit).map((result) => result.machine));
  }
  return picks.slice(0, limit).map((machine) => toMachineCard(machine));
};
