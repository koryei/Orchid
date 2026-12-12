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
import { assertSafePayload } from "./guard";

interface Issue {
  path: Array<string | number>;
  message: string;
}

/** Turns a thrown validation error into a structured Zod issue. */
function toIssue(error: unknown): Issue {
  return { path: [], message: error instanceof Error ? error.message : "unsafe request payload" };
}

/**
 * Builds the strict input schema of one tool.
 *
 * AWS Config request payloads are deeply nested documents that vary per
 * operation, so the schema validates the envelope (a JSON object) and then
 * applies the shared guard: prototype-pollution keys, CR/LF sequences,
 * over-deep nesting, oversized payloads and oversized strings are all refused
 * before a handler can touch the network.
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
      try {
        assertSafePayload(value, { rejectLineBreaks: true });
      } catch (error) {
        const issue = toIssue(error);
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
