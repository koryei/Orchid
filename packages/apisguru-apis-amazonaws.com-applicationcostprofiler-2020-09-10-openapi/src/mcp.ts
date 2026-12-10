/**
 * Semantic MCP server for the AWS Application Cost Profiler API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ApplicationCostProfilerClient,
  type ImportApplicationUsageRequest,
  type JsonObject,
  type PutReportDefinitionRequest,
  type UpdateReportDefinitionRequest,
} from "./client";

const reportIdSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[0-9A-Za-z.\-_]+$/, "must match ^[0-9A-Za-z.\\-_]+$")
  .describe("ID of the report definition.");

const reportDescriptionSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/.*\S.*/, "must contain a non-whitespace character")
  .describe("Description of the report.");

const reportFrequencySchema = z
  .enum(["MONTHLY", "DAILY", "ALL"])
  .describe("Cadence used to generate the report.");

const formatSchema = z.enum(["CSV", "PARQUET"]).describe("Format used for the generated report.");

const s3BucketSchema = z
  .string()
  .min(3)
  .max(63)
  .describe("Name of the Amazon S3 bucket.");

const s3PrefixSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/.*\S.*/, "must contain a non-whitespace character")
  .describe("Prefix inside the bucket where reports are written.");

const s3KeySchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/.*\S.*/, "must contain a non-whitespace character")
  .describe("Key of the object holding the usage data.");

const s3BucketRegionSchema = z
  .enum(["ap-east-1", "me-south-1", "eu-south-1", "af-south-1"])
  .optional()
  .describe("Region of the bucket, only required for Regions disabled by default.");

const destinationS3LocationSchema = z
  .object({
    bucket: s3BucketSchema,
    prefix: s3PrefixSchema,
  })
  .describe("Amazon S3 location where generated reports are written.");

const sourceS3LocationSchema = z
  .object({
    bucket: s3BucketSchema,
    key: s3KeySchema,
    region: s3BucketRegionSchema,
  })
  .describe("Amazon S3 location usage data is read from.");

const paginationShape = {
  nextToken: z
    .string()
    .min(1)
    .max(102400)
    .optional()
    .describe("Token from a previous call used to access the next page of results."),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum number of results to return."),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ApplicationCostProfilerClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApplicationCostProfilerClient;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ApplicationCostProfilerClient) => Promise<unknown>;
}

let sharedClient: ApplicationCostProfilerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ApplicationCostProfilerClient {
  if (sharedClient === null) {
    sharedClient = new ApplicationCostProfilerClient();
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
    handler: (input: unknown, client?: ApplicationCostProfilerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "deleteReportDefinition",
    description:
      "Deletes the specified report definition in AWS Application Cost Profiler, stopping report generation.",
    method: "DELETE",
    path: "/reportDefinition/{reportId}",
    inputSchema: z.object({ reportId: reportIdSchema.describe("Required. ID of the report to delete.") }),
    handler: (input, client) => client.deleteReportDefinition(input.reportId),
  }),
  defineTool({
    name: "getReportDefinition",
    description: "Retrieves the definition of a report already configured in AWS Application Cost Profiler.",
    method: "GET",
    path: "/reportDefinition/{reportId}",
    inputSchema: z.object({ reportId: reportIdSchema.describe("ID of the report to retrieve.") }),
    handler: (input, client) => client.getReportDefinition(input.reportId),
  }),
  defineTool({
    name: "updateReportDefinition",
    description: "Updates an existing report in AWS Application Cost Profiler.",
    method: "PUT",
    path: "/reportDefinition/{reportId}",
    inputSchema: z.object({
      reportId: reportIdSchema.describe("Required. ID of the report to update."),
      reportDescription: reportDescriptionSchema,
      reportFrequency: reportFrequencySchema,
      format: formatSchema,
      destinationS3Location: destinationS3LocationSchema,
    }),
    handler: (input, client) =>
      client.updateReportDefinition(input.reportId, {
        reportDescription: input.reportDescription,
        reportFrequency: input.reportFrequency,
        format: input.format,
        destinationS3Location: input.destinationS3Location,
      } as UpdateReportDefinitionRequest),
  }),
  defineTool({
    name: "importApplicationUsage",
    description:
      "Ingests application usage data from Amazon S3, copying the object to an Amazon-owned bucket for asynchronous processing.",
    method: "POST",
    path: "/importApplicationUsage",
    inputSchema: z.object({ sourceS3Location: sourceS3LocationSchema }),
    handler: (input, client) =>
      client.importApplicationUsage({
        sourceS3Location: input.sourceS3Location,
      } as ImportApplicationUsageRequest),
  }),
  defineTool({
    name: "listReportDefinitions",
    description: "Retrieves a list of all reports and their configurations for your AWS account.",
    method: "GET",
    path: "/reportDefinition",
    inputSchema: z.object({ ...paginationShape }),
    handler: (input, client) =>
      client.listReportDefinitions({
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "putReportDefinition",
    description: "Creates the report definition for a report in AWS Application Cost Profiler.",
    method: "POST",
    path: "/reportDefinition",
    inputSchema: z.object({
      reportId: reportIdSchema.describe(
        "Required. ID of the report; any valid string matching the ID pattern."
      ),
      reportDescription: reportDescriptionSchema,
      reportFrequency: reportFrequencySchema,
      format: formatSchema,
      destinationS3Location: destinationS3LocationSchema,
    }),
    handler: (input, client) =>
      client.putReportDefinition({
        reportId: input.reportId,
        reportDescription: input.reportDescription,
        reportFrequency: input.reportFrequency,
        format: input.format,
        destinationS3Location: input.destinationS3Location,
      } as PutReportDefinitionRequest),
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
  client?: ApplicationCostProfilerClient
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
