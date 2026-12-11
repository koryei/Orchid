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

const clientToken = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-]+$/, "Idempotency tokens may only contain letters, digits and hyphen")
  .describe("Idempotency token for the call (active for 8 hours)");

const nextToken = z.string().max(2048).describe("Pagination token from a previous call");
const maxResults = z.number().int().min(1).max(100).describe("Maximum results per page (1-100)");
const maxResultsAlias = z.string().max(16).describe("Pagination limit");
const nextTokenAlias = z.string().max(2048).describe("Pagination token");

const tagKey = z
  .string()
  .min(1)
  .max(128)
  .describe("The key of a tag attached to the model");

const tag = z
  .object({ Key: tagKey, Value: z.string().min(0).max(256).describe("The tag value") })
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

const paginationShape = {
  nextToken: nextToken.optional(),
  maxResults: maxResults.optional(),
  MaxResults: maxResultsAlias.optional(),
  NextToken: nextTokenAlias.optional(),
};

const paginationKeys = ["nextToken", "maxResults", "MaxResults", "NextToken"] as const;

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function safeMessage(message: string): string {
  const redacted = redactSecrets(message);
  return redacted.length > MAX_ERROR_LENGTH ? `${redacted.slice(0, MAX_ERROR_LENGTH)}…` : redacted;
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = safeMessage(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

/**
 * Build the semantic MCP tool catalogue bound to a specific SDK client.
 *
 * Exactly one tool is produced per OpenAPI operation, so the catalogue covers
 * 100% of the endpoints declared in {@link OPERATION_IDS}.
 */
export function createMcpTools(client: LookoutVisionClient): readonly McpTool[] {
  function define<Schema extends z.ZodTypeAny>(
    operationId: OperationId,
    toolName: string,
    toolDescription: string,
    schema: Schema,
    plan: ToolPlan
  ): McpTool<Schema> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return {
      name: toolName,
      description: toolDescription,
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
        const data = parsed.data as Readonly<Record<string, unknown>>;
        const call = buildCall(data, plan);
        try {
          const result = await client.request(operationId, {
            pathParams: call.pathParams,
            query: call.query,
            body: call.body,
            headers: call.headers,
            expectEmpty: plan.expectEmpty,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  }

  return [
    define(
      "CreateDataset",
      "create_dataset",
      "Create a training or test dataset in a project, optionally from an S3 manifest.",
      z
        .object({
          projectName,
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
          "X-Amzn-Client-Token": clientToken.optional(),
        })
        .strict(),
      {
        pathKeys: ["projectName"],
        queryKeys: [],
        bodyKeys: ["DatasetType", "DatasetSource"],
        headerKeys: ["X-Amzn-Client-Token"],
      }
    ),
    define(
      "CreateModel",
      "create_model",
      "Train a new model version in a project and store evaluation output in S3.",
      z
        .object({
          projectName,
          Description: z.string().min(1).max(500).optional(),
          OutputConfig: outputConfig,
          KmsKeyId: z.string().min(1).max(2048).optional(),
          Tags: z.array(tag).max(200).optional(),
          "X-Amzn-Client-Token": clientToken.optional(),
        })
        .strict(),
      {
        pathKeys: ["projectName"],
        queryKeys: [],
        bodyKeys: ["Description", "OutputConfig", "KmsKeyId", "Tags"],
        headerKeys: ["X-Amzn-Client-Token"],
      }
    ),
    define(
      "ListModels",
      "list_models",
      "List the model versions of a project.",
      z.object({ projectName, ...paginationShape }).strict(),
      { pathKeys: ["projectName"], queryKeys: paginationKeys }
    ),
    define(
      "CreateProject",
      "create_project",
      "Create an empty Lookout for Vision project; add datasets afterwards.",
      z
        .object({
          ProjectName: projectName,
          "X-Amzn-Client-Token": clientToken.optional(),
        })
        .strict(),
      {
        pathKeys: [],
        queryKeys: [],
        bodyKeys: ["ProjectName"],
        headerKeys: ["X-Amzn-Client-Token"],
      }
    ),
    define(
      "ListProjects",
      "list_projects",
      "List the Lookout for Vision projects in the current AWS Region.",
      z.object({ ...paginationShape }).strict(),
      { pathKeys: [], queryKeys: paginationKeys }
    ),
    define(
      "DeleteDataset",
      "delete_dataset",
      "Delete the training or test dataset of a project.",
      z
        .object({
          projectName,
          datasetType,
          "X-Amzn-Client-Token": clientToken.optional(),
        })
        .strict(),
      {
        pathKeys: ["projectName", "datasetType"],
        queryKeys: [],
        headerKeys: ["X-Amzn-Client-Token"],
        expectEmpty: true,
      }
    ),
    define(
      "DescribeDataset",
      "describe_dataset",
      "Describe an existing dataset of a project.",
      z.object({ projectName, datasetType }).strict(),
      { pathKeys: ["projectName", "datasetType"], queryKeys: [] }
    ),
    define(
      "DeleteModel",
      "delete_model",
      "Delete a model version that is not currently running.",
      z
        .object({
          projectName,
          modelVersion: z
            .string()
            .min(1)
            .max(10)
            .regex(/^[1-9][0-9]*$/, "Model version is a positive integer")
            .describe("The version of the model to delete"),
          "X-Amzn-Client-Token": clientToken.optional(),
        })
        .strict(),
      {
        pathKeys: ["projectName", "modelVersion"],
        queryKeys: [],
        headerKeys: ["X-Amzn-Client-Token"],
      }
    ),
    define(
      "DescribeModel",
      "describe_model",
      "Describe one version of a model, including status and performance.",
      z.object({ projectName, modelVersion }).strict(),
      { pathKeys: ["projectName", "modelVersion"], queryKeys: [] }
    ),
    define(
      "DeleteProject",
      "delete_project",
      "Delete a project after its models and datasets have been removed.",
      z
        .object({
          projectName,
          "X-Amzn-Client-Token": clientToken.optional(),
        })
        .strict(),
      {
        pathKeys: ["projectName"],
        queryKeys: [],
        headerKeys: ["X-Amzn-Client-Token"],
      }
    ),
    define(
      "DescribeProject",
      "describe_project",
      "Describe a project and the datasets it contains.",
      z.object({ projectName }).strict(),
      { pathKeys: ["projectName"], queryKeys: [] }
    ),
    define(
      "DescribeModelPackagingJob",
      "describe_model_packaging_job",
      "Describe a model packaging job that builds a Greengrass component.",
      z.object({ projectName, jobName }).strict(),
      { pathKeys: ["projectName", "jobName"], queryKeys: [] }
    ),
    define(
      "DetectAnomalies",
      "detect_anomalies",
      "Detect anomalies in an image with a running model (classification and segmentation).",
      z
        .object({
          projectName,
          modelVersion,
          "Content-Type": z
            .string()
            .min(1)
            .max(255)
            .regex(/^[a-z]+\/[a-z0-9.+-]+$/i, "Media types look like image/png or image/jpeg")
            .describe("Image media type: image/png or image/jpeg"),
          Body: z
            .string()
            .min(1)
            .max(5_242_880)
            .describe("The unencrypted image bytes"),
        })
        .strict(),
      {
        pathKeys: ["projectName", "modelVersion"],
        queryKeys: [],
        bodyKeys: ["Body"],
        headerKeys: ["Content-Type"],
      }
    ),
    define(
      "ListDatasetEntries",
      "list_dataset_entries",
      "List the JSON Lines of a dataset, optionally filtered by label or date.",
      z
        .object({
          projectName,
          datasetType,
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
        })
        .strict(),
      {
        pathKeys: ["projectName", "datasetType"],
        queryKeys: [
          "labeled",
          "anomalyClass",
          "createdBefore",
          "createdAfter",
          "sourceRefContains",
          ...paginationKeys,
        ],
      }
    ),
    define(
      "UpdateDatasetEntries",
      "update_dataset_entries",
      "Add or replace JSON Line entries of a dataset.",
      z
        .object({
          projectName,
          datasetType,
          Changes: z.string().min(1).max(10485760).describe("The JSON Lines to add or replace"),
          "X-Amzn-Client-Token": clientToken.optional(),
        })
        .strict(),
      {
        pathKeys: ["projectName", "datasetType"],
        queryKeys: [],
        bodyKeys: ["Changes"],
        headerKeys: ["X-Amzn-Client-Token"],
      }
    ),
    define(
      "ListModelPackagingJobs",
      "list_model_packaging_jobs",
      "List the model packaging jobs created for a project.",
      z.object({ projectName, ...paginationShape }).strict(),
      { pathKeys: ["projectName"], queryKeys: paginationKeys }
    ),
    define(
      "StartModelPackagingJob",
      "start_model_packaging_job",
      "Start a model packaging job that produces an AWS IoT Greengrass component.",
      z
        .object({
          projectName,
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
          "X-Amzn-Client-Token": clientToken.optional(),
        })
        .strict(),
      {
        pathKeys: ["projectName"],
        queryKeys: [],
        bodyKeys: ["ModelVersion", "JobName", "Configuration", "Description"],
        headerKeys: ["X-Amzn-Client-Token"],
      }
    ),
    define(
      "ListTagsForResource",
      "list_tags_for_resource",
      "Return the tags attached to a model.",
      z.object({ resourceArn }).strict(),
      { pathKeys: ["resourceArn"], queryKeys: [] }
    ),
    define(
      "TagResource",
      "tag_resource",
      "Attach one or more key/value tags to a model.",
      z.object({ resourceArn, Tags: z.array(tag).max(200) }).strict(),
      {
        pathKeys: ["resourceArn"],
        queryKeys: [],
        bodyKeys: ["Tags"],
        expectEmpty: true,
      }
    ),
    define(
      "StartModel",
      "start_model",
      "Start hosting a model so that DetectAnomalies can be called against it.",
      z
        .object({
          projectName,
          modelVersion,
          MinInferenceUnits: z.number().int().min(1).describe("Minimum inference units"),
          MaxInferenceUnits: z.number().int().min(1).optional().describe("Maximum inference units"),
          "X-Amzn-Client-Token": clientToken.optional(),
        })
        .strict(),
      {
        pathKeys: ["projectName", "modelVersion"],
        queryKeys: [],
        bodyKeys: ["MinInferenceUnits", "MaxInferenceUnits"],
        headerKeys: ["X-Amzn-Client-Token"],
      }
    ),
    define(
      "StopModel",
      "stop_model",
      "Stop hosting a running model to stop incurring inference charges.",
      z
        .object({
          projectName,
          modelVersion,
          "X-Amzn-Client-Token": clientToken.optional(),
        })
        .strict(),
      {
        pathKeys: ["projectName", "modelVersion"],
        queryKeys: [],
        headerKeys: ["X-Amzn-Client-Token"],
      }
    ),
    define(
      "UntagResource",
      "untag_resource",
      "Remove one or more tags from a model by key.",
      z
        .object({
          resourceArn,
          tagKeys: z.array(tagKey).min(0).max(200).describe("The tag keys to remove"),
        })
        .strict(),
      { pathKeys: ["resourceArn"], queryKeys: ["tagKeys"], expectEmpty: true }
    ),
  ];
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
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LookoutVisionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LookoutVisionClient());

/** The OpenAPI operation identifiers covered by {@link MCP_TOOLS}. */
export const MCP_OPERATION_IDS: readonly OperationId[] = OPERATION_IDS;
