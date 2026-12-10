/**
 * Semantic MCP server for the AWS Comprehend Medical API (2018-10-30).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  ComprehendMedicalClient,
  type JsonObject,
  type ListJobsRequest,
  type StartJobRequest,
} from "./client";

const jobIdSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[\p{L}\p{Z}\p{N}_.:/=+\-%@]*$/u)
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
  .regex(/^[a-zA-Z0-9-]+$/)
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
  .enum(["SUBMITTED", "IN_PROGRESS", "COMPLETED", "PARTIAL_SUCCESS", "FAILED", "STOP_REQUESTED", "STOPPED"])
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

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ComprehendMedicalClient) => Promise<unknown>;
}

let sharedClient: ComprehendMedicalClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ComprehendMedicalClient {
  if (sharedClient === null) {
    sharedClient = new ComprehendMedicalClient();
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
    handler: (input: unknown, client?: ComprehendMedicalClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

const TARGET = "/#X-Amz-Target=ComprehendMedical_20181030";

function describeTool(
  name: string,
  description: string
): McpTool {
  return defineTool({
    name,
    description,
    method: "POST",
    path: `${TARGET}.${name}`,
    inputSchema: describeJobSchema,
    handler: (input, client) => {
      switch (name) {
        case "DescribeEntitiesDetectionV2Job":
          return client.describeEntitiesDetectionV2Job(input);
        case "DescribeICD10CMInferenceJob":
          return client.describeICD10CMInferenceJob(input);
        case "DescribePHIDetectionJob":
          return client.describePHIDetectionJob(input);
        case "DescribeRxNormInferenceJob":
          return client.describeRxNormInferenceJob(input);
        default:
          return client.describeSNOMEDCTInferenceJob(input);
      }
    },
  });
}

function stopTool(name: string, description: string): McpTool {
  return defineTool({
    name,
    description,
    method: "POST",
    path: `${TARGET}.${name}`,
    inputSchema: stopJobSchema,
    handler: (input, client) => {
      switch (name) {
        case "StopEntitiesDetectionV2Job":
          return client.stopEntitiesDetectionV2Job(input);
        case "StopICD10CMInferenceJob":
          return client.stopICD10CMInferenceJob(input);
        case "StopPHIDetectionJob":
          return client.stopPHIDetectionJob(input);
        case "StopRxNormInferenceJob":
          return client.stopRxNormInferenceJob(input);
        default:
          return client.stopSNOMEDCTInferenceJob(input);
      }
    },
  });
}

function startTool(name: string, description: string): McpTool {
  return defineTool({
    name,
    description,
    method: "POST",
    path: `${TARGET}.${name}`,
    inputSchema: startJobSchema,
    handler: (input, client) => {
      const request: StartJobRequest = input;
      switch (name) {
        case "StartEntitiesDetectionV2Job":
          return client.startEntitiesDetectionV2Job(request);
        case "StartICD10CMInferenceJob":
          return client.startICD10CMInferenceJob(request);
        case "StartPHIDetectionJob":
          return client.startPHIDetectionJob(request);
        case "StartRxNormInferenceJob":
          return client.startRxNormInferenceJob(request);
        default:
          return client.startSNOMEDCTInferenceJob(request);
      }
    },
  });
}

function listTool(name: string, description: string): McpTool {
  return defineTool({
    name,
    description,
    method: "POST",
    path: `${TARGET}.${name}`,
    inputSchema: listJobsSchema,
    handler: (input, client) => {
      const request: ListJobsRequest = input;
      switch (name) {
        case "ListEntitiesDetectionV2Jobs":
          return client.listEntitiesDetectionV2Jobs(request);
        case "ListICD10CMInferenceJobs":
          return client.listICD10CMInferenceJobs(request);
        case "ListPHIDetectionJobs":
          return client.listPHIDetectionJobs(request);
        case "ListRxNormInferenceJobs":
          return client.listRxNormInferenceJobs(request);
        default:
          return client.listSNOMEDCTInferenceJobs(request);
      }
    },
  });
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  describeTool(
    "DescribeEntitiesDetectionV2Job",
    "Gets the properties and status of a medical entities detection job."
  ),
  describeTool("DescribeICD10CMInferenceJob", "Gets the properties and status of an InferICD10CM job."),
  describeTool("DescribePHIDetectionJob", "Gets the properties and status of a PHI detection job."),
  describeTool("DescribeRxNormInferenceJob", "Gets the properties and status of an InferRxNorm job."),
  describeTool("DescribeSNOMEDCTInferenceJob", "Gets the properties and status of an InferSNOMEDCT job."),
  defineTool({
    name: "DetectEntities",
    description:
      "Deprecated: inspects clinical text for medical entities. Use DetectEntitiesV2 for new applications.",
    method: "POST",
    path: `${TARGET}.DetectEntities`,
    inputSchema: z.object({ Text: clinicalTextSchema }),
    handler: (input, client) => client.detectEntities(input),
  }),
  defineTool({
    name: "DetectEntitiesV2",
    description:
      "Inspects clinical text for medical entities and returns their category, offsets and confidence scores.",
    method: "POST",
    path: `${TARGET}.DetectEntitiesV2`,
    inputSchema: z.object({ Text: clinicalTextSchema }),
    handler: (input, client) => client.detectEntitiesV2(input),
  }),
  defineTool({
    name: "DetectPHI",
    description:
      "Inspects clinical text for protected health information entities and returns their category, offsets and confidence scores.",
    method: "POST",
    path: `${TARGET}.DetectPHI`,
    inputSchema: z.object({ Text: clinicalTextSchema }),
    handler: (input, client) => client.detectPHI(input),
  }),
  defineTool({
    name: "InferICD10CM",
    description: "Detects medical conditions in clinical text and links them to ICD-10-CM concepts.",
    method: "POST",
    path: `${TARGET}.InferICD10CM`,
    inputSchema: z.object({ Text: ontologyTextSchema }),
    handler: (input, client) => client.inferICD10CM(input),
  }),
  defineTool({
    name: "InferRxNorm",
    description: "Detects medication entities in clinical text and links them to RxNorm concepts.",
    method: "POST",
    path: `${TARGET}.InferRxNorm`,
    inputSchema: z.object({ Text: ontologyTextSchema }),
    handler: (input, client) => client.inferRxNorm(input),
  }),
  defineTool({
    name: "InferSNOMEDCT",
    description: "Detects medical concepts in clinical text and links them to the SNOMED-CT ontology.",
    method: "POST",
    path: `${TARGET}.InferSNOMEDCT`,
    inputSchema: z.object({ Text: ontologyTextSchema }),
    handler: (input, client) => client.inferSNOMEDCT(input),
  }),
  listTool("ListEntitiesDetectionV2Jobs", "Lists the medical entities detection jobs you have submitted."),
  listTool("ListICD10CMInferenceJobs", "Lists the InferICD10CM jobs you have submitted."),
  listTool("ListPHIDetectionJobs", "Lists the PHI detection jobs you have submitted."),
  listTool("ListRxNormInferenceJobs", "Lists the InferRxNorm jobs you have submitted."),
  listTool("ListSNOMEDCTInferenceJobs", "Lists the InferSNOMEDCT jobs you have submitted."),
  startTool(
    "StartEntitiesDetectionV2Job",
    "Starts an asynchronous medical entities detection job over a collection of S3 documents."
  ),
  startTool("StartICD10CMInferenceJob", "Starts an asynchronous ICD-10-CM inference job."),
  startTool("StartPHIDetectionJob", "Starts an asynchronous PHI detection job."),
  startTool("StartRxNormInferenceJob", "Starts an asynchronous RxNorm inference job."),
  startTool("StartSNOMEDCTInferenceJob", "Starts an asynchronous SNOMED-CT inference job."),
  stopTool("StopEntitiesDetectionV2Job", "Stops a medical entities detection job in progress."),
  stopTool("StopICD10CMInferenceJob", "Stops an InferICD10CM inference job in progress."),
  stopTool("StopPHIDetectionJob", "Stops a PHI detection job in progress."),
  stopTool("StopRxNormInferenceJob", "Stops an InferRxNorm inference job in progress."),
  stopTool("StopSNOMEDCTInferenceJob", "Stops an InferSNOMEDCT inference job in progress."),
];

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
