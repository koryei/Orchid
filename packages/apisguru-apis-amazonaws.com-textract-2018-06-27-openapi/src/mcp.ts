/**
 * Semantic MCP server for Amazon Textract (2018-06-27).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SDK_ENDPOINTS,
  TextractClient,
  type AnalyzeDocumentInput,
  type AnalyzeExpenseInput,
  type AnalyzeIDInput,
  type DetectDocumentTextInput,
  type Document,
  type DocumentLocation,
  type FeatureType,
  type GetDocumentAnalysisInput,
  type GetDocumentTextDetectionInput,
  type GetExpenseAnalysisInput,
  type GetLendingAnalysisInput,
  type GetLendingAnalysisSummaryInput,
  type HumanLoopConfig,
  type JsonObject,
  type NotificationChannel,
  type OutputConfig,
  type QueriesConfig,
  type StartDocumentAnalysisInput,
  type StartDocumentTextDetectionInput,
  type StartExpenseAnalysisInput,
  type StartLendingAnalysisInput,
} from "./client";

/* ------------------------------------------------------------------ *
 * Reusable schema fragments
 * ------------------------------------------------------------------ */

const S3_OBJECT = z
  .object({
    Bucket: z.string().min(3).max(255).describe("Name of the S3 bucket."),
    Name: z.string().min(1).max(1024).describe("File name of the document in the bucket."),
    Version: z.string().min(1).max(1024).optional().describe("Object version, if versioned."),
  })
  .strict()
  .describe("S3 object that stores the input document.");

const DOCUMENT = z
  .object({
    Bytes: z
      .string()
      .min(1)
      .max(10_485_760)
      .optional()
      .describe("Base64-encoded document bytes (PNG, JPEG, PDF or TIFF)."),
    S3Object: S3_OBJECT.optional(),
  })
  .strict()
  .refine((value) => value.Bytes !== undefined || value.S3Object !== undefined, {
    message: "Document requires either Bytes or S3Object",
  })
  .describe("The input document, as base64 bytes or as an S3 object.");

const DOCUMENT_LOCATION = z
  .object({ S3Object: S3_OBJECT })
  .strict()
  .describe("The Amazon S3 bucket that contains the document to be processed.");

const FEATURE_TYPES = z
  .array(z.enum(["TABLES", "FORMS", "QUERIES", "SIGNATURES"]))
  .min(1)
  .describe("Analysis features to enable: TABLES, FORMS, QUERIES or SIGNATURES.");

const JOB_ID = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-_]+$/)
  .describe("Identifier of an asynchronous job, returned by the matching Start operation.");

const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of results returned per paginated call.");

const NEXT_TOKEN = z
  .string()
  .min(1)
  .max(255)
  .optional()
  .describe("Pagination token returned by a previous truncated response.");

const CLIENT_REQUEST_TOKEN = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-_]+$/)
  .optional()
  .describe("Idempotency token so a repeated start call returns the same job id.");

const JOB_TAG = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_.\-:]+$/)
  .optional()
  .describe("Identifier included in the completion notification published to SNS.");

const SNS_TOPIC_ARN = z
  .string()
  .min(20)
  .max(1024)
  .regex(/^arn:([a-z\d-]+):sns:[a-zA-Z\d-]{1,20}:\w{12}:.+$/)
  .describe("Amazon SNS topic ARN that receives the job completion status.");

const ROLE_ARN = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:([a-z\d-]+):iam::\d{12}:role\/?[a-zA-Z_0-9+=,.@\-_/]+$/)
  .describe("IAM role ARN granting Textract permission to publish to the SNS topic.");

const NOTIFICATION_CHANNEL = z
  .object({ SNSTopicArn: SNS_TOPIC_ARN, RoleArn: ROLE_ARN })
  .strict()
  .describe("SNS topic notified when an asynchronous operation completes.");

const OUTPUT_CONFIG = z
  .object({
    S3Bucket: z.string().min(3).max(255).describe("Bucket that receives the output."),
    S3Prefix: z
      .string()
      .min(1)
      .max(1024)
      .optional()
      .describe('Key prefix for the output; defaults to "textract_output".'),
  })
  .strict()
  .describe("Customer-owned S3 bucket and prefix for asynchronous output.");

const KMS_KEY_ID = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("KMS key id or alias used to encrypt inference results.");

const QUERY = z
  .object({
    Text: z.string().min(1).max(200).describe("Question applied to the document."),
    Alias: z.string().min(1).max(200).optional().describe("Alias used to locate the answer."),
    Pages: z
      .array(z.string().min(1).max(9))
      .min(1)
      .optional()
      .describe('Pages the query applies to, for example ["1"], ["1-3"] or ["*"].'),
  })
  .strict()
  .describe("One question, its alias and the pages it applies to.");

const QUERIES_CONFIG = z
  .object({ Queries: z.array(QUERY).min(1) })
  .strict()
  .describe("Queries and aliases sent with AnalyzeDocument.");

