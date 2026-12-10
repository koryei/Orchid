/**
 * Semantic MCP server for Amazon ElastiCache (2015-02-02).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ACTIONS,
  API_VERSION,
  ElastiCacheClient,
  type ActionResult,
  type HttpMethod,
  type JsonObject,
} from "./client";

const identifierSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z][A-Za-z0-9-]*$/, "Identifiers start with a letter and contain letters, digits or hyphens")
  .describe("Resource identifier such as a cache cluster id, replication group id or user id.");

const markerSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxRecordsSchema = z
  .number()
  .int()
  .min(20)
  .max(100)
  .describe("Maximum number of records to return in one page (20-100).");

const genericParamsSchema = z
  .record(
    z.string().min(1).max(256),
    z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])
  )
  .describe(
    "Action parameters keyed by their AWS Query protocol names (for example CacheClusterId or SnapshotName). Array values are sent once per item."
  );

const tagsSchema = z
  .array(z.object({ Key: z.string().min(1).max(128), Value: z.string().max(256) }))
  .min(1)
  .max(50)
  .describe("List of tags, each a key/value pair.");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe(
    "ARN of the ElastiCache resource, e.g. arn:aws:elasticache:us-west-2:0123456789:cluster:myCluster."
  );

/** Per-action input schema refinements; every other action uses the generic schema. */
const ACTION_SCHEMAS: Record<string, z.ZodTypeAny> = {
  AddTagsToResource: z.object({ ResourceName: resourceNameSchema, Tags: tagsSchema }),
  ListTagsForResource: z.object({ ResourceName: resourceNameSchema }),
  RemoveTagsFromResource: z.object({
    ResourceName: resourceNameSchema,
    TagKeys: z.array(z.string().min(1).max(128)).min(1).describe("Tag keys to remove."),
  }),
  CreateCacheCluster: z.object({
    CacheClusterId: identifierSchema.describe("The node group (shard) identifier."),
    Engine: z.string().min(1).optional().describe("Cache engine: memcached or redis."),
    CacheNodeType: z.string().min(1).optional().describe("Compute and memory capacity of the nodes."),
    NumCacheNodes: z.number().int().min(1).max(40).optional().describe("Initial number of cache nodes."),
  }),
  CreateReplicationGroup: z.object({
    ReplicationGroupId: identifierSchema.describe("The replication group identifier."),
    ReplicationGroupDescription: z.string().min(1).describe("User-created description."),
    Engine: z.string().min(1).optional().describe("Cache engine; must be redis for replication groups."),
    NumCacheClusters: z.number().int().min(1).max(6).optional().describe("Initial number of clusters."),
  }),
  DescribeCacheClusters: z.object({
    CacheClusterId: identifierSchema.optional(),
    MaxRecords: maxRecordsSchema.optional(),
    Marker: markerSchema.optional(),
    ShowCacheNodeInfo: z.boolean().optional(),
  }),
  DescribeSnapshots: z.object({
    SnapshotName: z.string().min(1).optional(),
    CacheClusterId: identifierSchema.optional(),
    MaxRecords: maxRecordsSchema.optional(),
    Marker: markerSchema.optional(),
  }),
  DeleteSnapshot: z.object({ SnapshotName: z.string().min(1).describe("Snapshot to delete.") }),
  CreateSnapshot: z.object({
    SnapshotName: z.string().min(1).describe("Name of the snapshot being created."),
    CacheClusterId: identifierSchema.optional(),
    ReplicationGroupId: identifierSchema.optional(),
  }),
  DescribeEvents: z.object({
    SourceIdentifier: z.string().min(1).optional(),
    SourceType: z
      .enum([
        "cache-cluster",
        "cache-parameter-group",
        "cache-security-group",
        "cache-subnet-group",
        "replication-group",
        "user",
        "user-group",
      ])
      .optional(),
    Duration: z.number().int().min(1).max(20160).optional().describe("Minutes of events to retrieve."),
    MaxRecords: maxRecordsSchema.optional(),
    Marker: markerSchema.optional(),
  }),
};

/** Default semantic input schema for actions without a bespoke refinement. */
function schemaFor(action: string): z.ZodTypeAny {
  const specific = ACTION_SCHEMAS[action];
  if (specific !== undefined) {
    return specific;
  }
  return z.object({ params: genericParamsSchema.optional() });
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ElastiCacheClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ElastiCacheClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly action: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ElastiCacheClient) => Promise<unknown>;
}

let sharedClient: ElastiCacheClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ElastiCacheClient {
  if (sharedClient === null) {
    sharedClient = new ElastiCacheClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ElastiCacheClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function paramsOf(input: unknown): Record<string, string | number | boolean | readonly string[]> {
  if (input === null || typeof input !== "object") {
    return {};
  }
  const record = input as Record<string, unknown>;
  const raw = record["params"];
  const source = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : record;
  const out: Record<string, string | number | boolean | readonly string[]> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.map((item) => String(item));
    } else if (value !== null && typeof value === "object") {
      out[key] = JSON.stringify(value);
    }
  }
  return out;
}

function summarize(action: string, method: HttpMethod, result: ActionResult<JsonObject | string>): JsonObject {
  const { data, status, headers } = result;
  const body: JsonObject =
    typeof data === "string" ? { body: data } : (data as JsonObject);
  return {
    action,
    method,
    requestId: headers.get("x-amzn-requestid") ?? headers.get("x-amz-request-id") ?? null,
    status,
    ...body,
  };
}

function describeAction(action: string): string {
  const spaced = action.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return `Calls the Amazon ElastiCache ${action} action (${spaced}) over ${API_VERSION}.`;
}

function buildTools(): McpTool[] {
  const tools: McpTool[] = [];
  for (const action of ACTIONS) {
    for (const method of ["GET", "POST"] as const) {
      tools.push(
        defineTool({
          name: `${method}_${action}`,
          description: `${describeAction(action)} Transport: ${method}.`,
          method,
          path: `/#Action=${action}`,
          action,
          inputSchema: schemaFor(action),
          handler: (input, client) =>
            client
              .callAction(action, method, paramsOf(input))
              .then((result) => summarize(action, method, result)),
        })
      );
    }
  }
  return tools;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = buildTools();

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ElastiCacheClient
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
