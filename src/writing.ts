/**
 * Writing for AI apps (G1-310): the mechanical checks of the writing
 * standard in docs/writing-for-ai-apps.md, which the tests run over every
 * text an AI app reads. Each check finds what a text says that the standard
 * rules out: a length over its budget, history, a reference, a hash, a date,
 * a dash, an American spelling, a second word for the person, or a sentence
 * said twice.
 */

/** Length budgets, in characters, for each kind of text an AI app reads */
export const AI_TEXT_BUDGETS = Object.freeze({
  /**
   * The standing rules, each environment's filled version, with the memory
   * switch's built-in line in for an app whose switch is on (CLK-615)
   */
  rules: 2_700,
  /** The MCP server's instructions */
  serverInstructions: 3_000,
  /** One tool's description, without its fields */
  toolDescription: 800,
  /** One field's description */
  fieldDescription: 300,
  /**
   * get_context's text before the playbook's own content, the memory
   * switch's line in its rules included (CLK-615), and who the agent works
   * for (CLK-619)
   */
  contextHead: 3_250,
  /** One topic of the guide */
  guideTopic: 4_000,
  /** One line of the session start, such as what waits for the app */
  sessionStartLine: 600,
  /** One tool reply's fixed message */
  reply: 600,
  /** The line the per-prompt hook and every tool reply add */
  promptLine: 300,
  /** The repo's AGENTS.md, which every coding session loads (CLK-407) */
  repoGuide: 20_000,
});

export type AiTextBudget = keyof typeof AI_TEXT_BUDGETS;

/**
 * Each part of an MCP tool's description, and of a sync script command's
 * help, at most (G1-309): what it does, its fields and the limits that make a
 * call valid or safe, before the line naming its topic in the guide
 */
export const DOC_PARTS = Object.freeze({
  does: 200,
  fields: 210,
  limits: 280,
});

/** One text an AI app reads, as a test gathers it */
export interface AiText {
  /** What it is, such as "tool write_ticket" or "the setup skill" */
  id: string;
  /** The text as an app reads it */
  text: string;
  /** The budget it keeps within, when its kind has one */
  budget?: AiTextBudget;
  /** A field's description may show a date's format, such as 2026-10-20 */
  formatExamples?: boolean;
  /**
   * Texts built from one source for places no app reads together, such as a
   * project's block in a repo and the same project's session start, share
   * it, so the duplicate check counts a sentence in them once
   */
  source?: string;
  /**
   * Text this one carries from sources gathered on their own, such as the
   * standing rules (G1-309) or where documents go (G1-321): checked there,
   * so nothing in it counts here again, though its length does
   */
  includes?: string | readonly string[];
}

/** A text's own words, without what it carries from sources checked on their own */
function ownText(text: AiText): string {
  const carried =
    typeof text.includes === "string" ? [text.includes] : (text.includes ?? []);
  return carried.reduce((own, part) => own.split(part).join("\n"), text.text);
}

export type FindingRule =
  | "budget"
  | "history"
  | "reference"
  | "hash"
  | "date"
  | "dash"
  | "spelling"
  | "glossary"
  | "duplicate";

/** One way a text breaks the standard */
export interface Finding {
  /** The text's id, or for a duplicate the ids of every text that says it */
  text: string;
  rule: FindingRule;
  /** What matched, as the checks write it: lower case, or the sentence */
  match: string;
  /** How many times it matched, or for a budget the text's length */
  count: number;
}

/** History an app can't act on: compatibility notes and ticket trails */
const HISTORY = /\b(still works?|still accepted|older|since G1-)/gi;

/** A ticket or change number: G1-152, CL-123 or #123 */
const REFERENCE = /\b[A-Z][A-Z0-9]{0,3}-\d{1,5}\b|(?<![\w&])#\d{1,6}\b/g;
/** Names of standards that look like references, such as SHA-256 */
const NOT_A_REFERENCE = /^(?:SHA|UTF|ISO|RFC|TLS|HTTP|ES|RS|PS|HS)-\d+$/;

