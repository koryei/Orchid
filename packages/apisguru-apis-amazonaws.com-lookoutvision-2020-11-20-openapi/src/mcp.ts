import { z } from "zod";
import {
  ApiError,
  LookoutVisionClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  redactSecrets,
  type OperationId,
} from "./client";
import { buildCall, type ToolPlan } from "./tool-call";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** A tool listing entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Lookout for Vision API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-lookoutvision-2020-11-20-openapi";
const SERVER_VERSION = "2020-11-20";

/** Maximum length of an error message echoed back to an MCP client. */
const MAX_ERROR_LENGTH = 300;

const projectName = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, "Project names start alphanumeric, then letters, digits, _ or -")
  .describe("The name of the Amazon Lookout for Vision project");

const modelVersion = z
  .string()
  .min(1)
  .max(10)
  .regex(/^([1-9][0-9]*|latest)$/, "Model version is a positive integer or 'latest'")
  .describe("The version of the model");

const datasetType = z
  .enum(["train", "test"])
  .describe("The dataset type: 'train' for the training dataset, 'test' for the test dataset");

const jobName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-]+$/, "Job names may only contain letters, digits and hyphen")
  .describe("The model packaging job name");

const resourceArn = z
  .string()
  .min(1)
  .max(1011)
  .regex(
    /^arn:[a-z0-9-]+:[a-z0-9-]*:[a-z0-9-]*:[0-9]{0,12}:[A-Za-z0-9-_/.:]+$/,
    "Resource ARNs are arn:partition:service:region:account:resource"
  )
  .describe("The Amazon Resource Name (ARN) of the model");

/** Path placeholders of the OpenAPI document, by template name. */
const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  projectName,
  modelVersion,
  datasetType,
  jobName,
  resourceArn,
};

const clientToken = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-]+$/, "Idempotency tokens may only contain letters, digits and hyphen")
  .describe("Idempotency token for the call (active for 8 hours)");

const paginationShape = {
  nextToken: z.string().max(2048).optional().describe("Pagination token from a previous call"),
  maxResults: z.number().int().min(1).max(100).optional().describe("Maximum results per page (1-100)"),
  MaxResults: z.string().max(16).optional().describe("Pagination limit"),
  NextToken: z.string().max(2048).optional().describe("Pagination token"),
};

const paginationKeys = ["nextToken", "maxResults", "MaxResults", "NextToken"] as const;

const tag = z
  .object({
    Key: z.string().min(1).max(128).describe("The key of a tag attached to the model"),
    Value: z.string().min(0).max(256).describe("The tag value"),
  })
  .strict()
  .describe("A key/value pair attached to the model");

const s3Location = z
  .object({
    Bucket: z.string().min(3).max(63).describe("The S3 bucket name"),
    Prefix: z.string().max(1024).optional().describe("The folder prefix inside the bucket"),
  })
  .strict()
  .describe("An S3 location");

const outputConfig = z
  .object({ S3Location: s3Location.describe("The S3 location for the output") })
  .strict()
  .describe("The S3 location where Lookout for Vision saves training files");

/** Per-operation request payload beyond the path placeholders. */
interface Shape {
  readonly summary: string;
  readonly body?: z.ZodRawShape;
  readonly query?: z.ZodRawShape;
  readonly header?: z.ZodRawShape;
  readonly expectEmpty?: boolean;
}

