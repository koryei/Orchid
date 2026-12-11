#!/usr/bin/env bun
/**
 * orchid-mcp.ts - runs ANY Orchid package as a Model Context Protocol (MCP) server.
 *
 * What it is, in plain words
 *   Every package under packages/ ships a list of MCP tools (`MCP_TOOLS`) but no
 *   program that serves them. This one small program is that missing piece: an AI
 *   assistant such as Claude, Cursor or OpenCode starts it, and it speaks MCP over
 *   standard input and output, so the assistant can list and call the package's tools.
 *
 * Usage
 *   bun run scripts/orchid-mcp.ts <package-slug> [options]
 *
 * Options
 *   --env <option>=<VARIABLE>   Fill the SDK client option <option> (for example apiKey)
 *                               from the environment variable <VARIABLE>. Repeatable.
 *                               An unset or empty variable is simply skipped.
 *   --headers-env <VARIABLE>    Read a JSON object of extra HTTP headers from <VARIABLE>.
 *   --self-test                 Load the package, check every tool, print a summary, exit.
 *
 * Needs only Bun and the repository's installed dependencies (`bun install`).
 * Nothing is written to standard output except protocol messages.
 */
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type AnyRecord = Record<string, unknown>;
type JsonSchema = { [key: string]: Json };

interface Tool {
  name: string;
  description: string;
  inputSchema: unknown;
  handler: (input: unknown) => Promise<unknown>;
}

interface ToolResult {
  content: { type: string; text: string }[];
  isError?: boolean;
}

const REPO_ROOT = resolve(import.meta.dir, "..");
const DEFAULT_PROTOCOL = "2024-11-05";

// ---------------------------------------------------------------------------
// Zod schema -> JSON Schema. MCP clients need JSON Schema; the packages use Zod 3,
// which cannot export it by itself, so the common building blocks are mapped here.
// ---------------------------------------------------------------------------

interface ZodDef extends AnyRecord {
  typeName?: string;
  description?: string;
}

function zodDef(schema: unknown): ZodDef | undefined {
  return (schema as { _def?: ZodDef } | null)?._def;
}

function isOptional(schema: unknown): boolean {
  const check = (schema as { isOptional?: () => boolean } | null)?.isOptional;
  return typeof check === "function" ? check.call(schema) : false;
}

export function toJsonSchema(schema: unknown): JsonSchema {
  const def = zodDef(schema);
  if (!def) return {};
  const out = convert(def);
  if (typeof def.description === "string" && out.description === undefined) out.description = def.description;
  return out;
}

function convert(def: ZodDef): JsonSchema {
  switch (def.typeName) {
    case "ZodString":
      return { type: "string" };
    case "ZodNumber": {
      const checks = (def.checks as { kind: string }[] | undefined) ?? [];
      return { type: checks.some((c) => c.kind === "int") ? "integer" : "number" };
    }
    case "ZodBigInt":
      return { type: "integer" };
    case "ZodBoolean":
      return { type: "boolean" };
    case "ZodNull":
      return { type: "null" };
    case "ZodLiteral":
      return { const: def.value as Json };
    case "ZodEnum":
      return { type: "string", enum: def.values as string[] };
    case "ZodNativeEnum":
      return { enum: Object.values(def.values as AnyRecord) as Json[] };
    case "ZodArray":
      return { type: "array", items: toJsonSchema(def.type) };
    case "ZodTuple":
      return { type: "array", items: (def.items as unknown[]).map(toJsonSchema) };
    case "ZodUnion":
    case "ZodDiscriminatedUnion":
      return { anyOf: [...(def.options as Iterable<unknown>)].map(toJsonSchema) };
    case "ZodRecord":
      return { type: "object", additionalProperties: toJsonSchema(def.valueType) };
    case "ZodNullable":
      return { anyOf: [toJsonSchema(def.innerType), { type: "null" }] };
    case "ZodOptional":
    case "ZodDefault":
    case "ZodCatch":
    case "ZodReadonly":
    case "ZodBranded":
      return toJsonSchema(def.innerType ?? def.type);
    case "ZodEffects":
      return toJsonSchema(def.schema);
    case "ZodLazy":
      return {};
    case "ZodObject": {
      const shape = (typeof def.shape === "function" ? (def.shape as () => AnyRecord)() : def.shape) as AnyRecord;
      const properties: { [key: string]: Json } = {};
      const required: string[] = [];
      for (const [key, value] of Object.entries(shape)) {
        properties[key] = toJsonSchema(value);
        if (!isOptional(value)) required.push(key);
      }
      const schema: JsonSchema = { type: "object", properties };
      if (required.length > 0) schema.required = required;
      if (def.unknownKeys === "strict") schema.additionalProperties = false;
      return schema;
    }
    default:
      return {};
  }
}

