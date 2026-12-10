#!/usr/bin/env node
/**
 * verify_milestone.mjs — Ironclad commit-integrity, anti-slop, OpenAPI parity,
 * bundle-size, LOC-purge, benchmark, and red-team acceptance gate.
 *
 * Works identically during agent self-checks (dirty worktree vs HEAD) and
 * Atrui's merge gate (clean worktree comparing HEAD vs HEAD~1).
 * Never mutates tracked/untracked files inside the worktree during verification.
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

const home = os.homedir();
const extraPaths = [
  path.join(home, ".local", "bin"),
  path.join(home, ".bun", "bin"),
  path.join(home, ".nvm", "versions", "node", "v26.12.1", "bin"),
];
process.env.PATH = [...extraPaths, process.env.PATH || ""].join(path.delimiter);

const mainRepoRoot = (() => {
  try {
    const common = execFileSync("git", ["rev-parse", "--git-common-dir"], { encoding: "utf8" }).trim();
    return path.resolve(common, "..");
  } catch {
    return process.cwd();
  }
})();
const sharedNodeModules = path.join(mainRepoRoot, "node_modules");
if (fs.existsSync(sharedNodeModules)) {
  process.env.NODE_PATH = process.env.NODE_PATH
    ? `${sharedNodeModules}${path.delimiter}${process.env.NODE_PATH}`
    : sharedNodeModules;
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const v = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
      out[k] = v;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const slug = args.pkg;
const milestone = args.milestone;
const specArg = args.spec || path.join("specs", "valid", `${slug}.json`);
const workRoot = process.cwd();
const pkgDir = path.join(workRoot, "packages", slug || "");

const VALID_MILESTONES = new Set([
  "sdk-mcp",
  "chaos-tests",
  "bundle-opt",
  "loc-purge",
  "sub5kb",
  "bench-5x",
  "redteam",
]);

function fail(reason) {
  console.error(`VERIFY_FAIL [${slug || "?"}/${milestone || "?"}]: ${reason}`);
  process.exit(1);
}

if (!slug || !/^[a-z0-9][a-z0-9._-]*$/i.test(slug)) {
  fail("missing or invalid --pkg <slug>");
}
if (!VALID_MILESTONES.has(milestone)) {
  fail(`missing or invalid --milestone (want one of: ${[...VALID_MILESTONES].join(", ")})`);
}
if (!fs.existsSync(pkgDir)) {
  fail(`package directory not found: ${pkgDir}`);
}

function walkTsFiles(dir) {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkTsFiles(full));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) files.push(full);
  }
  return files;
}

function countSubstantiveLoc(files) {
  let loc = 0;
  for (const file of files) {
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    let inBlock = false;
    for (const raw of lines) {
      let line = raw.trim();
      if (!line) continue;
      if (inBlock) {
        const end = line.indexOf("*/");
        if (end >= 0) {
          inBlock = false;
          line = line.slice(end + 2).trim();
          if (!line) continue;
        } else {
          continue;
        }
      }
      if (line.startsWith("//")) continue;
      if (line.startsWith("/*")) {
        const end = line.indexOf("*/", 2);
        if (end < 0) {
          inBlock = true;
          continue;
        }
        line = line.slice(end + 2).trim();
        if (!line) continue;
      }
      loc++;
    }
  }
  return loc;
}

function runCmd(cmd, cmdArgs, cwd = workRoot, extraEnv = {}) {
  const res = spawnSync(cmd, cmdArgs, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...extraEnv },
    maxBuffer: 16 * 1024 * 1024,
  });
  return {
    status: res.status ?? 1,
    stdout: res.stdout || "",
    stderr: res.stderr || "",
    error: res.error,
  };
}

// 1. Check required package structure
const clientEntry = path.join(pkgDir, "src", "client.ts");
const mcpEntry = path.join(pkgDir, "src", "mcp.ts");
const pkgJsonPath = path.join(pkgDir, "package.json");
const tsconfigPath = path.join(pkgDir, "tsconfig.json");
for (const reqFile of [pkgJsonPath, tsconfigPath, clientEntry, mcpEntry]) {
  if (!fs.existsSync(reqFile)) {
    fail(`missing required package file: ${path.relative(workRoot, reqFile)}`);
  }
}