/** A run of hex an app can't act on: a commit, a release or a hash */
const HASH = /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,}\b/g;
const UUID =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

const MONTHS =
  "Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";
/** A date in words, such as 9 Nov 2026 or November 2026 */
const WORD_DATE = new RegExp(
  `\\b(?:\\d{1,2} (?:${MONTHS}) \\d{4}|(?:${MONTHS}) \\d{4})\\b`,
  "g",
);
/** A date in figures, such as 2026-11-09 */
const ISO_DATE = /\b\d{4}-\d{2}-\d{2}\b/g;

const DASH = /[–—]/g;

/** American spellings, each with its British one in the standard */
const AMERICAN = [
  "color",
  "colors",
  "behavior",
  "behaviors",
  "favorite",
  "favorites",
  "center",
  "centers",
  "canceled",
  "canceling",
  "catalog",
  "catalogs",
  "license",
  "organization",
  "organizations",
  "organize",
  "organized",
  "prioritize",
  "prioritized",
  "recognize",
  "recognized",
  "summarize",
  "summarized",
  "customize",
  "customized",
  "analyze",
  "analyzed",
  "realize",
  "minimize",
  "normalize",
  "normalized",
  "optimize",
  "authorize",
  "authorized",
  "authorization",
  "finalize",
  "serialize",
  "apologize",
  "emphasize",
  "utilize",
];
const SPELLING = new RegExp(`\\b(?:${AMERICAN.join("|")})\\b`, "gi");

/**
 * The words one glossary retires, in what people and agents read alike
 * (G1-319), each with the word that takes its place, as the glossary in
 * docs/writing-for-ai-apps.md says, and the reader it's retired for where
 * it's only one (CLK-411). The writing test finds them in what agents read,
 * and the people's words test in the web app, the site and the emails.
 */
export const RETIRED_WORDS = Object.freeze([
  { word: "user", say: "the person" },
  { word: "owner", say: "the person, apart from a team's owner" },
  { word: "Everywhere", say: "Personal context" },
  // The place's third name, which read as a list of everything (CLK-474)
  {
    word: "All projects",
    say: "Personal context, or Team context for a team's",
  },
  {
    word: "playbook",
    say: "Personal context, a project, or your context for preferences, skills and notes together",
  },
  { word: "ticket", say: "a task" },
  // A doc's labels were its tags until one word took both (CLK-499)
  { word: "tag", say: "a label" },
  { word: "AI app", say: "an agent", reader: "agents" },
  {
    word: "app",
    say: "your AI, an AI app or the agent's own name, by the moment",
    reader: "people",
  },
  { word: "AI inbox", say: "an agent's inbox" },
  { word: "Inboxes", say: "Home, or Agent inboxes" },
  // Home took the person's inbox's place (CLK-558)
  { word: "My inbox", say: "Home, or Needs you on Home" },
  { word: "Agents' inboxes", say: "Agent inboxes" },
  { word: "connection", say: "an agent" },
  { word: "workspace", say: "a team, or nothing" },
  { word: "suggestion", say: "a change" },
  // A change is never a proposal, as the glossary says (CLK-640)
  { word: "proposal", say: "a change" },
  // What Context Locker tells agents has names of its own (CLK-640)
  {
    word: "system prompt",
    say: "Context Locker's instructions, the standing rules or the guide",
  },
  { word: "system skill", say: "the guide" },
  { word: "persona", say: "nothing, as it was never built" },
  // A doc's one line is its description, as a skill's is (CLK-524)
  { word: "summary", say: "a description, for a doc's one line" },
  // Add's one + took the bolt's place (CLK-577), and what it sends is a
  // request to the person's agents (CLK-589)
  { word: "Capture", say: "New request, or a request" },
  { word: "quick note", say: "a request" },
  // The tab of facts and preferences is Instructions, which was About and
  // Preferences before it, and its two parts are Facts and Preferences, where
  // About named the facts' (CLK-616, CLK-629)
  { word: "Preferences tab", say: "Instructions" },
  { word: "About tab", say: "Instructions" },
  // A file's or a link's longer text is its readme, which was its About
  // (CLK-629)
  { word: "About this file", say: "a readme" },
  {
    word: "About me",
    say: "Facts, or whose facts: mine, the team's or this project's",
  },
  { word: "About fact", say: "a fact" },
  // A task's finish line is its definition of done, which was its Done when
  // (CLK-657); a task's text with an older heading still counts
  { word: "Done when", say: "definition of done" },
] as const);

