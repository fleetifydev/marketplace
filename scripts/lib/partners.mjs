/**
 * Partner plugins: plugins this catalog lists but their makers keep in their
 * own repositories, each pinned to the commit the catalog reviewed.
 *
 * `partner-plugins.json` at the repo root lists them:
 *
 *   { "plugins": [ { "name": "acme", "repo": "https://github.com/acme/fleet-plugin",
 *                    "path": "plugin", "sha": "<40-hex commit>" } ] }
 *
 * The build fetches each one at its commit, validates it exactly like a
 * plugin in this repo (under its `name`), and lists it with a `remote`
 * pointer in `marketplace.v2.json` only: Fleet installs it from the
 * partner's repo at that commit (from 0.5.0 on); older versions, which
 * would look for it in this repo, never see it.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const PARTNERS_FILE = "partner-plugins.json";

const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
const REPO_RE = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SHA_RE = /^[0-9a-f]{40}$/;

/**
 * Read and check `partner-plugins.json`. A missing file means no partners.
 * @returns {{ partners: {name:string, repo:string, path:string, sha:string}[], issues: object[] }}
 */
export function loadPartners(repoRoot) {
  const file = path.join(repoRoot, PARTNERS_FILE);
  const issues = [];
  if (!fs.existsSync(file)) return { partners: [], issues };
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return { partners: [], issues: [{ level: "error", file: PARTNERS_FILE, message: `invalid JSON: ${e.message}` }] };
  }
  const list = Array.isArray(doc?.plugins) ? doc.plugins : null;
  if (!list) {
    return { partners: [], issues: [{ level: "error", file: PARTNERS_FILE, message: `"plugins" must be an array` }] };
  }
  const partners = [];
  const seen = new Set();
  for (const [i, p] of list.entries()) {
    const at = `plugins[${i}]`;
    const bad = (message) => issues.push({ level: "error", file: PARTNERS_FILE, message: `${at}: ${message}` });
    if (!p || typeof p !== "object") { bad("must be an object"); continue; }
    if (typeof p.name !== "string" || !NAME_RE.test(p.name)) { bad(`"name" must match ${NAME_RE}`); continue; }
    if (seen.has(p.name)) { bad(`"${p.name}" is listed twice`); continue; }
    if (typeof p.repo !== "string" || !REPO_RE.test(p.repo)) { bad(`"repo" must be https://github.com/<owner>/<repo>`); continue; }
    const sub = typeof p.path === "string" ? p.path.replace(/^\.\//, "").replace(/\/$/, "") : "";
    if (sub.split("/").includes("..") || path.isAbsolute(sub)) { bad(`"path" must stay inside the repository`); continue; }
    if (typeof p.sha !== "string" || !SHA_RE.test(p.sha)) { bad(`"sha" must be a full 40-character commit id`); continue; }
    seen.add(p.name);
    partners.push({ name: p.name, repo: p.repo, path: sub, sha: p.sha });
  }
  return { partners, issues };
}

/**
 * Fetch `partner` at its commit into a fresh temp dir, with the plugin folder
 * copied to `<tmp>/<name>/` so it validates like a plugin in this repo.
 * @returns {string} the temp dir (the caller removes it)
 */
export function fetchPartner(partner) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fleet-partner-"));
  const clone = path.join(tmp, ".clone");
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: clone,
      stdio: ["ignore", "ignore", "pipe"],
      timeout: 120_000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    });
  try {
    fs.mkdirSync(clone);
    git("init", "--quiet");
    git("remote", "add", "origin", partner.repo);
    git("fetch", "--quiet", "--depth", "1", "origin", partner.sha);
    git("checkout", "--quiet", "--detach", "FETCH_HEAD");
    const src = path.join(clone, partner.path);
    if (!fs.existsSync(src) || !fs.statSync(src).isDirectory()) {
      throw new Error(`"${partner.path || "."}" is not a folder at ${partner.sha}`);
    }
    fs.cpSync(src, path.join(tmp, partner.name), {
      recursive: true,
      verbatimSymlinks: true,
      filter: (p) => path.basename(p) !== ".git",
    });
    fs.rmSync(clone, { recursive: true, force: true });
  } catch (e) {
    // The caller never gets `tmp` when this throws: clean it up here.
    fs.rmSync(tmp, { recursive: true, force: true });
    throw e;
  }
  return tmp;
}
