/**
 * Semantic MCP server for AWS Performance Insights (2018-02-27).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PiClient,
  SERVICE_TARGET_PREFIX,
  type DescribeDimensionKeysRequest,
  type GetDimensionKeyDetailsRequest,
  type GetResourceMetadataRequest,
  type GetResourceMetricsRequest,
  type JsonObject,
  type ListAvailableResourceDimensionsRequest,
  type ListAvailableResourceMetricsRequest,
} from "./client";

const serviceTypeSchema = z
  .enum(["RDS", "DOCDB"])
  .describe("Amazon Web Services service owning the data source: RDS or DOCDB.");

const identifierSchema = z
  .string()
  .min(1)
  .max(256)
  .describe(
    "Immutable, region-unique identifier of a data source, e.g. the DbiResourceId db-FAIHNTYBKTGAUSUZQYPDS2GW4A."
  );

const isoTimestampSchema = z
  .string()
  .datetime({ offset: true })
  .describe("ISO-8601 timestamp, e.g. 2024-05-01T00:00:00Z.");

const requestStringSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Non-empty request string of at most 256 characters.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(8192)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(25)
  .describe("Maximum number of items to return in one page (0-25).");

const requestStringListSchema = (max: number, description: string): z.ZodArray<typeof requestStringSchema> =>
  z.array(requestStringSchema).min(1).max(max).describe(description);

const dimensionGroupSchema = z
  .object({
    Group: requestStringSchema.describe("Dimension group name, e.g. db.sql or db.wait_event."),
    Dimensions: requestStringListSchema(10, "Specific dimensions of the group to return.")
      .optional(),
    Limit: z
      .number()
      .int()
      .min(1)
      .max(25)
      .optional()
      .describe("Maximum number of items to fetch for this dimension group."),
  })
  .describe("A logical grouping of Performance Insights metrics for a related subject area.");

const filterMapSchema = z
  .record(z.string(), requestStringSchema)
  .describe("Map of dimension name to filter value.");

const metricQuerySchema = z
  .object({
    Metric: requestStringSchema.describe("Metric to measure, e.g. db.load.avg."),
    GroupBy: dimensionGroupSchema.optional(),
    Filter: filterMapSchema.optional(),
  })
  .describe("A single metric query with optional aggregation and filtering.");

const periodInSecondsSchema = z
  .number()
  .int()
  .min(1)
  .max(86400)
  .optional()
  .describe("Granularity of data points in seconds: 1, 60, 300, 3600 or 86400.");

const periodAlignmentSchema = z
  .enum(["END_TIME", "START_TIME"])
  .optional()
  .describe("Whether the returned period timestamp is the start or end time.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PiClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PiClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: PiClient) => Promise<unknown>;
}

let sharedClient: PiClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PiClient {
  if (sharedClient === null) {
    sharedClient = new PiClient();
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
    handler: (input: unknown, client?: PiClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DescribeDimensionKeys",
    description:
      "For a specific time period, retrieve the top N dimension keys for a Performance Insights metric.",
    method: "POST",
    path: targetPath("DescribeDimensionKeys"),
    inputSchema: z.object({
      ServiceType: serviceTypeSchema,
      Identifier: identifierSchema,
      StartTime: isoTimestampSchema.describe("Inclusive beginning of the requested time series."),
      EndTime: isoTimestampSchema.describe("Exclusive end of the requested time series."),
      Metric: requestStringSchema.describe("Metric to measure, e.g. db.load.avg."),
      PeriodInSeconds: periodInSecondsSchema,
      GroupBy: dimensionGroupSchema.describe("How to aggregate the returned data points."),
      AdditionalMetrics: requestStringListSchema(30, "Additional per-dimension metrics.").optional(),
      PartitionBy: dimensionGroupSchema
        .describe("Secondary dimension subdividing the partition keys.")
        .optional(),
      Filter: filterMapSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeDimensionKeys(input as DescribeDimensionKeysRequest),
  }),
  defineTool({
    name: "GetDimensionKeyDetails",
    description:
      "Get the attributes of the specified dimension group for a DB instance or data source.",
    method: "POST",
    path: targetPath("GetDimensionKeyDetails"),
    inputSchema: z.object({
      ServiceType: serviceTypeSchema,
      Identifier: identifierSchema,
      Group: requestStringSchema.describe("Dimension group name, e.g. db.sql or db.query."),
      GroupIdentifier: requestStringSchema.describe("Dimension group ID, e.g. db.sql.id."),
      RequestedDimensions: requestStringListSchema(10, "Dimensions to retrieve detail data for.")
        .optional(),
    }),
    handler: (input, client) =>
      client.getDimensionKeyDetails(input as GetDimensionKeyDetailsRequest),
  }),
  defineTool({
    name: "GetResourceMetadata",
    description:
      "Retrieve the metadata for different features, such as whether a feature is turned on for a DB instance.",
    method: "POST",
    path: targetPath("GetResourceMetadata"),
    inputSchema: z.object({ ServiceType: serviceTypeSchema, Identifier: identifierSchema }),
    handler: (input, client) => client.getResourceMetadata(input as GetResourceMetadataRequest),
  }),
  defineTool({
    name: "GetResourceMetrics",
    description:
      "Retrieve Performance Insights metrics for a set of data sources over a time period.",
    method: "POST",
    path: targetPath("GetResourceMetrics"),
    inputSchema: z.object({
      ServiceType: serviceTypeSchema,
      Identifier: identifierSchema,
      MetricQueries: z
        .array(metricQuerySchema)
        .min(1)
        .max(15)
        .describe("One or more queries to perform."),
      StartTime: isoTimestampSchema.describe("Inclusive beginning of the query range."),
      EndTime: isoTimestampSchema.describe("Exclusive end of the query range."),
      PeriodInSeconds: periodInSecondsSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      PeriodAlignment: periodAlignmentSchema,
    }),
    handler: (input, client) => client.getResourceMetrics(input as GetResourceMetricsRequest),
  }),
  defineTool({
    name: "ListAvailableResourceDimensions",
    description:
      "Retrieve the dimensions that can be queried for each specified metric type on a DB instance.",
    method: "POST",
    path: targetPath("ListAvailableResourceDimensions"),
    inputSchema: z.object({
      ServiceType: serviceTypeSchema,
      Identifier: identifierSchema,
      Metrics: z
        .array(requestStringSchema)
        .min(1)
        .max(5)
        .describe("Metric types to retrieve dimensions for, e.g. db.load."),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listAvailableResourceDimensions(input as ListAvailableResourceDimensionsRequest),
  }),
  defineTool({
    name: "ListAvailableResourceMetrics",
    description: "Retrieve the metrics of the specified types that can be queried for a DB instance.",
    method: "POST",
    path: targetPath("ListAvailableResourceMetrics"),
    inputSchema: z.object({
      ServiceType: serviceTypeSchema,
      Identifier: identifierSchema,
      MetricTypes: z
        .array(requestStringSchema)
        .min(1)
        .describe("Metric types to return: os, db, db.sql.stats or db.sql_tokenized.stats."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.listAvailableResourceMetrics(input as ListAvailableResourceMetricsRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: PiClient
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
