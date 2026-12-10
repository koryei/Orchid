/**
 * Semantic MCP server for AWS Network Manager (2019-07-05).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are hardened against hostile input: bounded string lengths, bounded
 * array sizes, bounded record key counts, rejected prototype-polluting keys
 * and a depth/size budget on JSON payloads.
 */
import { z } from "zod";
import {
  NetworkManagerClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type JsonObject,
  type OperationRequest,
} from "./client";
import { isPollutingKey, isWithinJsonLimits, MAX_VALUE_LENGTH } from "./security";

/** Maximum number of entries accepted in one query record. */
const MAX_QUERY_ENTRIES = 64;

/** Maximum number of entries accepted in one JSON body record. */
const MAX_BODY_ENTRIES = 512;

/** Maximum length of one record property name. */
const MAX_KEY_LENGTH = 256;

/** A record key that is neither oversized nor a prototype-polluting name. */
const recordKeySchema = z
  .string()
  .min(1)
  .max(MAX_KEY_LENGTH)
  .refine((key) => !isPollutingKey(key), { message: "Property name is not allowed" });

/** Path parameter value accepted by every templated operation. */
const pathValueSchema = z.union([
  z.string().min(1).max(MAX_VALUE_LENGTH),
  z.number().int().safe(),
]);

/** Query parameter value accepted by every operation. */
const queryValueSchema = z.union([
  z.string().max(MAX_VALUE_LENGTH),
  z.number().finite(),
  z.boolean(),
  z
    .array(z.union([z.string().max(MAX_VALUE_LENGTH), z.number().finite()]))
    .max(MAX_QUERY_ENTRIES),
]);

/** Query-string parameters keyed by wire name. */
const querySchema = z
  .record(recordKeySchema, queryValueSchema)
  .superRefine((value, ctx) => {
    if (Object.keys(value).length > MAX_QUERY_ENTRIES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `At most ${MAX_QUERY_ENTRIES} query parameters are allowed`,
      });
    }
  })
  .describe("Query-string parameters sent in the URL.");

/** JSON request payload keyed by its OpenAPI property names. */
const bodySchema = z
  .record(recordKeySchema, z.unknown())
  .superRefine((value, ctx) => {
    if (Object.keys(value).length > MAX_BODY_ENTRIES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `At most ${MAX_BODY_ENTRIES} body properties are allowed`,
      });
    }
    if (!isWithinJsonLimits(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Body exceeds the depth or size limit",
      });
    }
  })
  .describe("JSON request payload, using the property names of the OpenAPI schema.");

/** Extra required query parameters that are not optional in the OpenAPI document. */
const REQUIRED_QUERY: Record<string, z.ZodRawShape> = {
  DisassociateLink: {
    deviceId: z.string().min(1).max(MAX_VALUE_LENGTH).describe("The ID of the device."),
    linkId: z.string().min(1).max(MAX_VALUE_LENGTH).describe("The ID of the link."),
  },
  UntagResource: {
    tagKeys: z
      .array(z.string().min(1).max(MAX_VALUE_LENGTH))
      .min(1)
      .max(MAX_QUERY_ENTRIES)
      .describe("The tag keys to remove."),
  },
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: NetworkManagerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: NetworkManagerClient) => Promise<unknown>;
}

let sharedClient: NetworkManagerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): NetworkManagerClient {
  if (sharedClient === null) {
    sharedClient = new NetworkManagerClient();
  }
  return sharedClient;
}

/** Placeholder names of a path template, in order of appearance. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Turns `GetCoreNetworkPolicy` into `Get core network policy`. */
export function humanize(operationId: string): string {
  const words = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[\s_-]+/);
  const [head, ...rest] = words;
  if (head === undefined) {
    return operationId;
  }
  const tail = rest.map((word) => word.toLowerCase());
  return [head, ...tail].join(" ").trim();
}

function inputSchemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const pathShape: z.ZodRawShape = {};
  for (const name of pathParamNames(endpoint.path)) {
    pathShape[name] = pathValueSchema.describe(`Path parameter "${name}".`);
  }
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).describe("Path parameters substituted into the URL template."),
    query: querySchema.optional(),
    body: bodySchema.optional(),
  };
  const extra = REQUIRED_QUERY[endpoint.operationId];
  if (extra !== undefined) {
    for (const [key, schema] of Object.entries(extra)) {
      shape[key] = schema;
    }
  }
  return z.object(shape).strict();
}

interface ParsedInput {
  path: Record<string, string | number>;
  query: Record<string, string | number | boolean | Array<string | number>>;
  body?: JsonObject;
  extras: Record<string, string | number | boolean | Array<string | number>>;
}

function splitInput(raw: unknown, endpoint: EndpointSpec): OperationRequest {
  const parsed = inputSchemaFor(endpoint).parse(raw) as ParsedInput & Record<string, unknown>;
  const extras: Record<string, string | number | boolean | Array<string | number>> = {};
  const known = new Set(["path", "query", "body"]);
  for (const [key, value] of Object.entries(parsed)) {
    if (known.has(key) || value === undefined) {
      continue;
    }
    extras[key] = value as string | number | boolean | Array<string | number>;
  }
  const request: OperationRequest = {
    path: parsed.path,
    query: { ...(parsed.query ?? {}), ...extras },
  };
  if (parsed.body !== undefined) {
    request.body = parsed.body as JsonObject;
  }
  return request;
}

/** Builds the MCP tool of one OpenAPI operation. */
export function defineTool(endpoint: EndpointSpec): McpTool {
  const description = `${humanize(endpoint.operationId)} (${endpoint.method} ${endpoint.path}).`;
  return {
    name: endpoint.operationId,
    description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: inputSchemaFor(endpoint),
    handler: (input: unknown, client?: NetworkManagerClient): Promise<unknown> => {
      const active = client ?? getSharedClient();
      return active.call(endpoint.operationId, splitInput(input, endpoint));
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map(defineTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: NetworkManagerClient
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

export { bodySchema, querySchema };
