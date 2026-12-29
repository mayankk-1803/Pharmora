const { spawnSync } = require("node:child_process");

// Restrict Windows watch events to source trees to avoid restart loops.
// Linux does not support Node's --watch-path option.
const watch =
  process.platform === "win32"
    ? [
        "--watch-path=src",
        "--watch-path=../../packages/validation",
        "--watch-path=../../packages/types",
      ]
    : ["--watch"];
const result = spawnSync(
  process.execPath,
  [...watch, "-r", "ts-node/register", "src/main.ts"],
  { stdio: "inherit" },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
