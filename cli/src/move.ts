// Moving a computer over (CLK-1026). One set up while Resoludo was called
// Context Locker keeps everything under that name: the folder its AI apps
// share, their hooks and daily jobs, and in their files and each linked project
// a block, the skills' marks, a link file and a folder. Setup finds each by its
// earlier name and gives it today's where it stands, so nothing is doubled and
// no app signs in again. Every step can run again, and the earlier folder goes
// last, so running setup again finishes a move that was cut short. Nothing else
// on a computer knows the earlier name.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  utimesSync,
} from "node:fs";
import { dirname, join, win32 } from "node:path";

import {
  COMPILED_HARNESSES,
  MANAGED_MARKER,
  TARGETS,
  earlierTarget,
  hookRun,
} from "@internal/compilers";

import { appFolder, appName, runApp, type App } from "./apps.js";
import { backUp, privateFolder, writeFile } from "./files.js";
import type { Fetch } from "./http.js";
import {
  apiOf,
  hookTargetOf,
  readSetting,
  shown,
  type Place,
} from "./place.js";
import { runScript } from "./script.js";
import { connectionOf, readToken } from "./signin.js";

/** What a computer set up under the earlier name has: its folder, and the apps connected in it */
export interface Earlier {
  folder: string;
  apps: App[];
}

export interface Moved {
  /** The apps that came along and whose sign-in still works */
  live: App[];
  /** Those whose hooks changed, so they may ask for the user's trust again */
  hooks: Set<App>;
}

const earlierPlace = (place: Place, folder: string): Place => ({
  ...place,
  ...{ clHome: folder, usualHome: false },
});

export function earlierSetUp(place: Place): Earlier | null {
  const folder =
    place.env.CONTEXT_LOCKER_HOME || join(place.home, ".contextlocker");
  if (folder === place.clHome || !existsSync(folder)) return null;
  return {
    folder,
    apps: COMPILED_HARNESSES.filter((app) =>
      readToken(earlierPlace(place, folder), app),
    ),
  };
}

/** A file's text, a character to a byte, so what isn't reworded stays as it was, or null for none */
function textOf(path: string): string | null {
  try {
    return readFileSync(path, "latin1");
  } catch {
    return null;
  }
}

/** Words as textOf reads them, and what it read as words */
const asRead = (text: string) => Buffer.from(text, "utf8").toString("latin1");
const words = (text: string) => Buffer.from(text, "latin1").toString("utf8");

/** Rewords a file in place, once keep has copied it, and says whether it changed */
function reword(
  path: string,
  change: (text: string) => string,
  keep: () => void = () => {},
): boolean {
  const text = textOf(path);
  if (text === null) return false;
  const next = change(text);
  if (next === text) return false;
  keep();
  writeFile(path, Buffer.from(next, "latin1"));
  return true;
}

/** Gives a file or folder today's name. Where one has it already, only what that one lacks joins it */
function rename(from: string, to: string): boolean {
  if (!existsSync(from)) return false;
  if (existsSync(to)) {
    cpSync(from, to, { recursive: true, force: false });
    rmSync(from, { recursive: true });
  } else renameSync(from, to);
  return true;
}

/** Brings a record over, unless there's one already */
function carry(
  from: string,
  to: string,
  name: string,
  change = (text: string) => text,
): void {
  const text = textOf(join(from, name));
  const path = join(to, name);
  if (text === null || existsSync(path)) return;
  privateFolder(dirname(path));
  // Its first line names what it is
  const now = change(text.replace(/^context-locker-/, "resoludo-"));
  writeFile(path, Buffer.from(now, "latin1"));
}

/**
 * What a sync kept of the last one that today's script can go by: the skills
 * it wrote, the workspace and the day. It writes each block again, as the
 * block's own words changed.
 */
const lockNow = (text: string) =>
  text.replace(
    /^(?!resoludo-lock |wrote skill |entry workspace |synced ).*\n/gm,
    "",
  );

