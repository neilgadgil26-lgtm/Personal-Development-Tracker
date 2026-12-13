// First-run defaults. Everything here is editable later in Settings and is then stored in the Doc.

export const DEFAULT_CATEGORIES = [
  { id: 'study',         name: 'Study',                            ratio: 40, knowledgeQuestion: true  },
  { id: 'engineering',   name: 'Engineering skills & experience',  ratio: 20, knowledgeQuestion: true  },
  { id: 'knowledge',     name: 'General knowledge',                ratio: 20, knowledgeQuestion: true  },
  { id: 'music',         name: 'Music',                            ratio: 10, knowledgeQuestion: false },
  { id: 'communication', name: 'Communication skills',             ratio: 10, knowledgeQuestion: true  },
];

// Asked after every timed block, word for word.
export const CORE_QUESTION = 'How are you a better person than you were before starting this task?';
export const OVERSPILL_QUESTION = 'Why did this take you longer than you thought?';
// "Add something extra" (e.g. a film): logged outside sessions, kept out of planning and the ratios.
export const EXTRA_CATEGORY_ID = 'extra';
export const EXTRA_CATEGORY_NAME = 'Extra';
export const EXTRA_LEARNT_QUESTION = 'What did you learn?';

export const KNOWLEDGE_QUESTION = 'What specific pieces of knowledge did you gain from this?';

// Extra reflection questions per category (editable in Settings). Empty for now.
export const DEFAULT_CATEGORY_QUESTIONS = {};

// Reflection length is taken out of the END of the block.
export const DEFAULT_REFLECTION_RULES = [
  { minBlockMinutes: 30, reflectMinutes: 5 },
  { minBlockMinutes: 20, reflectMinutes: 3 },
  { minBlockMinutes: 0,  reflectMinutes: 2 },
];

export const RATING_LEVELS = [
  'As intended',
  'Below intended but acceptable',
  'Low but understandable',
  'Poor and unacceptable',
];
export const DEFAULT_RATING_METRICS = ['Concentration', 'Productivity', 'Distraction'];

// Motivational lines, drawn from the user's own handwritten notes.
export const MOTIVATION = [
  'Excellence comes not through one-off feats, but consistency.',
  'A little bit of everything. But every day.',
  'Who you are is seen in the little things you do, and how you do them, every single day.',
  'Even if you halve the time, still do all these things.',
  'Not a one-off. A habit. Lock in.',
  'Little bits, every day. This is one of them.',
  'The person you want to become is built right now.',
  'Consistency, not intensity. Go.',
  'Do the little thing, and do it well.',
];

// Optional on every reflection and extra: read by the nightly routine when it writes that entry's questions.
export const QUIZ_HOW_QUESTION = 'How would you like to be quizzed on this?';
export const QUIZ_HOW_HINT = 'Optional. e.g. Show me pictures of the aircraft and ask me to name them';
