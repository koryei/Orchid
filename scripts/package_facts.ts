#!/usr/bin/env bun
/**
 * package_facts.ts - asks each Orchid package what it really exports.
 *
 * Why this exists: the generated SDKs are not all shaped the same (different client
 * class names, some build their MCP tools in a loop). Counting words in the source
 * would sometimes be wrong, so the documentation generator asks this script instead.
 * It loads every package for real and reports what it finds, which also proves the
 * package loads at all.
 *
 *   bun run scripts/package_facts.ts --root . --pkgs-file slugs.txt --out facts.json
 *   bun run scripts/package_facts.ts --root . --all --out .atrui/package_facts.json
 *
 * Output: one JSON object, slug -> facts (see PackageFacts).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface PackageFacts {
  /** True when src/client.ts loaded without throwing. */
  clientLoads: boolean;
  /** True when src/mcp.ts loaded without throwing. */
  mcpLoads: boolean;
  /** First line of the load error, if any. */
  error: string;
  /** Name of the exported client class (never an Error subclass), or "". */
  clientClass: string;
  /** Public method names of that class, best examples first. */
  methods: string[];
  /** For each of the first methods: how many required arguments it takes. */
  requiredArgs: Record<string, number>;
  /** For each of those methods: the names of its required arguments, in order. */
  requiredParams: Record<string, string[]>;
  /** Number of entries in SDK_ENDPOINTS, or null when the package has none. */
  sdkEndpoints: number | null;
  /** Operation ids from SDK_ENDPOINTS (first 60); methods with these names are the real API calls. */
  operationIds: string[];
  /** Methods named after an OpenAPI operation id (first 10): these are real API calls. */
  operationMethods: string[];
  /** Generic HTTP helpers the client has (get, post, put, patch, delete, head, request). */
  httpHelpers: string[];
  /** Real endpoints to build an example from: a GET without path parameters, a GET with them, and the first entry. */
  exampleEndpoints: { get: Endpoint | null; getWithPath: Endpoint | null; first: Endpoint | null };
  /** Names of the MCP tools in MCP_TOOLS. */
  mcpTools: string[];
  /** Which MCP entry points the package exports. */
  mcpExports: { server: boolean; createServer: boolean; createTools: boolean };
  /** Whether index.ts exports a createClient helper. */
  createClient: boolean;
}

type AnyRecord = Record<string, unknown>;

// Methods that every generated client has for its own plumbing; they are not API operations.
const INTERNAL_METHODS = new Set(["constructor", "request", "buildUrl", "retryDelay", "sleep", "send", "fetchJson"]);

const HTTP_HELPERS = ["get", "post", "put", "patch", "delete", "head", "request"];

function toEndpoint(entry: AnyRecord | undefined): Endpoint | null {
  if (!entry) return null;
  return { method: String(entry.method ?? ""), path: String(entry.path ?? ""), operationId: String(entry.operationId ?? "") };
}

function pickExampleEndpoints(endpoints: AnyRecord[] | null): PackageFacts["exampleEndpoints"] {
  const reads = (endpoints ?? []).filter((entry) => String(entry.method).toUpperCase() === "GET");
  return {
    get: toEndpoint(reads.find((entry) => !String(entry.path).includes("{"))),
    getWithPath: toEndpoint(reads.find((entry) => String(entry.path).includes("{"))),
    first: toEndpoint(endpoints?.[0]),
  };
}

// The trailing RequestOptions argument is always optional, even though a compiled signature cannot say so.
const OPTIONAL_PARAM_NAMES = new Set(["options", "opts", "init", "requestOptions"]);

