// The words compiled into every AI app's files. Agents read these, so they
// stay short and plain, and none of them may look like prompt injection.
import { BLOCK_END, BLOCK_START } from "./blocks.js";
import { firstSentence } from "./first-sentence.js";
import { plainMarkdown } from "./markdown.js";
import { oneAppPlace } from "./one-app-places.js";
import { injectionMatches } from "./threats.js";
import type {
  DocsHome,
  DocsLocation,
  ItemRef,
  PreferenceInput,
  StartHereInput,
  WorkPlace,
} from "./types.js";

export { plainMarkdown };

/** The most Start here entries a project's block or session-start output lists. */
export const START_HERE_MOST = 10;

/**
 * Said in a playbook's block when its owner allows personal details in it
 * (G1-246): what apps may keep there. Nothing scans for personal details.
 */
const PERSONAL_DETAILS =
  "This project allows personal details: keep what the user shares about themselves here, health and finances included, and what they share about the people in their life for the help they ask for, noting that they shared it. Don't go looking for more.";

/**
 * How an app asks the user (G1-277): the ask protocol, in at most 120
 * words, so an app that never read the plan asks the same way. Said beside
 * the board rules in get_context and playbook_map, the setup steps and the
 * sync script's tickets help; the standing rules say it in two sentences.
 */
export const ASK_PROTOCOL =
  "Assume first: if a reasonable assumption settles an uncertainty, the result wouldn't change much and no preference says to ask, decide, do the work and record it with write_ticket's assumed. One decision per ask; a task's asks wait together: split compound uncertainties, asking first what unblocks most. Do the reading and attach the evidence; the user decides, never researches. Recommend one decision outcome with why. Use approval for a yes and your_action for a step or its results. Finished work and news go on the task, never in an ask; nothing they must act on goes in a comment. Answer Something else with the work or a revised ask. After the same answer three times, suggest it as a preference.";

