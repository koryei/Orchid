/**
 * Semantic MCP server for the Amazon HealthLake API (2017-07-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  HealthLakeClient,
  type AuthorizationStrategy,
  type DatastoreStatus,
  type FHIRVersion,
  type JobStatus,
  type JsonObject,
} from "./client";

const datastoreIdSchema = z
  .string()
  .min(1)
  .max(32)
  .describe("The AWS-generated data store ID.");

const jobIdSchema = z.string().min(1).max(32).describe("The AWS-generated job ID.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("The Amazon Resource Name (ARN) of the HealthLake data store.");

const nextTokenSchema = z
  .string()
  .max(8192)
  .optional()
  .describe("Pagination token used to fetch the next page of results.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(500)
  .optional()
  .describe("Maximum number of results returned in a single page.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("User provided token used for ensuring idempotency.");

const timestampSchema = z
  .string()
  .datetime({ offset: true })
  .describe("ISO-8601 date-time timestamp.");

const fhirVersionSchema: z.ZodType<FHIRVersion> = z
  .enum(["R4"])
  .describe("The FHIR version of the data store. The only supported version is R4.");

const datastoreStatusSchema: z.ZodType<DatastoreStatus> = z
  .enum(["CREATING", "ACTIVE", "DELETING", "DELETED"])
  .describe("The status of the FHIR data store.");

const jobStatusSchema: z.ZodType<JobStatus> = z
  .enum([
    "SUBMITTED",
    "IN_PROGRESS",
    "COMPLETED_WITH_ERRORS",
    "COMPLETED",
    "FAILED",
    "CANCEL_SUBMITTED",
    "CANCEL_IN_PROGRESS",
    "CANCEL_COMPLETED",
    "CANCEL_FAILED",
  ])
  .describe("The status of a FHIR import or export job.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The key portion of a tag."),
    Value: z.string().max(256).describe("The value portion of a tag."),
  })
  .describe('A tag is a label consisting of a user-defined key and value.');

const tagListSchema = z.array(tagSchema).max(200).describe("A list of resource tags.");

const kmsEncryptionConfigSchema = z
  .object({
    CmkType: z
      .enum(["CUSTOMER_MANAGED_KMS_KEY", "AWS_OWNED_KMS_KEY"])
      .describe("The type of customer-managed-key used for encryption."),
    KmsKeyId: z
      .string()
      .min(1)
      .max(400)
      .optional()
      .describe("The KMS encryption key id/alias used to encrypt data at rest."),
  })
  .describe("The customer-managed-key used when creating a data store.");

const sseConfigurationSchema = z
  .object({ KmsEncryptionConfig: kmsEncryptionConfigSchema })
  .describe("The server-side encryption key configuration for a data store.");

const preloadDataConfigSchema = z
  .object({
    PreloadDataType: z
      .enum(["SYNTHEA"])
      .describe("The type of preloaded data. Only Synthea preloaded data is supported."),
  })
  .describe("The input properties for preloaded data.");

const identityProviderConfigurationSchema = z
  .object({
    AuthorizationStrategy: z
      .enum(["SMART_ON_FHIR_V1", "AWS_AUTH"])
      .describe("The authorization strategy selected when the data store was created.")
      .transform((value): AuthorizationStrategy => value),
    FineGrainedAuthorizationEnabled: z
      .boolean()
      .optional()
      .describe("Whether fine-grained authorization is enabled."),
    Metadata: z
      .string()
      .optional()
      .describe("JSON metadata elements used by the SMART identity provider configuration."),
    IdpLambdaArn: z
      .string()
      .min(49)
      .max(256)
      .optional()
      .describe("ARN of the Lambda function used to decode access tokens."),
  })
  .describe("The identity provider configuration for a data store.");

const s3ConfigurationSchema = z
  .object({
    S3Uri: z
      .string()
      .max(1024)
      .describe("The user specified S3 location of the FHIR data."),
    KmsKeyId: z.string().min(1).max(400).describe("The KMS key ID used to access the S3 bucket."),
  })
  .describe("The configuration of the S3 bucket for an import or export job.");

const outputDataConfigSchema = z
  .object({ S3Configuration: s3ConfigurationSchema.optional() })
  .describe("The output data configuration supplied when the job was created.");

const inputDataConfigSchema = z
  .object({ S3Uri: z.string().max(1024).optional() })
  .describe("The input properties of a FHIR import job.");

const datastoreFilterSchema = z
  .object({
    DatastoreName: z.string().min(1).max(256).optional(),
    DatastoreStatus: datastoreStatusSchema.optional(),
    CreatedBefore: timestampSchema.optional(),
    CreatedAfter: timestampSchema.optional(),
  })
  .describe("The filters applied to a data store query.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: HealthLakeClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: HealthLakeClient) => Promise<unknown>;
}

let sharedClient: HealthLakeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): HealthLakeClient {
  if (sharedClient === null) {
    sharedClient = new HealthLakeClient();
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
    handler: (input: unknown, client?: HealthLakeClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateFHIRDatastore",
    description:
      "Creates a FHIR data store that can ingest and export FHIR formatted data, optionally with encryption, preloaded data and an identity provider.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.CreateFHIRDatastore",
    inputSchema: z.object({
      DatastoreTypeVersion: fhirVersionSchema,
      DatastoreName: z.string().min(1).max(256).optional(),
      SseConfiguration: sseConfigurationSchema.optional(),
      PreloadDataConfig: preloadDataConfigSchema.optional(),
      ClientToken: clientTokenSchema.optional(),
      Tags: tagListSchema.optional(),
      IdentityProviderConfiguration: identityProviderConfigurationSchema.optional(),
    }),
    handler: (input, client) => client.createFHIRDatastore(input),
  }),
  defineTool({
    name: "DeleteFHIRDatastore",
    description: "Deletes a FHIR data store by its AWS-generated data store ID.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.DeleteFHIRDatastore",
    inputSchema: z.object({ DatastoreId: datastoreIdSchema }),
    handler: (input, client) => client.deleteFHIRDatastore(input),
  }),
  defineTool({
    name: "DescribeFHIRDatastore",
    description:
      "Gets the properties of a FHIR data store: ID, ARN, name, status, creation time, type version and endpoint.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.DescribeFHIRDatastore",
    inputSchema: z.object({ DatastoreId: datastoreIdSchema }),
    handler: (input, client) => client.describeFHIRDatastore(input),
  }),
  defineTool({
    name: "DescribeFHIRExportJob",
    description: "Displays the properties of a FHIR export job, including ID, ARN, name and status.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.DescribeFHIRExportJob",
    inputSchema: z.object({ DatastoreId: datastoreIdSchema, JobId: jobIdSchema }),
    handler: (input, client) => client.describeFHIRExportJob(input),
  }),
  defineTool({
    name: "DescribeFHIRImportJob",
    description: "Displays the properties of a FHIR import job, including ID, ARN, name and status.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.DescribeFHIRImportJob",
    inputSchema: z.object({ DatastoreId: datastoreIdSchema, JobId: jobIdSchema }),
    handler: (input, client) => client.describeFHIRImportJob(input),
  }),
  defineTool({
    name: "ListFHIRDatastores",
    description:
      "Lists all FHIR data stores in the account regardless of status, optionally filtered and paginated.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.ListFHIRDatastores",
    inputSchema: z.object({
      Filter: datastoreFilterSchema.optional(),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.listFHIRDatastores(input),
  }),
  defineTool({
    name: "ListFHIRExportJobs",
    description:
      "Lists all FHIR export jobs associated with an account, filtered by data store, name, status or submission window.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.ListFHIRExportJobs",
    inputSchema: z.object({
      DatastoreId: datastoreIdSchema,
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
      JobName: z.string().min(1).max(64).optional(),
      JobStatus: jobStatusSchema.optional(),
      SubmittedBefore: timestampSchema.optional(),
      SubmittedAfter: timestampSchema.optional(),
    }),
    handler: (input, client) => client.listFHIRExportJobs(input),
  }),
  defineTool({
    name: "ListFHIRImportJobs",
    description:
      "Lists all FHIR import jobs associated with an account, filtered by data store, name, status or submission window.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.ListFHIRImportJobs",
    inputSchema: z.object({
      DatastoreId: datastoreIdSchema,
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
      JobName: z.string().min(1).max(64).optional(),
      JobStatus: jobStatusSchema.optional(),
      SubmittedBefore: timestampSchema.optional(),
      SubmittedAfter: timestampSchema.optional(),
    }),
    handler: (input, client) => client.listFHIRImportJobs(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns all existing tags associated with a HealthLake data store.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.ListTagsForResource",
    inputSchema: z.object({ ResourceARN: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "StartFHIRExportJob",
    description:
      "Begins a FHIR export job writing FHIR data from a data store to an S3 destination.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.StartFHIRExportJob",
    inputSchema: z.object({
      OutputDataConfig: outputDataConfigSchema,
      DatastoreId: datastoreIdSchema,
      DataAccessRoleArn: z
        .string()
        .min(20)
        .max(2048)
        .describe("The Amazon Resource Name used during the initiation of the job."),
      ClientToken: clientTokenSchema,
      JobName: z.string().min(1).max(64).optional(),
    }),
    handler: (input, client) => client.startFHIRExportJob(input),
  }),
  defineTool({
    name: "StartFHIRImportJob",
    description: "Begins a FHIR import job reading FHIR data from S3 into a data store.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.StartFHIRImportJob",
    inputSchema: z.object({
      InputDataConfig: inputDataConfigSchema,
      JobOutputDataConfig: outputDataConfigSchema,
      DatastoreId: datastoreIdSchema,
      DataAccessRoleArn: z
        .string()
        .min(20)
        .max(2048)
        .describe("The Amazon Resource Name that gives HealthLake access permission."),
      ClientToken: clientTokenSchema,
      JobName: z.string().min(1).max(64).optional(),
    }),
    handler: (input, client) => client.startFHIRImportJob(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds user specified key and value tags to a HealthLake data store.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.TagResource",
    inputSchema: z.object({ ResourceARN: resourceArnSchema, Tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the given tag keys from a HealthLake data store.",
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.UntagResource",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).max(200),
    }),
    handler: (input, client) => client.untagResource(input),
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
  client?: HealthLakeClient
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
