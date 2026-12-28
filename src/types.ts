/** The AI apps that get compiled files. Others reach Context Locker over MCP. */
export const COMPILED_HARNESSES = [
  "claude-code",
  "codex",
  "hermes",
  "openclaw",
] as const;

export type CompiledHarness = (typeof COMPILED_HARNESSES)[number];

export function isCompiledHarness(value: string): value is CompiledHarness {
  return (COMPILED_HARNESSES as readonly string[]).includes(value);
}

/** One file in a skill folder, as the store keeps it. */
export interface SkillFile {
  path: string;
  content: string;
  encoding: "utf8" | "base64";
}

/** A file's manifest entry without its bytes. */
export interface SkillFileDigest {
  path: string;
  encoding: "utf8" | "base64";
  bytes: number;
  sha256: string;
}

/** An item and the version of it that was compiled. */
export interface ItemRef {
  id: string;
  version: number;
}

export interface PreferenceInput extends ItemRef {
  name: string;
  /** One or more lines, with no empty ones */
  text: string;
  /** A fact about the user or their work, in Facts, which goes first */
  about?: boolean;
  /**
   * The team's, from its playbook, which a team project's block lists first,
   * read only, under the team's name (G1-329)
   */
  team?: boolean;
}

export interface SkillInput extends ItemRef {
  name: string;
  files: SkillFile[];
  fileIndex?: SkillFileDigest[];
}

/**
 * One of a project's Start here entries, the few whose summaries a new agent reads first: a
 * note, or a pointer to the one file or page that holds the content. Its
 * title and summary may come from an AI app.
 */
export interface StartHereInput extends ItemRef {
  title: string;
  /** What it is, such as guide or resource */
  kind: string;
  /** What it holds, in one line */
  summary: string;
  /**
   * A pointer's address: an http or https address, or a path in the repo.
   * Null for a note, which holds its own text
   */
  address: string | null;
  /**
   * A path in the repo's page on the web, such as
   * https://github.com/acme/docs/blob/HEAD/AGENTS.md, which every device opens
   * (CLK-422). Left out for a web address and a note
   */
  webAddress?: string;
  /** A note's name, such as release-plan */
  name: string;
  /**
   * The project's lessons note, which every agent reads first and which
   * counts for nothing against Start here's most (G1-340)
   */
  lessons?: boolean;
  /**
   * A project's memory note, which every agent reads first too and which
   * counts for nothing against Start here's most (CLK-616)
   */
  memory?: boolean;
  /** A table, whose rows an agent finds rather than reads whole (CLK-636) */
  table?: boolean;
}

/**
 * A note as a Markdown file holds it, in an export or a repo it moved out
 * to: a document and its front matter. Links hold no text, so they have no
 * files.
 */
export interface NoteInput extends ItemRef {
  title: string;
  /**
   * plan, spec, decision, research, guide or record, or null while
   * it's unfinished, as its description is (CLK-525)
   */
  kind: string | null;
  /** How AI apps should use it: source-of-truth or reference */
  useAs: string;
  /** What it holds and when to open it, in one line */
  summary: string | null;
  tags: string[];
  /** The note, in Markdown */
  text: string;
  /**
   * The address of the document it copies, kept somewhere else, when it
   * copies one (CLK-442)
   */
  cameFrom?: string | null;
}

/**
 * Where a project's lasting docs go: Context Locker Docs, a place such as a
 * folder in the repo or a web address, or null when the owner hasn't said yet.
 */
export type DocsHome =
  { kind: "notes" } | { kind: "place"; place: string } | null;

/**
 * Where a project's compiled files go. "repo": into the repo's own files,
 * because the repo is linked to this workspace with a .contextlocker.json.
 * "personal": nowhere in the repo; the session-start output carries them.
 */
export type ProjectLayer = "repo" | "personal";

/** A recorded location is a map, never a grant of access or a mirrored copy. */
export interface DocsLocation {
  id: string;
  name: string;
  kind: "notes" | "place";
  place: string | null;
  purpose: string;
  is_default: boolean;
}

