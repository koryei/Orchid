/**
 * Semantic MCP server for the Amazon CodeGuru Security API (2018-05-10).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CodeGuruSecurityClient,
  type JsonObject,
} from "./client";

const scanNameSchema = z
  .string()
  .min(1)
  .max(140)
  .regex(/^[a-zA-Z0-9-_$:.]*$/, "Only letters, digits, '-', '_', '$', ':' and '.' are allowed.")
  .describe("Unique name CodeGuru Security uses to track revisions across scans.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Pagination token returned by a previous truncated response.");

const maxResults100Schema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return, between 1 and 100.");

const maxResults1000Schema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of results to return, between 1 and 1000.");

const timestampSchema = z
  .string()
  .describe("ISO-8601 date-time value, for example 2023-01-31T00:00:00Z.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(300)
  .regex(
    /^arn:aws:codeguru-security:[\S]+:[\d]{12}:scans\/[a-zA-Z0-9-_$:.]*$/,
    "Must be a CodeGuru Security scan ARN."
  )
  .describe("ARN of the scan name, retrievable from ListScans or GetScan.");

const tagMapSchema = z
  .record(z.string().max(256))
  .describe("Key-value pairs used to tag a scan; at most 200 tags.");

const resourceIdSchema = z
  .object({
    codeArtifactId: z
      .string()
      .regex(
        /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/,
        "Must be a UUID."
      )
      .describe("Identifier of the code file uploaded to the resource.")
      .optional(),
  })
  .describe("Identifier of an input resource used to create a scan.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Idempotency token preventing accidental duplicate scans on retries.");

const encryptionConfigSchema = z
  .object({
    kmsKeyArn: z
      .string()
      .min(1)
      .max(2048)
      .describe("ARN of the KMS key used for encryption.")
      .optional(),
  })
  .describe("Account-level encryption configuration.");

const findingIdentifierSchema = z
  .object({
    findingId: z.string().describe("Identifier of the finding."),
    scanName: z.string().describe("Name of the scan that generated the finding."),
  })
  .describe("Pair of a finding identifier and its scan name.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CodeGuruSecurityClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeGuruSecurityClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CodeGuruSecurityClient) => Promise<unknown>;
}

let sharedClient: CodeGuruSecurityClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeGuruSecurityClient {
  if (sharedClient === null) {
    sharedClient = new CodeGuruSecurityClient();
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
    handler: (input: unknown, client?: CodeGuruSecurityClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchGetFindings",
    description: "Returns a list of all requested findings for a set of scan names and finding ids.",
    method: "POST",
    path: "/batchGetFindings",
    inputSchema: z.object({
      findingIdentifiers: z
        .array(findingIdentifierSchema)
        .min(1)
        .max(25)
        .describe("Between 1 and 25 finding identifiers."),
    }),
    handler: (input, client) => client.batchGetFindings(input),
  }),
  defineTool({
    name: "CreateScan",
    description: "Creates a scan using code uploaded to an S3 bucket.",
    method: "POST",
    path: "/scans",
    inputSchema: z.object({
      analysisType: z
        .enum(["Security", "All"])
        .describe("Type of analysis; defaults to Security.")
        .optional(),
      clientToken: clientTokenSchema.optional(),
      resourceId: resourceIdSchema,
      scanName: scanNameSchema,
      scanType: z
        .enum(["Standard", "Express"])
        .describe("Scan type; defaults to Standard.")
        .optional(),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createScan(input),
  }),
  defineTool({
    name: "ListScans",
    description: "Returns a list of all the standard scans in an account.",
    method: "GET",
    path: "/scans",
    inputSchema: z.object({
      maxResults: maxResults100Schema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listScans(input),
  }),
  defineTool({
    name: "CreateUploadUrl",
    description: "Generates a pre-signed URL and request headers used to upload a code resource.",
    method: "POST",
    path: "/uploadUrl",
    inputSchema: z.object({ scanName: scanNameSchema }),
    handler: (input, client) => client.createUploadUrl(input),
  }),
  defineTool({
    name: "GetAccountConfiguration",
    description: "Returns account-level configuration, including the encryption key in use.",
    method: "GET",
    path: "/accountConfiguration/get",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getAccountConfiguration(),
  }),
  defineTool({
    name: "GetFindings",
    description: "Returns a list of all findings generated by a particular scan.",
    method: "GET",
    path: "/findings/{scanName}",
    inputSchema: z.object({
      maxResults: maxResults100Schema.optional(),
      nextToken: nextTokenSchema.optional(),
      scanName: scanNameSchema,
      status: z
        .enum(["Closed", "Open", "All"])
        .describe("Status of the findings to return.")
        .optional(),
    }),
    handler: (input, client) => client.getFindings(input),
  }),
  defineTool({
    name: "GetMetricsSummary",
    description: "Returns top-level account metrics for a specified date, rounded to the day.",
    method: "GET",
    path: "/metrics/summary#date",
    inputSchema: z.object({ date: timestampSchema }),
    handler: (input, client) => client.getMetricsSummary(input),
  }),
  defineTool({
    name: "GetScan",
    description: "Returns details about a scan, including whether or not the scan has completed.",
    method: "GET",
    path: "/scans/{scanName}",
    inputSchema: z.object({
      runId: z
        .string()
        .regex(
          /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/,
          "Must be a UUID."
        )
        .describe("UUID of the scan run; defaults to the latest run.")
        .optional(),
      scanName: scanNameSchema,
    }),
    handler: (input, client) => client.getScan(input),
  }),
  defineTool({
    name: "ListFindingsMetrics",
    description: "Returns metrics about all findings in an account within a specified time range.",
    method: "GET",
    path: "/metrics/findings#endDate&startDate",
    inputSchema: z.object({
      endDate: timestampSchema,
      maxResults: maxResults1000Schema.optional(),
      nextToken: nextTokenSchema.optional(),
      startDate: timestampSchema,
    }),
    handler: (input, client) => client.listFindingsMetrics(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of all tags associated with a scan.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds one or more tags to an existing scan.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from an existing scan.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).describe("Keys of the tags to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateAccountConfiguration",
    description: "Updates account-level configuration with an encryption key.",
    method: "PUT",
    path: "/updateAccountConfiguration",
    inputSchema: z.object({ encryptionConfig: encryptionConfigSchema }),
    handler: (input, client) => client.updateAccountConfiguration(input),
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
  client?: CodeGuruSecurityClient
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