// Zero external runtime deps in SDK client (allow only relative imports and @factory/core)
const clientSrc = fs.readFileSync(clientEntry, "utf8");
for (const m of clientSrc.matchAll(/^\s*import\s+[\s\S]*?from\s+["']([^"']+)["']/gm)) {
  const mod = m[1];
  if (!mod.startsWith(".") && mod !== "@factory/core" && !mod.startsWith("@factory/core/")) {
    fail(`src/client.ts must be zero-dependency (found forbidden import "${mod}")`);
  }
}

// 2. Strict Anti-Slop Scan across all package .ts files
const srcFiles = walkTsFiles(path.join(pkgDir, "src"));
const testFiles = walkTsFiles(path.join(pkgDir, "test"));
const benchFiles = walkTsFiles(path.join(pkgDir, "bench"));
const allTsFiles = [...srcFiles, ...testFiles, ...benchFiles];
if (srcFiles.length === 0) fail("no .ts files in src/");
if (testFiles.length === 0) fail("no .test.ts files in test/");

const SLOP_RULES = [
  { name: "TODO/FIXME/XXX/HACK marker", re: /\b(?:TODO|FIXME|XXX|HACK)\b/ },
  { name: "not implemented placeholder", re: /not\s+implemented|NotImplemented/i },
  { name: "explicit any type", re: /:\s*any\b|\bas\s+any\b|<any>|\bany\[\]/ },
  { name: "TypeScript suppression directive", re: /@ts-ignore|@ts-expect-error|@ts-nocheck/ },
  { name: "eslint-disable directive", re: /eslint-disable/ },
  { name: "skipped or todo test", re: /\b(?:test|it|describe)\.(?:skip|todo)\s*\(/ },
  { name: "ellipsis stub placeholder", re: /^\s*(?:\/\/\s*\.\.\.|\/\*\s*\.\.\.\s*\*\/|\.\.\.;?)\s*$/ },
];

for (const file of allTsFiles) {
  const rel = path.relative(workRoot, file);
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of SLOP_RULES) {
      if (rule.re.test(line)) {
        fail(`anti-slop violation (${rule.name}) at ${rel}:${i + 1}: ${line.trim().slice(0, 120)}`);
      }
    }
  }
}

// 3. Share root node_modules temporarily inside isolated git worktrees
let tempNodeModulesLink = null;
const worktreeNodeModules = path.join(workRoot, "node_modules");
if (!fs.existsSync(worktreeNodeModules) && fs.existsSync(sharedNodeModules)) {
  try {
    fs.symlinkSync(sharedNodeModules, worktreeNodeModules, "dir");
    tempNodeModulesLink = worktreeNodeModules;
  } catch {
    // ignore
  }
}

function cleanupTemp() {
  if (tempNodeModulesLink) {
    try {
      const st = fs.lstatSync(tempNodeModulesLink);
      if (st.isSymbolicLink()) fs.unlinkSync(tempNodeModulesLink);
    } catch {
      // ignore
    }
  }
}
process.on("exit", cleanupTemp);

// 4. TypeScript strict typecheck (tsc --noEmit)
const tscRes = runCmd("tsc", ["--noEmit", "-p", tsconfigPath]);
if (tscRes.status !== 0) {
  fail(`tsc --noEmit failed:\n${(tscRes.stdout + "\n" + tscRes.stderr).trim().slice(-2000)}`);
}