/**
 * A bare app: one with no word before it that says which, such as AI, web,
 * phone or notes, and never an address such as app.context.locker or a flag
 * such as --app
 */
const BARE_APP =
  /(?<!\b(?:AI|web|desktop|mobile|phone|authenticator|notes)\s+)(?<!-)\bapps?\b(?!\.\w)/gi;

/** Owner as a team's role: the team's owner, or beside admins */
const TEAM_OWNER = [
  /\bteams?(?:'s|')?\s+owners?\b/gi,
  /\bowners?(?:,\s*|\s+(?:and|or)\s+)(?:the\s+|an?\s+)?admins?\b/gi,
  /\badmins?(?:,\s*|\s+(?:and|or)\s+)(?:the\s+|an?\s+)?owners?\b/gi,
];

/**
 * How often prose uses each retired word. Owner counts only where it isn't a
 * team's role. Playbook counts wherever it's said, My playbook, a team's and
 * a tool's or field's name such as include_my_playbook included (CLK-360).
 * Everywhere and All projects count as the place, with their capitals;
 * everywhere and all projects as plain words stay (CLK-474). Inboxes counts
 * as the inbox page's old name, with its capital; inboxes as a plain word
 * stays (CLK-362), and My inbox, with its capital, as the name of what
 * Home took the place of (CLK-558). AI app counts for agents, and a bare app for people
 * (CLK-411). Summary counts as a doc's one line, never as a summary of
 * something or a diff's (CLK-524), nor as the summary email, daily or weekly
 * (CLK-537). Preferences counts as the tab's old name only beside tab or in
 * the list of tabs, as Preferences names one of Instructions' parts. About
 * counts only where it named the tab, a file's or a link's readme or the
 * facts, so About in its everyday sense stays, such as what a decision is
 * about (CLK-616, CLK-629).
 */
