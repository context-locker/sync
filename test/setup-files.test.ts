// The website serves pinned copies of the setup steps and the sync scripts at
// context.locker/setup/<version>/. A published version never changes, the
// newest one matches the scripts here, and every version names the hashes of
// its own files. The public copy of this package has the versions beside it, and
// no website.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  ASK_PROTOCOL,
  SYNC_SCRIPT_RELEASE,
  guideTopics,
  SYNC_SCRIPT_VERSION,
} from "../src/index.js";

const WEBSITE = new URL("../../../apps/site/src/", import.meta.url);
const PUBLIC_COPY = !existsSync(WEBSITE);
const SITE = fileURLToPath(
  PUBLIC_COPY ? new URL("../", import.meta.url) : WEBSITE,
);
const SCRIPTS = fileURLToPath(new URL("../scripts/", import.meta.url));

const sha256 = (path: string) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

const versions = readdirSync(`${SITE}setup`)
  .filter((name) => /^v\d+$/.test(name))
  .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));

describe("the published setup files", () => {
  it("include at least one version", () => {
    assert.ok(versions.length > 0);
  });

  it("ask apps to speak to the user in plain words, in the newest version (G1-257)", () => {
    const skill = readFileSync(
      `${SITE}setup/${versions.at(-1)}/SKILL.md`,
      "utf8",
    );
    const rules = skill.split("## Ground rules")[1]?.split("\n## ")[0] ?? "";
    assert.match(
      rules,
      /\n- When you tell the user what you did or found, say what is so and what they need to decide, in the present tense and in plain English, with the main points only\./,
    );
  });

  it("leave how to do each step after setup to the guide, in the newest version (G1-309)", () => {
    const skill = readFileSync(
      `${SITE}setup/${versions.at(-1)}/SKILL.md`,
      "utf8",
    );
    const after = skill.split("\n## After setup\n")[1]?.split("\n## ")[0] ?? "";
    for (const topic of guideTopics("sync")) {
      if (
        [
          "topics/reporting.md",
          "topics/import.md",
          "topics/projects.md",
          "topics/changes.md",
          "topics/when-something-breaks.md",
          // Files came after setup 64, whose steps it isn't in; the setup
          // version the files mirror brings names it (CLK-368)
          "topics/files.md",
          // Tables too, whose rows the same setup version brings (CLK-367)
          "topics/tables.md",
          // Requirements came after the newest setup version, whose steps
          // it isn't in; the next one names it (CLK-776)
          "topics/requirements.md",
          // As did keeping a schedule, which Automations and Your agents
          // point to (CLK-839)
          "topics/schedules.md",
          // The lead session did too (CLK-879), and its check-in (CLK-897)
          "topics/lead.md",
          "topics/lead-check-in.md",
          // And writing an automation's instructions, which Automations
          // points to (CLK-948)
          "topics/automation-instructions.md",
        ].includes(topic.file)
      )
        continue;
      assert.ok(after.includes(`\`${topic.file}\``), topic.file);
    }
    for (const gone of [
      "## Tickets",
      "## Notes and facts",
      "## Feedback and recurring agent checks",
      "## Decisions in chat",
    ])
      assert.ok(!skill.includes(`\n${gone}\n`), gone);
    assert.ok(!skill.includes(ASK_PROTOCOL));
  });

  it("name the script they publish in the newest version (G1-281)", () => {
    const skill = readFileSync(
      `${SITE}setup/${versions.at(-1)}/SKILL.md`,
      "utf8",
    );
    const named = [
      ...skill.matchAll(/this release's sync script, version (\d+)/g),
    ].map(([, version]) => Number(version));
    assert.deepEqual(
      named,
      [SYNC_SCRIPT_VERSION],
      "the step after setup names SYNC_SCRIPT_VERSION as this release's sync script",
    );
  });

  it("match the scripts here in the newest version", () => {
    const newest = `${SITE}setup/${versions.at(-1)}/`;
    for (const script of ["sync.sh", "sync.ps1"]) {
      assert.equal(
        sha256(`${newest}${script}`),
        sha256(`${SCRIPTS}${script}`),
        `${script} changed: publish it as a new setup version, and leave the old ones as they are`,
      );
    }
  });

  for (const version of versions) {
    it(`name the hashes of their own scripts in ${version}`, () => {
      const dir = `${SITE}setup/${version}/`;
      const skill = readFileSync(`${dir}SKILL.md`, "utf8");
      assert.match(
        skill,
        /^---\nname: context-locker-setup\ndescription: .+\n---\n/,
      );
      assert.ok(
        skill.includes(`This is version ${version.slice(1)} of these steps,`),
        "the steps say which version they are",
      );
      assert.ok(
        skill.includes(`https://context.locker/setup/${version}/sync.sh`),
      );
      assert.ok(
        skill.includes(`\`${sha256(`${dir}sync.sh`)}\``),
        "sync.sh's hash",
      );
      assert.ok(
        skill.includes(`\`${sha256(`${dir}sync.ps1`)}\``),
        "sync.ps1's hash",
      );
      assert.doesNotMatch(skill, /%%[A-Z_0-9]+%%/);
    });
  }

  it("hold the newest scripts where the update command takes them from (G1-112)", () => {
    const release = SYNC_SCRIPT_RELEASE;
    assert.equal(release.version, SYNC_SCRIPT_VERSION);
    const dir = `${SITE}setup/v${release.setup}/`;
    assert.ok(
      versions.includes(`v${release.setup}`),
      `setup v${release.setup} is published`,
    );
    for (const [shell, script] of [
      ["sh", "sync.sh"],
      ["powershell", "sync.ps1"],
    ] as const) {
      assert.equal(
        sha256(`${dir}${script}`),
        release.sha256[shell],
        `SYNC_SCRIPT_RELEASE names ${script}'s SHA-256 in setup v${release.setup}`,
      );
      assert.equal(
        sha256(`${dir}${script}`),
        sha256(`${SCRIPTS}${script}`),
        `setup v${release.setup} holds the newest ${script}`,
      );
    }
    // Only a script with the update command can take it, and the newest
    // script has nothing to take
    assert.ok(release.updatesFrom >= 20, "update came in with script 20");
    assert.ok(release.updatesFrom <= release.version);
  });

  it(
    "are listed on the setup page, whose hashes the site build fills in",
    { skip: PUBLIC_COPY },
    () => {
      const page = readFileSync(`${SITE}setup.html`, "utf8");
      const newest = versions.at(-1);
      for (const file of ["SKILL.md", "sync.sh", "sync.ps1"]) {
        assert.ok(page.includes(`href="/setup/${newest}/${file}"`), file);
      }
      for (const placeholder of ["SKILL_MD", "SYNC_SH", "SYNC_PS1"]) {
        assert.ok(page.includes(`%%SHA256_${placeholder}%%`), placeholder);
      }
      assert.match(page, /<meta name="robots" content="noindex">/);
    },
  );
});
