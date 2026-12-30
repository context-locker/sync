// Set up only the invoking app, or the one explicitly selected with --app.
// Other installed apps are not permission to register or configure them.
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

import { IMPORT_NOW, IMPORT_SKILL_NAME, hookRun } from "@internal/compilers";
import type { Environment } from "@internal/shared";
import { appName, selectApp, namesOf, type App } from "./apps.js";
import { canOpenBrowser, openBrowser } from "./browser.js";
import {
  CLOUD_SANDBOX_WARNING,
  COWORK_REFUSAL,
  claudeCloudOf,
} from "./environment.js";
import { stamp } from "./files.js";
import { TRUST, addHook } from "./hooks.js";
import { VERSION, type Fetch } from "./http.js";
import {
  earlierSetUp,
  moveLinked,
  moveOver,
  stillNamed,
  type Earlier,
  type Moved,
} from "./move.js";
import { apiOf, hookTargetOf, shown, type Place } from "./place.js";
import { bundledScripts, installScript, runScript } from "./script.js";
import {
  claimCode,
  connectedAs,
  connectionOf,
  deviceSignin,
  type DeviceSigninOptions,
} from "./signin.js";

export interface SetupOptions {
  place: Place;
  /** One explicitly selected app, or none to identify the invoking app */
  apps: App[];
  environment?: Environment | undefined;
  /** A one-time code the user made in Resoludo, for one app */
  code: string | null;
  /** Whether setup may open the approval link in the browser */
  browser: boolean;
  wait: DeviceSigninOptions["wait"];
  out: (line: string) => void;
  platform?: NodeJS.Platform;
  /** Where the scripts that come with this command are */
  scripts?: string;
  open?: (link: string) => boolean;
  fetch?: Fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/** Exit codes: done, a problem, the command was used wrongly, or still waiting for approval */
export const DONE = 0;
export const FAILED = 1;
export const USAGE = 2;
const WAITING = 3;

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** A line from the sync script, under its app's name */
const indented = (line: string) => (line ? `  ${line}` : "");

/**
 * Setup's last line on importing: now, as the user ticked Bring in (G1-89),
 * or how to when they want to. An app imports its own files only (G1-206)
 */
export function importNext(bringIn: boolean): string {
  if (!bringIn) {
    return `To bring in what your agent already knows from its own files, ask it to follow Resoludo's Import skill, ${IMPORT_SKILL_NAME}. The import waits in your inbox, and nothing changes until you pick from it.`;
  }
  // As the session start's ask to import says it (G1-277)
  return `Next, the user asked for what you already know, from your own files, to come into Resoludo. ${IMPORT_NOW}`;
}

/** Saves the sync script that comes with this command, and says where */
function saveScript({ place, out, scripts }: SetupOptions): void {
  const installed = installScript(place, scripts ?? bundledScripts());
  const version =
    installed.version === null ? "" : `, version ${installed.version},`;
  out(
    installed.state === "saved"
      ? `Saved the sync script${version} at ${shown(place, installed.path)}.`
      : installed.state === "same"
        ? `The sync script${version} is already at ${shown(place, installed.path)}.`
        : `A newer sync script${version} is already at ${shown(place, installed.path)}, so setup keeps it.`,
  );
}

/** One app's files, its hook, then the doctor: whether its files synced, and how many problems there are to fix */
async function finish(
  { place, out }: SetupOptions,
  app: App,
  when: string,
  moved?: Moved,
): Promise<{ synced: boolean; problems: number }> {
  let problems = 0;
  const say = (line: string) => out(indented(line));
  out("");
  out(appName(app));
  // One that moved over syncs the project folders linked here too
  const synced = await runScript(
    place,
    moved ? [app, "--daily"] : [app],
    (line) => {
      // What an app's hook reads, which isn't for people
      if (!line.startsWith('{"hookSpecificOutput"')) say(line);
    },
  );
  if (synced === 0) {
    say("Its files match Resoludo.");
  } else {
    problems += 1;
    if (synced === null) say("The sync script didn't run.");
  }
  const hook = await addHook(app, place, when);
  const trust = moved?.hooks.has(app) && hook.state === "present" && TRUST[app];
  say(trust ? `${hook.said} ${trust}` : hook.said);
  // The doctor's checks that passed go without saying
  const report: string[] = [];
  const doctor = await runScript(place, ["doctor", app], (line) => {
    if (!line.startsWith("PASS ")) report.push(line);
  });
  while (report[0] === "") report.shift();
  while (report.at(-1) === "") report.pop();
  for (const line of report) say(line);
  if (doctor !== 0) problems += 1;
  // Hermes and OpenClaw can also sync once a day from their own
  // schedulers, which needs the user's yes of its own (G1-87). The
  // doctor keeps the job it finds in daily-job.
  if (
    (app === "hermes" || app === "openclaw") &&
    !existsSync(join(place.clHome, app, "daily-job"))
  ) {
    say(
      `${appName(app)} can also run the sync once a day from its own scheduler, with no model call, so it keeps up between sessions. Ask the user, and only if they say yes, run: ${hookRun(hookTargetOf(place))} daily-job ${app}`,
    );
  }
  return { synced: synced === 0, problems };
}

/** What setup says at its end */
const outcome = (apps: App[], problems: number) =>
  problems === 0
    ? `Resoludo is set up for ${namesOf(apps)}.`
    : `Setup finished with ${plural(problems, "problem", "problems")} to fix, as it says above. Fix them and run this command again.`;

/**
 * Moves over every app a computer set up under the earlier name has
 * (CLK-1026). Gives an exit code, or null where the app that runs setup has
 * still to connect.
 */
async function moveComputer(
  options: SetupOptions,
  earlier: Earlier,
  own: App | null,
): Promise<number | null> {
  const { place, out } = options;
  const when = stamp();
  if (earlier.apps.length > 0)
    out(
      `Moving ${namesOf(earlier.apps)} over from Context Locker, as Resoludo was called.`,
    );
  saveScript(options);
  const moved = await moveOver({ ...options, earlier, when });
  if ("problem" in moved) {
    out(moved.problem);
    return FAILED;
  }
  const { live } = moved;
  let problems = 0;
  let synced = true;
  for (const app of live) {
    const finished = await finish(options, app, when, moved);
    problems += finished.problems;
    synced &&= finished.synced;
  }
  out("");
  for (const app of earlier.apps)
    if (app !== own && !live.includes(app))
      out(
        `${appName(app)}'s sign-in stopped working before the move. To connect it again, run: npx resoludo setup --app ${app}`,
      );
  if (synced)
    rmSync(earlier.folder, { recursive: true, force: true, maxRetries: 3 });
  if (live.length === 0) return own ? null : FAILED;
  const named = stillNamed(place);
  if (named.length > 0)
    out(
      `The user's own lines still name Context Locker's folder, command or address in ${named.join(", ")}. Offer to change them.`,
    );
  out(outcome(live, problems));
  if (synced)
    out(
      `${shown(place, earlier.folder)} is gone. Start again every AI app that was open, as its session still has the earlier hooks and commands.`,
    );
  return own && !live.includes(own) ? null : problems === 0 ? DONE : FAILED;
}

export async function setup(options: SetupOptions): Promise<number> {
  const { place, out } = options;
  const platform = options.platform ?? process.platform;
  out(`Resoludo setup, version ${VERSION}`);
  out("");

  const selected = selectApp(options.apps, place.env);
  const own = "app" in selected ? selected.app : null;
  // Moving over takes every app on the computer, so it needs none named
  const earlier = earlierSetUp(place);
  if (earlier && (own || (earlier.apps.length && !options.apps.length))) {
    const moved = await moveComputer(options, earlier, own);
    if (moved !== null && !options.code) return moved;
    out("");
  }
  if ("problem" in selected) {
    out(selected.problem);
    return USAGE;
  }
  const api = apiOf(place);
  const apps = [selected.app];

  // Claude in Cowork gets Resoludo from the user's Claude account
  // connector, so setup connects a cloud session only when told to, before
  // saving or asking for anything (G1-260)
  const cloud =
    selected.app === "claude-code" ? claudeCloudOf(place.env) : null;
  if (cloud && options.environment !== "cloud") {
    if (cloud === "cowork") {
      out(COWORK_REFUSAL);
      return FAILED;
    }
    out(CLOUD_SANDBOX_WARNING);
    out("");
  }
  out(`Setting up ${appName(selected.app)}.`);
  saveScript(options);
  // A linked folder that wasn't there when this computer moved over
  moveLinked(place, out);

  // Apps already connected on this computer keep their connection
  const toConnect: App[] = [];
  for (const app of apps) {
    if (options.code) {
      toConnect.push(app);
      continue;
    }
    const connection = await connectionOf(place, api, app, options.fetch);
    if (connection && "problem" in connection) {
      out(connection.problem);
      return FAILED;
    }
    if (connection) {
      out(`${appName(app)} is already connected: ${connectedAs(connection)}.`);
    } else {
      toConnect.push(app);
    }
  }

  // Whether the user ticked Bring in as they approved it (G1-89)
  let bringIn = false;
  if (toConnect.length > 0) {
    out("");
    const result = options.code
      ? await claimCode({
          place,
          api,
          environment: options.environment,
          app: toConnect[0] as App,
          code: options.code,
          fetch: options.fetch,
        })
      : await deviceSignin({
          place,
          api,
          environment: options.environment,
          apps: toConnect,
          out,
          wait: options.wait,
          open: (link) =>
            options.browser &&
            canOpenBrowser(place.env, platform) &&
            (options.open ?? ((url) => openBrowser(url, platform)))(link),
          fetch: options.fetch,
          now: options.now,
          sleep: options.sleep,
        });
    if (result.kind === "waiting") return WAITING;
    if (result.kind === "failed") {
      out(result.message);
      return FAILED;
    }
    bringIn = result.bringIn === true;
    for (const app of toConnect) {
      const connection = await connectionOf(place, api, app, options.fetch);
      out(
        connection && !("problem" in connection)
          ? `Connected: ${connectedAs(connection)}.`
          : `Connected ${appName(app)}.`,
      );
    }
  }

  const { problems } = await finish(options, selected.app, stamp());
  out("");
  out(outcome(apps, problems));
  // Import is for an app's first setup; setting up again needn't repeat it.
  // The user ticked Bring in as they approved it, so the app imports now,
  // and its session start says so until it has (G1-89)
  if (toConnect.length > 0) out(importNext(bringIn));
  return problems === 0 ? DONE : FAILED;
}