// 5. Run bun test and parse exact pass/fail/skip counts
function runBunTests(dir) {
  const res = runCmd("bun", ["test", dir]);
  const combined = `${res.stdout}\n${res.stderr}`;
  if (res.status !== 0) {
    fail(`bun test failed:\n${combined.trim().slice(-2000)}`);
  }
  const passMatch = combined.match(/(\d+)\s+pass\b/);
  const failMatch = combined.match(/(\d+)\s+fail\b/);
  const skipMatch = combined.match(/(\d+)\s+skip\b/);
  const passCount = passMatch ? Number(passMatch[1]) : 0;
  const failCount = failMatch ? Number(failMatch[1]) : 0;
  const skipCount = skipMatch ? Number(skipMatch[1]) : 0;
  if (failCount > 0) fail(`bun test reported ${failCount} failures`);
  if (skipCount > 0) fail(`bun test reported ${skipCount} skipped tests (zero skips allowed)`);
  if (passCount <= 0) fail("bun test reported 0 passing tests");
  return passCount;
}

const testCount = runBunTests(path.join(pkgDir, "test"));

// 6. 100% OpenAPI Endpoint Parity Check
function extractSpecEndpoints(specPath) {
  if (!fs.existsSync(specPath)) {
    fail(`OpenAPI spec not found: ${specPath}`);
  }
  const raw = fs.readFileSync(specPath, "utf8");
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch (err) {
    fail(`failed to parse OpenAPI JSON at ${specPath}: ${err.message}`);
  }
  const pathsObj = doc?.paths || {};
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const endpoints = [];
  for (const [p, ops] of Object.entries(pathsObj)) {
    if (!ops || typeof ops !== "object") continue;
    for (const m of methods) {
      if (ops[m] && typeof ops[m] === "object") {
        endpoints.push({
          method: m.toUpperCase(),
          path: p,
          operationId: ops[m].operationId || `${m}_${p}`,
        });
      }
    }
  }
  if (endpoints.length === 0) {
    fail(`OpenAPI spec ${specPath} contains 0 operations`);
  }
  return endpoints;
}

const specPath = path.isAbsolute(specArg) ? specArg : path.join(workRoot, specArg);
const specEndpoints = extractSpecEndpoints(specPath);

const parityProbe = `
  import * as clientMod from ${JSON.stringify(clientEntry)};
  import * as mcpMod from ${JSON.stringify(mcpEntry)};
  const sdkEps = Array.isArray(clientMod.SDK_ENDPOINTS) ? clientMod.SDK_ENDPOINTS : [];
  const mcpTools = Array.isArray(mcpMod.MCP_TOOLS) ? mcpMod.MCP_TOOLS : [];
  const toolSummary = mcpTools.map((t) => ({
    name: t?.name || "",
    method: (t?.method || "").toUpperCase(),
    path: t?.path || "",
    hasSchema: Boolean(t?.inputSchema && typeof t.inputSchema.safeParse === "function"),
    hasHandler: typeof t?.handler === "function",
  }));
  console.log(JSON.stringify({ sdkEps, toolSummary }));
`;
const parityRes = runCmd("bun", ["-e", parityProbe]);
if (parityRes.status !== 0) {
  fail(`runtime OpenAPI parity import failed:\n${(parityRes.stdout + "\n" + parityRes.stderr).trim().slice(-1500)}`);
}
let parityData;
try {
  const lines = parityRes.stdout.trim().split(/\r?\n/);
  parityData = JSON.parse(lines[lines.length - 1]);
} catch (err) {
  fail(`could not parse parity probe JSON: ${err.message}`);
}

const sdkKeySet = new Set(
  (parityData.sdkEps || []).map((e) => `${String(e.method || "").toUpperCase()} ${String(e.path || "")}`)
);
const mcpKeySet = new Set();
for (const tool of parityData.toolSummary || []) {
  if (!tool.hasSchema) fail(`MCP tool "${tool.name}" missing valid Zod inputSchema (must implement safeParse)`);
  if (!tool.hasHandler) fail(`MCP tool "${tool.name}" missing executable handler function`);
  if (tool.method && tool.path) {
    mcpKeySet.add(`${tool.method} ${tool.path}`);
  }
}

