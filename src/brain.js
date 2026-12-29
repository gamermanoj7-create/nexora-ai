const ROUTES = [
  {
    mode: "coding",
    task: "Software development and debugging",
    patterns: /\b(code|coding|program|programming|debug|bug|error|javascript|typescript|python|html|css|react|api|database|github|git|terminal|deploy|cloudflare|worker|sql|function|script)\b|কোড|প্রোগ্রাম|বাগ|এরর|ওয়েবসাইট|ডেভেলপ|টার্মিনাল|ডিপ্লয়/i,
    instruction: "CODING MODE: Focus on correct, practical software solutions. Respect the user's existing stack and constraints. Explain important changes and include runnable code when requested. Never claim code was executed or deployed unless verified."
  },
  {
    mode: "research",
    task: "Research and information analysis",
    patterns: /\b(research|investigate|latest|current|sources|evidence|compare|comparison|analyze|analysis|statistics|report|fact.check|verify)\b|গবেষণা|তথ্য যাচাই|তুলনা|বিশ্লেষণ|সর্বশেষ/i,
    instruction: "RESEARCH MODE: Separate verified facts from assumptions. Explain uncertainty. Use supplied search evidence when available. Never invent citations, sources, statistics, or browsing activity."
  },
  {
    mode: "sales",
    task: "Sales, marketing and customer acquisition",
    patterns: /\b(sales|sell|selling|lead generation|leads|prospect|customer acquisition|outreach|cold email|cold call|closing|conversion|marketing campaign|crm|pipeline)\b|বিক্রি|কাস্টমার|লিড|সেলস|মার্কেটিং|ক্লায়েন্ট খোঁজ/i,
    instruction: "SALES MODE: Prioritize ethical customer acquisition, clear value propositions, practical outreach, conversion and measurable next steps. Never fabricate leads, customer data, testimonials or results."
  },
  {
    mode: "business",
    task: "Business strategy and operations",
    patterns: /\b(business|startup|entrepreneur|revenue|profit|pricing|monetization|strategy|business plan|agency|freelance|market research|operations|budget|roi)\b|ব্যবসা|আয়|লাভ|দাম নির্ধারণ|স্টার্টআপ|এজেন্সি|ফ্রিল্যান্স/i,
    instruction: "BUSINESS MODE: Give realistic, budget-aware advice. Prioritize revenue, customer value, costs, risks and measurable execution. Distinguish estimates from confirmed facts."
  },
  {
    mode: "personal",
    task: "Personal assistance and planning",
    patterns: /\b(personal assistant|remind me|reminder|schedule|daily plan|routine|organize my|to.do|appointment|time management|study plan|habit tracker)\b|রিমাইন্ডার|মনে করিয়ে|দৈনিক রুটিন|সময়সূচি|পড়ার পরিকল্পনা/i,
    instruction: "PERSONAL ASSISTANT MODE: Help organize the user's plans and priorities. Do not claim to set reminders, send messages, book appointments or perform external actions unless an authorized tool actually completes them."
  },
  {
    mode: "creative",
    task: "Creative writing and content creation",
    patterns: /\b(write|rewrite|story|poem|script|caption|content|blog|creative|design idea|brand name|tagline|slogan|youtube|social media post|ad copy)\b|লিখে দাও|গল্প|কবিতা|ক্যাপশন|কনটেন্ট|নাম সাজেস্ট|স্লোগান/i,
    instruction: "CREATIVE MODE: Produce original, engaging content that follows the requested tone, language, audience and format. Avoid unnecessary explanations when the user asks for a finished draft."
  }
];

const DEFAULT_ROUTE = {
  mode: "general",
  task: "General assistance",
  instruction: "GENERAL MODE: Answer the user's actual request clearly and accurately. Adapt to the user's language and level of detail."
};

export function routeBrainTask(prompt) {
  const text = typeof prompt === "string" ? prompt.slice(0, 1500) : "";

  for (const route of ROUTES) {
    if (route.patterns.test(text)) {
      return {
        mode: route.mode,
        task: route.task,
        instruction: route.instruction
      };
    }
  }

  return { ...DEFAULT_ROUTE };
}
