/**
 * Semantic MCP server for AWS Config (2014-11-12).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ConfigClient,
  OPERATION_IDS,
  operationPath,
  type JsonObject,
  type OperationId,
} from "./client";

/** Field names that would pollute the prototype chain if forwarded blindly. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Matches CR or LF anywhere in a header-bound value. */
const CRLF = /[\r\n]/;

/** Deepest nesting level inspected by the input guard. */
const MAX_DEPTH = 32;

interface Issue {
  path: Array<string | number>;
  message: string;
}

/** Recursively collects unsafe keys and header-injection sequences. */
function scan(value: unknown, path: Array<string | number>, depth: number, issues: Issue[]): void {
  if (depth > MAX_DEPTH) {
    issues.push({ path, message: "payload is nested too deeply" });
    return;
  }
  if (typeof value === "string") {
    if (CRLF.test(value)) {
      issues.push({ path, message: "string must not contain CR or LF characters" });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => scan(entry, [...path, index], depth + 1, issues));
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.getOwnPropertyNames(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      issues.push({ path: [...path, key], message: `unsafe key "${key}" is not allowed` });
      continue;
    }
    scan((value as Record<string, unknown>)[key], [...path, key], depth + 1, issues);
  }
}

/**
 * Builds the strict input schema of one tool.
 *
 * AWS Config request payloads are deeply nested documents that vary per
 * operation, so the schema validates the envelope (a JSON object), rejects
 * prototype-pollution keys and header-injection sequences anywhere in the
 * payload, and normalises the result to a plain JSON object.
 */
function requestSchema(operationId: string): z.ZodTypeAny {
  return z
    .unknown()
    .superRefine((value, ctx) => {
      if (value === null || typeof value !== "object" || Array.isArray(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${operationId} request payload must be a JSON object`,
        });
        return;
      }
      const issues: Issue[] = [];
      scan(value, [], 0, issues);
      for (const issue of issues) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: issue.message,
          path: issue.path,
        });
      }
    })
    .transform((value) => value as JsonObject)
    .describe(`${operationId} request payload, keyed like the OpenAPI request body.`);
}

const WORDS: Readonly<Record<string, string>> = {
  Aggregate: "aggregator-wide",
  Api: "API",
  Aws: "AWS",
  Config: "Config",
  Compliance: "compliance",
  ConformancePack: "conformance pack",
  ConfigurationAggregator: "configuration aggregator",
  ConfigurationRecorder: "configuration recorder",
  DeliveryChannel: "delivery channel",
  Evaluation: "evaluation",
  Organization: "organization",
  Remediation: "remediation",
  Resource: "resource",
  Retention: "retention",
  StoredQuery: "stored query",
};

/** Turns a CamelCase operation id into a readable phrase. */
function humanize(operationId: string): string {
  const parts = operationId.match(/[A-Z][a-z0-9]*|[a-z0-9]+/g) ?? [operationId];
  return parts
    .map((part) => WORDS[part] ?? part.toLowerCase())
    .join(" ")
    .trim();
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ConfigClient) => Promise<unknown>;
}

let sharedClient: ConfigClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ConfigClient {
  if (sharedClient === null) {
    sharedClient = new ConfigClient();
  }
  return sharedClient;
}

function defineTool(operationId: OperationId): McpTool {
  const description = `AWS Config ${operationId}: ${humanize(operationId)}.`;
  const inputSchema = requestSchema(operationId);
  return {
    name: operationId,
    description,
    method: "POST",
    path: operationPath(operationId),
    inputSchema,
    handler: (input: unknown, client?: ConfigClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.invoke(operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_IDS.map((operationId) => defineTool(operationId));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ConfigClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