export const TEXT = {
  personalDetails: PERSONAL_DETAILS,
  globalTitle: "## Context Locker",
  globalIntro:
    "Your preferences, kept in sync by Context Locker. To change one, edit its line here. The next sync saves your edit in Context Locker, unless it needs approval first.",
  /**
   * The heading over the standing rules, after the global block's intro
   * (G1-309). What follows it, up to the next heading, is Context Locker's
   * own, so an edit there is never read back
   */
  rulesHeading: "### Standing rules",
  /** The AI app's first agent's persona, after the rules (CLK-759, CLK-876) */
  personaHeading: "### Your persona",
  /**
   * The line on the user the agent works for, first under the global block's
   * rules heading and at the head of get_context and a brief: who they are and
   * what to call them, from the name in the profile of the user who connected
   * it (CLK-619), then their time zone and hours (CLK-961), each left out
   * where it isn't known, and null for neither
   */
  workFor: (
    who: { name: string; first: string } | null,
    hours: { timeZone: string; start: string; end: string } | null,
  ): string | null =>
    [
      ...(who ? [`You work for ${who.name}. Call them ${who.first}.`] : []),
      ...(hours
        ? [
            `${who ? "Their" : "The user's"} hours are ${hours.start} to ${hours.end} in ${hours.timeZone}: give and book times by them.`,
          ]
        : []),
    ].join(" ") || null,
  /** The heading over this connection's own preferences, from its memory (G1-299) */
  memoryHeading: "### Your memory",
  /** The intro of OpenClaw's second file, for preferences that didn't fit in USER.md. */
  moreIntro:
    "More of your preferences, kept in sync by Context Locker. To change one, edit its line here. The next sync saves your edit in Context Locker, unless it needs approval first.",
  noPreferences: "No preferences saved yet.",
  /**
   * The heading over the facts, used only when some preferences are facts:
   * Facts and Preferences are the two parts of Instructions, under the block's own
   * place, as the web app names them (CLK-616)
   */
  factsHeading: "### Facts",
  /**
   * The heading over a team's preferences in its project's block, read only
   * there (G1-329), and what it says under it
   */
  teamHeading: (team: string) => `### Team context in ${team}`,
  teamIntro:
    "The team's own, which its owners and admins change in Context Locker. These lines aren't read back, so editing one here changes nothing. Where this project, or the user's own Personal context, has one of the same name, that one applies instead.",
  preferencesHeading: "### Preferences",
  projectTitle: (name: string) => `## Context Locker: ${name}`,
  projectIntro:
    "Preferences for this project, kept in sync by Context Locker and edited here as your own are. Where one has the same name as a general preference, it replaces that one here.",
  personalIntro: (name: string) =>
    `Context Locker preferences for ${name}. Where one has the same name as a general preference, it replaces that one here. These lines aren't in a file you can edit, so to change one, ask the user to edit it in Context Locker.`,
  overflow: (count: number, where: string | null) =>
    count === 1
      ? `1 more preference didn't fit in this file. ${where ? `It's in ${where}.` : "It's in Context Locker."}`
      : `${count} more preferences didn't fit in this file. ${where ? `They're in ${where}.` : "They're in Context Locker."}`,
  leftOut: (count: number) =>
    count === 1
      ? "1 preference was left out of this file because some agents refuse to load files with wording like it. It's in Context Locker."
      : `${count} preferences were left out of this file because some agents refuse to load files with wording like theirs. They're in Context Locker.`,
  /** Ends a preference's line that shows it shortened, to its first sentence or its name (G1-336) */
  shortenedMark: "(shortened)",
  /** How many a file too small for all of them whole shows shortened, and how to read them */
  shortened: (sentences: number, names: number) => {
    const count = sentences + names;
    const them = count === 1 ? "it" : "them";
    const how =
      names === 0
        ? `to ${count === 1 ? "its" : "their"} first sentence`
        : sentences === 0
          ? `to ${count === 1 ? "its" : "their"} name`
          : `${sentences} to their first sentence and ${names} to their name`;
    return `${count === 1 ? "1 preference is" : `${count} preferences are`} shortened here, ${how}, marked (shortened), as this file has no room for ${them} whole. Read ${them} whole with the sync script's \`context <app>\` before work.`;
  },
  /** A project's map: the notes and pointers whose descriptions a new agent reads first */
  startHereHeading: "### Start here",
  /**
   * After the Start here entries: what to do with them, and where the rest of
   * the map is: the sync script's map command in an app's files, which only
   * the sync writes, and the tool over MCP (G1-335)
   */
  onboarding: (reach: Reach) =>
    `Read the Start here descriptions above now, and open an entry only when the work needs it. When the work needs more of the map, ${reach === "sync" ? "run the sync script's `map <app>`" : "call Context Locker's project_map tool if you have it"}.`,
  /** After a note that has no file here, which the reader can open */
  readNote: (reach: Reach) =>
    reach === "sync"
      ? "Read it with the sync script's `notes <app> read`."
      : "Read it with read_note, if you have it.",
  /** After a table, such as a project's lessons, whose rows the reader finds (CLK-636) */
  findRows: (reach: Reach) =>
    reach === "sync"
      ? "Find its rows with the sync script's `table <app>`, action find."
      : "Find its rows with the table tool, action find, if you have it.",
  startHereOverflow: (count: number) =>
    count === 1
      ? "1 more Start here entry didn't fit here. It's in Context Locker."
      : `${count} more Start here entries didn't fit here. They're in Context Locker.`,
  startHereLeftOut: (count: number) =>
    count === 1
      ? "1 Start here entry was left out here because some agents refuse to load files with wording like it. It's in Context Locker."
      : `${count} Start here entries were left out here because some agents refuse to load files with wording like theirs. They're in Context Locker.`,
  /**
   * Where a project's lasting docs go, once a docs home is recorded. With
   * none, a file says nothing: an app that only reads its files couldn't
   * record the answer, so it would ask the user every session
   */
  docsHomeHeading: "### Docs home",
  docsLocationsHeading: "### Documentation locations",
  workPlacesHeading: "### Where work is tracked",
  docsHomePlace: (place: string) =>
    `Keep lasting docs in ${place}, this project's docs home, and add a link for each new one with the sync script's \`notes <app> write\`.`,
  docsHomeNotes:
    "Keep lasting docs in Context Locker Docs, this project's docs home.",
  /**
   * After docsHomeNotes in a project's files: how an agent that reads them
   * saves a lasting doc, as computers keep no copies of notes (CLK-423)
   */
  notesWrite: "Save each with the sync script's `notes <app> write`.",
  /** The same, after a project's documentation locations */
  notesWriteChosen:
    "When the chosen location is Context Locker Docs, save it with the sync script's `notes <app> write`.",
  /** When the docs home's place has wording or an address some apps refuse */
  docsHomeLeftOut:
    "Keep lasting docs in this project's docs home, and add a link for each new one with the sync script's `notes <app> write`. The place is left out here because some agents refuse to load files with wording like it. It's in Context Locker.",
  // A file too full for all of a project names the sync script's commands,
  // which every app that reads it has, as only the sync writes it (G1-335)
  mapNeedsReading:
    "The documentation and work locations didn't fit here. Read them with the sync script's `context <app>` before choosing where to save docs or track work.",
  startHereNeedsReading:
    "Some Start here descriptions didn't fit here. Read them with the sync script's `map <app>` before work, and open the full entries only when needed.",
  tightBlock:
    "The full project didn't fit in this file. Before work, run the sync script's `context <app>` in this project and read all Start here descriptions. Preferences and documentation or work locations omitted here still apply. If you can't fetch them, tell the user what is missing before acting.",
  noRoom:
    "There is no room for a complete Context Locker block in AGENTS.md within the apps' reading limits. The block is not loaded. Before work, run the sync script's `context <app>` in this project and read all Start here descriptions. If you can't fetch them, tell the user what is missing before acting. Text outside the block stays unchanged.",
} as const;