/** Brings over what one app keeps between syncs */
function carryApp(from: string, to: string): void {
  for (const name of ["token", "config", "moved", "memory-folders"])
    carry(from, to, name);
  carry(from, to, "memory-files", (text) =>
    text.replace(/^# What Context Locker /m, "# What Resoludo "),
  );
  carry(from, to, "global.lock", lockNow);
  if (!existsSync(join(from, "projects"))) return;
  for (const name of readdirSync(join(from, "projects"))) {
    if (name.endsWith(".lock"))
      carry(from, to, join("projects", name), lockNow);
    if (name.endsWith(".cleaned")) carry(from, to, join("projects", name));
  }
}

/** A block under today's name, or gone where the file has one already, such as one its repo brought in */
function blockNow(text: string): string {
  const now = /^<!-- resoludo:start/m.test(text)
    ? text.replace(
        /(?:^[ \t]*\r?\n)?^<!-- context-locker:start(?: v\d+)? -->[ \t\r]*\n[^]*?^<!-- context-locker:end -->[ \t\r]*(?:\n|$)/m,
        "",
      )
    : text;
  return now.replace(
    /^<!-- context-locker:(start(?: v\d+)?|end) -->(?=[ \t\r]*$)/gm,
    "<!-- resoludo:$1 -->",
  );
}

/** Where a target such as {codex}/AGENTS.md is, in a project's folder where it's a project's */
function at(target: string, place: Place, project = ""): string {
  const [root = "", ...rest] = target.split("/");
  const folders: Readonly<Record<string, string>> = {
    "{project}": project,
    "{claude}": appFolder("claude-code", place),
    "{codex}": appFolder("codex", place),
    "{hermes}": appFolder("hermes", place),
    "{agents}": join(place.home, ".agents"),
    "{openclaw}":
      readSetting(join(place.clHome, "openclaw"), "workspace") ||
      place.env.OPENCLAW_WORKSPACE_DIR ||
      join(appFolder("openclaw", place), "workspace"),
  };
  return join(folders[root] ?? "", ...rest);
}

/** Whether a path in a project is there with no link on the way, as no sync follows one */
const isPlain = (project: string, path: string) =>
  existsSync(path) &&
  realpathSync(path) ===
    join(realpathSync(project), path.slice(project.length));

/** Gives an app's blocks and skills today's names, in its own folders or a project's */
function moveFiles(app: App, place: Place, project?: string): void {
  const { global, projectBlock, skills, projectSkills } = TARGETS[app];
  const ours = (path: string) => !project || isPlain(project, path);
  const block = project ? projectBlock : global;
  if (block) {
    const file = at(block, place, project);
    const earlier = at(earlierTarget(block), place, project);
    if (earlier !== file && ours(earlier)) rename(earlier, file);
    if (ours(file)) reword(file, blockNow);
  }
  // Where Codex keeps the block while this one has text of its own
  if (app === "codex" && !project)
    reword(at("{codex}/AGENTS.override.md", place), blockNow);

  const target = project ? projectSkills : skills;
  const root = target && at(target, place, project);
  if (!root || !existsSync(root) || !ours(root)) return;
  for (const name of readdirSync(root)) {
    const mark = join(root, name, MANAGED_MARKER);
    if (!isPlain(root, mark)) continue;
    // Its own time tells an edit made since
    const { atime, mtime } = statSync(mark);
    reword(mark, (text) => text.replaceAll("Context Locker", "Resoludo"));
    utimesSync(mark, atime, mtime);
  }
}

/** Gives a linked project's folder today's names, and says whether its link file took one */
function moveProject(project: string, place: Place): boolean {
  for (const app of COMPILED_HARNESSES) moveFiles(app, place, project);
  const inside = (name: string) => join(project, name);
  const folder = inside(".context-locker");
  if (isPlain(project, folder)) {
    // The next sync writes it again, and keeps the folder out of git
    rmSync(join(folder, "project-generation"), { force: true });
    rename(folder, inside(".resoludo"));
  }
  reword(inside(".git/info/exclude"), (text) =>
    text.replace(/^\/?\.context-locker\/?(?=[ \t\r]*$)/gm, ".resoludo/"),
  );
  const link = inside(".contextlocker.json");
  return isPlain(project, link) && rename(link, inside(".resoludo.json"));
}

/** Points what runs an app's sync at today's script where it stands, and says whether any did */
function moveHooks(
  app: App,
  place: Place,
  earlier: string,
  when: string,
): boolean {
  // A folder as a hook writes it, and as JSON holds one from Windows
  const forms = (folder: string) => {
    const path = asRead(place.windows ? win32.normalize(folder) : folder);
    return [path, path.replaceAll("\\", "\\\\")] as const;
  };
  const [from, to] = [forms(earlier), forms(place.clHome)];
  const now = (text: string) => {
    const said = text.replaceAll(from[0], to[0]).replaceAll(from[1], to[1]);
    // The usual folder, however a hook writes the home it's in
    return place.usualHome
      ? said.replace(/\.contextlocker(?=[/\\])/g, ".resoludo")
      : said.replaceAll("~/.contextlocker", place.clHome);
  };
  // Only the hooks, never a permission that names the script
  const inJson = (text: string) => {
    try {
      const settings = JSON.parse(words(text)) as { hooks?: unknown };
      const hooks = asRead(JSON.stringify(settings.hooks ?? null));
      if (now(hooks) === hooks) return text;
      settings.hooks = JSON.parse(words(now(hooks)));
      const indent = /^([ \t]+)"/m.exec(text)?.[1] ?? 2;
      return asRead(`${JSON.stringify(settings, null, indent)}\n`);
    } catch {
      return text;
    }
  };
  const inLines = (text: string) =>
    text.replace(/^.*\bcommand(?:_?windows)?\s*[:=].*$/gim, now);
  const files: Readonly<Record<App, Record<string, typeof now>>> = {
    "claude-code": { "settings.json": inJson },
    codex: { "hooks.json": inJson, "config.toml": inLines },
    hermes: { "config.yaml": inLines },
    openclaw: {},
  };
  const changed = Object.entries(files[app]).map(([name, change]) => {
    const file = join(appFolder(app, place), name);
    return reword(file, change, () => backUp(place, app, file, when));
  });
  return changed.includes(true);
}

/** Takes OpenClaw's hook out, which is a folder by its name, for setup to add today's */
async function takeOpenclawHook(place: Place, when: string): Promise<void> {
  const name = "context-locker-sync";
  const folder = join(appFolder("openclaw", place), "hooks", name);
  if (!existsSync(folder)) return;
  await runApp("openclaw", place, ["hooks", "disable", name]);
  for (const file of readdirSync(folder))
    backUp(place, "openclaw", join(folder, file), when);
  rmSync(folder, { recursive: true });
}

/** Has each app sync once more under the earlier name, then keeps any other sync there from starting */
async function lastSyncs(
  before: Place,
  live: App[],
  out: (line: string) => void,
  sleep: (ms: number) => Promise<void>,
): Promise<void> {
  const scripts = ["sync.sh", "sync.ps1"]
    .map((name) => join(before.clHome, name))
    .filter((path) => existsSync(path));
  if (scripts.length === 0) return;
  for (const app of live)
    if ((await runScript(before, [app, "--daily", "--now"], () => {})) !== 0)
      out(
        `${appName(app)}'s last sync before the move didn't finish. An edit made in its files since the one before may be only in the backups.`,
      );
  for (const path of scripts) rmSync(path);
  // One that had started finishes first
  for (let tries = 0; tries < 60; tries += 1) {
    try {
      mkdirSync(join(before.clHome, "sync.lock"));
      return;
    } catch {
      await sleep(1000);
    }
  }
}

/** Moves over what every app on the computer has there, or says why it can't yet */
export async function moveOver(options: {
  place: Place;
  earlier: Earlier;
  when: string;
  out: (line: string) => void;
  fetch?: Fetch | undefined;
  sleep?: ((ms: number) => Promise<void>) | undefined;
}): Promise<Moved | { problem: string }> {
  const { place, when, out } = options;
  const { folder, apps } = options.earlier;
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  // An address of its own, such as a local one, stays
  carry(folder, place.clHome, "config", (text) =>
    text.replace(/^(?:api|site)=.*\bcontext\.locker\b.*\n?/gm, ""),
  );
  const api = apiOf(place);
  const { SystemRoot, PATH } = place.env;
  const before = earlierPlace(
    {
      ...place,
      env: {
        ...{ ...place.env, CONTEXT_LOCKER_API: api },
        // Its script needs Windows' own tar, which Git Bash puts behind Git's
        ...(place.windows ? { PATH: `${SystemRoot}\\System32;${PATH}` } : {}),
      },
    },
    folder,
  );
  const live: App[] = [];
  for (const app of apps) {
    const connection = await connectionOf(before, api, app, options.fetch);
    if (connection && "problem" in connection) return connection;
    if (connection) live.push(app);
  }

  await lastSyncs(before, live, out, sleep);
  for (const name of ["machine-id", "projects", "sources"])
    carry(folder, place.clHome, name);
  // Each app's, signed in still or not, as its hook runs today's script from here on
  for (const app of COMPILED_HARNESSES)
    carryApp(join(folder, app), join(place.clHome, app));
  if (existsSync(join(folder, "backups")))
    cpSync(join(folder, "backups"), join(place.clHome, "backups"), {
      ...{ recursive: true, force: false },
    });

  const hooks = new Set<App>();
  for (const app of COMPILED_HARNESSES) {
    moveFiles(app, place);
    if (moveHooks(app, place, folder, when)) hooks.add(app);
  }
  await takeOpenclawHook(place, when);
  const away = moveLinked(place, out);
  if (away.length > 0)
    out(
      `Linked, but not there now: ${away.join(", ")}. If one comes back, as on a drive, run npx resoludo setup --app ${live[0] ?? "<app>"} again, which moves it over too.`,
    );
  for (const app of COMPILED_HARNESSES)
    await moveDailyJob(app, place, folder, out);
  return { live, hooks };
}

/** The project folders linked on the computer that a sync writes in, which a plain link's isn't */
const linkedFolders = (place: Place): string[] =>
  words(textOf(join(place.clHome, "projects")) ?? "")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("plain "))
    .map((line) => line.slice(line.indexOf(" ") + 1));

