/**
 * Semantic MCP server for the AWS Comprehend Medical API (2018-10-30).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client. Tools are generated from the endpoint table, so each schema follows
 * from the kind of its operation instead of being typed out by hand.
 */
import { z } from "zod";
import { OPERATION_IDS, describeOperation, operationKind, operationPath } from "./endpoints";
import type { ComprehendMedicalClient } from "./client";
import type { JsonObject } from "./types";

const jobIdSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[\p{L}\p{Z}\p{N}_.:/=+%\-@]*$/u)
  .describe("Identifier of the asynchronous job returned by a Start*Job operation.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(500)
  .describe("Maximum number of results to return in each page (1-500, default 100).");

const clinicalTextSchema = z
  .string()
  .min(1)
  .max(20000)
  .describe("UTF-8 clinical text to analyze; at most 20,000 characters, English only.");

const ontologyTextSchema = z
  .string()
  .min(1)
  .max(10000)
  .describe("UTF-8 clinical text to analyze; at most 10,000 characters, English only.");

const languageCodeSchema = z
  .enum(["en"])
  .describe("Language of the input documents; Comprehend Medical only supports US English.");

const jobNameSchema = z
  .string()
  .min(1)
  .max(256)
  .optional()
  .describe("User generated name for the job.");

const clientRequestTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9\-]+$/)
  .optional()
  .describe("Idempotency token; retries with the same token return the original job.");

const kmsKeySchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("AWS KMS key used to encrypt the output files.");

const dataAccessRoleArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:aws(-[^:]+)?:iam::[0-9]{12}:role\/.+$/)
  .describe("ARN of the IAM role granting Comprehend Medical read access to the input data.");

const s3BucketSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[0-9a-z.\-_]+$/)
  .describe("Name of the S3 bucket in the same region as the API endpoint.");

const s3KeySchema = z
  .string()
  .max(1024)
  .optional()
  .describe("Path to the data files inside the S3 bucket.");

const inputDataConfigSchema = z
  .object({ S3Bucket: s3BucketSchema, S3Key: s3KeySchema })
  .describe("Input location of the documents to process.");

const outputDataConfigSchema = z
  .object({ S3Bucket: s3BucketSchema, S3Key: s3KeySchema })
  .describe("Output location for the results of the job.");

const jobStatusSchema = z
  .enum([
    "SUBMITTED",
    "IN_PROGRESS",
    "COMPLETED",
    "PARTIAL_SUCCESS",
    "FAILED",
    "STOP_REQUESTED",
    "STOPPED",
  ])
  .describe("Status used to filter the listed jobs.");

const jobFilterSchema = z
  .object({
    JobName: jobNameSchema,
    JobStatus: jobStatusSchema.optional(),
    SubmitTimeBefore: z.string().optional().describe("Only jobs submitted before this ISO-8601 time."),
    SubmitTimeAfter: z.string().optional().describe("Only jobs submitted after this ISO-8601 time."),
  })
  .describe("Filter applied to the listed jobs; only one criterion is honoured per call.");

const listJobsSchema = z.object({
  Filter: jobFilterSchema.optional(),
  NextToken: nextTokenSchema.optional(),
  MaxResults: maxResultsSchema.optional(),
});

const startJobSchema = z.object({
  InputDataConfig: inputDataConfigSchema,
  OutputDataConfig: outputDataConfigSchema,
  DataAccessRoleArn: dataAccessRoleArnSchema,
  LanguageCode: languageCodeSchema,
  JobName: jobNameSchema,
  ClientRequestToken: clientRequestTokenSchema,
  KMSKey: kmsKeySchema,
});

const describeJobSchema = z.object({ JobId: jobIdSchema });
const stopJobSchema = z.object({ JobId: jobIdSchema });

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ComprehendMedicalClient) => Promise<unknown>;
}

let sharedClient: ComprehendMedicalClient | null = null;
let clientFactory: (() => ComprehendMedicalClient) | null = null;

/** Registers the factory used to build the lazily created shared client. */
export function setClientFactory(factory: () => ComprehendMedicalClient): void {
  clientFactory = factory;
  sharedClient = null;
}

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ComprehendMedicalClient {
  if (sharedClient === null) {
    if (clientFactory === null) {
      throw new Error("No MCP client factory registered");
    }
    sharedClient = clientFactory();
  }
  return sharedClient;
}

/** Zod schema of one operation, chosen by the shape of its request body. */
function schemaFor(operationId: string): z.ZodTypeAny {
  switch (operationKind(operationId)) {
    case "text":
      return z.object({
        Text: operationId.startsWith("Infer") ? ontologyTextSchema : clinicalTextSchema,
      });
    case "describe":
      return describeJobSchema;
    case "stop":
      return stopJobSchema;
    case "start":
      return startJobSchema;
    default:
      return listJobsSchema;
  }
}

type Invoker = (body: JsonObject) => Promise<unknown>;

/** Builds one tool from its operation id. */
function buildTool(operationId: string): McpTool {
  const schema = schemaFor(operationId);
  const method = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  return {
    name: operationId,
    description: describeOperation(operationId),
    method: "POST",
    path: operationPath(operationId),
    inputSchema: schema,
    handler: async (input: unknown, client?: ComprehendMedicalClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      const target = client ?? getSharedClient();
      const invoke = (target as unknown as Record<string, Invoker>)[method];
      if (invoke === undefined) {
        throw new Error(`Unknown MCP operation: ${operationId}`);
      }
      return invoke.call(target, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_IDS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ComprehendMedicalClient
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
