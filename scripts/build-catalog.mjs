#!/usr/bin/env node
/**
 * build-catalog.mjs
 *
 * Generates the root `plugins.json` (and the legacy `marketplace.json` for
 * Fleet before 0.5.0) from per-plugin manifests, making each
 * `<plugin>/.fleetify-plugin/plugin.json` the single source of truth.
 *
 * The editorial header (name/description/homepage/icon) and the curated
 * `featured` list live in `scripts/catalog.meta.json`; everything else is
 * derived from the plugin manifests.
 *
 * Modes:
 *   (default) | --write   Build and write both catalogs.
 *   --check               Build in memory and compare to the on-disk file.
 *                         Exit 1 (with a fix hint) if they differ.
 *
 * Validation runs in BOTH modes. All validation errors are collected and
 * printed together; any error exits 1.
 *
 * No third-party dependencies — Node built-ins only (fs, path, url).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverPluginDirs, readJson } from "./lib/catalog.mjs";
import { emitGithubAnnotations, hasErrors, printIssues } from "./lib/issues.mjs";
import { compareSemver, findDuplicateServerIds, validatePlugin } from "./lib/validate.mjs";
import { V2_MIN_FLEETIFY_VERSION } from "./lib/constants.mjs";
import { fetchPartner, loadPartners, PARTNERS_FILE } from "./lib/partners.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");
const META_PATH = path.join(SCRIPT_DIR, "catalog.meta.json");
const OUTPUT_PATH = path.join(REPO_ROOT, "marketplace.json");
/**
 * Every plugin, for Fleet from V2_MIN_FLEETIFY_VERSION on, which reads this
 * file first. The legacy `marketplace.json` keeps only the plugins older Fleet versions
 * can install (no `min_fleetify_version` at or above that version), so a
 * plugin that needs the v2 server keys never reaches an app that would pass
 * them to its agents.
 */
const V2_OUTPUT_PATH = path.join(REPO_ROOT, "plugins.json");

/** Whether an older Fleet version may list `manifest`. */
function legacyListable(manifest) {
  const min = manifest && manifest.min_fleetify_version;
  return typeof min !== "string" || compareSemver(min, V2_MIN_FLEETIFY_VERSION) < 0;
}

/**
 * Validate the editorial meta file. Returns the parsed meta.
 * @returns {{name:string, description:string, homepage:string, icon:string, featured:string[]}}
 */
function loadMeta() {
  const meta = readJson(META_PATH);
  const problems = [];
  for (const key of ["name", "description", "homepage", "icon"]) {
    if (typeof meta[key] !== "string" || meta[key].length === 0) {
      problems.push(`catalog.meta.json: "${key}" must be a non-empty string`);
    }
  }
  if (!Array.isArray(meta.featured) || !meta.featured.every((f) => typeof f === "string")) {
    problems.push(`catalog.meta.json: "featured" must be an array of strings`);
  }
  if (problems.length) {
    for (const p of problems) console.error(`ERROR  ${p}`);
    process.exit(1);
  }
  return meta;
}

/**
 * Serialize a catalog document: pretty 2-space + trailing newline.
 * @param {object} doc
 * @returns {string}
 */
