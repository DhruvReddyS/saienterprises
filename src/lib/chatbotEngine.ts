import { companyInfo, consumables, productCategories } from '@/data/products';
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
  return [
    { label: 'Brand', left: left.resolvedBrand, right: right.resolvedBrand },
    { label: 'Stage', left: left.categoryName, right: right.categoryName },
    { label: 'Sizes', left: listOr(left.sizes, 2, 'On request'), right: listOr(right.sizes, 2, 'On request') },
    { label: 'Strengths', left: listOr(left.features, 2, '—'), right: listOr(right.features, 2, '—') },
    { label: 'Best for', left: listOr(left.applications, 2, '—'), right: listOr(right.applications, 2, '—') },
    { label: 'Pairs with', left: listOr(leftDeps, 2, '—'), right: listOr(rightDeps, 2, '—') },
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
const volumeChoices = ['Starter / low volume', 'Regular medium volume', 'High-volume industrial'];
const automationChoices = ['Lower investment manual', 'Semi-automatic', 'Fully automatic'];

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
    return { step: 1, total: ADVISOR_STEPS, question: 'What do you produce most?', choices: applicationChoices };
  }
  if (!advisor.volume) {
    return { step: 2, total: ADVISOR_STEPS, question: 'How much do you run?', choices: volumeChoices };
  }
  if (!advisor.automation) {
    return { step: 3, total: ADVISOR_STEPS, question: 'How automated should it be?', choices: automationChoices };
  }
  return null;
};

/* Alternatives should do the same job: a machine sharing the key name words
   ("perfect binder", "laminator") first, then the same kind, same stage. */
const GENERIC_WORDS = new Set(['machine', 'automatic', 'semi', 'fully', 'auto', 'hpm', 'heavy', 'duty', 'and', 'with', 'the', 'for', 'system']);
const keyWords = (name: string) => normalize(name).split(' ').filter((word) => word.length > 2 && !GENERIC_WORDS.has(word));

const alternativesTo = (machine: SearchableMachine, limit: number) => {
  const words = keyWords(machine.name);
  const sameStage = productionMachines.filter((candidate) => candidate.categorySlug === machine.categorySlug);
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
  const isAutomatic = /automatic|programmable/.test(name) && !isSemi;
  let adjusted = score;
  if (advisor.automation === 'automatic') adjusted += (isAutomatic ? 45 : isSemi ? -15 : 0) + (/fully automatic/.test(name) ? 30 : 0);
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
    const best = searchMachines(stage, productionMachines, 6)
      .filter(({ machine, score }) => score >= 40 && !picked.some((item) => item.id === machine.id))
      .map(({ machine, score }) => ({ machine, score: fitScore(machine, score, advisor) }))
      .sort((a, b) => b.score - a.score)[0];
    if (best) picked.push(best.machine);
  });
  return picked;
};

const describeAdvisor = (advisor: AdvisorRequirements) => {
  const volume = { starter: 'starter-volume', medium: 'medium-volume', high: 'high-volume' }[advisor.volume ?? 'medium'];
  const automation = { manual: 'manual', 'semi-automatic': 'semi-automatic', automatic: 'fully automatic' }[advisor.automation ?? 'semi-automatic'];
  return `${volume}, ${automation} ${advisor.application}`;
};

const advisorReply = (advisor: AdvisorRequirements, state: ChatbotSessionState, query: string): ChatbotReply => {
  const step = nextAdvisorStep(advisor);
  if (step) {
    return {
      text: step.step === 1
        ? 'Three quick questions and I’ll shortlist the machines that fit your floor.'
        : state.advisorActive
          ? 'Got it.'
          : `Let’s find the right setup for **${advisor.application}**. Two quick questions.`,
      advisorStep: step,
      state: { ...state, advisor, advisorActive: true, lastIntent: 'general', lastQuery: query },
    };
  }

  const shortlist = rankForAdvisor(advisor);
  if (!shortlist.length) {
    return {
      text: `I couldn’t match ${advisor.application} to a listed machine. The Sai team configures lines beyond the catalogue, so they’re the right next step.`,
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
    text: `For **${describeAdvisor(advisor)}**, this is the line I’d start with:\n**${shortlist.map((machine) => machine.name).join(' → ')}**\n\nTap **+ Enquiry** on the ones you want. The Sai team confirms capacity and site needs before quoting.`,
    cards: [
      ...shortlist.map((machine, index) => toMachineCard(machine, index === 0 ? 'Best match' : `Step ${index + 1}`)),
      ...companions.slice(0, 1).map((machine) => toMachineCard(machine, 'Add-on')),
    ],
    suggestions: [
      { label: `Add the whole line to my enquiry`, addToEnquiry: lineCards },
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
    text: `${top.description}${top.features?.length ? `\n\n**Highlights:** ${top.features.slice(0, 3).join(' · ')}` : ''}${top.sizes?.length ? `\n**Sizes:** ${top.sizes.slice(0, 4).join(', ')}` : ''}`,
    cards: [
      toMachineCard(top, 'Best match'),
      ...companions.slice(0, 2).map((machine) => toMachineCard(machine, 'Completes the line')),
      ...related.slice(0, 1).map((machine) => toMachineCard(machine, 'Alternative')),
    ],
    suggestions: [{ label: 'What else do I need with it?' }, { label: 'Show similar machines' }],
    state: { ...state, lastMachineId: top.id, lastCategorySlug: top.categorySlug },
  };
};

/* The machine a question is about, if it names one: an exact name inside the
   question wins, otherwise search whatever is left once the question words go. */
const QUESTION_WORDS = new Set(['what', 'else', 'do', 'i', 'need', 'with', 'it', 'goes', 'go', 'pair', 'pairs', 'complete', 'line', 'workflow', 'a', 'an', 'the', 'for', 'this', 'that', 'before', 'after', 'my', 'dependencies', 'should', 'buy', 'along', 'machine']);
const namedMachine = (normalized: string) => {
  const padded = ` ${normalized} `;
  const exact = productionMachines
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

export const getChatbotReply = (query: string, state: ChatbotSessionState = {}): ChatbotReply => {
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
