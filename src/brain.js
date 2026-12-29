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

const INTENTS = [
  ["debug", /\b(debug|fix|repair|troubleshoot|solve the bug|error|not working)\b|সমস্যা ঠিক|বাগ ঠিক|কাজ করছে না/i],
  ["compare", /\b(compare|comparison|versus|vs\.?|difference between|pros and cons)\b|তুলনা|পার্থক্য/i],
  ["research", /\b(research|investigate|find out|verify|fact.?check|analyze|analysis)\b|খুঁজে বের|যাচাই|বিশ্লেষণ/i],
  ["create", /\b(create|build|make|develop|generate|design|write|draft)\b|তৈরি কর|বানাও|লিখে দাও|ডিজাইন কর/i],
  ["plan", /\b(plan|roadmap|steps|strategy|schedule|organize)\b|পরিকল্পনা|ধাপে ধাপে|রোডম্যাপ/i],
  ["summarize", /\b(summarize|summary|shorten|key points)\b|সারাংশ|সংক্ষেপে/i],
  ["explain", /\b(explain|what is|how does|why does|meaning of|define)\b|ব্যাখ্যা|মানে কী|কেন হয়|কীভাবে/i],
  ["recommend", /\b(recommend|suggest|best option|which one|what should i)\b|পরামর্শ|কোনটা ভালো|কী করা উচিত/i]
];

function detectIntent(text) {
  for (const [intent, pattern] of INTENTS) {
    if (pattern.test(text)) return intent;
  }
  return "answer";
}

function detectComplexity(text, intent) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const multiStep = /\b(and then|also|additionally|step by step|complete|full|end.to.end|multiple|all.in.one)\b|এবং|তারপর|একসাথে|সম্পূর্ণ|সবগুলো|ধাপে ধাপে/i.test(text);
  const complexDomain = /\b(architecture|integrate|integration|deploy|migration|automation|business plan|strategy|system|workflow|debug|optimize)\b|আর্কিটেকচার|ইন্টিগ্রেশন|অটোমেশন|সিস্টেম|ওয়ার্কফ্লো/i.test(text);

  if (words > 100 || (multiStep && complexDomain) || (words > 45 && multiStep)) {
    return "complex";
  }
  if (words > 25 || multiStep || complexDomain || ["compare", "research", "plan", "debug"].includes(intent)) {
    return "medium";
  }
  return "simple";
}

function buildPlan(mode, intent, complexity) {
  const steps = [];

  steps.push("Understand the user's actual goal and constraints.");

  if (intent === "debug" || mode === "coding") {
    steps.push("Inspect the relevant technical context and identify the safest solution.");
    steps.push("Provide the implementation and explain how to validate it.");
  } else if (mode === "research" || intent === "research" || intent === "compare") {
    steps.push("Identify the important facts and evidence needed.");
    steps.push("Separate verified information from uncertainty and compare findings.");
  } else if (mode === "business" || mode === "sales") {
    steps.push("Assess the target customer, value, costs and practical constraints.");
    steps.push("Develop realistic actions and measurable next steps.");
  } else if (mode === "personal" || intent === "plan") {
    steps.push("Organize the task into clear priorities and manageable steps.");
  } else if (mode === "creative" || intent === "create") {
    steps.push("Match the requested audience, language, tone and format.");
    steps.push("Create the requested output and check it against the brief.");
  } else {
    steps.push("Select the most relevant knowledge and solve the request directly.");
  }

  if (complexity === "complex") {
    steps.push("Review the result for missing requirements, risks and consistency.");
  }

  steps.push("Check that the response addresses every important part of the user's request.");

  return steps;
}

function buildVerificationChecklist(mode, intent) {
  const checks = [
    "Answer the latest request and respect its constraints.",
    "Check factual consistency; do not invent evidence, sources or completed actions.",
    "If information is uncertain or missing, state the limitation clearly."
  ];

  if (mode === "coding" || intent === "debug") {
    checks.push("Check code for likely syntax, compatibility and security problems; distinguish tested code from untested code.");
  }

  if (mode === "business" || mode === "sales") {
    checks.push("Check feasibility, costs, customer value and measurable outcomes.");
  }

  if (mode === "research" || intent === "research" || intent === "compare") {
    checks.push("Separate supplied evidence from assumptions and identify unsupported claims.");
  }

  return checks;
}

function buildRecoveryStrategy(selectedTools) {
  if (selectedTools.includes("web_search")) {
    return "If Web Search fails or returns no useful evidence, continue only where safe, disclose that current evidence is unavailable, and never fabricate sources or search results.";
  }

  return "If context is insufficient, explain what is missing and ask one focused question; do not guess critical details.";
}

export function analyzeBrainTask(prompt, options = {}) {
  const text = typeof prompt === "string" ? prompt.slice(0, 1500).trim() : "";

  const route = ROUTES.find(item => item.patterns.test(text)) || DEFAULT_ROUTE;
  const intent = detectIntent(text);
  const complexity = detectComplexity(text, intent);
  const searchEnabled = options.searchEnabled === true;
  const selectedTools = searchEnabled ? ["web_search"] : [];
  const plan = buildPlan(route.mode, intent, complexity);
  const verificationChecklist = buildVerificationChecklist(route.mode, intent);
  const recoveryStrategy = buildRecoveryStrategy(selectedTools);
  const strategy = complexity === "complex" ? "plan_execute_verify" : "guided_response";

  return {
    mode: route.mode,
    task: route.task,
    instruction: `${route.instruction}\n\nORCHESTRATION: Follow the task plan in order. Verify the completed answer against the checklist. Do not reveal private chain-of-thought; provide concise conclusions and relevant validation only. If a tool fails, follow the recovery strategy and disclose limitations.`,
    intent,
    complexity,
    confidence: text ? (route.mode === "general" ? 0.65 : 0.85) : 0,
    plan,
    selectedTools,
    toolStatus: searchEnabled ? "enabled" : "not_enabled",
    orchestration: {
      strategy,
      executionSteps: plan,
      verificationChecklist,
      recoveryStrategy,
      toolPolicy: {
        availableTools: ["web_search"],
        selectedTools,
        explicitUserOptInRequired: true
      }
    }
  };
}

// Backward-compatible interface for existing integrations.
export function routeBrainTask(prompt) {
  const result = analyzeBrainTask(prompt);
  return {
    mode: result.mode,
    task: result.task,
    instruction: result.instruction
  };
}
