/**
 * Semantic MCP server for the AWS Cost and Usage Report Service (2017-01-06).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CurClient,
  SERVICE_TARGET_PREFIX,
  type DeleteReportDefinitionRequest,
  type DescribeReportDefinitionsRequest,
  type JsonObject,
  type ModifyReportDefinitionRequest,
  type PutReportDefinitionRequest,
} from "./client";

const reportNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9A-Za-z!\-_.*'()]+$/)
  .describe(
    "Name of the report. Must be unique, is case sensitive and can't include spaces."
  );

const genericStringSchema = z
  .string()
  .max(256)
  .regex(/^[A-Za-z0-9_.\-=]*$/)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(5)
  .max(5)
  .describe("Maximum number of results AWS returns for the operation (fixed at 5).");

const awsRegionSchema = z
  .enum([
    "af-south-1",
    "ap-east-1",
    "ap-south-1",
    "ap-south-2",
    "ap-southeast-1",
    "ap-southeast-2",
    "ap-southeast-3",
    "ap-northeast-1",
    "ap-northeast-2",
    "ap-northeast-3",
    "ca-central-1",
    "eu-central-1",
    "eu-central-2",
    "eu-west-1",
    "eu-west-2",
    "eu-west-3",
    "eu-north-1",
    "eu-south-1",
    "eu-south-2",
    "me-central-1",
    "me-south-1",
    "sa-east-1",
    "us-east-1",
    "us-east-2",
    "us-west-1",
    "us-west-2",
    "cn-north-1",
    "cn-northwest-1",
  ])
  .describe("Region of the S3 bucket that AWS delivers the report into.");

const additionalArtifactSchema = z
  .enum(["REDSHIFT", "QUICKSIGHT", "ATHENA"])
  .describe("Type of manifest AWS creates for the report.");

const schemaElementSchema = z
  .enum(["RESOURCES", "SPLIT_COST_ALLOCATION_DATA"])
  .describe("Additional content AWS includes in the report.");

const reportDefinitionSchema = z
  .object({
    ReportName: reportNameSchema,
    TimeUnit: z
      .enum(["HOURLY", "DAILY", "MONTHLY"])
      .describe("Length of time covered by the report."),
    Format: z.enum(["textORcsv", "Parquet"]).describe("Format AWS saves the report in."),
    Compression: z
      .enum(["ZIP", "GZIP", "Parquet"])
      .describe("Compression format AWS uses for the report."),
    AdditionalSchemaElements: z
      .array(schemaElementSchema)
      .describe("Additional content that AWS includes in the report."),
    S3Bucket: z
      .string()
      .min(1)
      .max(256)
      .regex(/^[A-Za-z0-9_.\-]+$/)
      .describe("S3 bucket where AWS delivers the report."),
    S3Prefix: z
      .string()
      .max(256)
      .regex(/^[0-9A-Za-z!\-_.*'()/]*$/)
      .describe("Prefix AWS adds to the delivered report name; can't include spaces."),
    S3Region: awsRegionSchema,
    AdditionalArtifacts: z
      .array(additionalArtifactSchema)
      .optional()
      .describe("Manifests AWS creates for this report."),
    RefreshClosedReports: z
      .boolean()
      .optional()
      .describe("Refresh finalized reports when AWS detects charges for previous months."),
    ReportVersioning: z
      .enum(["CREATE_NEW_REPORT", "OVERWRITE_REPORT"])
      .optional()
      .describe("Overwrite the previous version of the report or deliver in addition to it."),
    BillingViewArn: z
      .string()
      .min(2)
      .max(128)
      .regex(/^(arn:aws(-cn)?:billing::[0-9]{12}:billingview\/)?[a-zA-Z0-9_+=.\-@].{1,30}$/)
      .optional()
      .describe("Amazon resource name of the billing view."),
  })
  .describe("The definition of an AWS Cost and Usage Report.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CurClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CurClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CurClient) => Promise<unknown>;
}

let sharedClient: CurClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CurClient {
  if (sharedClient === null) {
    sharedClient = new CurClient();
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
    handler: (input: unknown, client?: CurClient): Promise<unknown> => {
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
    name: "DeleteReportDefinition",
    description: "Deletes the specified AWS Cost and Usage report definition.",
    method: "POST",
    path: targetPath("DeleteReportDefinition"),
    inputSchema: z.object({
      ReportName: reportNameSchema.optional().describe("Name of the report to delete."),
    }),
    handler: (input, client) =>
      client.deleteReportDefinition(input as DeleteReportDefinitionRequest),
  }),
  defineTool({
    name: "DescribeReportDefinitions",
    description: "Lists the AWS Cost and Usage reports available to this account.",
    method: "POST",
    path: targetPath("DescribeReportDefinitions"),
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: genericStringSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeReportDefinitions(input as DescribeReportDefinitionsRequest),
  }),
  defineTool({
    name: "ModifyReportDefinition",
    description: "Allows you to programmatically update your report preferences.",
    method: "POST",
    path: targetPath("ModifyReportDefinition"),
    inputSchema: z.object({
      ReportName: reportNameSchema.describe("Name of the report to modify."),
      ReportDefinition: reportDefinitionSchema,
    }),
    handler: (input, client) =>
      client.modifyReportDefinition(input as ModifyReportDefinitionRequest),
  }),
  defineTool({
    name: "PutReportDefinition",
    description: "Creates a new AWS Cost and Usage report using the description you provide.",
    method: "POST",
    path: targetPath("PutReportDefinition"),
    inputSchema: z.object({ ReportDefinition: reportDefinitionSchema }),
    handler: (input, client) => client.putReportDefinition(input as PutReportDefinitionRequest),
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
  client?: CurClient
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