function serialize(doc) {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/**
 * Whether the plugin in `root/dir` is a connector: one of its servers is a
 * vendor's remote (`http`) server, which the user signs in to with Connect
 * in Fleet. Fleet lists connectors in their own section.
 * @param {string} root
 * @param {string} dir
 */
function isConnector(root, dir) {
  try {
    const mcp = JSON.parse(fs.readFileSync(path.join(root, dir, "mcp.json"), "utf8"));
    return Object.values(mcp.mcpServers ?? {}).some((s) => s && s.type === "http");
  } catch {
    return false;
  }
}

function main() {
  const args = process.argv.slice(2);
  const unknown = args.filter((a) => a !== "--check" && a !== "--write");
  if (unknown.length) {
    console.error(`Unknown argument(s): ${unknown.join(", ")}`);
    console.error("Usage: node scripts/build-catalog.mjs [--write|--check]");
    process.exit(2);
  }
  const checkMode = args.includes("--check");

  const meta = loadMeta();
  const featuredSet = new Set(meta.featured);

  const pluginDirs = discoverPluginDirs(REPO_ROOT);

  // Validate every plugin; collect ALL issues before bailing.
  const issues = [];
  const manifests = new Map();
  const servers = [];
  for (const dir of pluginDirs) {
    const result = validatePlugin(REPO_ROOT, dir);
    issues.push(...result.issues);
    if (result.manifest) manifests.set(dir, result.manifest);
    servers.push({ dir, serverIds: result.serverIds });
  }

  // Partner plugins: fetched at their pinned commit and validated the same
  // way, under their catalog name.
  const { partners, issues: partnerIssues } = loadPartners(REPO_ROOT);
  issues.push(...partnerIssues);
  const partnerManifests = new Map();
  const partnerConnectors = new Set();
  for (const partner of partners) {
    if (pluginDirs.includes(partner.name)) {
      issues.push({ level: "error", file: PARTNERS_FILE, message: `"${partner.name}" is also a plugin folder in this repo` });
      continue;
    }
    let tmp;
    try {
      tmp = fetchPartner(partner);
    } catch (e) {
      issues.push({ level: "error", file: PARTNERS_FILE, message: `"${partner.name}": couldn't fetch ${partner.repo} at ${partner.sha}: ${String(e.stderr || e.message).trim()}` });
      continue;
    }
    try {
      const result = validatePlugin(tmp, partner.name);
      issues.push(...result.issues.map((i) => ({ ...i, file: `${PARTNERS_FILE} → ${partner.name}/${i.file ?? ""}`.replace(/\/$/, "") })));
      if (result.manifest) partnerManifests.set(partner.name, result.manifest);
      if (isConnector(tmp, partner.name)) partnerConnectors.add(partner.name);
      servers.push({ dir: partner.name, serverIds: result.serverIds });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  issues.push(...findDuplicateServerIds(servers));

  // Featured entries must reference real plugin dirs (or partners).
  for (const f of meta.featured) {
    if (!pluginDirs.includes(f) && !partnerManifests.has(f)) {
      issues.push({
        level: "error",
        file: "scripts/catalog.meta.json",
        message: `featured plugin "${f}" has no matching plugin directory`,
      });
    }
  }

  emitGithubAnnotations(issues);
  if (hasErrors(issues)) {
    const count = issues.filter((i) => i.level === "error").length;
    console.error(`Validation failed with ${count} error(s):`);
    printIssues(issues);
    process.exit(1);
  }
  printIssues(issues); // warnings only, if any

  // Build the document. Plugin dirs are already sorted ascending.
  const plugins = pluginDirs.map((dir) => ({
    path: dir,
    featured: featuredSet.has(dir),
    ...(isConnector(REPO_ROOT, dir) ? { connector: true } : {}),
    manifest: manifests.get(dir),
  }));

  const head = {
    name: meta.name,
    description: meta.description,
    homepage: meta.homepage,
    icon: meta.icon,
  };
  const doc = { ...head, plugins: plugins.filter((p) => legacyListable(p.manifest)) };
  // Partners only in the v2 catalog: older apps would look for them here.
  const partnerEntries = partners
    .filter((p) => partnerManifests.has(p.name))
    .map((p) => ({
      path: p.name,
      featured: featuredSet.has(p.name),
      ...(partnerConnectors.has(p.name) ? { connector: true } : {}),
      manifest: partnerManifests.get(p.name),
      remote: { repo: p.repo, path: p.path, sha: p.sha },
    }));
  const v2Doc = {
    ...head,
    plugins: [...plugins, ...partnerEntries].sort((a, b) => a.path.localeCompare(b.path)),
  };

  const rendered = serialize(doc);
  const renderedV2 = serialize(v2Doc);
  const featuredCount = plugins.filter((p) => p.featured).length;

  // Compute DESYNC list: plugins whose OLD on-disk legacy catalog inline
  // manifest differs from the current plugin.json (i.e. the source of truth
  // has drifted from the previously generated/hand-maintained file).
  const desync = [];
  let priorDoc = null;
  if (fs.existsSync(OUTPUT_PATH)) {
    try {
      priorDoc = readJson(OUTPUT_PATH);
    } catch {
      priorDoc = null; // unreadable/corrupt prior file — treat as no prior data.
    }
  }
  if (priorDoc && Array.isArray(priorDoc.plugins)) {
    const priorByPath = new Map();
    for (const entry of priorDoc.plugins) {
      if (entry && typeof entry.path === "string") priorByPath.set(entry.path, entry.manifest);
    }
    for (const dir of pluginDirs) {
      if (!priorByPath.has(dir)) continue; // newly added plugin — not a desync.
      const before = JSON.stringify(priorByPath.get(dir));
      const after = JSON.stringify(manifests.get(dir));
      if (before !== after) desync.push(dir);
    }
  }

  if (checkMode) {
    const onDisk = fs.existsSync(OUTPUT_PATH) ? fs.readFileSync(OUTPUT_PATH, "utf8") : null;
    const onDiskV2 = fs.existsSync(V2_OUTPUT_PATH) ? fs.readFileSync(V2_OUTPUT_PATH, "utf8") : null;
    if (onDisk !== rendered || onDiskV2 !== renderedV2) {
      console.error("plugins.json / marketplace.json (legacy) out of sync — run: node scripts/build-catalog.mjs");
      process.exit(1);
    }
    console.log(`OK  catalogs in sync — ${plugins.length} plugins, ${featuredCount} featured.`);
    process.exit(0);
  }

  // Write mode (default / --write).
  fs.writeFileSync(OUTPUT_PATH, rendered);
  fs.writeFileSync(V2_OUTPUT_PATH, renderedV2);
  console.log(`Wrote plugins.json — ${v2Doc.plugins.length} plugins, and the legacy marketplace.json — ${doc.plugins.length} plugins (${featuredCount} featured, ${partnerEntries.length} from partners).`);
  for (const dir of desync) console.log(`DESYNC FIXED: ${dir}`);
  if (desync.length === 0) {
    console.log("No inline-manifest desyncs detected (every plugin.json already matched).");
  }
}

main();
