/**
 * Semantic MCP server for the Google Cloud Healthcare API (v1beta1).
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link HealthcareClient}.
 * Tools are generated from the SDK endpoint table so the registry can never
 * drift from the client.
 */
import { z } from "zod";
import {
  HealthcareClient,
  SDK_ENDPOINTS,
  assertSafeJson,
  type ClientConfig,
  type EndpointSpec,
  type QueryParams,
} from "./client.js";

/** Common operation id prefix; the remainder is the short id used by the client. */
const PREFIX = "healthcare.projects.locations.";

/** Longest path parameter accepted, keeping hostile inputs bounded. */
const MAX_PATH_LENGTH = 1024;

/** Keys that would pollute a prototype if copied into a plain object. */
const UNSAFE_KEY = ["__proto__", "constructor", "prototype"];

/** Query parameters shared by every Cloud Healthcare operation. */
const STANDARD = {
  "$.xgafv": z.enum(["1", "2"]).optional(),
  access_token: z.string().optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauth_token: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().max(40).optional(),
  uploadType: z.string().optional(),
  upload_protocol: z.string().optional(),
};

/** Operation-specific query parameters accepted by the generated schemas. */
const QUERY = {
  filter: z.string().optional(),
  pageSize: z.number().int().positive().optional(),
  pageToken: z.string().optional(),
  orderBy: z.string().optional(),
  view: z.string().optional(),
  updateMask: z.string().optional(),
  ids: z.array(z.string().min(1)).optional(),
  target: z.string().optional(),
  code: z.string().optional(),
  system: z.string().optional(),
  url: z.string().optional(),
  source: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  profile: z.string().optional(),
  resourceId: z.string().optional(),
  conceptMapVersion: z.string().optional(),
  _at: z.string().optional(),
  _count: z.number().int().positive().optional(),
  _page_token: z.string().optional(),
  _since: z.string().optional(),
  _summary: z.string().optional(),
  _type: z.string().optional(),
  datasetId: z.string().optional(),
  fhirStoreId: z.string().optional(),
  hl7V2StoreId: z.string().optional(),
  dicomStoreId: z.string().optional(),
  consentStoreId: z.string().optional(),
  annotationStoreId: z.string().optional(),
  attributeDefinitionId: z.string().optional(),
  "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional(),
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: HealthcareClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

/** Path parameter names of a path template, in order of appearance. */
export function pathKeys(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

/** Stable tool name built from the last two operation id segments. */
export function toolName(operationId: string): string {
  const segments = operationId.split(".").slice(-2);
  const head = (segments[0] ?? "").replace(/[^A-Za-z0-9]/g, "");
  const tail = (segments[1] ?? "").replace(/[^A-Za-z0-9]/g, "");
  return `healthcare_${head}${tail.charAt(0).toUpperCase()}${tail.slice(1)}`;
}

/**
 * Rejects CRLF, NUL, backslashes, dot-segments and encoded separators in a path
 * parameter without backtracking-prone patterns.
 */
export function isSafePathValue(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PATH_LENGTH) return false;
  for (const char of value) {
    if (char === "\r" || char === "\n" || char === "\0" || char === "\\") return false;
  }
  const lower = value.toLowerCase();
  if (lower.includes("%2e") || lower.includes("%2f") || lower.includes("%5c")) return false;
  for (const segment of value.split("/")) {
    if (segment === "." || segment === "..") return false;
  }
  return true;
}

/**
 * Bounded, prototype-free record used by every JSON body field. `z.custom`
 * keeps the caller's object identity so `__proto__` keys stay visible to the
 * safety scan instead of being folded into the prototype by a copy.
 */
const BODY_SCHEMA = z
  .custom<Record<string, unknown>>(
    (value) => typeof value === "object" && value !== null && !Array.isArray(value),
    "Body must be a JSON object"
  )
  .refine((value) => {
    try {
      assertSafeJson(value);
      return true;
    } catch {
      return false;
    }
  }, "JSON body is cyclic, too deeply nested or contains unsafe keys")
  .optional();

function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of pathKeys(endpoint.path)) {
    shape[key] = z
      .string()
      .min(1)
      .max(MAX_PATH_LENGTH)
      .refine(isSafePathValue, "Path parameter contains traversal or control characters")
      .describe(`Path parameter {${key}} of ${endpoint.operationId}.`);
  }
  shape.body = BODY_SCHEMA.describe("JSON request body for the operation.");
  return z.object({ ...shape, ...QUERY, ...STANDARD }).strict();
}

function assertSafeQueryKey(key: string): void {
  if (UNSAFE_KEY.includes(key)) throw new Error(`Unsafe query parameter: ${key}`);
}

async function runTool(endpoint: EndpointSpec, input: unknown, context: McpToolContext): Promise<unknown> {
  const parsed = input as Record<string, unknown>;
  const keys = pathKeys(endpoint.path);
  const path: Record<string, string> = Object.create(null) as Record<string, string>;
  const query: Record<string, QueryParams[string]> = Object.create(null) as Record<
    string,
    QueryParams[string]
  >;
  for (const [key, value] of Object.entries(parsed)) {
    if (value === undefined || key === "body") continue;
    if (keys.includes(key)) {
      path[key] = String(value);
    } else {
      assertSafeQueryKey(key);
      query[key] = value as QueryParams[string];
    }
  }
  const body = parsed.body;
  const id = endpoint.operationId.slice(PREFIX.length);
  return context.client.call(id, path, body === undefined ? { query } : { body, query });
}

function defineTool(endpoint: EndpointSpec): McpTool {
  const inputSchema = schemaFor(endpoint);
  return {
    name: toolName(endpoint.operationId),
    description: `Calls ${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input, context) => runTool(endpoint, inputSchema.parse(input), context),
  };
}

export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map(defineTool);

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new HealthcareClient(config) };
}

export async function callTool(tool: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const found = MCP_TOOLS.find((candidate) => candidate.name === tool);
  if (!found) throw new Error(`Unknown MCP tool: ${tool}`);
  return found.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
