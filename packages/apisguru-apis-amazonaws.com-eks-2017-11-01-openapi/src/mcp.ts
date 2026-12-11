/**
 * Semantic MCP server for the Amazon EKS API (2017-11-01).
 *
 * Every operation of {@link SDK_ENDPOINTS} becomes exactly one MCP tool. The
 * tool list is generated from that table: the name is the operationId, the
 * description is derived from the operation, and the strict Zod input schema
 * is generated from the path placeholders and query fragment keys of the
 * OpenAPI path template. Handlers dispatch through the zero-dependency client.
 */
import { z } from "zod";
import { EksClient, SDK_ENDPOINTS, type EndpointSpec, type InvokeOptions, type JsonObject } from "./client";
import { guardToolInput } from "./security";
import { splitTemplate, type QueryParams, type QueryValue } from "./url";

/** Longest accepted resource name or identifier. */
const NAME_MAX = 253;

/** Longest accepted opaque token or JSON configuration blob. */
const BLOB_MAX = 32_768;

const nameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[0-9A-Za-z][A-Za-z0-9\-_]*$/)
  .describe("Name of the Amazon EKS cluster.");

const idSchema = z
  .string()
  .min(1)
  .max(NAME_MAX)
  .describe("Resource identifier as returned by the matching List operation.");

const tokenSchema = z
  .string()
  .max(BLOB_MAX)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in one page (1-100).");

const tagsSchema = z
  .record(z.string().min(1).max(128), z.string().max(256))
  .refine((tags) => Object.keys(tags).length <= 50, { message: "At most 50 tags accepted" })
  .describe("Map of tag key to tag value (1-50 entries).");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Tag keys to remove.");

const stringListSchema = z.array(z.string().max(NAME_MAX)).max(200).describe("List of strings.");

/** Schema used for a `{placeholder}` segment, keyed by placeholder name. */
const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = { name: nameSchema };

/** Schema used for a `#fragment` query key, keyed by query parameter name. */
const FRAGMENT_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  addonName: idSchema,
  addonVersion: idSchema,
  tagKeys: tagKeysSchema,
};

/** Optional fields accepted by every tool in addition to its template keys. */
const COMMON_FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  maxResults: maxResultsSchema,
  nextToken: tokenSchema,
  include: z.array(z.string().max(32)).max(10).describe("Use ['all'] to include connected clusters."),
  preserve: z.boolean().describe("Keep the add-on software installed on the cluster."),
  nodegroupName: idSchema,
  addonName: idSchema,
  updateId: idSchema,
  version: z.string().max(32),
  force: z.boolean(),
  clientRequestToken: z.string().max(NAME_MAX),
  tags: tagsSchema,
  configurationValues: z.string().max(BLOB_MAX),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EksClient) => Promise<unknown>;
}

let sharedClient: EksClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EksClient {
  if (sharedClient === null) {
    sharedClient = new EksClient();
  }
  return sharedClient;
}

/** Placeholder names of a path template, in order. */
function pathKeys(template: string): string[] {
  return [...splitTemplate(template).path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Narrows an arbitrary input value to a query value the transport accepts. */
function toQueryValue(value: unknown): QueryValue {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    const items: Array<string | number> = [];
    for (const item of value) {
      if (typeof item === "string" || typeof item === "number") {
        items.push(item);
      }
    }
    return items;
  }
  return JSON.stringify(value);
}

/** Strict input schema generated from a path template. */
function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of pathKeys(endpoint.path)) {
    shape[key] = PATH_SCHEMAS[key] ?? idSchema;
  }
  for (const key of splitTemplate(endpoint.path).fragmentKeys) {
    shape[key] = FRAGMENT_SCHEMAS[key] ?? idSchema;
  }
  for (const [key, schema] of Object.entries(COMMON_FIELDS)) {
    if (shape[key] === undefined) {
      shape[key] = schema.optional();
    }
  }
  return z
    .object(shape)
    .passthrough()
    .describe(`${endpoint.method} ${endpoint.path}`);
}

/** Turns a validated tool input into transport options for one endpoint. */
function optionsFor(endpoint: EndpointSpec, input: JsonObject): InvokeOptions {
  const keys = pathKeys(endpoint.path);
  const fragments = splitTemplate(endpoint.path).fragmentKeys;
  const templated = new Set([...keys, ...fragments]);
  const options: InvokeOptions = {};

  const pathParams: Record<string, string | number | boolean | undefined> = {};
  for (const key of keys) {
    const value = input[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      pathParams[key] = value;
    }
  }
  if (keys.length > 0) {
    options.pathParams = pathParams;
  }

  const query: QueryParams = {};
  for (const key of fragments) {
    query[key] = toQueryValue(input[key]);
  }

  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!templated.has(key)) {
      rest[key] = value;
    }
  }

  if (endpoint.method === "POST" || endpoint.method === "PUT" || endpoint.method === "PATCH") {
    if (Object.keys(rest).length > 0) {
      options.body = rest;
    }
  } else {
    for (const [key, value] of Object.entries(rest)) {
      query[key] = toQueryValue(value);
    }
  }
  if (Object.keys(query).length > 0) {
    options.query = query;
  }
  return options;
}

/** Reads a camel-cased operationId as lowercase words. */
function humanize(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
}

/** Builds the semantic MCP tool for one endpoint row. */
function toolFor(endpoint: EndpointSpec): McpTool {
  const inputSchema = schemaFor(endpoint);
  return {
    name: endpoint.operationId,
    description: `Amazon EKS: ${humanize(endpoint.operationId)} (${endpoint.method} ${endpoint.path}).`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (input: unknown, client?: EksClient): Promise<unknown> => {
      guardToolInput(input);
      const parsed = inputSchema.parse(input) as JsonObject;
      const target = client ?? getSharedClient();
      return target.invoke(endpoint.operationId, optionsFor(endpoint, parsed));
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map(toolFor);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: EksClient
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
