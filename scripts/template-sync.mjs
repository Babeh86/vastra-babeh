#!/usr/bin/env node
/**
 * Pull the latest prototype-boilerplate into a project created from it
 * ("Use this template"). Run inside the derived project:
 *
 *   pnpm template:sync
 *
 * First run on a fresh template copy: GitHub's template button creates a new
 * history with no link to the boilerplate, so a plain merge would conflict on
 * every file. If the project's content is still identical to some boilerplate
 * commit, pass it once to record the link (no files change):
 *
 *   pnpm template:sync --link <boilerplate-commit>
 *
 * After that, every update is an ordinary `git merge template/main`; project
 * changes are kept and real conflicts show up only where both sides edited.
 * Does nothing inside prototype-boilerplate itself.
 */
import { execSync } from "node:child_process";

const URL = "https://github.com/oozwals/prototype-boilerplate.git";
const sh = (cmd, opts = {}) => execSync(cmd, { stdio: "pipe", encoding: "utf8", ...opts }).trim();
const run = (cmd) => execSync(cmd, { stdio: "inherit" });

const origin = (() => {
  try {
    return sh("git remote get-url origin");
  } catch {
    return "";
  }
})();
if (/prototype-boilerplate(\.git)?$/.test(origin)) {
  console.log("This is the template itself — nothing to sync.");
  process.exit(0);
}
if (sh("git status --porcelain")) {
  console.error("✖ Commit or stash your changes first.");
  process.exit(1);
}

const remotes = sh("git remote").split("\n");
if (!remotes.includes("template")) run(`git remote add template ${URL}`);
run("git fetch template");

const linkIdx = process.argv.indexOf("--link");
if (linkIdx > 0) {
  const base = process.argv[linkIdx + 1];
  try {
    sh(`git diff --quiet HEAD ${base}`);
  } catch {
    console.error(`✖ Project content differs from ${base}; linking would hide those changes. Pick the commit it was created from.`);
    process.exit(1);
  }
  run(`git merge --allow-unrelated-histories -s ours ${base} -m "Link history to prototype-boilerplate template (${base})"`);
}

try {
  sh("git merge-base HEAD template/main");
} catch {
  console.error("✖ No shared history with the template yet. Run once: pnpm template:sync --link <boilerplate-commit>");
  process.exit(1);
}

run("git merge --no-edit template/main");
console.log("\n✓ Template merged. Next: pnpm install && pnpm check, then push.");
