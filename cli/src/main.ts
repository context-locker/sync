// Resoludo's command: npx resoludo setup. MIT licence.
import { main } from "./cli.js";
import { ownPath } from "./place.js";
import { FAILED } from "./setup.js";

// Before anything starts, the sync script included, which takes this PATH too
if (process.env.PATH) process.env.PATH = ownPath(process.env.PATH);

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  () => {
    process.exitCode = FAILED;
  },
);