// ---------------------------------------------------------------------------
// Loading the package
// ---------------------------------------------------------------------------

interface Settings {
  slug: string;
  envMap: Map<string, string>;
  headersEnv: string | undefined;
  selfTest: boolean;
}

function parseArgs(argv: string[]): Settings {
  const slug = argv.find((arg, i) => !arg.startsWith("--") && !(argv[i - 1] ?? "").startsWith("--env") && argv[i - 1] !== "--headers-env");
  if (!slug) fail("usage: orchid-mcp.ts <package-slug> [--env option=VARIABLE] [--headers-env VARIABLE] [--self-test]");
  const envMap = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] !== "--env") continue;
    const pair = argv[i + 1] ?? "";
    const at = pair.indexOf("=");
    if (at <= 0) fail(`--env expects option=VARIABLE, got "${pair}"`);
    envMap.set(pair.slice(0, at), pair.slice(at + 1));
  }
  const headersAt = argv.indexOf("--headers-env");
  return { slug, envMap, headersEnv: headersAt >= 0 ? argv[headersAt + 1] : undefined, selfTest: argv.includes("--self-test") };
}

function fail(message: string): never {
  process.stderr.write(`orchid-mcp: ${message}\n`);
  process.exit(2);
}

function buildOptions(settings: Settings): AnyRecord {
  const options: AnyRecord = {};
  for (const [option, variable] of settings.envMap) {
    const value = process.env[variable];
    if (value) options[option] = value;
  }
  if (settings.headersEnv && process.env[settings.headersEnv]) {
    try {
      const parsed: unknown = JSON.parse(process.env[settings.headersEnv] as string);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) options.headers = parsed;
    } catch {
      fail(`${settings.headersEnv} must contain a JSON object, for example {"Authorization":"Bearer ..."}`);
    }
  }
  return options;
}

function isClass(value: unknown): value is new (options: AnyRecord) => unknown {
  return typeof value === "function" && /^class[\s{]/.test(Function.prototype.toString.call(value));
}

async function importPackageFile(slug: string, file: string): Promise<AnyRecord | null> {
  const path = join(REPO_ROOT, "packages", slug, "src", file);
  return existsSync(path) ? ((await import(pathToFileURL(path).href)) as AnyRecord) : null;
}

/** Finds the package's tools, giving them a configured client whenever the package allows it. */
async function loadTools(settings: Settings): Promise<{ tools: Tool[]; name: string; version: string; injected: boolean; clientProblem: string }> {
  const [clientModule, mcp] = await Promise.all([importPackageFile(settings.slug, "client.ts"), importPackageFile(settings.slug, "mcp.ts")]);
  if (!mcp) fail(`packages/${settings.slug}/src/mcp.ts not found; is the slug right?`);

  const options = buildOptions(settings);
  const classes = Object.entries(clientModule ?? {}).filter(([name, value]) => isClass(value) && !/Error$/.test(name));
  const chosen = classes.find(([name]) => /Client$/.test(name)) ?? classes[0];
  let client: unknown;
  let clientProblem = "";
  try {
    client = chosen ? new (chosen[1] as new (options: AnyRecord) => unknown)(options) : undefined;
  } catch (error) {
    // Some clients insist on an option (for example a subscription id). Say so, but still
    // offer the package's built-in tool list so the assistant can see what exists.
    clientProblem = error instanceof Error ? error.message : String(error);
    process.stderr.write(`orchid-mcp: could not create the client (${clientProblem}); set the matching --env option\n`);
  }

  let tools: Tool[] | undefined;
  let injected = false;
  if (client !== undefined && typeof mcp.createMcpTools === "function") {
    tools = (mcp.createMcpTools as (c: unknown) => Tool[])(client);
    injected = true;
  } else if (client !== undefined && typeof mcp.createMcpServer === "function") {
    tools = [...((mcp.createMcpServer as (c: unknown) => { tools: Tool[] })(client).tools)];
    injected = true;
  }
  const server = mcp.MCP_SERVER as { name?: string; version?: string; tools?: Tool[] } | undefined;
  tools ??= server?.tools ?? (mcp.MCP_TOOLS as Tool[] | undefined);
  if (!tools || tools.length === 0) fail(`packages/${settings.slug} exports no MCP tools`);
  return { tools, name: server?.name ?? settings.slug, version: server?.version ?? "0.0.0", injected, clientProblem };
}

// ---------------------------------------------------------------------------
// The MCP protocol (JSON-RPC 2.0, one message per line)
// ---------------------------------------------------------------------------

function toResult(raw: unknown): ToolResult {
  const maybe = raw as Partial<ToolResult> | null;
  if (maybe && Array.isArray(maybe.content)) return maybe as ToolResult;
  return { content: [{ type: "text", text: typeof raw === "string" ? raw : JSON.stringify(raw) }] };
}

/**
 * MCP says a tool's input must be a JSON object. A few packages declare a tool whose
 * input is an array or a plain value. Those are offered with one property called
 * "input", and the launcher unwraps it before calling the package's own handler.
 */
function needsWrapper(schema: JsonSchema): boolean {
  return schema.type !== undefined && schema.type !== "object";
}

async function callTool(tools: Tool[], name: string, args: unknown): Promise<ToolResult> {
  const tool = tools.find((entry) => entry.name === name);
  if (!tool) return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  try {
    const unwrapped = needsWrapper(toJsonSchema(tool.inputSchema)) ? (args as AnyRecord | undefined)?.input : args;
    return toResult(await tool.handler(unwrapped ?? {}));
  } catch (error) {
    return { content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }], isError: true };
  }
}