const SHAPES: Readonly<Record<string, Shape>> = {
  CreateDataset: {
    summary: "Create a training or test dataset in a project, optionally from an S3 manifest.",
    body: {
      DatasetType: datasetType,
      DatasetSource: z
        .object({
          GroundTruthManifest: z
            .object({
              S3Object: z
                .object({
                  Bucket: z.string().min(3).max(63),
                  Key: z.string().min(1).max(1024),
                  VersionId: z.string().min(1).max(1024).optional(),
                })
                .strict()
                .describe("The S3 object holding the manifest"),
            })
            .strict()
            .optional(),
        })
        .strict()
        .optional()
        .describe("Location of the manifest used to create the dataset"),
    },
    header: { "X-Amzn-Client-Token": clientToken.optional() },
  },
  CreateModel: {
    summary: "Train a new model version in a project and store evaluation output in S3.",
    body: {
      Description: z.string().min(1).max(500).optional(),
      OutputConfig: outputConfig,
      KmsKeyId: z.string().min(1).max(2048).optional(),
      Tags: z.array(tag).max(200).optional(),
    },
    header: { "X-Amzn-Client-Token": clientToken.optional() },
  },
  ListModels: { summary: "List the model versions of a project.", query: paginationShape },
  CreateProject: {
    summary: "Create an empty Lookout for Vision project; add datasets afterwards.",
    body: { ProjectName: projectName },
    header: { "X-Amzn-Client-Token": clientToken.optional() },
  },
  ListProjects: {
    summary: "List the Lookout for Vision projects in the current AWS Region.",
    query: paginationShape,
  },
  DeleteDataset: {
    summary: "Delete the training or test dataset of a project.",
    header: { "X-Amzn-Client-Token": clientToken.optional() },
    expectEmpty: true,
  },
  DescribeDataset: { summary: "Describe an existing dataset of a project." },
  DeleteModel: {
    summary: "Delete a model version that is not currently running.",
    header: { "X-Amzn-Client-Token": clientToken.optional() },
  },
  DescribeModel: { summary: "Describe one version of a model, including status and performance." },
  DeleteProject: {
    summary: "Delete a project after its models and datasets have been removed.",
    header: { "X-Amzn-Client-Token": clientToken.optional() },
  },
  DescribeProject: { summary: "Describe a project and the datasets it contains." },
  DescribeModelPackagingJob: {
    summary: "Describe a model packaging job that builds a Greengrass component.",
  },
  DetectAnomalies: {
    summary: "Detect anomalies in an image with a running model (classification and segmentation).",
    header: {
      "Content-Type": z
        .string()
        .min(1)
        .max(255)
        .regex(/^[a-z]+\/[a-z0-9.+-]+$/i, "Media types look like image/png or image/jpeg")
        .describe("Image media type: image/png or image/jpeg"),
    },
    body: {
      Body: z.string().min(1).max(5_242_880).describe("The unencrypted image bytes"),
    },
  },
  ListDatasetEntries: {
    summary: "List the JSON Lines of a dataset, optionally filtered by label or date.",
    query: {
      labeled: z.boolean().optional().describe("Include only labeled entries when set"),
      anomalyClass: z
        .string()
        .min(1)
        .max(10)
        .regex(/^(normal|anomaly)$/)
        .optional()
        .describe("Filter by 'normal' or 'anomaly'"),
      createdBefore: z.string().max(64).optional().describe("ISO-8601 upper bound on creation time"),
      createdAfter: z.string().max(64).optional().describe("ISO-8601 lower bound on creation time"),
      sourceRefContains: z
        .string()
        .min(1)
        .max(2048)
        .optional()
        .describe("Substring search on the source-ref key"),
      ...paginationShape,
    },
  },
  UpdateDatasetEntries: {
    summary: "Add or replace JSON Line entries of a dataset.",
    body: { Changes: z.string().min(1).max(10485760).describe("The JSON Lines to add or replace") },
    header: { "X-Amzn-Client-Token": clientToken.optional() },
  },
  ListModelPackagingJobs: {
    summary: "List the model packaging jobs created for a project.",
    query: paginationShape,
  },
  StartModelPackagingJob: {
    summary: "Start a model packaging job that produces an AWS IoT Greengrass component.",
    body: {
      ModelVersion: z.string().min(1).max(10),
      JobName: jobName.optional(),
      Configuration: z
        .object({
          Greengrass: z
            .object({
              CompilerOptions: z.string().min(3).max(1024).optional(),
              TargetDevice: z.enum(["jetson_xavier"]).optional(),
              TargetPlatform: z
                .object({
                  Os: z.enum(["LINUX"]),
                  Arch: z.enum(["ARM64", "X86_64"]),
                  Accelerator: z.enum(["NVIDIA"]).optional(),
                })
                .strict()
                .optional(),
              S3OutputLocation: s3Location,
              ComponentName: z.string().min(1).max(128),
              ComponentVersion: z.string().min(1).max(64).optional(),
              ComponentDescription: z.string().min(1).max(256).optional(),
              Tags: z.array(tag).max(200).optional(),
            })
            .strict()
            .describe("Greengrass component configuration"),
        })
        .strict()
        .describe("The model packaging configuration"),
      Description: z.string().min(1).max(256).optional(),
    },
    header: { "X-Amzn-Client-Token": clientToken.optional() },
  },
  ListTagsForResource: { summary: "Return the tags attached to a model." },
  TagResource: {
    summary: "Attach one or more key/value tags to a model.",
    body: { Tags: z.array(tag).max(200) },
    expectEmpty: true,
  },
  StartModel: {
    summary: "Start hosting a model so that DetectAnomalies can be called against it.",
    body: {
      MinInferenceUnits: z.number().int().min(1).describe("Minimum inference units"),
      MaxInferenceUnits: z.number().int().min(1).optional().describe("Maximum inference units"),
    },
    header: { "X-Amzn-Client-Token": clientToken.optional() },
  },
  StopModel: {
    summary: "Stop hosting a running model to stop incurring inference charges.",
    header: { "X-Amzn-Client-Token": clientToken.optional() },
  },
  UntagResource: {
    summary: "Remove one or more tags from a model by key.",
    query: {
      tagKeys: z
        .array(z.string().min(1).max(128).describe("The key of a tag attached to the model"))
        .min(0)
        .max(200)
        .describe("The tag keys to remove"),
    },
    expectEmpty: true,
  },
};