/** A place a project's work is tracked: Context Locker's board, or an address elsewhere (G1-151) */
export interface WorkPlace {
  id: string;
  name: string;
  kind: "board" | "address";
  address: string | null;
  purpose: string;
  is_default: boolean;
}

export interface CompileInput {
  harness: CompiledHarness;
  /** Room left in a shared project AGENTS.md, in UTF-8 bytes, markers included. */
  agentsMdBytes?: number;
  /**
   * Room left in Hermes's SOUL.md or OpenClaw's AGENTS.md after the file's
   * own text, as the sync script measured it, in UTF-8 bytes, markers
   * included (G1-309). Only the global sync of those two apps takes it.
   */
  globalBytes?: number;
  /**
   * Null for the global sync, which carries everything that applies
   * everywhere. personal is true for a playbook whose owner allows personal
   * details in it (G1-246).
   */
  project: {
    id: string;
    name: string;
    layer: ProjectLayer;
    personal?: boolean;
    /** The team's name, for a team's project, whose playbook comes with it (G1-329) */
    team?: string;
  } | null;
  /**
   * The preferences for this sync only: the ones that apply everywhere for the
   * global sync, or the project's own versions for a project sync. In order.
   */
  preferences: PreferenceInput[];
  /** The skills for this sync, scoped the same way. */
  skills: SkillInput[];
  /**
   * For the global sync: this connection's own preferences, from its memory,
   * under their own heading after the user's, so an edit there is read
   * back as the memory's (G1-299). OpenClaw's come with its block's move.
   */
  memory?: PreferenceInput[];
  /**
   * For the global sync: the line on the user the agent works for, as
   * `TEXT.workFor` words it, first under the block's rules heading (CLK-619,
   * CLK-961)
   */
  workFor?: string | null;
  /**
   * For the global sync: the persona of the app's first agent, whole, as
   * the API words it, after the standing rules, where the app's own file
   * doesn't keep it already (CLK-759)
   */
  persona?: string | null;
  /**
   * For the global sync: whether the app's memory switch is on, which adds
   * the built-in line on keeping what it learns in Context Locker to the
   * block's rules (CLK-615)
   */
  memoryHome?: boolean;
  /**
   * For a project sync: its Start here entries, notes and pointers, in the
   * order they're listed. A block lists 10 at most.
   */
  startHere?: StartHereInput[];
  /** For a project sync: its docs home. Left out, none is recorded. */
  docsHome?: DocsHome;
  docsLocations?: DocsLocation[];
  /** For a project sync: where its work is tracked, when that's recorded */
  workPlaces?: WorkPlace[];
}

/**
 * What a compiler asks the sync script to write. Targets start with a root in
 * braces, such as {claude} or {project}, which the script resolves on the
 * computer it runs on.
 */
export type Output =
  | {
      kind: "block";
      /** A file holding a managed block between Context Locker's markers. */
      target: string;
      /** The whole block, markers included, ending with a newline. */
      text: string;
      items: ItemRef[];
    }
  | {
      kind: "skill";
      /** The skill's folder. */
      target: string;
      files: SkillFile[];
      fileIndex?: SkillFileDigest[];
      item: ItemRef;
    }
  | {
      kind: "context";
      /** Printed at the start of each session instead of written to a file. */
      text: string;
      items: ItemRef[];
    }
  | {
      kind: "memory";
      /**
       * One of the app's own memory files, which its connection's memory
       * keeps as a note, in the app's own format (G1-299)
       */
      target: string;
      /** The file as the app keeps it, or for a file that holds Context Locker's block too, the rest of it */
      text: string;
      item: ItemRef;
    };

/**
 * A file with no room for every preference whole (G1-336): how many it shows
 * shortened or leaves out, and whether it has no room for its block at all
 */
export interface FileRoom {
  /** The file, as its output names it, or the session-start output */
  target: string;
  shortened: number;
  noRoom: boolean;
}

export interface Compiled {
  outputs: Output[];
  /** Plain sentences about anything a cap or a rule left out. */
  notes: string[];
  /** Each file a cap left short of room, for Tidy-up and the agent's page (G1-336) */
  room?: FileRoom[];
}
