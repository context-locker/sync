// Context Locker's guide (G1-309): one topic to a file, filled for chat apps
// and for apps on device sync, each within its budget, in every app's skills
// folder. The website's copy, from guideForPeople, isn't part of this copy.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AI_TEXT_BUDGETS,
  COMPILED_HARNESSES,
  GUIDE_SKILL_ID,
  GUIDE_SKILL_NAME,
  compile,
  guideSkillFiles,
  guideTopics,
  injectionMatches,
  isReservedSkillName,
  standingRules,
  type GuideEnvironment,
} from "../src/index.js";

const ENVIRONMENTS: GuideEnvironment[] = ["mcp", "sync"];

describe("Context Locker's guide (G1-309)", () => {
  it("fills every slot, keeps each topic within its budget and reads as plain text", () => {
    for (const environment of ENVIRONMENTS) {
      for (const topic of guideTopics(environment)) {
        assert.doesNotMatch(topic.text, /\{\w+\}/, topic.file);
        assert.ok(
          topic.text.length <= AI_TEXT_BUDGETS.guideTopic,
          `${environment} ${topic.file}: ${topic.text.length}`,
        );
        assert.deepEqual(injectionMatches(topic.text), [], topic.file);
        // Its title, then what it says: the index gives when to open it,
        // so the topic doesn't say it again (CLK-640)
        assert.match(topic.text, /^# .+\n\n(?!Open this topic )\S/, topic.file);
      }
    }
  });

  it("tells an agent how to keep a link up when it doesn't open, in every app (CLK-422)", () => {
    for (const environment of ENVIRONMENTS) {
      const topic = guideTopics(environment).find(
        (candidate) => candidate.file === "topics/notes-and-links.md",
      )!;
      assert.match(
        topic.text,
        /\n- When a link's page is gone, change its address to where it moved, or archive it, saying why\. When you can't sign in or have no access, leave it and say so\.\n/,
        environment,
      );
    }
  });

  it("sends a file to its one-time address and never as text, and on a computer says so for a project only MCP reaches (CLK-622)", () => {
    const topic = (environment: GuideEnvironment, file: string) =>
      guideTopics(environment).find((candidate) => candidate.file === file)!
        .text;
    const files = topic("mcp", "topics/files.md");
    assert.match(files, /one-time address the reply gives/);
    assert.match(
      files,
      /Never send it as text: when you can't send it, give its web address, or ask the person to let your shell reach the address or to add the file\./,
    );
    for (const environment of ENVIRONMENTS)
      for (const file of ["files", "tasks", "ask-parts"])
        assert.doesNotMatch(
          topic(environment, `topics/${file}.md`),
          /as text in parts/,
          `${environment} ${file}`,
        );
    // On a computer, the files topic says it in a line of its own, and the
    // tasks and ask-parts topics where they say how to send each file
    assert.ok(
      topic("sync", "topics/files.md").includes(
        "\n- In a project only your MCP tools reach, send files to upload's one-time address.\n",
      ),
    );
    for (const file of ["tasks", "ask-parts"])
      assert.ok(
        topic("sync", `topics/${file}.md`).includes(
          "Send each with `files <app> upload <path>`, or to upload's one-time address in a project only your MCP tools reach, ",
        ),
        file,
      );
    for (const file of ["files", "tasks", "ask-parts"])
      assert.doesNotMatch(
        topic("mcp", `topics/${file}.md`),
        /only your MCP tools reach/,
        file,
      );
  });

  it("tells an agent in ChatGPT to pass the file to upload, in the chat apps' files topic alone (CLK-625)", () => {
    const line = "In ChatGPT, pass the file to upload as file.";
    const files = (environment: GuideEnvironment) =>
      guideTopics(environment).find(
        (topic) => topic.file === "topics/files.md",
      )!.text;
    assert.ok(files("mcp").includes(line));
    assert.ok(!files("sync").includes(line));
  });

  it("lists each topic in its index, in one line, and nothing else", () => {
    for (const environment of ENVIRONMENTS) {
      const files = guideSkillFiles(environment);
      const index = files.find((file) => file.path === "SKILL.md")!.content;
      assert.match(index, new RegExp(`^---\\nname: ${GUIDE_SKILL_NAME}\\n`));
      const topics = files.filter((file) => file.path !== "SKILL.md");
      assert.deepEqual(
        [...index.matchAll(/^- `(topics\/[\w-]+\.md)`: /gm)].map(
          ([, file]) => file,
        ),
        topics.map((file) => file.path),
      );
    }
    // Sync on a computer is for apps on device sync only
    assert.ok(
      guideTopics("sync").some((topic) => topic.file === "topics/sync.md"),
    );
    assert.ok(
      !guideTopics("mcp").some((topic) => topic.file === "topics/sync.md"),
    );
  });

  it("says each environment's own tools and commands", () => {
    const text = (environment: GuideEnvironment) =>
      guideTopics(environment)
        .map((topic) => topic.text)
        .join("\n");
    assert.match(text("mcp"), /write_task/);
    assert.match(text("mcp"), /with remember/);
    assert.doesNotMatch(text("mcp"), /tasks <app>|remember <app>/);
    assert.match(text("sync"), /`tasks <app> write`/);
    assert.match(text("sync"), /`remember <app>`/);
  });

  it("goes into every app's skills folder, beside the Import skill, and keeps its name", () => {
    for (const harness of COMPILED_HARNESSES) {
      const skills = compile({
        harness,
        project: null,
        preferences: [],
        skills: [{ id: "x", version: 1, name: GUIDE_SKILL_NAME, files: [] }],
      });
      const guide = skills.outputs.filter(
        (output) =>
          output.kind === "skill" &&
          output.target.endsWith(`/${GUIDE_SKILL_NAME}`),
      );
      assert.equal(guide.length, 1, harness);
      assert.equal(
        guide[0]!.kind === "skill" && guide[0]!.item.id,
        GUIDE_SKILL_ID,
      );
      assert.ok(
        skills.notes.some((note) =>
          note.includes("Context Locker's own skills"),
        ),
        harness,
      );
    }
    assert.ok(isReservedSkillName(GUIDE_SKILL_NAME));
    assert.ok(!isReservedSkillName("context-lockers"));
  });

  it("is named in the standing rules wherever an app reads them", () => {
    assert.match(
      standingRules("mcp"),
      /the skill context-locker, with get_skill/,
    );
    assert.match(
      standingRules("sync"),
      /the skill context-locker in your skills folder/,
    );
    assert.match(standingRules("brief"), /context\.locker\/docs/);
  });
});

describe("work for review goes in a format the app opens (CLK-607)", () => {
  it("says so in the files and asking topics, in both settings, within each topic's budget", () => {
    for (const setting of ["mcp", "sync"] as const) {
      const topic = (file: string) =>
        guideTopics(setting).find((one) => one.file === file)!.text;
      const files = topic("topics/files.md");
      assert.match(
        files,
        /Attach work the person should review in a format the app opens, a PDF, a picture or Markdown/,
      );
      assert.match(
        files,
        /Attach finished work as itself, such as a final PowerPoint deck or a video, even when the app can't show it yet[\s\S]*Never turn it into words in its place\./,
      );
      assert.match(
        topic("topics/asking.md"),
        /Send other work for review as a PDF, a picture or Markdown, which they annotate in place/,
      );
      assert.match(
        topic("topics/tasks.md"),
        /The person's comments on a task's text come as a request/,
      );
      for (const file of [
        "topics/files.md",
        "topics/asking.md",
        "topics/tasks.md",
      ])
        assert.ok(
          topic(file).length <= AI_TEXT_BUDGETS.guideTopic,
          `${setting} ${file}`,
        );
    }
  });
});

// Alan, 30 Nov 2026: the agent that takes a request for work investigates
// it and makes an evidenced, viable task that's good to put in Ready, and
// asks on Home where it's unclear, never a copy of the words
describe("a request for work is shaped into a task fit for Ready (CLK-614)", () => {
  it("gives Finishing a doc a topic of its own, with the steps in order, in both settings", () => {
    for (const setting of ENVIRONMENTS) {
      const topics = guideTopics(setting);
      const text = topics.find(
        (one) => one.file === "topics/finishing.md",
      )!.text;
      assert.ok(text.length <= AI_TEXT_BUDGETS.guideTopic, setting);
      assert.match(text, /^# Finishing a doc\n/);
      const steps = [
        /Each keeps the person's words\./,
        /Work becomes a task fit for Ready, never a copy of the words/,
        /Do the step the person is waiting on first, then shape the request before (the chat|your session) ends\./,
        /When you start, mark it under way with (mark_fix, its id, outcome working and session_name once a reply named your session|the sync script's `fix <app> --working <id>`): the person sees it, and other agents leave it for a day\./,
        /Search the board for a task that covers it, its archive included/,
        /Revise a match in Planning\. For one further along, write only what's new, as a task of its own that links to it\./,
        /Read what's there now where it points: the code, the docs or the app, looking only\. Say what you read and when\./,
        /Split asks that stand apart into a task each\./,
        /Judge it: what it adds and takes away, what it meets in a preference, a source of truth or work under way, and whether it can work as asked\./,
        /its outcome as title, Why quoting the person's words with their first name and the date, What's there now with its evidence, what to build, Definition of done, Left out, labels and links\./,
        /Keep the depth in proportion\. A small fix needs a line on what's there now, the change and its definition of done\./,
        /Settle what's cheap to change and record each call on the task\. Ask the rest from its item, as the asking topic says\./,
        /when it's unclear, meets something that holds or can't work as asked, and make no task until it's answered\./,
        // A reminder is offered as each setting can set one (CLK-640)
        /An idea or a decision for later is a note, as the tasks topic says\. (Ask whether to set a reminder on it, and set one as the reminders topic says if they want it|Tell the person they can set a reminder on it with Set reminder on its page in Context Locker, as you can't set one here)\./,
        /file it with filing\.as task and tasks, each whole: title, text, labels and links, with project naming where it belongs, or left out for the board of the place it was sent from, Personal context's included\. Context Locker makes them in Planning in one step, each linking to the request\./,
        /When a task there already is covers it, revise it or comment on it first, then file it with task, that task's ID, in place of tasks: no task is made\./,
        /ask one approval on it with state ready: its title, and a line on what the request asked and what the task now holds\. The request's words never count as that approval\./,
        /Leave a request for another agent when you can't read what it touches\. Never file it unshaped to clear it\./,
      ];
      let from = 0;
      for (const step of steps) {
        const found = step.exec(text.slice(from));
        assert.ok(found, `${setting}: ${step} after the step before`);
        from += found.index + found[0].length;
      }
      // Notes and links keeps its own subject, and points to the topic
      const notes = topics.find(
        (one) => one.file === "topics/notes-and-links.md",
      )!.text;
      assert.doesNotMatch(notes, /filing\.as/);
      assert.match(
        notes,
        /To file a request the person sent, or finish a doc they added, open the Finishing a doc topic\./,
      );
    }
  });
});

// Alan, 2 Dec 2026: New request starts on Auto, where the agent finds the
// right project for a request and asks when it's not sure, and the person
// can still pick one; the person's answer on its item decides the board
describe("a request on Auto files where it belongs, and where the person's answer says (CLK-624, CLK-628)", () => {
  it("says so in Finishing a doc, in both settings, within its budget", () => {
    for (const setting of ENVIRONMENTS) {
      const text = guideTopics(setting).find(
        (one) => one.file === "topics/finishing.md",
      )!.text;
      assert.ok(text.length <= AI_TEXT_BUDGETS.guideTopic, setting);
      assert.match(
        text,
        /- Its item says where the person sent it\. Sent to a place they picked, it files only there\. On Auto, file work where it belongs, among the projects you may use, and anything else where it was sent\.\n- Ask from its item on your fix list when its meaning or place is unclear, and file it where the person's answer says\.\n/,
        setting,
      );
      assert.doesNotMatch(text, /the project its words name/, setting);
    }
  });
});

// Alan, 30 Nov 2026: an agent reacts only to the updates for the project it's
// working on, and Personal context and Team context reach every agent
describe("an agent hears its project's news, by the call or the folder (CLK-609)", () => {
  it("says so in the projects topic, in each setting's words", () => {
    const topic = (setting: GuideEnvironment) =>
      guideTopics(setting).find((one) => one.file === "topics/projects.md")!
        .text;
    assert.match(
      topic("mcp"),
      /Name the project in each call when the work belongs to one: the line on its reply then says that project's news with what's outside projects, and a call naming none only what's outside projects\./,
    );
    assert.match(
      topic("sync"),
      /In a project's folder, the session start and the line at a prompt say that project's news with what's outside projects\. Another project's waits for a session there, and `fix <app> --all` lists every one\./,
    );
  });
});

// Alan, 2 Dec 2026: a member's project memory is the whole project's, and a
// private memory, even about a project, goes in Personal context
describe("memory files from a project's folder are the project's (CLK-616)", () => {
  it("says so in the sync topic, and where a private memory goes in every setting", () => {
    const topic = (setting: GuideEnvironment, file: string) =>
      guideTopics(setting).find((one) => one.file === file)!.text;
    assert.match(
      topic("sync", "topics/sync.md"),
      /this app's memory files sync both ways: a project folder's into that project, which everyone who may use it reads, and the rest into your own memory\./,
    );
    // On a computer, a memory naming no place goes to the folder's project,
    // so "project": null names Personal context there
    for (const [setting, none] of [
      ["mcp", "no project"],
      ["sync", '"project": null'],
    ] as const)
      assert.match(
        topic(setting, "topics/memory.md"),
        new RegExp(
          `\\n- Keep a private memory, even a private observation about a project, in Personal context, with remember, kind memory and ${none}, and keep it out of a memory file in a project's folder\\.\\n`,
        ),
      );
  });

  it("says where a memory naming no place goes: on a computer the folder's project, else Personal context (CLK-616)", () => {
    const memory = (setting: GuideEnvironment) =>
      guideTopics(setting).find((one) => one.file === "topics/memory.md")!.text;
    assert.match(
      memory("mcp"),
      /A memory goes in the memory table of the place it's about: a project, Personal context with no project named, or a team's Team context\./,
    );
    assert.match(
      memory("sync"),
      /A memory goes in the memory table of the place it's about: a project, a team's Team context, or with no place named the project whose folder you work in, else Personal context\./,
    );
  });
});