function listTools(tools: Tool[]): { name: string; description: string; inputSchema: JsonSchema }[] {
  return tools.map((tool) => {
    const schema = toJsonSchema(tool.inputSchema);
    const inputSchema: JsonSchema = needsWrapper(schema)
      ? { type: "object", properties: { input: schema }, required: ["input"] }
      : schema.type
        ? schema
        : { type: "object", ...schema };
    return { name: tool.name, description: tool.description, inputSchema };
  });
}

function send(message: AnyRecord): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

async function handle(line: string, info: { tools: Tool[]; name: string; version: string }): Promise<void> {
  let request: { id?: number | string; method?: string; params?: AnyRecord };
  try {
    request = JSON.parse(line) as typeof request;
  } catch {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    return;
  }
  const { id, method, params } = request;
  if (id === undefined) return; // notifications (for example notifications/initialized) get no answer
  const reply = (result: AnyRecord): void => send({ jsonrpc: "2.0", id, result });
  switch (method) {
    case "initialize":
      reply({
        protocolVersion: typeof params?.protocolVersion === "string" ? params.protocolVersion : DEFAULT_PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: { name: info.name, version: info.version },
      });
      return;
    case "ping":
      reply({});
      return;
    case "tools/list":
      reply({ tools: listTools(info.tools) });
      return;
    case "tools/call":
      reply({ ...(await callTool(info.tools, String(params?.name ?? ""), params?.arguments)) });
      return;
    default:
      send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${String(method)}` } });
  }
}

async function main(): Promise<void> {
  const settings = parseArgs(process.argv.slice(2));
  const info = await loadTools(settings);

  if (settings.selfTest) {
    const listed = listTools(info.tools);
    const bad = listed.filter((tool) => tool.inputSchema.type !== "object" || !tool.name).length;
    console.log(JSON.stringify({ slug: settings.slug, tools: listed.length, badSchemas: bad, credentialsInjected: info.injected, clientProblem: info.clientProblem }));
    process.exit(bad === 0 ? 0 : 1);
  }

  process.stderr.write(`orchid-mcp: serving ${info.tools.length} tools from ${settings.slug}\n`);
  const lines = createInterface({ input: process.stdin });
  const pending = new Set<Promise<void>>();
  lines.on("line", (line) => {
    if (!line.trim()) return;
    const job = handle(line, info).finally(() => pending.delete(job));
    pending.add(job);
  });
  // When the assistant closes the pipe, finish the calls still running and then exit.
  lines.on("close", () => void Promise.allSettled([...pending]).then(() => process.exit(0)));
}

if (import.meta.main) await main();
