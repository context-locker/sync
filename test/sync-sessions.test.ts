// A session of an agent, as the sync scripts tell Context Locker of it
// (CLK-585): the hook at a session's end tells it the session stopped, in one
// short call that prints nothing and always ends well; Claude Code's
// session-start hook keeps the session's id in the file Claude Code hands
// it, for the commands the session runs; and every request carries that id
// while CONTEXT_LOCKER_SESSION holds one Context Locker takes. These run the
// real scripts against a fake Context Locker.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";

import { SYNC_SCRIPT_VERSION } from "../src/index.js";
import { SCRIPT_PATH } from "./script-path.js";

const SCRIPTS = fileURLToPath(new URL("../scripts/", import.meta.url));
// SYNC_TEST_SHELLS=dash,pwsh runs only those, while working on the scripts
const ONLY = process.env.SYNC_TEST_SHELLS?.split(",");
const SHELLS = ["dash", "bash", "pwsh"].filter(
  (shell) =>
    spawnSync("sh", ["-c", `command -v ${shell}`]).status === 0 &&
    (!ONLY || ONLY.includes(shell)),
);
const SESSION = "3f2a9c1e-5b7d-4e8f-a0b1-c2d3e4f5a6b7";
const OTHER = "7c6b5a49-3827-4615-a4b3-c2d1e0f9a8b7";

/** One request the fake heard */
interface Heard {
  route: string;
  body: string;
  type: string;
  agent: string;
  auth: string;
  session: string | undefined;
}

/** A fake Context Locker, which answers as it's told */
class Fake {
  /** How the session's end is answered; hang never answers */
  end: number | "hang" = 204;
  requests: Heard[] = [];
}

