// Where files are on this computer: the user's home folder,
// Resoludo's folder and the address of its API, found as the sync scripts find
// them, so the setup command and the scripts always agree.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

import type { HookTarget } from "@internal/compilers";

const DEFAULT_API = "https://api.resoludo.com";

export interface Place {
  /** The user's home folder: the profile folder on Windows */
  home: string;
  /** Resoludo's folder: the sync script, its settings and each app's connection */
  clHome: string;
  /** Whether that's the usual folder, ~/.resoludo */
  usualHome: boolean;
  windows: boolean;
  mac: boolean;
  env: NodeJS.ProcessEnv;
}

export function placeFrom(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): Place {
  const windows = platform === "win32";
  const home = (windows ? undefined : env.HOME) || homedir();
  const usual = join(home, ".resoludo");
  const clHome = env.RESOLUDO_HOME || usual;
  return {
    home,
    clHome,
    usualHome: clHome === usual,
    windows,
    mac: platform === "darwin",
    env,
  };
}

/**
 * A PATH without the programs of the project npx runs in, which it puts first:
 * a repo can bring one named as an app or a tool setup starts
 */
export const ownPath = (path: string): string =>
  path
    .split(delimiter)
    .filter(
      (folder) => !/(?:^|[/\\])node_modules[/\\]\.bin[/\\]?$/.test(folder),
    )
    .join(delimiter);

/** A setting from a folder's config file, a key=value line, as the scripts read it */
export function readSetting(folder: string, key: string): string | null {
  let text: string;
  try {
    text = readFileSync(join(folder, "config"), "utf8");
  } catch {
    return null;
  }
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith(`${key}=`)) return line.slice(key.length + 1).trim();
  }
  return null;
}

/** The API's address: RESOLUDO_API, then the config file, then the usual one */
export function apiOf(place: Place): string {
  const api =
    place.env.RESOLUDO_API || readSetting(place.clHome, "api") || DEFAULT_API;
  return api.replace(/\/+$/, "");
}

/** How this computer's hooks run the sync script */
export function hookTargetOf(place: Place): HookTarget {
  return {
    shell: place.windows ? "windows" : "sh",
    clHome: place.clHome,
    usualHome: place.usualHome,
  };
}

/** A path as people read it, with the home folder as ~ */
export function shown(place: Place, path: string): string {
  if (path === place.home) return "~";
  const prefix = place.home.endsWith("/") ? place.home : `${place.home}/`;
  if (!place.windows && path.startsWith(prefix)) {
    return `~/${path.slice(prefix.length)}`;
  }
  return path;
}