/** Names of the arguments a caller must pass: no default value, not the trailing options bag. */
function requiredParamNames(fn: unknown): string[] {
  const source = Function.prototype.toString.call(fn);
  const start = source.indexOf("(");
  if (start < 0) return [];
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (let i = start + 1; i < source.length; i += 1) {
    const char = source[i] as string;
    if (char === "(" || char === "[" || char === "{") depth += 1;
    if (char === ")" || char === "]" || char === "}") {
      if (depth === 0) break;
      depth -= 1;
    }
    if (char === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim()) parts.push(current);
  return parts
    .map((part) => part.trim())
    .filter((part) => part && !part.includes("=") && !part.startsWith("..."))
    .map((part) => /^[A-Za-z_$][\w$]*/.exec(part)?.[0] ?? "")
    .filter((name) => name && !OPTIONAL_PARAM_NAMES.has(name));
}

/** Lower-case letters and digits only, so getVaults, GetVaults and get_vaults compare equal. */
function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Every spelling under which a generated method may carry an operation id (full id, or the part after _ / .). */
function operationKeys(operationIds: Set<string>): Set<string> {
  const keys = new Set<string>();
  for (const id of operationIds) {
    keys.add(normalizeName(id));
    const tail = id.split(/[_/.]/).pop();
    if (tail) keys.add(normalizeName(tail));
  }
  return keys;
}

function isClass(value: unknown): value is new (...args: never[]) => unknown {
  return typeof value === "function" && /^class[\s{]/.test(Function.prototype.toString.call(value));
}

function firstLine(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.split("\n")[0]?.slice(0, 200) ?? "";
}

async function load(path: string): Promise<{ mod: AnyRecord | null; error: string }> {
  if (!existsSync(path)) return { mod: null, error: `missing ${path.split("/").slice(-2).join("/")}` };
  try {
    return { mod: (await import(pathToFileURL(path).href)) as AnyRecord, error: "" };
  } catch (error) {
    return { mod: null, error: firstLine(error) };
  }
}

function pickClientClass(mod: AnyRecord): { name: string; ctor: (new (...args: never[]) => unknown) | null } {
  const candidates = Object.entries(mod).filter(
    ([name, value]) => isClass(value) && !/Error$/.test(name) && !(value.prototype instanceof Error),
  );
  const preferred = candidates.find(([name]) => /Client$/.test(name)) ?? candidates[0];
  return preferred ? { name: preferred[0], ctor: preferred[1] as new (...args: never[]) => unknown } : { name: "", ctor: null };
}

function publicMethods(ctor: new (...args: never[]) => unknown, keys: Set<string>): string[] {
  // Read the property *descriptor*, not the property: reading a getter would run it,
  // and getters on an unbuilt prototype can throw.
  const names = Object.getOwnPropertyNames(ctor.prototype).filter(
    (name) =>
      !INTERNAL_METHODS.has(name) &&
      !name.startsWith("_") &&
      typeof Object.getOwnPropertyDescriptor(ctor.prototype, name)?.value === "function",
  );
  // Methods that match an OpenAPI operation id are the real API calls, so list them first.
  const known = names.filter((name) => keys.has(normalizeName(name)));
  return [...known, ...names.filter((name) => !keys.has(normalizeName(name)))];
}

export async function factsFor(root: string, slug: string): Promise<PackageFacts> {
  const src = join(root, "packages", slug, "src");
  const [client, mcp, index] = await Promise.all([load(join(src, "client.ts")), load(join(src, "mcp.ts")), load(join(src, "index.ts"))]);

  const endpoints = Array.isArray(client.mod?.SDK_ENDPOINTS) ? (client.mod?.SDK_ENDPOINTS as AnyRecord[]) : null;
  const operationIds = new Set(endpoints?.map((entry) => String(entry.operationId ?? "")) ?? []);

  const { name: clientClass, ctor } = client.mod ? pickClientClass(client.mod) : { name: "", ctor: null };
  const keys = operationKeys(operationIds);
  const methods = ctor ? publicMethods(ctor, keys) : [];
  const requiredArgs: Record<string, number> = {};
  const requiredParams: Record<string, string[]> = {};
  for (const name of methods.slice(0, 40)) {
    const names = requiredParamNames(Object.getOwnPropertyDescriptor(ctor?.prototype, name)?.value);
    requiredParams[name] = names;
    requiredArgs[name] = names.length;
  }

  const tools = Array.isArray(mcp.mod?.MCP_TOOLS) ? (mcp.mod?.MCP_TOOLS as AnyRecord[]) : [];
  return {
    clientLoads: client.mod !== null,
    mcpLoads: mcp.mod !== null,
    error: client.error || mcp.error,
    clientClass,
    methods: methods.slice(0, 40),
    requiredArgs,
    requiredParams,
    sdkEndpoints: endpoints ? endpoints.length : null,
    operationIds: [...operationIds].filter(Boolean).slice(0, 60),
    operationMethods: methods.filter((name) => keys.has(normalizeName(name))).slice(0, 10),
    httpHelpers: ctor ? HTTP_HELPERS.filter((name) => typeof Object.getOwnPropertyDescriptor(ctor.prototype, name)?.value === "function") : [],
    exampleEndpoints: pickExampleEndpoints(endpoints),
    mcpTools: tools.map((tool) => String(tool.name ?? "")),
    mcpExports: {
      server: typeof mcp.mod?.MCP_SERVER === "object" && mcp.mod?.MCP_SERVER !== null,
      createServer: typeof mcp.mod?.createMcpServer === "function",
      createTools: typeof mcp.mod?.createMcpTools === "function",
    },
    createClient: typeof index.mod?.createClient === "function",
  };
}

function option(args: string[], name: string): string | undefined {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const root = resolve(option(args, "--root") ?? ".");
  let slugs: string[];
  if (option(args, "--pkgs-file")) {
    slugs = readFileSync(option(args, "--pkgs-file") as string, "utf8").split("\n").map((line) => line.trim()).filter(Boolean);
  } else if (option(args, "--pkgs")) {
    slugs = (option(args, "--pkgs") as string).split(",").map((slug) => slug.trim()).filter(Boolean);
  } else if (args.includes("--all")) {
    slugs = readdirSync(join(root, "packages")).filter((name) => existsSync(join(root, "packages", name, "src", "client.ts"))).sort();
  } else {
    console.error("usage: package_facts.ts --root DIR (--pkgs-file F | --pkgs a,b | --all) [--out FILE]");
    process.exit(2);
  }

  const facts: Record<string, PackageFacts> = {};
  for (const slug of slugs) {
    try {
      facts[slug] = await factsFor(root, slug);
    } catch (error) {
      // One odd package must never stop the run: record it as broken and move on.
      facts[slug] = {
        clientLoads: false, mcpLoads: false, error: firstLine(error), clientClass: "", methods: [], requiredArgs: {}, requiredParams: {},
        sdkEndpoints: null, operationIds: [], operationMethods: [], httpHelpers: [], exampleEndpoints: { get: null, getWithPath: null, first: null }, mcpTools: [], mcpExports: { server: false, createServer: false, createTools: false }, createClient: false,
      };
    }
  }

  const text = JSON.stringify(facts);
  const out = option(args, "--out");
  if (out) writeFileSync(out, text);
  else process.stdout.write(text + "\n");
  const broken = Object.values(facts).filter((entry) => !entry.clientLoads || !entry.mcpLoads).length;
  console.error(`package_facts: ${slugs.length} packages, ${broken} failed to load`);
}

if (import.meta.main) await main();