/** Gives each linked project's folder today's names, now or at a later setup, and says which aren't there */
export function moveLinked(
  place: Place,
  out: (line: string) => void,
): string[] {
  const linked = linkedFolders(place);
  const moved = linked.filter(
    (project) => existsSync(project) && moveProject(project, place),
  );
  if (moved.length > 0)
    out(
      `.contextlocker.json is .resoludo.json now in ${moved.map((project) => shown(place, project)).join(", ")}. Commit it where git keeps it.`,
    );
  return linked.filter((project) => !existsSync(project));
}

/** Puts today's daily job in the earlier one's place, or says how where the app's scheduler won't */
async function moveDailyJob(
  app: App,
  place: Place,
  earlier: string,
  out: (line: string) => void,
): Promise<void> {
  const saved = join(earlier, app, "daily-job");
  const job = /^[\w.:@/-]+/.exec(textOf(saved) ?? "")?.[0];
  if (!job) return;
  if (!(await runApp(app, place, ["cron", "remove", job]))) {
    out(
      `${appName(app)}'s daily job, ${job}, still runs the earlier script. Run \`${app} cron remove ${job}\`, then \`${hookRun(hookTargetOf(place))} daily-job ${app}\`.`,
    );
    return;
  }
  rmSync(saved);
  rmSync(join(appFolder(app, place), "scripts", "contextlocker-sync.sh"), {
    force: true,
  });
  await runScript(place, ["daily-job", app], out);
}

/** The files whose own lines still name the earlier folder, command or address, which are the user's to change */
export function stillNamed(place: Place): string[] {
  return [
    ...COMPILED_HARNESSES.map((app) => at(TARGETS[app].global, place)),
    ...[
      "{claude}/CLAUDE.md",
      "{claude}/settings.json",
      "{codex}/config.toml",
    ].map((target) => at(target, place)),
    ...linkedFolders(place).flatMap((project) =>
      ["AGENTS.md", "CLAUDE.md"].map((name) => join(project, name)),
    ),
  ]
    .filter((file) =>
      /\.contextlocker\b|\bcontext-locker setup\b|\bcontext\.locker\b/.test(
        textOf(file) ?? "",
      ),
    )
    .map((file) => shown(place, file));
}
