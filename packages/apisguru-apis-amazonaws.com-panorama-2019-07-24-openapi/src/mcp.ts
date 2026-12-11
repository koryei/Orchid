/**
 * Semantic MCP server for AWS Panorama (2019-07-24).
 *
 * Every operation row of the SDK becomes one MCP tool: its Zod input schema is
 * generated from the row's path placeholders (plus a few shared query fields)
 * and its handler dispatches straight into the generic SDK request function.
 */
import { z } from "zod";
import { PanoramaClient, ROWS, type JsonObject } from "./client";

/** Identifier constrained to letters, digits, dash and underscore. */
const idSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9\-_]+$/)
  .describe("Resource identifier: letters, digits, dash and underscore.");

/** Package identifier, which may embed forward slashes. */
const packageIdSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9\-_/]+$/)
  .describe("Package ID: letters, digits, dash, underscore or forward slash.");

/** Node identifier, which may embed dots. */
const nodeIdSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9\-_.]+$/)
  .describe("Node ID: letters, digits, dash, underscore or dot.");

/** ARN of an AWS resource. */
const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("ARN of the target resource, for example arn:aws:panorama:us-east-1:123456789012:package/name.");

/** Page size between 0 and 25. */
const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(25)
  .describe("Maximum number of items to return in one page (0-25)");

/** Opaque pagination token. */
const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Pagination token returned by a previous truncated response");

/** Map of tag key to tag value. */
const tagMapSchema = z.record(z.string().max(256)).describe("Tag map of key/value pairs");

const paramSchemas: Record<string, z.ZodTypeAny> = {
  PackageId: packageIdSchema,
  NodeId: nodeIdSchema,
  ResourceArn: arnSchema,
};

const queryShape: Record<string, z.ZodTypeAny> = {
  MaxResults: maxResultsSchema.optional(),
  NextToken: nextTokenSchema.optional(),
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
};

const overrides: Record<string, Record<string, z.ZodTypeAny>> = {
  ListDevices: {
    DeviceAggregatedStatusFilter: z
      .enum([
        "ERROR",
        "AWAITING_PROVISIONING",
        "PENDING",
        "FAILED",
        "DELETING",
        "ONLINE",
        "OFFLINE",
        "LEASE_EXPIRED",
        "UPDATE_NEEDED",
        "REBOOTING",
      ])
      .optional(),
    NameFilter: z.string().optional(),
    SortBy: z.enum(["DEVICE_ID", "CREATED_TIME", "NAME", "DEVICE_AGGREGATED_STATUS"]).optional(),
    SortOrder: z.enum(["ASCENDING", "DESCENDING"]).optional(),
  },
  CreatePackage: {
    PackageName: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[a-zA-Z0-9\-_]+$/)
      .describe("Name of the package to create"),
    Tags: tagMapSchema.optional(),
  },
  TagResource: { Tags: tagMapSchema.describe("Tags to add to the resource") },
};

interface Row {
  operationId: string;
  method: string;
  path: string;
  kind: string;
  names: string[];
}

function parseRow(raw: string): Row {
  const [operationId = "", method = "", path = "", kind = "p"] = raw.split(" ");
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    names.push(match[1] ?? "");
  }
  return { operationId, method, path, kind, names };
}

const PARSED = ROWS.map(parseRow);

function schemaFor(row: Row): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of row.names) {
    shape[name] = paramSchemas[name] ?? idSchema;
  }
  if (row.kind === "q" || row.kind === "pq") {
    Object.assign(shape, queryShape);
  }
  if (row.kind === "pk") {
    shape.tagKeys = z
      .array(z.string().min(1).max(128))
      .min(1)
      .max(50)
      .describe("Tag keys to remove");
  }
  Object.assign(shape, overrides[row.operationId] ?? {});
  return z.object(shape);
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PanoramaClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PanoramaClient) => Promise<unknown>;
}

let sharedClient: PanoramaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PanoramaClient {
  if (sharedClient === null) {
    sharedClient = new PanoramaClient();
  }
  return sharedClient;
}

function invoke(row: Row, input: JsonObject, client: PanoramaClient): Promise<JsonObject> {
  const params: Record<string, string | number | boolean> = {};
  const rest: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (row.names.includes(key) && typeof value !== "object") {
      params[key] = value as string;
    } else {
      rest[key] = value;
    }
  }
  const ids = row.names.length > 0 ? params : undefined;
  switch (row.kind) {
    case "b":
      return client.call(row.operationId, row.method, row.path, "b", rest);
    case "q":
      return client.call(row.operationId, row.method, row.path, "q", rest);
    case "pb":
      return client.call(row.operationId, row.method, row.path, "pb", ids, rest);
    case "pq":
      return client.call(row.operationId, row.method, row.path, "pq", ids, rest);
    case "pk":
      return client.call(row.operationId, row.method, row.path, "pk", ids, rest.tagKeys);
    default:
      return client.call(row.operationId, row.method, row.path, "p", ids);
  }
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = PARSED.map((row) => {
  const inputSchema = schemaFor(row);
  return {
    name: row.operationId,
    description: `Calls ${row.operationId}: ${row.method} ${row.path}.`,
    method: row.method,
    path: row.path,
    inputSchema,
    handler: (input: unknown, client?: PanoramaClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      return invoke(row, parsed, client ?? getSharedClient());
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: PanoramaClient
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