describe("a session's end and its id (CLK-585)", () => {
  let server: Server;
  let baseUrl: string;
  let fake = new Fake();
  const work = mkdtempSync(join(tmpdir(), "ctx-sessions-"));

  before(async () => {
    server = createServer((request, response) => {
      let body = "";
      request.setEncoding("utf8");
      request.on("data", (chunk: string) => (body += chunk));
      request.on("end", () => {
        const url = new URL(request.url ?? "/", "http://fake");
        const route = `${request.method} ${url.pathname}`;
        fake.requests.push({
          route,
          body,
          type: request.headers["content-type"] ?? "",
          agent: request.headers["user-agent"] ?? "",
          auth: request.headers.authorization ?? "",
          session: request.headers["x-context-locker-session"] as
            string | undefined,
        });
        if (route === "POST /v1/sync/session/end") {
          if (fake.end === "hang") return;
          response.writeHead(fake.end, { "content-type": "application/json" });
          response.end(fake.end === 204 ? undefined : '{"error":"internal"}');
        } else if (route === "POST /v1/sync/whoami") {
          response.writeHead(200, { "content-type": "text/plain" });
          response.end("You're Codex on a computer.\n");
        } else {
          // Anything else, such as a sync's manifest, can't be served now
          response.writeHead(503, { "content-type": "application/json" });
          response.end('{"error":"unavailable"}');
        }
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(async () => {
    // A request left hanging would hold the server open
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    rmSync(work, { recursive: true, force: true });
  });

  const scriptName = (shell: string) =>
    shell === "pwsh" ? "sync.ps1" : "sync.sh";

  /** A computer with the app connected, and this script where setup puts it */
  function computer(
    shell: string,
    harness: string,
    options: { api?: string; token?: boolean } = {},
  ) {
    fake = new Fake();
    const home = mkdtempSync(join(work, "home-"));
    const clHome = join(home, ".contextlocker");
    mkdirSync(join(clHome, harness), { recursive: true });
    writeFileSync(
      join(clHome, "config"),
      `api=${options.api ?? baseUrl}\nsite=${baseUrl}\n`,
    );
    if (options.token !== false) {
      writeFileSync(join(clHome, harness, "token"), "ctxl_at_test\n", {
        mode: 0o600,
      });
    }
    const installed = join(clHome, scriptName(shell));
    copyFileSync(join(SCRIPTS, scriptName(shell)), installed);
    return { home, clHome, installed, harness };
  }

  /** Runs the script as a hook does, with what the app hands it on stdin, timing it */
  function run(
    shell: string,
    machine: { home: string; installed: string; harness: string },
    words: string[],
    options: { input?: string; env?: Record<string, string> } = {},
  ): Promise<{
    status: number | null;
    stdout: string;
    stderr: string;
    took: number;
  }> {
    const args =
      shell === "pwsh"
        ? [
            "-NoProfile",
            "-NonInteractive",
            "-File",
            machine.installed,
            ...words,
          ]
        : [machine.installed, ...words];
    const started = Date.now();
    return new Promise((resolve, reject) => {
      const child = spawn(shell, args, {
        cwd: machine.home,
        env: {
          PATH: SCRIPT_PATH,
          HOME: machine.home,
          POWERSHELL_TELEMETRY_OPTOUT: "1",
          ...options.env,
        },
        stdio: [
          options.input === undefined ? "ignore" : "pipe",
          "pipe",
          "pipe",
        ],
      });
      let stdout = "";
      let stderr = "";
      child.stdout
        ?.setEncoding("utf8")
        .on("data", (chunk: string) => (stdout += chunk));
      child.stderr
        ?.setEncoding("utf8")
        .on("data", (chunk: string) => (stderr += chunk));
      if (options.input !== undefined) {
        // A hook that asks nothing may end before it reads what it's handed
        child.stdin?.on("error", () => {});
        child.stdin?.end(options.input);
      }
      const timer = setTimeout(() => child.kill("SIGKILL"), 60_000);
      child.on("error", reject);
      child.on("close", (status) => {
        clearTimeout(timer);
        resolve({ status, stdout, stderr, took: Date.now() - started });
      });
    });
  }

  const ended = (session = SESSION) =>
    `{"session_id":"${session}","transcript_path":"/tmp/t.jsonl","cwd":"/tmp","hook_event_name":"SessionEnd","reason":"prompt_input_exit"}`;
  const started = (session = SESSION) =>
    `{"session_id":"${session}","transcript_path":"/tmp/t.jsonl","cwd":"/tmp","hook_event_name":"SessionStart","source":"startup"}`;
  const endCalls = () =>
    fake.requests.filter(
      (heard) => heard.route === "POST /v1/sync/session/end",
    );

  for (const shell of SHELLS) {
    describe(`in ${shell}`, () => {
      const scriptShell = shell === "pwsh" ? "powershell" : "sh";

      it("tells Context Locker a session ended, from the JSON the app hands its hook, and prints nothing", async () => {
        for (const harness of ["claude-code", "codex"]) {
          const machine = computer(shell, harness);
          const done = await run(shell, machine, ["end", harness], {
            input: ended(),
          });
          assert.deepEqual(
            { status: done.status, stdout: done.stdout, stderr: done.stderr },
            { status: 0, stdout: "", stderr: "" },
          );
          const [call, ...more] = endCalls();
          assert.deepEqual(more, []);
          assert.deepEqual(JSON.parse(call?.body ?? "{}"), {
            session: SESSION,
          });
          assert.match(call?.type ?? "", /^application\/json\b/);
          assert.equal(call?.auth, "Bearer ctxl_at_test");
          assert.equal(
            call?.agent,
            `context-locker-sync/${SYNC_SCRIPT_VERSION} (${harness}; ${scriptShell})`,
          );
          // Nothing else is asked, and nothing is kept on the computer
          assert.equal(fake.requests.length, 1);
          assert.equal(
            existsSync(join(machine.clHome, harness, "prompt-asked")),
            false,
          );
        }
      });

      it("asks nothing without a session id or a connection here", async () => {
        const machine = computer(shell, "codex");
        for (const input of [
          "",
          '{"hook_event_name":"SessionEnd"}',
          `{"session_id":"not one, as it has spaces"}`,
          `{"session_id":"${"a".repeat(201)}"}`,
        ]) {
          const quiet = await run(shell, machine, ["end", "codex"], { input });
          assert.deepEqual(
            { status: quiet.status, stdout: quiet.stdout },
            { status: 0, stdout: "" },
            input,
          );
        }
        // Nor with nothing at all on stdin
        const alone = await run(shell, machine, ["end", "codex"]);
        assert.equal(alone.status, 0);
        assert.deepEqual(endCalls(), []);

        const away = computer(shell, "claude-code", { token: false });
        const unconnected = await run(shell, away, ["end", "claude-code"], {
          input: ended(),
        });
        assert.deepEqual(
          { status: unconnected.status, stdout: unconnected.stdout },
          { status: 0, stdout: "" },
        );
        assert.deepEqual(fake.requests, []);
      });

      it("ends well, within a moment, whatever Context Locker does", async () => {
        const machine = computer(shell, "codex");
        fake.end = 500;
        const refused = await run(shell, machine, ["end", "codex"], {
          input: ended(),
        });
        assert.deepEqual(
          { status: refused.status, stdout: refused.stdout },
          { status: 0, stdout: "" },
        );

        // An answer that never comes: it gives up after a second, so it takes
        // a few seconds at most beyond an answer that came at once, which
        // counts the shell's own start on a slow, busy machine too (CLK-801)
        fake.end = "hang";
        const waited = await run(shell, machine, ["end", "codex"], {
          input: ended(),
        });
        assert.deepEqual(
          { status: waited.status, stdout: waited.stdout },
          { status: 0, stdout: "" },
        );
        assert.equal(endCalls().length, 2);
        assert.ok(
          waited.took < refused.took + 4_000,
          `took ${waited.took} ms, against ${refused.took} ms for an answer at once`,
        );

        // Nothing listening
        const away = computer(shell, "codex", { api: "http://127.0.0.1:9" });
        const unreachable = await run(shell, away, ["end", "codex"], {
          input: ended(),
        });
        assert.deepEqual(
          { status: unreachable.status, stdout: unreachable.stdout },
          { status: 0, stdout: "" },
        );
      });

      it("keeps the session's id for later commands at a Claude Code session start, once", async () => {
        const machine = computer(shell, "claude-code");
        const envFile = join(machine.home, "session-env.sh");
        // Another hook's line, with no newline after it
        writeFileSync(envFile, "export NODE_ENV=production");
        const env = { CLAUDE_ENV_FILE: envFile };
        const first = await run(shell, machine, ["claude-code"], {
          input: started(),
          env,
        });
        // Context Locker can't be reached here, and the session start goes on
        assert.equal(first.status, 0, first.stderr);
        assert.equal(
          readFileSync(envFile, "utf8"),
          `export NODE_ENV=production\nexport CONTEXT_LOCKER_SESSION=${SESSION}\n`,
        );

        // The same session again, as after compaction, keeps it once
        await run(shell, machine, ["claude-code"], { input: started(), env });
        // A new session, as after /clear, follows it
        await run(shell, machine, ["claude-code"], {
          input: started(OTHER),
          env,
        });
        assert.equal(
          readFileSync(envFile, "utf8"),
          `export NODE_ENV=production\nexport CONTEXT_LOCKER_SESSION=${SESSION}\nexport CONTEXT_LOCKER_SESSION=${OTHER}\n`,
        );
      });

      it("keeps nothing without the file, for another app, or from a daily run", async () => {
        const claude = computer(shell, "claude-code");
        const plain = await run(shell, claude, ["claude-code"], {
          input: started(),
        });
        assert.equal(plain.status, 0, plain.stderr);

        const codex = computer(shell, "codex");
        const envFile = join(codex.home, "session-env.sh");
        await run(shell, codex, ["codex"], {
          input: started(),
          env: { CLAUDE_ENV_FILE: envFile },
        });
        assert.equal(existsSync(envFile), false);

        const daily = computer(shell, "claude-code");
        await run(shell, daily, ["claude-code", "--daily"], {
          input: started(),
          env: { CLAUDE_ENV_FILE: envFile },
        });
        assert.equal(existsSync(envFile), false);
      });

      it("sends the session's id with every request while CONTEXT_LOCKER_SESSION holds one", async () => {
        const machine = computer(shell, "codex");
        const asked = await run(shell, machine, ["whoami", "codex"], {
          env: { CONTEXT_LOCKER_SESSION: SESSION },
        });
        assert.equal(asked.status, 0, asked.stderr);
        assert.equal(asked.stdout, "You're Codex on a computer.\n");
        assert.deepEqual(
          fake.requests.map((heard) => [heard.route, heard.session]),
          [["POST /v1/sync/whoami", SESSION]],
        );

        // None that Context Locker wouldn't take, and none without one
        for (const value of ["", "not one", "a".repeat(201), `${SESSION}\n`]) {
          fake.requests = [];
          const plain = await run(shell, machine, ["whoami", "codex"], {
            env: value ? { CONTEXT_LOCKER_SESSION: value } : {},
          });
          assert.equal(plain.status, 0, plain.stderr);
          assert.deepEqual(
            fake.requests.map((heard) => [heard.route, heard.session]),
            [["POST /v1/sync/whoami", undefined]],
            JSON.stringify(value),
          );
        }
      });
    });
  }
});