const HUMAN_LOOP_CONFIG = z
  .object({
    HumanLoopName: z
      .string()
      .min(1)
      .max(63)
      .regex(/^[a-z0-9](-*[a-z0-9])*$/)
      .describe("Unique name of the human review workflow within a region."),
    FlowDefinitionArn: z.string().min(1).max(256).describe("ARN of the flow definition."),
    DataAttributes: z
      .object({
        ContentClassifiers: z
          .array(z.enum(["FreeOfPersonallyIdentifiableInformation", "FreeOfAdultContent"]))
          .max(256)
          .optional()
          .describe("Declares the input free of PII or adult content."),
      })
      .strict()
      .optional()
      .describe("Attributes of the input image."),
  })
  .strict()
  .describe("Human review workflow used when an activation condition is met.");

/* ------------------------------------------------------------------ *
 * Tool plumbing
 * ------------------------------------------------------------------ */

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TextractClient) => Promise<unknown>;
}

type ToolCall = (client: TextractClient, input: JsonObject) => Promise<unknown>;

interface ToolMeta {
  readonly operationId: string;
  readonly summary: string;
  readonly shape: z.ZodRawShape;
  readonly call: ToolCall;
}

function jobInput(input: JsonObject): {
  JobId: string;
  MaxResults?: number;
  NextToken?: string;
} {
  const out: { JobId: string; MaxResults?: number; NextToken?: string } = {
    JobId: String(input.jobId),
  };
  if (input.maxResults !== undefined) {
    out.MaxResults = Number(input.maxResults);
  }
  if (input.nextToken !== undefined) {
    out.NextToken = String(input.nextToken);
  }
  return out;
}

function startInput(input: JsonObject): JsonObject {
  const out: JsonObject = { DocumentLocation: input.documentLocation };
  if (input.clientRequestToken !== undefined) {
    out.ClientRequestToken = String(input.clientRequestToken);
  }
  if (input.jobTag !== undefined) {
    out.JobTag = String(input.jobTag);
  }
  if (input.notificationChannel !== undefined) {
    out.NotificationChannel = input.notificationChannel;
  }
  if (input.outputConfig !== undefined) {
    out.OutputConfig = input.outputConfig;
  }
  if (input.kmsKeyId !== undefined) {
    out.KMSKeyId = String(input.kmsKeyId);
  }
  return out;
}

const START_SHAPE: z.ZodRawShape = {
  documentLocation: DOCUMENT_LOCATION,
  clientRequestToken: CLIENT_REQUEST_TOKEN,
  jobTag: JOB_TAG,
  notificationChannel: NOTIFICATION_CHANNEL,
  outputConfig: OUTPUT_CONFIG,
  kmsKeyId: KMS_KEY_ID,
};

const GET_SHAPE: z.ZodRawShape = {
  jobId: JOB_ID,
  maxResults: MAX_RESULTS,
  nextToken: NEXT_TOKEN,
};

