// How big a playbook is whole, against the room agents give it (CLK-415): a
// project as an agent reads it at the start of a session, its team's
// preferences first, against 8,000, and the user's Personal context as the
// global file holds it after the standing rules, against the same 8,000,
// whatever apps they use (CLK-782).
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";

import {
  BUDGETS,
  allProjectsSize,
  compile,
  projectSize,
  teamPreferencesSize,
  type PreferenceInput,
} from "../src/index.js";

const preference = (
  name: string,
  text: string,
  team = false,
): PreferenceInput => ({
  id: randomUUID(),
  version: 1,
  name,
  text,
  ...(team ? { team: true } : {}),
});

const NO_MAP = { startHere: [], docsHome: null };

/** Preferences of about the length given, each a rule and an example */
const preferences = (count: number, length = 400) =>
  Array.from({ length: count }, (_, index) =>
    preference(
      `rule-${index + 1}`,
      `Follow rule ${index + 1} in every session. ${"For example, this is how it reads. ".repeat(Math.ceil(length / 35)).trim()}`,
    ),
  );

describe("a playbook's size whole (CLK-415)", () => {
  it("measures a project as its session start reads it whole, against 8,000", () => {
    const small = projectSize({ name: "Website" }, preferences(3), NO_MAP);
    assert.equal(small.room, BUDGETS.context);
    assert.equal(small.room, 8_000);
    assert.ok(small.used > 1_000 && small.used < 2_000, `${small.used}`);
    // What a project's sync prints for it, while it fits, is that size
    const synced = compile({
      harness: "claude-code",
      project: { id: randomUUID(), name: "Website", layer: "personal" },
      preferences: preferences(3),
      skills: [],
    }).outputs.find((output) => output.kind === "context");
    assert.ok(synced && "text" in synced);
    assert.ok(Math.abs(Buffer.byteLength(synced.text) - small.used) < 200);

    const large = projectSize({ name: "Website" }, preferences(30), NO_MAP);
    assert.ok(large.used > large.room, `${large.used}`);
  });

  it("counts a team's preferences in each of its projects", () => {
    const own = preferences(3);
    const alone = projectSize({ name: "Website" }, own, NO_MAP);
    const teamed = projectSize(
      { name: "Website", team: "Acme" },
      [...preferences(4).map((each) => ({ ...each, team: true })), ...own],
      NO_MAP,
    );
    assert.ok(teamed.used > alone.used + 4 * 300, `${teamed.used}`);
    assert.equal(teamed.room, 8_000);
    // What the team's adds is one figure, whatever the project, for its
    // own tab and each project's alike
    const theirs = preferences(4).map((each) => ({ ...each, team: true }));
    const share = teamPreferencesSize("Acme", theirs);
    assert.ok(share > 4 * 300 && share < teamed.used, String(share));
    assert.equal(teamPreferencesSize("Acme", []), 0);
  });

  it("measures Personal context's facts and preferences against 8,000, for a person who syncs files to no app too (CLK-782)", () => {
    const list = preferences(10);
    const size = allProjectsSize(list, undefined);
    assert.equal(size.room, BUDGETS.context);
    assert.equal(size.room, 8_000);
    // Its facts and preferences whole, under their headings, and none of
    // the standing rules, which come before them in the global file
    assert.ok(size.used > 10 * 400 && size.used < 10 * 500, `${size.used}`);
    const facts = allProjectsSize(
      [{ ...list[0]!, about: true }, ...list.slice(1)],
      undefined,
    );
    assert.ok(facts.used > size.used, `${facts.used}`);
    // Where its documents go counts, as it does in a project's
    const located = allProjectsSize(list, [
      {
        id: randomUUID(),
        name: "Docs",
        kind: "notes",
        place: null,
        purpose: "",
        is_default: true,
      },
    ]);
    assert.ok(located.used > size.used, `${located.used}`);
    assert.equal(allProjectsSize([], undefined).used, 1);
  });
});
