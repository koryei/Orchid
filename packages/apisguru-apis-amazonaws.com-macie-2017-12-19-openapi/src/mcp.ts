/**
 * Semantic MCP server for the Amazon Macie Classic API (2017-12-19).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MacieClient,
  type AssociateMemberAccountRequest,
  type AssociateS3ResourcesRequest,
  type DisassociateMemberAccountRequest,
  type DisassociateS3ResourcesRequest,
  type JsonObject,
  type ListMemberAccountsRequest,
  type ListS3ResourcesRequest,
  type UpdateS3ResourcesRequest,
} from "./client";

const accountIdSchema = z
  .string()
  .regex(/^[0-9]{12}$/)
  .describe("12 digit Amazon Web Services account ID.");

const bucketNameSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("Name of the S3 bucket, at most 500 characters.");

const prefixSchema = z
  .string()
  .min(1)
  .max(10000)
  .describe("Prefix inside the S3 bucket, at most 10000 characters.");

const nextTokenSchema = z
  .string()
  .max(500)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(250)
  .describe("Maximum number of items to return, between 1 and 250.");

const oneTimeClassificationSchema = z
  .enum(["FULL", "NONE"])
  .describe("One-time classification of the existing objects in the bucket.");

const continuousClassificationSchema = z
  .enum(["FULL"])
  .describe("Continuous classification of objects added to the bucket.");

const classificationTypeSchema = z
  .object({
    oneTime: oneTimeClassificationSchema,
    continuous: continuousClassificationSchema,
  })
  .describe("Classification type applied to an associated S3 resource.");

const classificationTypeUpdateSchema = z
  .object({
    oneTime: oneTimeClassificationSchema.optional(),
    continuous: continuousClassificationSchema.optional(),
  })
  .refine((value) => value.oneTime !== undefined || value.continuous !== undefined, {
    message: "At least one of oneTime or continuous must be specified",
  })
  .describe("Classification type update; at least one field is required.");

const s3ResourceSchema = z
  .object({
    bucketName: bucketNameSchema,
    prefix: prefixSchema.optional(),
  })
  .describe("An S3 bucket, and optionally a prefix, known to Macie Classic.");

const s3ResourceClassificationSchema = z
  .object({
    bucketName: bucketNameSchema,
    prefix: prefixSchema.optional(),
    classificationType: classificationTypeSchema,
  })
  .describe("An S3 resource together with the classification to associate.");

const s3ResourceClassificationUpdateSchema = z
  .object({
    bucketName: bucketNameSchema,
    prefix: prefixSchema.optional(),
    classificationTypeUpdate: classificationTypeUpdateSchema,
  })
  .describe("An S3 resource together with the classification update to apply.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MacieClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MacieClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: MacieClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: MacieClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MacieClient {
  if (sharedClient === null) {
    sharedClient = new MacieClient();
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
    handler: (input: unknown, client?: MacieClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateMemberAccount",
    description:
      "Associates a specified Amazon Web Services account with Amazon Macie Classic as a member account.",
    method: "POST",
    path: "/#X-Amz-Target=MacieService.AssociateMemberAccount",
    inputSchema: z.object({ memberAccountId: accountIdSchema }),
    handler: (input, client) =>
      client.associateMemberAccount(input as AssociateMemberAccountRequest),
  }),
  defineTool({
    name: "AssociateS3Resources",
    description:
      "Associates specified S3 resources with Amazon Macie Classic for monitoring and data classification.",
    method: "POST",
    path: "/#X-Amz-Target=MacieService.AssociateS3Resources",
    inputSchema: z.object({
      memberAccountId: accountIdSchema.optional(),
      s3Resources: z
        .array(s3ResourceClassificationSchema)
        .min(1)
        .describe("S3 resources to associate with Macie Classic."),
    }),
    handler: (input, client) => client.associateS3Resources(input as AssociateS3ResourcesRequest),
  }),
  defineTool({
    name: "DisassociateMemberAccount",
    description: "Removes the specified member account from Amazon Macie Classic.",
    method: "POST",
    path: "/#X-Amz-Target=MacieService.DisassociateMemberAccount",
    inputSchema: z.object({ memberAccountId: accountIdSchema }),
    handler: (input, client) =>
      client.disassociateMemberAccount(input as DisassociateMemberAccountRequest),
  }),
  defineTool({
    name: "DisassociateS3Resources",
    description: "Removes specified S3 resources from being monitored by Amazon Macie Classic.",
    method: "POST",
    path: "/#X-Amz-Target=MacieService.DisassociateS3Resources",
    inputSchema: z.object({
      memberAccountId: accountIdSchema.optional(),
      associatedS3Resources: z
        .array(s3ResourceSchema)
        .min(1)
        .describe("S3 resources to remove from Macie Classic monitoring."),
    }),
    handler: (input, client) =>
      client.disassociateS3Resources(input as DisassociateS3ResourcesRequest),
  }),
  defineTool({
    name: "ListMemberAccounts",
    description:
      "Lists all Amazon Macie Classic member accounts for the current Macie Classic administrator account.",
    method: "POST",
    path: "/#X-Amz-Target=MacieService.ListMemberAccounts",
    inputSchema: z.object({
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listMemberAccounts(input as ListMemberAccountsRequest),
  }),
  defineTool({
    name: "ListS3Resources",
    description:
      "Lists all the S3 resources associated with Amazon Macie Classic for an administrator or member account.",
    method: "POST",
    path: "/#X-Amz-Target=MacieService.ListS3Resources",
    inputSchema: z.object({
      memberAccountId: accountIdSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listS3Resources(input as ListS3ResourcesRequest),
  }),
  defineTool({
    name: "UpdateS3Resources",
    description: "Updates the classification types for the specified S3 resources.",
    method: "POST",
    path: "/#X-Amz-Target=MacieService.UpdateS3Resources",
    inputSchema: z.object({
      memberAccountId: accountIdSchema.optional(),
      s3ResourcesUpdate: z
        .array(s3ResourceClassificationUpdateSchema)
        .min(1)
        .describe("S3 resources whose classification types should be updated."),
    }),
    handler: (input, client) => client.updateS3Resources(input as UpdateS3ResourcesRequest),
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
  client?: MacieClient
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