const TOOL_META: ReadonlyArray<ToolMeta> = [
  {
    operationId: "AnalyzeDocument",
    summary:
      "Analyzes a document for forms, tables, queries, signatures and raw text, returning Block objects.",
    shape: {
      document: DOCUMENT,
      featureTypes: FEATURE_TYPES,
      humanLoopConfig: HUMAN_LOOP_CONFIG.optional(),
      queriesConfig: QUERIES_CONFIG.optional(),
    },
    call: (client, input) => {
      const params: AnalyzeDocumentInput = {
        Document: input.document as Document,
        FeatureTypes: input.featureTypes as FeatureType[],
      };
      if (input.humanLoopConfig !== undefined) {
        params.HumanLoopConfig = input.humanLoopConfig as HumanLoopConfig;
      }
      if (input.queriesConfig !== undefined) {
        params.QueriesConfig = input.queriesConfig as QueriesConfig;
      }
      return client.analyzeDocument(params);
    },
  },
  {
    operationId: "AnalyzeExpense",
    summary: "Analyzes an invoice or receipt, returning summary fields and line item groups.",
    shape: { document: DOCUMENT },
    call: (client, input) => {
      const params: AnalyzeExpenseInput = { Document: input.document as Document };
      return client.analyzeExpense(params);
    },
  },
  {
    operationId: "AnalyzeID",
    summary: "Analyzes identity documents into normalized field and value pairs.",
    shape: {
      documentPages: z
        .array(DOCUMENT)
        .min(1)
        .max(2)
        .describe("One or two identity document pages to analyze."),
    },
    call: (client, input) => {
      const params: AnalyzeIDInput = { DocumentPages: input.documentPages as Document[] };
      return client.analyzeID(params);
    },
  },
  {
    operationId: "DetectDocumentText",
    summary: "Detects lines and words of text in a document without any analysis features.",
    shape: { document: DOCUMENT },
    call: (client, input) => {
      const params: DetectDocumentTextInput = { Document: input.document as Document };
      return client.detectDocumentText(params);
    },
  },
  {
    operationId: "GetDocumentAnalysis",
    summary: "Fetches the paginated results of an asynchronous document analysis job.",
    shape: GET_SHAPE,
    call: (client, input) => {
      const params: GetDocumentAnalysisInput = jobInput(input);
      return client.getDocumentAnalysis(params);
    },
  },
  {
    operationId: "GetDocumentTextDetection",
    summary: "Fetches the paginated results of an asynchronous text detection job.",
    shape: GET_SHAPE,
    call: (client, input) => {
      const params: GetDocumentTextDetectionInput = jobInput(input);
      return client.getDocumentTextDetection(params);
    },
  },
  {
    operationId: "GetExpenseAnalysis",
    summary: "Fetches the paginated results of an asynchronous invoice or receipt analysis job.",
    shape: GET_SHAPE,
    call: (client, input) => {
      const params: GetExpenseAnalysisInput = jobInput(input);
      return client.getExpenseAnalysis(params);
    },
  },
  {
    operationId: "GetLendingAnalysis",
    summary: "Fetches the paginated results of an asynchronous lending analysis job.",
    shape: GET_SHAPE,
    call: (client, input) => {
      const params: GetLendingAnalysisInput = jobInput(input);
      return client.getLendingAnalysis(params);
    },
  },
  {
    operationId: "GetLendingAnalysisSummary",
    summary: "Fetches the summarized results of a lending analysis job, grouped by document type.",
    shape: { jobId: JOB_ID },
    call: (client, input) => {
      const params: GetLendingAnalysisSummaryInput = { JobId: String(input.jobId) };
      return client.getLendingAnalysisSummary(params);
    },
  },
  {
    operationId: "StartDocumentAnalysis",
    summary: "Starts an asynchronous analysis of a document stored in S3 and returns its JobId.",
    shape: { ...START_SHAPE, featureTypes: FEATURE_TYPES, queriesConfig: QUERIES_CONFIG.optional() },
    call: (client, input) => {
      const params: StartDocumentAnalysisInput = {
        DocumentLocation: input.documentLocation as DocumentLocation,
        FeatureTypes: input.featureTypes as FeatureType[],
        ...startExtras(input),
      };
      if (input.queriesConfig !== undefined) {
        params.QueriesConfig = input.queriesConfig as QueriesConfig;
      }
      return client.startDocumentAnalysis(params);
    },
  },
  {
    operationId: "StartDocumentTextDetection",
    summary: "Starts an asynchronous text detection job for a document stored in S3.",
    shape: START_SHAPE,
    call: (client, input) => {
      const params: StartDocumentTextDetectionInput = {
        DocumentLocation: input.documentLocation as DocumentLocation,
        ...startExtras(input),
      };
      return client.startDocumentTextDetection(params);
    },
  },
  {
    operationId: "StartExpenseAnalysis",
    summary: "Starts an asynchronous invoice or receipt analysis job for a document in S3.",
    shape: START_SHAPE,
    call: (client, input) => {
      const params: StartExpenseAnalysisInput = {
        DocumentLocation: input.documentLocation as DocumentLocation,
        ...startExtras(input),
      };
      return client.startExpenseAnalysis(params);
    },
  },
  {
    operationId: "StartLendingAnalysis",
    summary: "Starts an asynchronous lending analysis job that classifies and splits documents.",
    shape: START_SHAPE,
    call: (client, input) => {
      const params: StartLendingAnalysisInput = {
        DocumentLocation: input.documentLocation as DocumentLocation,
        ...startExtras(input),
      };
      return client.startLendingAnalysis(params);
    },
  },
];

interface StartExtras {
  ClientRequestToken?: string;
  JobTag?: string;
  NotificationChannel?: NotificationChannel;
  OutputConfig?: OutputConfig;
  KMSKeyId?: string;
}

function startExtras(input: JsonObject): StartExtras {
  const extras: StartExtras = {};
  if (input.clientRequestToken !== undefined) {
    extras.ClientRequestToken = String(input.clientRequestToken);
  }
  if (input.jobTag !== undefined) {
    extras.JobTag = String(input.jobTag);
  }
  if (input.notificationChannel !== undefined) {
    extras.NotificationChannel = input.notificationChannel as NotificationChannel;
  }
  if (input.outputConfig !== undefined) {
    extras.OutputConfig = input.outputConfig as OutputConfig;
  }
  if (input.kmsKeyId !== undefined) {
    extras.KMSKeyId = String(input.kmsKeyId);
  }
  return extras;
}

function buildTool(meta: ToolMeta): McpTool {
  const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === meta.operationId);
  if (endpoint === undefined) {
    throw new Error(`No SDK endpoint registered for ${meta.operationId}`);
  }
  const schema = z.object(meta.shape).strict();
  return {
    name: meta.operationId,
    description: `${meta.summary} Calls ${endpoint.method} ${endpoint.path}.`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: TextractClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      return meta.call(client ?? getSharedClient(), parsed);
    },
  };
}

let sharedClient: TextractClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TextractClient {
  if (sharedClient === null) {
    sharedClient = new TextractClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = TOOL_META.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: TextractClient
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