const missingSdk = [];
const missingMcp = [];
for (const ep of specEndpoints) {
  const key = `${ep.method} ${ep.path}`;
  if (!sdkKeySet.has(key)) missingSdk.push(key);
  if (!mcpKeySet.has(key)) missingMcp.push(key);
}
if (missingSdk.length > 0) {
  fail(`SDK missing ${missingSdk.length}/${specEndpoints.length} OpenAPI endpoints (100% parity required): ${missingSdk.slice(0, 8).join(", ")}`);
}
if (missingMcp.length > 0) {
  fail(`MCP server missing ${missingMcp.length}/${specEndpoints.length} OpenAPI endpoints (100% parity required): ${missingMcp.slice(0, 8).join(", ")}`);
}

// 7. Real Gzipped Bundle Size Measurement (esbuild minify ESM + gzip level 9)
function measureGzipBytes(entryFile, cwd = workRoot) {
  const res = runCmd(
    "esbuild",
    [entryFile, "--bundle", "--minify", "--format=esm", "--platform=neutral", "--target=es2022"],
    cwd
  );
  if (res.status !== 0) {
    fail(`esbuild bundle failed for ${entryFile}:\n${res.stderr.slice(-1500)}`);
  }
  const gz = zlib.gzipSync(Buffer.from(res.stdout, "utf8"), { level: 9 });
  return { rawBytes: Buffer.byteLength(res.stdout, "utf8"), gzipBytes: gz.length };
}

const bundle = measureGzipBytes(clientEntry);
const maxGzip = milestone === "sub5kb" ? 5120 : 15360;
if (bundle.gzipBytes >= maxGzip) {
  fail(`gzipped SDK bundle is ${bundle.gzipBytes} bytes (${(bundle.gzipBytes / 1024).toFixed(2)} KB), exceeds limit < ${maxGzip} bytes`);
}

// 8. Mandatory Meaningful Diff Gate + Tamper-Proof Historical Baseline Comparison
function gitOut(gitArgs) {
  const r = runCmd("git", gitArgs);
  return r.status === 0 ? r.stdout : "";
}

const statusPorcelain = gitOut(["status", "--porcelain", "--", `packages/${slug}`, "packages/core"]).trim();
const isDirty = statusPorcelain.length > 0;
const baseRef = isDirty ? "HEAD" : "HEAD~1";

let diffText = "";
if (isDirty) {
  diffText = gitOut(["diff", "-w", "HEAD", "--", `packages/${slug}`, "packages/core"]);
  const untracked = gitOut(["ls-files", "--others", "--exclude-standard", "--", `packages/${slug}`, "packages/core"])
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
  for (const uf of untracked) {
    if (uf.endsWith(".ts") || uf.endsWith(".json")) {
      const content = fs.readFileSync(path.join(workRoot, uf), "utf8");
      diffText += "\n" + content.split(/\r?\n/).map((l) => "+" + l).join("\n");
    }
  }
} else {
  diffText = gitOut(["diff", "-w", "HEAD~1", "HEAD", "--", `packages/${slug}`, "packages/core"]);
}

let substantiveDiffLines = 0;
for (const rawLine of diffText.split(/\r?\n/)) {
  if (!rawLine.startsWith("+") && !rawLine.startsWith("-")) continue;
  if (rawLine.startsWith("+++") || rawLine.startsWith("---")) continue;
  const body = rawLine.slice(1).trim();
  if (!body) continue;
  if (body.startsWith("//") || body.startsWith("/*") || body.startsWith("*") || body.startsWith("*/")) continue;
  substantiveDiffLines++;
}
if (substantiveDiffLines === 0) {
  fail("meaningful diff gate rejected commit: diff is empty or contains only comments/whitespace");
}