/** How the reader reaches what a line names: an MCP tool, or the sync script's command (G1-335) */
export type Reach = "mcp" | "sync";

const SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const WEB_ADDRESS = /^https?:\/\/[^/?#\s]+\S*$/i;
const UP_A_FOLDER = /(?:^|\/)\.\.(?:[/?#]|$)/;

/**
 * Where a link goes, as a Markdown link's destination: an http or https
 * address, or a path in the repo that stays inside it. Spaces and brackets
 * are percent-encoded so the destination reads as one. Anything else, such
 * as another scheme or an absolute path, is null.
 */
export function linkDestination(url: string): string | null {
  if (url.length === 0 || url.length > 2048 || /[\p{Cc}<>\\]/u.test(url)) {
    return null;
  }
  const web = WEB_ADDRESS.test(url);
  const inRepo =
    !web &&
    !SCHEME.test(url) &&
    !url.startsWith("/") &&
    !url.startsWith("~") &&
    !UP_A_FOLDER.test(url);
  if (!web && !inRepo) return null;
  return url.replace(
    /[ ()]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** A summary that ends a sentence, so another can follow it. */
function sentence(text: string): string {
  const said = plainMarkdown(text);
  return said === "" || /[.!?]$/.test(said) ? said : `${said}.`;
}

/**
 * What a line adds for an address only one app can open, such as "only
 * Claude can open it", so an app reading it knows the others can't (G1-157)
 */
export function oneAppOnly(address: string): string | null {
  const place = oneAppPlace(address);
  return place ? `only ${place.who} can open it` : null;
}

/**
 * A Start here entry as a block lists it. A pointer is its title linked to
 * its address; a note is its title with a word on how to read it. Then its
 * kind and its summary. Null for a pointer whose address a block can't link
 * to. With ids, the line ends with the entry's id, for an app that opens it
 * by its id, as a note in an app's files is (CLK-423).
 */
export function startHereLine(
  entry: StartHereInput,
  options: { ids?: boolean; reach?: Reach } = {},
): string | null {
  const title = plainMarkdown(entry.title);
  const facts = `(${plainMarkdown(entry.kind)})`;
  const id = options.ids ? ` Id: ${entry.id}.` : "";
  if (entry.address !== null) {
    const destination = linkDestination(entry.address);
    if (destination === null) return null;
    // A path in the repo links to its page, which every device opens, and
    // names the path for an agent working in a copy of the repo (CLK-422)
    const page = entry.webAddress ? linkDestination(entry.webAddress) : null;
    if (page !== null && page !== destination) {
      return `- [${title}](${page}) (${plainMarkdown(entry.kind)}, ${plainMarkdown(entry.address)} in the repo): ${plainMarkdown(entry.summary)}${id}`;
    }
    const only = oneAppOnly(entry.address);
    return `- [${title}](${destination}) ${only ? `(${plainMarkdown(entry.kind)}, ${only})` : facts}: ${plainMarkdown(entry.summary)}${id}`;
  }
  const read = entry.table ? TEXT.findRows : TEXT.readNote;
  return `- ${title} ${facts}: ${sentence(entry.summary)} ${read(options.reach ?? "mcp")}${id}`;
}

/**
 * The docs-home rule for a project: where to keep lasting docs, or null when
 * no docs home is recorded. A place a block can't link to, or whose wording
 * looks like prompt injection, is left out and the rule says so.
 */
export function docsHomeRule(home: DocsHome): {
  rule: string | null;
  leftOut: string | null;
} {
  if (home === null) {
    return { rule: null, leftOut: null };
  }
  if (home.kind === "notes") {
    return { rule: TEXT.docsHomeNotes, leftOut: null };
  }
  const destination = linkDestination(home.place);
  const rule =
    destination === null
      ? null
      : TEXT.docsHomePlace(`[${plainMarkdown(home.place)}](${destination})`);
  if (rule === null || injectionMatches(rule).length > 0) {
    return { rule: TEXT.docsHomeLeftOut, leftOut: home.place };
  }
  return { rule, leftOut: null };
}

/** Where new documents go, said once wherever a project's locations are (G1-321) */
export const DOCS_LOCATIONS_RULE =
  "Keep existing documents at their authoritative locations. For a new document, use a location clearly matching its purpose, otherwise the default. If more than one fits, neither a purpose match nor a default exists, or you cannot access the chosen location, ask before saving elsewhere.";

/** What a project with no documentation locations says */
export const NO_DOCS_LOCATIONS =
  "No documentation locations are recorded. Ask the user where to keep new lasting docs.";

/**
 * One location as a line or a list names it: its name, place and purpose,
 * after a full stop in a line of its own and a comma in a list
 */
function locationWords(l: DocsLocation, inList = false): string {
  const destination = l.kind === "notes" ? "Context Locker Docs" : l.place!;
  const only = l.kind === "notes" ? null : oneAppOnly(l.place!);
  const purpose = l.purpose
    ? `${inList ? ", for" : ". For:"} ${plainMarkdown(l.purpose)}`
    : "";
  return `${plainMarkdown(l.name)}${l.is_default ? " (default)" : ""}: ${plainMarkdown(destination)}${only ? ` (${only})` : ""}${purpose}`;
}

/**
 * Where documents go, in one line, as get_context gives it (CLK-782): each
 * location, its place and purpose, the default named. The rule for choosing
 * is the guide's, and the records the map's
 */
export function docsLocationsList(locations: DocsLocation[]): string {
  if (!locations.length) return NO_DOCS_LOCATIONS;
  const each = locations.map((l) =>
    injectionMatches(locationWords(l, true)).length
      ? "a location that needs a human check in project Settings before use"
      : locationWords(l, true),
  );
  return `Documentation locations: ${each.join("; ")}.`;
}

/** Consistent routing for new docs, without moving existing records or granting access. */
export function docsLocationsRule(
  locations: DocsLocation[],
  budget = 3000,
): string {
  const rule = DOCS_LOCATIONS_RULE;
  const lines = locations.map((l) => {
    const line = `- ${locationWords(l)}`;
    return injectionMatches(line).length
      ? "- A location needs a human check in project Settings before use."
      : line;
  });
  if (!locations.length) lines.push(NO_DOCS_LOCATIONS);
  const full = [rule, ...lines].join("\n");
  if (Buffer.byteLength(full, "utf8") <= budget) return full;
  return `${rule}\nThe documentation map is too long for this startup file. Read all locations through Context Locker's project_map or get_context, or ask the user to open project Settings, before choosing where to save.`;
}

/**
 * Where a project's work is tracked, and the rule for choosing, as for docs:
 * existing tickets stay where they are, new ones go to the place matching
 * their purpose or the default, and a doubtful choice waits for the user
 * (G1-151). A place whose line reads like wording aimed at apps waits for
 * the user to check it in Context Locker instead.
 */
export function workPlacesRule(places: WorkPlace[], budget = 3000): string {
  const rule =
    "Keep existing tasks where they're tracked. For new work, use the place clearly matching its purpose, otherwise the default. If more than one fits, none fits and there's no default, or you can't reach the place, ask before choosing.";
  const lines = places.map((place) => {
    const where =
      place.kind === "board"
        ? "Context Locker's board"
        : plainMarkdown(place.address ?? "");
    const line = `- ${plainMarkdown(place.name)}${place.is_default ? " (default)" : ""}: ${where}${place.purpose ? `. For: ${plainMarkdown(place.purpose)}` : ""}`;
    return injectionMatches(line).length
      ? "- A place needs a human check in Context Locker before use."
      : line;
  });
  // The inbox holds decisions only, so news goes on the task (G1-284), and
  // finished work is its outcome, sent with the move to Done (G1-293)
  const online =
    "Read Context Locker's board online with list_tasks over MCP, or the sync script's tasks <app> list command. Change it through write_task or tasks <app> write <request.json>. Take only ready tasks, claim one before work, and never edit a board in synced files. Record news on the task as a comment, and finished work as its outcome with the move to Done, never as an ask: the user's inbox holds decisions only.";
  const full = [
    rule,
    ...lines,
    ...(places.some((place) => place.kind === "board") ? [online] : []),
  ].join("\n");
  if (Buffer.byteLength(full, "utf8") <= budget) return full;
  return `${rule}\nThe list of places is too long for this startup file. Read it through Context Locker's list_tasks, or ask the user, before choosing where new work goes.`;
}

/** A project's Start here entries and docs home, to compile into its block. */
export interface MapPlan {
  startHere: StartHereInput[];
  docsHome: DocsHome;
  docsLocations?: DocsLocation[];
  /** Where the project's work is tracked, when that's recorded */
  workPlaces?: WorkPlace[];
  /** Most bytes the Start here section may take, so preferences keep most of the room */
  startHereBudget: number;
}

/** What the map adds to a block, built before the preferences are fitted. */
interface RenderedMap {
  /** The Start here section and the onboarding line, or nothing */
  startHere: string[];
  /** The docs-home rule, or nothing when none is recorded */
  docsHome: string[];
  items: ItemRef[];
  map: RenderedBlock["map"];
}

const NO_MAP: RenderedMap = {
  startHere: [],
  docsHome: [],
  items: [],
  map: { overflow: [], leftOut: [], docsHomeLeftOut: null },
};

/**
 * The Start here entries a file or get_context lists: the project's lessons
 * note and its memory note first, which count for nothing against the most,
 * then the rest in order, up to START_HERE_MOST, and those left over to count
 * (G1-340, CLK-616)
 */
export function startHereShown<
  T extends Pick<StartHereInput, "lessons" | "memory">,
>(entries: readonly T[]): { listed: T[]; extra: T[] } {
  const first = (entry: T) => entry.lessons === true || entry.memory === true;
  const others = entries.filter((entry) => !first(entry));
  return {
    listed: [
      ...entries.filter((entry) => entry.lessons === true),
      ...entries.filter((entry) => entry.memory === true),
      ...others.slice(0, START_HERE_MOST),
    ],
    extra: others.slice(START_HERE_MOST),
  };
}

/**
 * The map's parts of a block. Every Start here line goes through the same
 * filter that keeps wording like prompt injection out of a shared AGENTS.md,
 * as an AI app may have written it. Entries that fit go in order, up to 10,
 * until the section's budget runs out; the rest are counted in a line.
 */
function renderMap(map: MapPlan | undefined): RenderedMap {
  if (!map) return NO_MAP;
  const { listed, extra } = startHereShown(map.startHere);
  const lines = new Map(
    listed.map((entry) => [
      entry,
      // A note's id, which the notes command reads it by
      startHereLine(entry, { ids: entry.address === null, reach: "sync" }),
    ]),
  );
  const leftOut = listed.filter((entry) => {
    const line = lines.get(entry);
    return !line || injectionMatches(line).length > 0;
  });
  const candidates = listed.filter((entry) => !leftOut.includes(entry));

  const section = (kept: StartHereInput[], overflowCount: number) => {
    const notes = [
      ...(overflowCount > 0 ? [TEXT.startHereOverflow(overflowCount)] : []),
      ...(leftOut.length > 0 ? [TEXT.startHereLeftOut(leftOut.length)] : []),
    ];
    return [
      TEXT.startHereHeading,
      ...(kept.length > 0
        ? [kept.map((entry) => lines.get(entry) ?? "").join("\n")]
        : []),
      ...(notes.length > 0 ? [notes.join("\n")] : []),
    ].join("\n\n");
  };

  const kept: StartHereInput[] = [];
  for (const [index, entry] of candidates.entries()) {
    const remaining = candidates.length - index - 1 + extra.length;
    if (bytes(section([...kept, entry], remaining)) > map.startHereBudget) {
      break;
    }
    kept.push(entry);
  }
  const overflow = [...candidates.slice(kept.length), ...extra];
  const home =
    map.docsLocations === undefined
      ? docsHomeRule(map.docsHome)
      : { rule: docsLocationsRule(map.docsLocations), leftOut: null };
  // With Context Locker Docs as the docs home, an agent that reads these
  // files saves a lasting doc with the notes command
  const rule =
    home.rule !== null &&
    (map.docsHome?.kind === "notes" ||
      map.docsLocations?.some((l) => l.kind === "notes"))
      ? map.docsLocations === undefined
        ? `${home.rule} ${TEXT.notesWrite}`
        : `${home.rule}\n${TEXT.notesWriteChosen}`
      : home.rule;
  return {
    startHere:
      map.startHere.length > 0
        ? [section(kept, overflow.length), TEXT.onboarding("sync")]
        : [],
    docsHome: [
      ...(rule === null
        ? []
        : [
            `${map.docsLocations === undefined ? TEXT.docsHomeHeading : TEXT.docsLocationsHeading}\n\n${rule}`,
          ]),
      ...(map.workPlaces?.length
        ? [`${TEXT.workPlacesHeading}\n\n${workPlacesRule(map.workPlaces)}`]
        : []),
    ],
    items: kept.map(({ id, version }) => ({ id, version })),
    map: { overflow, leftOut, docsHomeLeftOut: home.leftOut },
  };
}

/**
 * A preference as one list item. Any further lines are indented under the
 * first, so the item reads as one and an edit to it can be read back.
 */
export function preferenceLine(preference: PreferenceInput): string {
  return `- ${preference.name}: ${preference.text.replace(/\n/g, "\n  ")}`;
}

/**
 * How a preference shows in a file with no room for it whole (G1-336): its
 * first sentence, or its name alone when even those don't all fit
 */
export type Shortened = "sentence" | "name";

/** A preference's line: whole, or shortened to its first sentence or its name, and marked */
function shownLine(
  preference: PreferenceInput,
  shortened: Shortened | undefined,
): string {
  if (shortened === undefined) return preferenceLine(preference);
  if (shortened === "name")
    return `- ${preference.name}: ${TEXT.shortenedMark}`;
  return `- ${preference.name}: ${firstSentence(preference.text).first} ${TEXT.shortenedMark}`;
}

/** Whether a preference is longer than its first sentence, so showing that shortens it */
function longerThanFirst(preference: PreferenceInput): boolean {
  return firstSentence(preference.text).rest.trim() !== "";
}

/**
 * Which preferences show shortened: from the first given on, those longer
 * than their first sentence show that, and from the second on, every one
 * shows its name alone
 */
function shortenedFrom(
  list: readonly PreferenceInput[],
  sentencesFrom: number,
  namesFrom = list.length,
): Map<PreferenceInput, Shortened> {
  const shortened = new Map<PreferenceInput, Shortened>();
  for (const [index, preference] of list.entries()) {
    if (index >= namesFrom) shortened.set(preference, "name");
    else if (index >= sentencesFrom && longerThanFirst(preference))
      shortened.set(preference, "sentence");
  }
  return shortened;
}

/** The line saying how many show shortened, or none when none do */
function shortenedNote(
  shortened: ReadonlyMap<PreferenceInput, Shortened>,
): string[] {
  if (shortened.size === 0) return [];
  const names = [...shortened.values()].filter((how) => how === "name").length;
  return [TEXT.shortened(shortened.size - names, names)];
}

/** Facts first, then the rest, each in the order given. */
function aboutFirst(preferences: PreferenceInput[]): PreferenceInput[] {
  // A team's come first, facts first among them too (G1-329)
  const theirs = preferences.filter((preference) => preference.team);
  const own = preferences.filter((preference) => !preference.team);
  return [
    ...theirs.filter((preference) => preference.about),
    ...theirs.filter((preference) => !preference.about),
    ...own.filter((preference) => preference.about),
    ...own.filter((preference) => !preference.about),
  ];
}

/**
 * Personal context's facts and preferences whole, under their headings, with
 * where its documents go, as the global block holds them after the standing
 * rules: what its size counts, whatever apps the user uses (CLK-782)
 */
export function renderPersonal(
  preferences: PreferenceInput[],
  map?: MapPlan,
): string {
  return `${[...preferenceSections(aboutFirst(preferences), true), ...renderMap(map).docsHome].join("\n\n")}\n`;
}

/** Whether a line is the heading over a team's preferences, which nothing reads back (G1-329) */
export function isTeamHeading(line: string): boolean {
  // As it was before the place was named Team context, and before the word
  // playbook was retired, until the next sync writes the block again
  // (CLK-360, CLK-474)
  return (
    /^### Team context in .+$/.test(line) ||
    /^### All projects in .+$/.test(line) ||
    /^### .+'s team playbook$/.test(line)
  );
}

/** The preferences a block holds that an edit to it can change: not a team's (G1-329) */
function editable(list: readonly PreferenceInput[]): ItemRef[] {
  return list
    .filter((preference) => !preference.team)
    .map(({ id, version }) => ({ id, version }));
}

/**
 * The preference lines, under Facts and Preferences headings when some are
 * facts or a section comes before them, and as a plain list otherwise, as
 * before facts existed.
 */
function preferenceSections(
  preferences: PreferenceInput[],
  headed = false,
  shortened: ReadonlyMap<PreferenceInput, Shortened> = new Map(),
  /** The team's name, for a team's project (G1-329) */
  team?: string,
): string[] {
  const line = (preference: PreferenceInput) =>
    shownLine(preference, shortened.get(preference));
  // A team's come first, under its name, read only (G1-329), and the
  // project's own are headed after them, so a line added there reads back
  const theirs = preferences.filter((preference) => preference.team);
  const own = preferences.filter((preference) => !preference.team);
  const teamSection =
    theirs.length > 0
      ? [
          `${TEXT.teamHeading(team ?? "The team")}\n\n${TEXT.teamIntro}\n\n${theirs.map(line).join("\n")}`,
        ]
      : [];
  const about = own.filter((preference) => preference.about);
  const rest = own.filter((preference) => !preference.about);
  if (about.length === 0 && !headed && theirs.length === 0) {
    return rest.length > 0 ? [rest.map(line).join("\n")] : [];
  }
  return [
    ...teamSection,
    ...(about.length > 0
      ? [`${TEXT.factsHeading}\n\n${about.map(line).join("\n")}`]
      : []),
    ...(rest.length > 0
      ? [`${TEXT.preferencesHeading}\n\n${rest.map(line).join("\n")}`]
      : theirs.length > 0
        ? [TEXT.preferencesHeading]
        : []),
  ];
}

export interface BlockPlan {
  title: string;
  intro: string;
  preferences: PreferenceInput[];
  /** Shown when there are no preferences at all. */
  empty?: string;
  /** Most bytes the whole block may take, markers included. */
  budget: number;
  /** Where preferences that don't fit can be found, or null for Context Locker itself. */
  overflowTo?: string | null;
  /** Leave out preferences whose wording looks like prompt injection. */
  shared?: boolean;
  footer?: string;
  /** A project's map, whose Start here entries and docs home join its block */
  map?: MapPlan;
  /** Always put the preferences under their headings, as after the standing rules (G1-309) */
  headed?: boolean;
  /** The team's name, for a team's project, whose preferences come first (G1-329) */
  team?: string;
  /**
   * This connection's own preferences, from its memory, under their own
   * heading after the user's, fitted after them (G1-299)
   */
  memory?: PreferenceInput[];
}

export interface RenderedBlock {
  text: string;
  items: ItemRef[];
  /** Preferences that didn't fit, in order. */
  overflow: PreferenceInput[];
  /** Preferences the file shows shortened, to their first sentence or name, in order (G1-336) */
  shortened: PreferenceInput[];
  leftOut: PreferenceInput[];
  /** Start here entries that didn't fit or were left out, and a docs-home place left out */
  map: {
    overflow: StartHereInput[];
    leftOut: StartHereInput[];
    docsHomeLeftOut: string | null;
  };
}

const bytes = (text: string) => Buffer.byteLength(text, "utf8");

function assemble(
  plan: BlockPlan,
  kept: PreferenceInput[],
  overflowCount: number,
  leftOutCount: number,
  map: RenderedMap,
  /** This connection's own preferences that fit (G1-299) */
  keptMemory: PreferenceInput[] = [],
  /** The ones that show shortened (G1-336) */
  shortened: ReadonlyMap<PreferenceInput, Shortened> = new Map(),
): string {
  const sections: string[] = [
    `${plan.title}\n\n${plan.intro}`,
    ...map.startHere,
  ];
  if (kept.length > 0) {
    sections.push(
      ...preferenceSections(
        kept,
        plan.headed === true || map.startHere.length > 0,
        shortened,
        plan.team,
      ),
    );
  } else {
    // A block that always heads its preferences heads them with none yet,
    // so a line the user adds there reads back as one (G1-309)
    const empty =
      plan.empty &&
      overflowCount === 0 &&
      leftOutCount === 0 &&
      keptMemory.length === 0;
    if (plan.headed) {
      sections.push(
        empty
          ? `${TEXT.preferencesHeading}\n\n${plan.empty}`
          : TEXT.preferencesHeading,
      );
    } else if (empty) sections.push(plan.empty!);
  }
  if (keptMemory.length > 0) {
    sections.push(
      `${TEXT.memoryHeading}\n\n${keptMemory.map((preference) => shownLine(preference, shortened.get(preference))).join("\n")}`,
    );
  }
  const notes: string[] = [...shortenedNote(shortened)];
  if (overflowCount > 0) {
    notes.push(TEXT.overflow(overflowCount, plan.overflowTo ?? null));
  }
  if (leftOutCount > 0) notes.push(TEXT.leftOut(leftOutCount));
  if (notes.length > 0) sections.push(notes.join("\n"));
  sections.push(...map.docsHome);
  if (plan.footer) sections.push(plan.footer);
  return `${BLOCK_START}\n${sections.join("\n\n")}\n${BLOCK_END}\n`;
}

/**
 * How many of a list a file holds, and which show shortened (G1-336). Every
 * one whole when they fit, as always. Otherwise every one keeps its first
 * sentence, and as many as fit, in order, their whole text too; then every
 * one keeps its name, and as many as fit, in order, their first sentence; and
 * only when even the names don't all fit, as many as fit by name, with the
 * rest counted, as before. A sentence is never cut part way.
 */
function chooseShown(
  list: readonly PreferenceInput[],
  fits: (
    count: number,
    shortened: ReadonlyMap<PreferenceInput, Shortened>,
  ) => boolean,
): { count: number; shortened: Map<PreferenceInput, Shortened> } {
  const whole = new Map<PreferenceInput, Shortened>();
  if (fits(list.length, whole)) return { count: list.length, shortened: whole };
  // The most that fit, trying more each time, as each more is longer
  const most = (
    shortenedWith: (more: number) => Map<PreferenceInput, Shortened>,
  ) => {
    let found: Map<PreferenceInput, Shortened> | null = null;
    for (let more = 0; more < list.length; more++) {
      const shortened = shortenedWith(more);
      if (!fits(list.length, shortened)) break;
      found = shortened;
    }
    return found;
  };
  const sentences =
    most((wholeOnes) => shortenedFrom(list, wholeOnes)) ??
    most((sentenceOnes) => shortenedFrom(list, 0, sentenceOnes));
  if (sentences) return { count: list.length, shortened: sentences };
  let count = 0;
  while (
    count < list.length &&
    fits(count + 1, shortenedFrom(list.slice(0, count + 1), 0, 0))
  )
    count++;
  return { count, shortened: shortenedFrom(list.slice(0, count), 0, 0) };
}

/**
 * Builds a managed block within its byte budget. A project's Start here
 * entries and docs home go in first, then preferences in order, facts first,
 * until the next one wouldn't fit; the rest are counted in a line that says
 * where they are, so nothing is cut without saying so.
 */
export function renderBlock(plan: BlockPlan): RenderedBlock {
  const fullMap = renderMap(plan.map);
  const leftOut = plan.shared
    ? plan.preferences.filter(
        (preference) => injectionMatches(preferenceLine(preference)).length > 0,
      )
    : [];
  const candidates = aboutFirst(
    plan.preferences.filter((preference) => !leftOut.includes(preference)),
  );
  // This connection's own come after the user's, fitted after them (G1-299)
  const memory = plan.memory ?? [];
  const all = [...candidates, ...memory];

  const fit = (map: RenderedMap): RenderedBlock => {
    const split = (list: readonly PreferenceInput[]) => [
      list.filter((preference) => !memory.includes(preference)),
      list.filter((preference) => memory.includes(preference)),
    ];
    // The block with the first count of them, shown as shortened says, and
    // the rest counted
    const text = (
      count: number,
      shortened: ReadonlyMap<PreferenceInput, Shortened>,
    ) => {
      const [own, mine] = split(all.slice(0, count));
      return assemble(
        plan,
        own!,
        all.length - count,
        leftOut.length,
        map,
        mine!,
        shortened,
      );
    };
    const { count, shortened } = chooseShown(
      all,
      (count, shortened) => bytes(text(count, shortened)) <= plan.budget,
    );
    const kept = all.slice(0, count);
    const [own] = split(kept);
    return {
      text: text(count, shortened),
      items: [...map.items, ...editable(kept)],
      overflow: candidates.filter((preference) => !own!.includes(preference)),
      shortened: kept.filter((preference) => shortened.has(preference)),
      leftOut,
      map: map.map,
    };
  };
  const full = fit(fullMap);
  if (bytes(full.text) <= plan.budget) return full;

  // The map and boilerplate must fit too. Keep whole summaries, never half
  // a rule or a location, and explicitly require reading what was omitted.
  if (plan.map) {
    for (
      let room = plan.map.startHereBudget;
      room >= 0;
      room = Math.max(-1, room - 250)
    ) {
      const map = renderMap({ ...plan.map, startHereBudget: room });
      if (map.docsHome.length) map.docsHome = [TEXT.mapNeedsReading];
      if (map.map.overflow.length && map.startHere.length)
        map.startHere[1] = TEXT.startHereNeedsReading;
      const fitted = fit(map);
      if (bytes(fitted.text) <= plan.budget) return fitted;
    }
  }
  // Even the ordinary intro may not fit. A complete bootstrap notice, or
  // no block at all, is safer than a truncated instruction.
  const compact = `${BLOCK_START}\n${plan.title}\n\n${TEXT.tightBlock}\n${BLOCK_END}\n`;
  return {
    text: bytes(compact) <= plan.budget ? compact : "",
    items: [],
    overflow: candidates,
    shortened: [],
    leftOut,
    map: {
      ...fullMap.map,
      overflow: (plan.map?.startHere ?? []).filter(
        (entry) => !fullMap.map.leftOut.includes(entry),
      ),
    },
  };
}

/** The text a session-start hook prints for a project the repo isn't linked to. */
export function renderContext(
  projectName: string,
  preferences: PreferenceInput[],
  budget: number,
  plan?: MapPlan,
  /** Whether its owner allows personal details in it (G1-246) */
  personal = false,
  /** The team's name, for a team's project (G1-329) */
  team?: string,
): RenderedBlock {
  const map = renderMap(plan);
  const intro = personal
    ? `${TEXT.personalIntro(projectName)} ${TEXT.personalDetails}`
    : TEXT.personalIntro(projectName);
  const ordered = aboutFirst(preferences);
  const headed = map.startHere.length > 0;
  const mapped = headed || map.docsHome.length > 0;
  // Sections under headings get a blank line between them; a plain list
  // with nothing else stays as compact as it always was
  const build = (
    list: PreferenceInput[],
    overflowCount: number,
    shortened: ReadonlyMap<PreferenceInput, Shortened> = new Map(),
  ) => {
    const spaced = mapped || list.some((preference) => preference.about);
    return (
      [
        intro,
        ...map.startHere,
        ...(list.length > 0
          ? preferenceSections(list, headed, shortened, team)
          : mapped && overflowCount === 0
            ? [TEXT.noPreferences]
            : []),
        ...shortenedNote(shortened),
        ...(overflowCount > 0 ? [TEXT.overflow(overflowCount, null)] : []),
        ...map.docsHome,
      ].join(spaced ? "\n\n" : "\n") + "\n"
    );
  };

  const { count, shortened } = chooseShown(
    ordered,
    (count, shortened) =>
      bytes(
        build(ordered.slice(0, count), ordered.length - count, shortened),
      ) <= budget,
  );
  const kept = ordered.slice(0, count);
  return {
    text: build(kept, ordered.length - count, shortened),
    items: [...map.items, ...editable(kept)],
    overflow: ordered.slice(count),
    shortened: kept.filter((preference) => shortened.has(preference)),
    leftOut: [],
    map: map.map,
  };
}