/** `CreateDataset` -> `create_dataset`. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Path placeholder names of one OpenAPI path template. */
function pathKeys(path: string): string[] {
  return [...path.split("#")[0]!.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]!);
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const redacted = redactSecrets(raw);
  const safe = redacted.length > MAX_ERROR_LENGTH ? `${redacted.slice(0, MAX_ERROR_LENGTH)}…` : redacted;
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

/**
 * Build the semantic MCP tool catalogue bound to a specific SDK client.
 *
 * Exactly one tool is produced per OpenAPI operation, so the catalogue covers
 * 100% of the endpoints declared in {@link SDK_ENDPOINTS}.
 */
export function createMcpTools(client: LookoutVisionClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const shape = SHAPES[endpoint.operationId];
    if (!shape) {
      throw new Error(`No tool shape for operation: ${endpoint.operationId}`);
    }
    const placeholders = pathKeys(endpoint.path);
    const pathShape: z.ZodRawShape = {};
    for (const key of placeholders) {
      const schema = PATH_SCHEMAS[key];
      if (!schema) {
        throw new Error(`No schema for path parameter: ${key}`);
      }
      pathShape[key] = schema;
    }
    const schema = z
      .object({ ...pathShape, ...shape.body, ...shape.query, ...shape.header })
      .strict();
    const plan: ToolPlan = {
      pathKeys: placeholders,
      queryKeys: Object.keys(shape.query ?? {}),
      bodyKeys: Object.keys(shape.body ?? {}),
      headerKeys: Object.keys(shape.header ?? {}),
      expectEmpty: shape.expectEmpty,
    };
    const operationId: OperationId = endpoint.operationId;
    return {
      name: toolName(operationId),
      description: shape.summary,
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(
            new Error(
              parsed.error.issues
                .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
                .join("; ")
            )
          );
        }
        const call = buildCall(parsed.data as Readonly<Record<string, unknown>>, plan);
        try {
          return textResult(
            await client.request(operationId, {
              pathParams: call.pathParams,
              query: call.query,
              body: call.body,
              headers: call.headers,
              expectEmpty: plan.expectEmpty,
            })
          );
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LookoutVisionClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (toolNameToCall, input) => {
      const tool = tools.find((entry) => entry.name === toolNameToCall);
      return tool ? tool.handler(input) : { content: [{ type: "text", text: "Unknown tool" }], isError: true };
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LookoutVisionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LookoutVisionClient());

/** The OpenAPI operation identifiers covered by {@link MCP_TOOLS}. */
export const MCP_OPERATION_IDS: readonly OperationId[] = OPERATION_IDS;
