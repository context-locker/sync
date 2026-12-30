// What a device set up while Resoludo was called Context Locker still has under
// that name (CLK-1026). Its sync script knows only the earlier one, so the API
// answers it in that until setup moves the device over. All of this goes with
// api.context.locker.
import type { Output } from "./types.js";

/** The first sync script under this name */
export const FIRST_NAMED_SCRIPT = 73;

/** Claude Code's rules file by its earlier name, or a target with no name in it as it is */
export function earlierTarget(target: string): string {
  return target.replace(/\/resoludo\.md$/, "/context-locker.md");
}

/** A block as an older script finds and hashes it, and anything else as it is */
export function underEarlierName(output: Output): Output {
  if (output.kind !== "block") return output;
  return {
    ...output,
    target: earlierTarget(output.target),
    text: output.text.replace(
      /^<!-- resoludo:(start v1|end) -->$/gm,
      "<!-- context-locker:$1 -->",
    ),
  };
}
