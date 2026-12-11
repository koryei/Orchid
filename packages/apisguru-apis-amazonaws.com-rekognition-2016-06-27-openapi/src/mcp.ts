/**
 * Semantic MCP server for the Amazon Rekognition API (2016-06-27).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Handlers reject oversized or deeply nested payloads before the schema walks
 * them, so hostile input can never turn into a denial of service.
 */
import { z } from "zod";
import { OPERATIONS, RekognitionClient, TARGET_PATH_PREFIX, type JsonObject } from "./client";
import { checkJsonBudget, sanitizeJson } from "./http";

/** Maximum number of JSON nodes accepted by one MCP tool call. */
export const MAX_TOOL_INPUT_NODES = 20_000;

/** Maximum nesting depth accepted by one MCP tool call. */
export const MAX_TOOL_INPUT_DEPTH = 16;

const s3ObjectSchema = z
  .object({
    Bucket: z.string().min(3).max(255).describe("Name of the Amazon S3 bucket."),
    Name: z.string().min(1).max(1024).describe("Key of the object in the bucket."),
    Version: z.string().min(1).max(1024).describe("Version of the S3 object.").optional(),
  })
  .describe("Reference to an object stored in Amazon S3.");

const imageSchema = z
  .object({
    S3Object: s3ObjectSchema.optional(),
    Bytes: z.string().describe("Base64-encoded image bytes (PNG or JPEG).").optional(),
  })
  .describe("Image supplied either as an S3 reference or as raw base64 bytes.");

const videoSchema = z
  .object({ S3Object: s3ObjectSchema.optional() })
  .describe("Video stored in an Amazon S3 bucket.");