export function retiredWords(
  prose: string,
  /** People read the word that fits the moment, and agents keep agent */
  reader: "people" | "agents" = "agents",
): Map<string, number> {
  const counts = new Map<string, number>();
  const count = (word: string, pattern: RegExp, text = prose) => {
    for (const _ of text.matchAll(pattern))
      counts.set(word, (counts.get(word) ?? 0) + 1);
  };
  count("user", /\busers?(?:'s|s')?\b/gi);
  count(
    "owner",
    /\bowners?(?:'s|s')?\b/gi,
    TEAM_OWNER.reduce((text, role) => text.replace(role, " "), prose),
  );
  count("Everywhere", /\bEverywhere\b/g);
  count("All projects", /\bAll projects\b/g);
  // Playbook is retired everywhere people and agents read it (CLK-360)
  count("playbook", /\b\w*playbooks?\w*\b/gi);
  count("ticket", /\b\w*tickets?\w*\b/gi);
  // A label, on a task or a doc, never a tag (CLK-499)
  count("tag", /\b(?:un)?tag(?:s|ged)?\b/gi);
  if (reader === "agents") count("AI app", /\bAI\s+apps?(?:'s|s')?\b/gi);
  else count("app", BARE_APP);
  count("AI inbox", /\bAI\s+inbox(?:es|'s)?\b/gi);
  count("Inboxes", /\bInboxes\b/g);
  count("My inbox", /\bMy inbox\b/g);
  count("Agents' inboxes", /\bagents['’]\s+inbox(?:es)?\b/gi);
  count("connection", /\bconnections?(?:'s|s')?\b/gi);
  count("workspace", /\bworkspaces?(?:'s|s')?\b/gi);
  count("suggestion", /\bsuggestions?\b/gi);
  count("proposal", /\bproposals?(?:'s|s')?\b/gi);
  count("system prompt", /\bsystem prompts?\b/gi);
  count("system skill", /\bsystem skills?\b/gi);
  count("persona", /\bpersonas?\b/gi);
  // What the + sends is a request to the person's agents (CLK-589)
  count("quick note", /\bquick\s+notes?\b/gi);
  // A doc's one line, never a summary of something, such as of changes, a
  // diff's or HTML's summary element (CLK-524), nor the summary email, daily
  // or weekly (CLK-537)
  count(
    "summary",
    /(?<!\bdiff\s|<\/?|\b(?:daily|weekly)\s)\bsummar(?:y|ies)\b(?!\s+(?:of|emails?)\b)/gi,
  );
  // Instructions took the tab's place, which About had taken, and Facts the
  // facts' part's (CLK-616, CLK-629)
  count("Preferences tab", /\bPreferences tabs?\b|\bDocs, Preferences\b/g);
  count(
    "About tab",
    /\bAbout(?:'s)? tabs?\b|\b(?:parts? of|in|on|under|Open) About\b|\bAbout's (?:two|first|second|other) parts?\b|\bDocs, About\b/g,
  );
  // A file's or a link's readme, which was its About (CLK-629)
  count(
    "About this file",
    /\bAbout this (?:file|link)\b|\b(?:its|a link's|a file's|Proposed) About\b/g,
  );
  count("About me", /\bAbout (?:me|this project|the (?:team|person))\b/g);
  count("About fact", /\bAbout facts?\b/g);
  // As the name of a task's finish line, with its capital, so done when as
  // plain words stays (CLK-657)
  count("Done when", /\bDone when\b/g);
  return counts;
}

/** Text that isn't prose: code spans, code blocks and addresses */
function prose(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`\n]*`/g, " ")
    .replace(/\bhttps?:\/\/\S+/g, " ")
    .replace(/\]\([^)\s]*\)/g, "]")
    .replace(/\b[\w.-]+\/[\w./-]+/g, " ");
}

function countMatches(
  text: string,
  pattern: RegExp,
  normalise: (match: string) => string | undefined,
) {
  const counts = new Map<string, number>();
  for (const found of text.matchAll(pattern)) {
    const key = normalise(found[0]);
    if (key !== undefined) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/** What one text breaks of the standard, apart from duplicates across texts */
export function checkAiText(text: AiText): Finding[] {
  const findings: Finding[] = [];
  const add = (rule: FindingRule, counts: Map<string, number>) => {
    for (const [match, count] of counts)
      findings.push({ text: text.id, rule, match, count });
  };
  if (
    text.budget !== undefined &&
    text.text.length > AI_TEXT_BUDGETS[text.budget]
  ) {
    findings.push({
      text: text.id,
      rule: "budget",
      match: text.budget,
      count: text.text.length,
    });
  }
  const own = ownText(text);
  const words = prose(own);
  add(
    "history",
    countMatches(words, HISTORY, (match) => match.toLowerCase()),
  );
  add(
    "reference",
    countMatches(words, REFERENCE, (match) =>
      NOT_A_REFERENCE.test(match) ? undefined : match,
    ),
  );
  add(
    "hash",
    countMatches(words.replace(UUID, " "), HASH, () => "a hash"),
  );
  add(
    "date",
    countMatches(words, WORD_DATE, (match) => match),
  );
  if (!text.formatExamples)
    add(
      "date",
      countMatches(words, ISO_DATE, (match) => match),
    );
  add(
    "dash",
    countMatches(own, DASH, (match) => (match === "—" ? "em dash" : "en dash")),
  );
  add(
    "spelling",
    countMatches(words, SPELLING, (match) => match.toLowerCase()),
  );
  add("glossary", retiredWords(words));
  return findings;
}

/**
 * A text's sentences as the duplicate check compares them: code blocks and
 * Markdown's marks taken off, in lower case, with sentences of fewer than
 * six words left out, as short ones such as "Read it with read_note." recur
 * by design.
 */
export function sentencesOf(text: string): string[] {
  const sentences: string[] = [];
  for (const rawLine of text.replace(/```[\s\S]*?```/g, "").split("\n")) {
    const line = rawLine
      .replace(/^\s*(?:#{1,6}\s+|[-*+]\s+(?:\[[ x]\]\s+)?|\d+\.\s+|>\s+)/, "")
      .replace(/\|/g, " ")
      .replace(/\*\*|__|`/g, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .trim();
    if (!line) continue;
    for (const piece of line.split(/(?<=[.!?:;])\s+(?=[A-Z"'(])/)) {
      const sentence = piece
        .replace(/\s+/g, " ")
        .replace(/[.!?:;,]+$/, "")
        .trim()
        .toLowerCase();
      if (sentence.split(" ").length >= 6) sentences.push(sentence);
    }
  }
  return sentences;
}

/**
 * Every sentence said more than once, in one text or across several. Texts
 * that share a source count as one, by the most times any of them says it.
 */
export function duplicateSentences(texts: AiText[]): Finding[] {
  const seen = new Map<
    string,
    { ids: Set<string>; bySource: Map<string, number> }
  >();
  for (const text of texts) {
    const inThis = new Map<string, number>();
    for (const sentence of sentencesOf(ownText(text))) {
      inThis.set(sentence, (inThis.get(sentence) ?? 0) + 1);
    }
    for (const [sentence, count] of inThis) {
      const entry = seen.get(sentence) ?? {
        ids: new Set<string>(),
        bySource: new Map(),
      };
      const source = text.source ?? text.id;
      entry.ids.add(text.id);
      entry.bySource.set(
        source,
        Math.max(entry.bySource.get(source) ?? 0, count),
      );
      seen.set(sentence, entry);
    }
  }
  const findings: Finding[] = [];
  for (const [sentence, { ids, bySource }] of seen) {
    const count = [...bySource.values()].reduce((sum, n) => sum + n, 0);
    if (count > 1) {
      findings.push({
        text: [...ids].sort().join(" + "),
        rule: "duplicate",
        match: sentence,
        count,
      });
    }
  }
  return findings;
}

/** Every finding across a set of texts */
export function checkAiTexts(texts: AiText[]): Finding[] {
  return [...texts.flatMap(checkAiText), ...duplicateSentences(texts)];
}

/** A finding's key in a baseline: a duplicate is the same sentence wherever it moves */
export function findingKey(
  finding: Pick<Finding, "text" | "rule" | "match">,
): string {
  return finding.rule === "duplicate"
    ? `duplicate\u0000${finding.match}`
    : `${finding.text}\u0000${finding.rule}\u0000${finding.match}`;
}

/** How a set of findings compares with a baseline that may only shrink */
export interface BaselineComparison {
  /** Findings the baseline doesn't hold, or that matched more often than it allows */
  added: Finding[];
  /** Baseline entries no text breaks any more, to take out of it */
  stale: Finding[];
  /** Baseline entries a text now breaks less often, to lower */
  lower: Array<{ entry: Finding; now: number }>;
}

/** Compares findings with a baseline, which only ever shrinks */
export function compareWithBaseline(
  findings: Finding[],
  baseline: Finding[],
): BaselineComparison {
  const allowed = new Map(baseline.map((entry) => [findingKey(entry), entry]));
  const current = new Map(
    findings.map((finding) => [findingKey(finding), finding]),
  );
  const added: Finding[] = [];
  const lower: BaselineComparison["lower"] = [];
  for (const [key, finding] of current) {
    const entry = allowed.get(key);
    if (!entry || finding.count > entry.count) added.push(finding);
    else if (finding.count < entry.count)
      lower.push({ entry, now: finding.count });
  }
  const stale = baseline.filter((entry) => !current.has(findingKey(entry)));
  return { added, stale, lower };
}