function measureBaselineFromGit() {
  const checkBase = runCmd("git", ["cat-file", "-e", `${baseRef}:packages/${slug}/src/client.ts`]);
  if (checkBase.status !== 0) {
    return null;
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `mcp-base-${slug}-`));
  try {
    const archivePaths = [`packages/${slug}`];
    if (runCmd("git", ["cat-file", "-e", `${baseRef}:packages/core/src/index.ts`]).status === 0) {
      archivePaths.push("packages/core");
    }
    if (runCmd("git", ["cat-file", "-e", `${baseRef}:tsconfig.base.json`]).status === 0) {
      archivePaths.push("tsconfig.base.json");
    }
    const tar = spawnSync("git", ["archive", baseRef, ...archivePaths], { cwd: workRoot, maxBuffer: 32 * 1024 * 1024 });
    if (tar.status !== 0) return null;
    const untar = spawnSync("tar", ["-x", "-C", tmpDir], { input: tar.stdout });
    if (untar.status !== 0) return null;
    if (fs.existsSync(sharedNodeModules)) {
      fs.symlinkSync(sharedNodeModules, path.join(tmpDir, "node_modules"), "dir");
    }
    const basePkgDir = path.join(tmpDir, "packages", slug);
    const baseSrcFiles = walkTsFiles(path.join(basePkgDir, "src"));
    const baseSrcLoc = countSubstantiveLoc(baseSrcFiles);
    const baseClient = path.join(basePkgDir, "src", "client.ts");
    const baseBundle = measureGzipBytes(baseClient, tmpDir);
    const baseTestDir = path.join(basePkgDir, "test");
    let baseTestCount = 0;
    if (fs.existsSync(baseTestDir)) {
      const tr = runCmd("bun", ["test", baseTestDir], tmpDir);
      const pm = `${tr.stdout}\n${tr.stderr}`.match(/(\d+)\s+pass\b/);
      baseTestCount = pm ? Number(pm[1]) : 0;
    }
    let baseBenchOps = null;
    const baseBench = path.join(basePkgDir, "bench", "bench.ts");
    if (fs.existsSync(baseBench)) {
      const br = runCmd("bun", [baseBench], tmpDir);
      if (br.status === 0) {
        const lines = br.stdout.trim().split(/\r?\n/);
        try {
          const parsed = JSON.parse(lines[lines.length - 1]);
          if (typeof parsed.opsPerSec === "number" && parsed.opsPerSec > 0) {
            baseBenchOps = parsed.opsPerSec;
          }
        } catch {
          // ignore
        }
      }
    }
    return {
      srcLoc: baseSrcLoc,
      gzipBytes: baseBundle.gzipBytes,
      testCount: baseTestCount,
      benchOps: baseBenchOps,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const currentSrcLoc = countSubstantiveLoc(srcFiles);
const needsBaseline = milestone !== "sdk-mcp";
const baseline = needsBaseline ? measureBaselineFromGit() : null;

let benchOps = null;

// 9. Milestone-Specific Measurable Improvement Gates
if (milestone === "sdk-mcp") {
  if (testCount < 5) {
    fail(`sdk-mcp milestone requires >= 5 passing tests (got ${testCount})`);
  }
} else if (milestone === "chaos-tests") {
  if (!baseline) fail("chaos-tests requires an existing merged Wave 1 package");
  if (testCount < 25) {
    fail(`chaos-tests requires >= 25 passing tests (got ${testCount})`);
  }
  if (testCount <= baseline.testCount) {
    fail(`chaos-tests must increase passing test count (before=${baseline.testCount}, after=${testCount})`);
  }
} else if (milestone === "bundle-opt") {
  if (!baseline) fail("bundle-opt requires an existing merged package");
  if (testCount < baseline.testCount) {
    fail(`bundle-opt regressed test count (before=${baseline.testCount}, after=${testCount})`);
  }
  const reductionPct = ((baseline.gzipBytes - bundle.gzipBytes) / baseline.gzipBytes) * 100;
  if (reductionPct < 5.0) {
    fail(
      `bundle-opt requires >= 5% gzipped bundle reduction (before=${baseline.gzipBytes}B, after=${bundle.gzipBytes}B, delta=${reductionPct.toFixed(2)}%)`
    );
  }
} else if (milestone === "loc-purge") {
  if (!baseline) fail("loc-purge requires an existing merged package");
  if (testCount < baseline.testCount) {
    fail(`loc-purge regressed test count (before=${baseline.testCount}, after=${testCount})`);
  }
  const importsCore = srcFiles.some((f) => fs.readFileSync(f, "utf8").includes("@factory/core"));
  if (!importsCore) {
    fail("loc-purge requires extracting/importing shared abstractions from @factory/core");
  }
  const locReductionPct = ((baseline.srcLoc - currentSrcLoc) / baseline.srcLoc) * 100;
  if (locReductionPct < 50.0) {
    fail(
      `loc-purge requires >= 50% source LOC reduction (before=${baseline.srcLoc}, after=${currentSrcLoc}, reduction=${locReductionPct.toFixed(1)}%)`
    );
  }
} else if (milestone === "sub5kb") {
  if (!baseline) fail("sub5kb requires an existing merged package");
  if (testCount < baseline.testCount) {
    fail(`sub5kb regressed test count (before=${baseline.testCount}, after=${testCount})`);
  }
  const reductionPct = ((baseline.gzipBytes - bundle.gzipBytes) / baseline.gzipBytes) * 100;
  if (bundle.gzipBytes >= 5120) {
    fail(`sub5kb requires gzipped bundle < 5120 bytes (got ${bundle.gzipBytes} bytes)`);
  }
  if (reductionPct < 5.0) {
    fail(
      `sub5kb requires >= 5% reduction vs baseline (before=${baseline.gzipBytes}B, after=${bundle.gzipBytes}B, delta=${reductionPct.toFixed(2)}%)`
    );
  }
} else if (milestone === "bench-5x") {
  if (!baseline) fail("bench-5x requires an existing merged package");
  if (testCount < baseline.testCount) {
    fail(`bench-5x regressed test count (before=${baseline.testCount}, after=${testCount})`);
  }
  const benchFile = path.join(pkgDir, "bench", "bench.ts");
  if (!fs.existsSync(benchFile)) {
    fail(`bench-5x requires ${path.relative(workRoot, benchFile)}`);
  }
  const br = runCmd("bun", [benchFile]);
  if (br.status !== 0) {
    fail(`bench.ts failed:\n${(br.stdout + "\n" + br.stderr).slice(-1500)}`);
  }
  const lines = br.stdout.trim().split(/\r?\n/);
  let parsed;
  try {
    parsed = JSON.parse(lines[lines.length - 1]);
  } catch (err) {
    fail(`bench.ts must print JSON {"opsPerSec": number, "iterations": number} on last line: ${err.message}`);
  }
  if (typeof parsed.opsPerSec !== "number" || parsed.opsPerSec <= 0 || Number(parsed.iterations || 0) < 10000) {
    fail(`bench.ts invalid metrics (need opsPerSec > 0 and iterations >= 10000): ${JSON.stringify(parsed)}`);
  }
  benchOps = parsed.opsPerSec;
  if (baseline.benchOps !== null) {
    const speedup = benchOps / baseline.benchOps;
    if (speedup < 5.0) {
      fail(
        `bench-5x requires >= 5.0x speedup vs baseline (before=${Math.round(baseline.benchOps)} ops/s, after=${Math.round(benchOps)} ops/s, speedup=${speedup.toFixed(2)}x)`
      );
    }
  } else if (benchOps < 50_000) {
    fail(`bench-5x initial benchmark requires >= 50,000 ops/sec when no prior bench existed (got ${Math.round(benchOps)})`);
  }
} else if (milestone === "redteam") {
  if (!baseline) fail("redteam requires an existing merged package");
  const redteamFiles = testFiles.filter((f) => path.basename(f).toLowerCase().includes("redteam"));
  if (redteamFiles.length === 0) {
    fail("redteam requires a dedicated test/redteam*.test.ts exploit regression suite");
  }
  if (testCount < baseline.testCount + 6) {
    fail(`redteam requires >= 6 net-new passing exploit tests (before=${baseline.testCount}, after=${testCount})`);
  }
}

console.log(
  JSON.stringify({
    ok: true,
    pkg: slug,
    milestone,
    endpoints: specEndpoints.length,
    parityPct: 100,
    testCount,
    srcLoc: currentSrcLoc,
    gzipBytes: bundle.gzipBytes,
    rawBytes: bundle.rawBytes,
    benchOps,
    substantiveDiffLines,
    baseline,
  })
);