const notificationChannelSchema = z
  .object({
    SNSTopicArn: z.string().min(1).describe("ARN of the Amazon SNS topic to notify."),
    RoleArn: z.string().min(1).describe("ARN of the role Rekognition assumes to publish."),
  })
  .describe("Amazon SNS topic notified when an asynchronous job finishes.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("One key/value tag pair.");

const tagsSchema = z.array(tagSchema).max(200).describe("Tags to attach to the resource.");

const jsonObjectSchema = z.record(z.string(), z.unknown()).describe("Free-form JSON object.");

const qualityFilterSchema = z
  .enum(["NONE", "AUTO", "LOW", "MEDIUM", "HIGH"])
  .describe("Quality bar used to filter detected faces.");

const faceAttributesSchema = z
  .array(
    z.enum([
      "DEFAULT",
      "ALL",
      "AGE_RANGE",
      "SMILE",
      "EYEGLASSES",
      "SUNGLASSES",
      "GENDER",
      "BEARD",
      "MUSTACHE",
      "EYES_OPEN",
      "MOUTH_OPEN",
      "EMOTIONS",
      "FACE_OCCLUDED",
      "EYE_DIRECTION",
    ])
  )
  .describe("Facial attributes to return for each detected face.");

const faceIdListSchema = z
  .array(z.string().min(1).max(255).describe("A face identifier."))
  .min(1)
  .max(100)
  .describe("Identifiers of the faces to process (1-100).");

const idempotencyTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Idempotency token so retries never duplicate the operation.");

const optionalTokenSchema = idempotencyTokenSchema.optional();

/** Strict Zod schema for every request field of the Rekognition API. */
const FIELD_SCHEMAS: Record<string, z.ZodTypeAny> = {
  CollectionId: z.string().min(1).max(255).describe("Identifier of the face collection."),
  Image: imageSchema,
  SourceImage: imageSchema.describe("Image containing the face to compare from."),
  TargetImage: imageSchema.describe("Image containing the faces to compare against."),
  SimilarityThreshold: z
    .number()
    .min(0)
    .max(100)
    .describe("Minimum similarity score (0-100) for a face match.")
    .optional(),
  QualityFilter: qualityFilterSchema.optional(),
  FaceIds: faceIdListSchema,
  FaceId: z.string().min(1).max(255).describe("Identifier of a face in a collection."),
  UserId: z.string().min(1).max(128).describe("User-provided identifier of a user."),
  UserMatchThreshold: z
    .number()
    .min(0)
    .max(100)
    .describe("Minimum user match confidence (0-100).")
    .optional(),
  MaxUsers: z
    .number()
    .int()
    .min(1)
    .max(500)
    .describe("Maximum number of users to return.")
    .optional(),
  FaceMatchThreshold: z
    .number()
    .min(0)
    .max(100)
    .describe("Minimum face match confidence (0-100).")
    .optional(),
  MaxFaces: z
    .number()
    .int()
    .min(1)
    .max(4096)
    .describe("Maximum number of faces to return or index.")
    .optional(),
  ExternalImageId: z
    .string()
    .min(1)
    .max(255)
    .describe("Client-side image identifier associated with indexed faces.")
    .optional(),
  DetectionAttributes: faceAttributesSchema.optional(),
  Attributes: faceAttributesSchema.optional(),
  MaxLabels: z
    .number()
    .int()
    .min(0)
    .max(1000)
    .describe("Maximum number of labels to return.")
    .optional(),
  MinConfidence: z
    .number()
    .min(0)
    .max(100)
    .describe("Minimum confidence (0-100) for a returned item.")
    .optional(),
  Features: z
    .array(z.enum(["GENERAL_LABELS", "IMAGE_PROPERTIES"]))
    .describe("Feature types requested from label detection.")
    .optional(),
  Settings: jsonObjectSchema.describe("Feature specific settings for the operation.").optional(),
  HumanLoopConfig: jsonObjectSchema
    .describe("Human review workflow configuration for moderation.")
    .optional(),
  SummarizationAttributes: jsonObjectSchema
    .describe("Summary requested for detected protective equipment.")
    .optional(),
  Filters: jsonObjectSchema.describe("Filters applied to detected text or segments.").optional(),
  Video: videoSchema,
  NotificationChannel: notificationChannelSchema.optional(),
  JobTag: z
    .string()
    .min(1)
    .max(256)
    .describe("Identifier returned with the asynchronous job.")
    .optional(),
  JobId: z.string().min(1).max(64).describe("Identifier of an asynchronous job."),
  MaxResults: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .describe("Maximum number of results to return per page.")
    .optional(),
  NextToken: z
    .string()
    .max(255)
    .describe("Pagination token from a previous truncated response.")
    .optional(),
  SessionId: z.string().min(1).max(36).describe("Identifier of a Face Liveness session."),
  KmsKeyId: z
    .string()
    .min(1)
    .max(2048)
    .describe("Identifier of the KMS key used to encrypt stored data.")
    .optional(),
  ClientRequestToken: optionalTokenSchema,
  ProjectArn: z.string().min(1).max(2048).describe("ARN of the Custom Labels project."),
  ProjectName: z.string().min(1).max(255).describe("Name of the Custom Labels project."),
  ProjectVersionArn: z
    .string()
    .min(1)
    .max(2048)
    .describe("ARN of the Custom Labels model version."),
  VersionName: z.string().min(1).max(255).describe("Name of the model version."),
  VersionNames: z
    .array(z.string().min(1).max(255))
    .describe("Model version names to describe.")
    .optional(),
  ProjectNames: z.array(z.string().min(1).max(255)).describe("Project names to describe.").optional(),
  OutputConfig: z
    .object({
      S3Bucket: z.string().min(3).max(255).describe("Bucket receiving the training output."),
      S3KeyPrefix: z.string().max(1024).describe("Key prefix for the training output.").optional(),
    })
    .describe("Amazon S3 location where training output is written."),
  TrainingData: jsonObjectSchema.describe("Training data manifest location.").optional(),
  TestingData: jsonObjectSchema.describe("Testing data manifest location.").optional(),
  Tags: tagsSchema,
  DatasetArn: z.string().min(1).max(2048).describe("ARN of the dataset."),
  DatasetType: z.enum(["TRAIN", "TEST"]).describe("Type of dataset: training or test."),
  DatasetSource: jsonObjectSchema.describe("Source manifest or dataset to copy.").optional(),
  Datasets: z
    .array(
      z
        .object({
          Arn: z.string().min(1).max(2048).describe("ARN of the dataset."),
          DatasetType: z.enum(["TRAIN", "TEST"]).describe("Type of the dataset."),
        })
        .describe("One dataset participating in the distribution.")
    )
    .min(1)
    .max(2)
    .describe("Training and test datasets to redistribute."),
  Changes: z
    .union([z.string(), z.record(z.string(), z.unknown())])
    .describe("JSON Lines entries to add or update in the dataset."),
  ContainsLabels: z.array(z.string()).describe("Only return entries containing these labels.").optional(),
  Labeled: z.boolean().describe("Only return entries that are labelled.").optional(),
  SourceRefContains: z
    .string()
    .describe("Only return entries whose source reference contains this value.")
    .optional(),
  HasErrors: z.boolean().describe("Only return entries with non-terminal errors.").optional(),
  PolicyName: z.string().min(1).max(128).describe("Name of the project policy."),
  PolicyDocument: z.string().min(1).describe("JSON document of the project policy."),
  PolicyRevisionId: z
    .string()
    .min(1)
    .max(64)
    .describe("Revision of the policy being replaced.")
    .optional(),
  ResourceArn: z.string().min(1).max(2048).describe("ARN of the Rekognition resource."),
  TagKeys: z
    .array(z.string().min(1).max(128))
    .min(1)
    .max(200)
    .describe("Tag keys to remove from the resource."),
  Name: z.string().min(1).max(128).describe("Name of the stream processor."),
  Input: jsonObjectSchema.describe("Input stream configuration of the processor."),
  Output: jsonObjectSchema.describe("Output stream configuration of the processor."),
  RoleArn: z.string().min(1).max(2048).describe("ARN of the role assumed by the processor."),
  StartSelector: jsonObjectSchema.describe("Where to start processing the stream.").optional(),
  StopSelector: jsonObjectSchema.describe("Where to stop processing the stream.").optional(),
  DatasetsToUpdate: jsonObjectSchema.describe("Datasets updated on the stream processor.").optional(),
  SettingsForUpdate: jsonObjectSchema
    .describe("Settings replaced on the stream processor.")
    .optional(),
  RegionsOfInterestForUpdate: jsonObjectSchema
    .describe("Regions of interest replaced on the stream processor.")
    .optional(),
  DataSharingPreferenceForUpdate: jsonObjectSchema
    .describe("Data sharing preference replaced on the stream processor.")
    .optional(),
  ParametersToDelete: z
    .array(z.string())
    .describe("Names of stream processor parameters to delete.")
    .optional(),
  MinInferenceUnits: z
    .number()
    .int()
    .describe("Minimum number of inference units for the model.")
    .optional(),
  MaxInferenceUnits: z
    .number()
    .int()
    .describe("Maximum number of inference units for the model.")
    .optional(),
  SegmentTypes: z
    .array(z.enum(["TECHNICAL_CUE", "SHOT"]))
    .min(1)
    .describe("Types of segments to detect."),
  Id: z.string().min(1).max(1024).describe("Identifier of the celebrity."),
  SourceProjectArn: z.string().min(1).max(2048).describe("ARN of the project to copy from."),
  SourceProjectVersionArn: z
    .string()
    .min(1)
    .max(2048)
    .describe("ARN of the model version to copy."),
  DestinationProjectArn: z
    .string()
    .min(1)
    .max(2048)
    .describe("ARN of the project receiving the copy."),
  SortBy: z.string().describe("Sort order of the returned results.").optional(),
  AggregateBy: z.string().describe("Aggregation method of the returned results.").optional(),
  FaceAttributes: z
    .enum(["DEFAULT", "ALL"])
    .describe("Face attributes to return for detected faces.")
    .optional(),
};

/**
 * Request fields of every operation: space-separated names where a trailing
 * `?` marks an optional field, mirroring the OpenAPI request schema.
 */
const OPERATION_FIELDS: Record<string, string> = {
  AssociateFaces: "CollectionId UserId FaceIds UserMatchThreshold? ClientRequestToken?",
  CompareFaces: "SourceImage TargetImage SimilarityThreshold? QualityFilter?",
  CopyProjectVersion:
    "SourceProjectArn SourceProjectVersionArn DestinationProjectArn VersionName OutputConfig Tags? KmsKeyId?",
  CreateCollection: "CollectionId Tags?",
  CreateDataset: "DatasetType ProjectArn DatasetSource? Tags?",
  CreateFaceLivenessSession: "KmsKeyId? Settings? ClientRequestToken?",
  CreateProject: "ProjectName Tags?",
  CreateProjectVersion:
    "ProjectArn VersionName OutputConfig TrainingData? TestingData? Tags? KmsKeyId?",
  CreateStreamProcessor: "Input Name Settings Output RoleArn Tags?",
  CreateUser: "CollectionId UserId ClientRequestToken?",
  DeleteCollection: "CollectionId",
  DeleteDataset: "DatasetArn",
  DeleteFaces: "CollectionId FaceIds",
  DeleteProject: "ProjectArn",
  DeleteProjectPolicy: "ProjectArn PolicyName PolicyRevisionId?",
  DeleteProjectVersion: "ProjectVersionArn",
  DeleteStreamProcessor: "Name",
  DeleteUser: "CollectionId UserId ClientRequestToken?",
  DescribeCollection: "CollectionId",
  DescribeDataset: "DatasetArn",
  DescribeProjectVersions: "ProjectArn VersionNames? NextToken? MaxResults?",
  DescribeProjects: "ProjectNames? NextToken? MaxResults?",
  DescribeStreamProcessor: "Name",
  DetectCustomLabels: "ProjectVersionArn Image MaxResults? MinConfidence?",
  DetectFaces: "Image Attributes?",
  DetectLabels: "Image MaxLabels? MinConfidence? Features? Settings?",
  DetectModerationLabels: "Image MinConfidence? HumanLoopConfig?",
  DetectProtectiveEquipment: "Image SummarizationAttributes?",
  DetectText: "Image Filters?",
  DisassociateFaces: "CollectionId UserId FaceIds ClientRequestToken?",
  DistributeDatasetEntries: "Datasets",
  GetCelebrityInfo: "Id",
  GetCelebrityRecognition: "JobId MaxResults? NextToken? SortBy?",
  GetContentModeration: "JobId MaxResults? NextToken? SortBy? AggregateBy?",
  GetFaceDetection: "JobId MaxResults? NextToken?",
  GetFaceLivenessSessionResults: "SessionId",
  GetFaceSearch: "JobId MaxResults? NextToken? SortBy?",
  GetLabelDetection: "JobId MaxResults? NextToken? SortBy? AggregateBy?",
  GetPersonTracking: "JobId MaxResults? NextToken? SortBy?",
  GetSegmentDetection: "JobId MaxResults? NextToken?",
  GetTextDetection: "JobId MaxResults? NextToken?",
  IndexFaces: "CollectionId Image ExternalImageId? DetectionAttributes? MaxFaces? QualityFilter?",
  ListCollections: "NextToken? MaxResults?",
  ListDatasetEntries:
    "DatasetArn ContainsLabels? Labeled? SourceRefContains? HasErrors? NextToken? MaxResults?",
  ListDatasetLabels: "DatasetArn NextToken? MaxResults?",
  ListFaces: "CollectionId NextToken? MaxResults? UserId?",
  ListProjectPolicies: "ProjectArn NextToken? MaxResults?",
  ListStreamProcessors: "NextToken? MaxResults?",
  ListTagsForResource: "ResourceArn",
  ListUsers: "CollectionId NextToken? MaxResults?",
  PutProjectPolicy: "ProjectArn PolicyName PolicyDocument PolicyRevisionId?",
  RecognizeCelebrities: "Image",
  SearchFaces: "CollectionId FaceId MaxFaces? FaceMatchThreshold?",
  SearchFacesByImage: "CollectionId Image MaxFaces? FaceMatchThreshold? QualityFilter?",
  SearchUsers: "CollectionId FaceId? UserId? UserMatchThreshold? MaxUsers?",
  SearchUsersByImage: "CollectionId Image UserMatchThreshold? MaxUsers? QualityFilter?",
  StartCelebrityRecognition: "Video ClientRequestToken? NotificationChannel? JobTag?",
  StartContentModeration: "Video MinConfidence? ClientRequestToken? NotificationChannel? JobTag?",
  StartFaceDetection: "Video ClientRequestToken? NotificationChannel? FaceAttributes? JobTag?",
  StartFaceSearch:
    "Video CollectionId ClientRequestToken? FaceMatchThreshold? NotificationChannel? JobTag?",
  StartLabelDetection:
    "Video ClientRequestToken? MinConfidence? NotificationChannel? JobTag? Features? Settings?",
  StartPersonTracking: "Video ClientRequestToken? NotificationChannel? JobTag?",
  StartProjectVersion: "ProjectVersionArn MinInferenceUnits MaxInferenceUnits? Tags?",
  StartSegmentDetection:
    "Video SegmentTypes ClientRequestToken? NotificationChannel? JobTag? Filters?",
  StartStreamProcessor: "Name StartSelector? StopSelector?",
  StartTextDetection: "Video ClientRequestToken? NotificationChannel? JobTag? Filters?",
  StopProjectVersion: "ProjectVersionArn",
  StopStreamProcessor: "Name",
  TagResource: "ResourceArn Tags",
  UntagResource: "ResourceArn TagKeys",
  UpdateDatasetEntries: "DatasetArn Changes",
  UpdateStreamProcessor:
    "Name DatasetsToUpdate? SettingsForUpdate? RegionsOfInterestForUpdate? DataSharingPreferenceForUpdate? ParametersToDelete?",
};

/** Builds the strict Zod object schema for one operation. */
export function buildSchema(operation: string): z.ZodTypeAny {
  const spec = OPERATION_FIELDS[operation] ?? "";
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const token of spec.split(/\s+/).filter(Boolean)) {
    const optional = token.endsWith("?");
    const name = optional ? token.slice(0, -1) : token;
    const base = FIELD_SCHEMAS[name];
    if (base === undefined) {
      throw new Error(`No Zod schema registered for field ${name} of ${operation}`);
    }
    shape[name] = optional ? base.optional() : base;
  }
  return z.object(shape).strict().describe(`Request payload of the ${operation} operation.`);
}

/**
 * Rejects hostile payloads before a schema walks them.
 *
 * @throws Error when the payload exceeds the depth or node budget.
 */
export function assertWithinToolBudget(input: unknown): void {
  const problem = checkJsonBudget(input, MAX_TOOL_INPUT_DEPTH, MAX_TOOL_INPUT_NODES);
  if (problem !== null) {
    throw new Error(problem);
  }
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RekognitionClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RekognitionClient) => Promise<unknown>;
}

let sharedClient: RekognitionClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RekognitionClient {
  if (sharedClient === null) {
    sharedClient = new RekognitionClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map((op) => {
  const inputSchema = buildSchema(op.operation);
  return {
    name: op.operation,
    description: op.summary,
    method: op.method,
    path: `${TARGET_PATH_PREFIX}${op.operation}`,
    inputSchema,
    handler: async (input: unknown, client?: RekognitionClient): Promise<unknown> => {
      assertWithinToolBudget(input);
      const parsed = inputSchema.parse(sanitizeJson(input)) as JsonObject;
      const active = client ?? getSharedClient();
      return active.invoke(op.operation, parsed);
    },
  };
});

const TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return TOOLS_BY_NAME.get(name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: RekognitionClient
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
