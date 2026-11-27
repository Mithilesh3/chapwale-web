// Runs the workflow tests with Node's built-in test runner (no extra packages):
// 1. compile tests/ (and the lib files they import) to .test-build/ with the project's TypeScript,
// 2. run them. The tests use an in-memory fake Firestore: no network, no real database.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, ".test-build");

fs.rmSync(out, { recursive: true, force: true });

const testFiles = fs
  .readdirSync(path.join(root, "tests"))
  .filter((name) => name.endsWith(".ts"))
  .map((name) => path.join("tests", name));

const tsc = spawnSync(
  process.execPath,
  [
    path.join(root, "node_modules", "typescript", "bin", "tsc"),
    ...testFiles,
    "--outDir", out,
    "--rootDir", root,
    "--module", "commonjs",
    "--moduleResolution", "node",
    "--target", "es2022",
    "--esModuleInterop",
    "--skipLibCheck",
    "--strict",
    "--types", "node",
  ],
  { cwd: root, stdio: "inherit" }
);

if (tsc.status !== 0) {
  process.exit(tsc.status ?? 1);
}

// "server-only" is bundled inside Next.js, not installed; give the compiled tests an empty stub.
const stub = path.join(out, "node_modules", "server-only");
fs.mkdirSync(stub, { recursive: true });
fs.writeFileSync(path.join(stub, "index.js"), "module.exports = {};\n");
fs.writeFileSync(path.join(out, "package.json"), '{ "type": "commonjs" }\n');

const compiled = testFiles.filter((file) => file.endsWith(".test.ts")).map((file) => path.join(out, file.replace(/\.ts$/, ".js")));
const run = spawnSync(process.execPath, ["--test", ...compiled], { cwd: root, stdio: "inherit" });
process.exit(run.status ?? 1);
