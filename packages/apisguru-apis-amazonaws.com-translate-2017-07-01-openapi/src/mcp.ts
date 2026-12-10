/**
 * Semantic MCP server for Amazon Translate (2017-07-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client, so `MCP_TOOLS` covers 100% of the documented endpoint surface.
 */
import { z } from "zod";
import {
  TranslateClient,
  SDK_ENDPOINTS,
  type Document,
  type EncryptionKey,
  type InputDataConfig,
  type JsonObject,
  type OutputDataConfig,
  type ParallelDataConfig,
  type Tag,
  type TerminologyData,
  type TextTranslationJobFilter,
  type TranslationSettings,
} from "./client";

/* ------------------------------------------------------------ shared schemas */

const RESOURCE_NAME = z
  .string()
  .min(1)
  .max(256)
  .regex(/^([A-Za-z0-9-]_?)+$/)
  .describe("Custom resource name: 1-256 characters of letters, digits, hyphens and underscores.");
const RESOURCE_ARN = z
  .string()
  .min(1)
  .max(512)
  .describe("Amazon Resource Name of the Amazon Translate resource.");
const LANGUAGE_CODE = z
  .string()
  .min(2)
  .max(5)
  .describe("RFC 5646 language code such as en, en-US or zh-TW.");
const NEXT_TOKEN = z
  .string()
  .max(8192)
  .optional()
  .describe("Opaque pagination token returned by a previous truncated response.");
const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .max(500)
  .optional()
  .describe("Maximum number of results returned in one page (1-500).");
const JOB_ID = z
  .string()
  .min(1)
  .max(32)
  .describe("Identifier generated for a batch translation job.");
const CLIENT_TOKEN = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Idempotency token unique per request: 1-64 alphanumeric characters or hyphens.");
const S3_URI = z
  .string()
  .max(1024)
  .regex(/^s3:\/\/[a-z0-9][.\-a-z0-9]{1,61}[a-z0-9](\/.*)?$/)
  .describe("Amazon S3 URI of the form s3://bucket/prefix.");
const IAM_ROLE_ARN = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:aws(-[^:]+)?:iam::[0-9]{12}:role\/.+$/)
  .describe("IAM role ARN granting Amazon Translate access to the job input data.");

const PARALLEL_DATA_FORMAT = z
  .enum(["TSV", "CSV", "TMX"])
  .describe("Format of the parallel data input file.");
const TERMINOLOGY_DATA_FORMAT = z
  .enum(["CSV", "TMX", "TSV"])
  .describe("Format of the custom terminology file.");
const DIRECTIONALITY = z
  .enum(["UNI", "MULTI"])
  .describe("UNI for a single source language, MULTI when any language can be the source.");
const JOB_STATUS = z
  .enum([
    "SUBMITTED",
    "IN_PROGRESS",
    "COMPLETED",
    "COMPLETED_WITH_ERROR",
    "FAILED",
    "STOP_REQUESTED",
    "STOPPED",
  ])
  .describe("Status of a batch translation job.");
const DISPLAY_LANGUAGE_CODE = z
  .enum(["de", "en", "es", "fr", "it", "ja", "ko", "pt", "zh", "zh-TW"])
  .optional()
  .describe("Language used to localize the returned language names.");

const PARALLEL_DATA_CONFIG = z
  .object({
    s3Uri: S3_URI,
    format: PARALLEL_DATA_FORMAT,
  })
  .strict()
  .describe("Format and S3 location of the parallel data input file.");

const ENCRYPTION_KEY = z
  .object({
    type: z.literal("KMS").describe("Encryption key type, currently only KMS."),
    id: z.string().min(1).max(400).describe("ARN of the KMS key used to encrypt the object."),
  })
  .strict()
  .describe("Encryption key used for a stored resource.");

const TAG = z
  .object({
    key: z.string().min(1).max(128).describe("Tag key, unique per resource."),
    value: z.string().min(0).max(256).describe("Tag value."),
  })
  .strict();

const TAGS = z.array(TAG).max(200).describe("Tags to associate with the resource.");

const SETTINGS = z
  .object({
    formality: z.enum(["FORMAL", "INFORMAL"]).optional().describe("Desired formality level."),
    profanity: z.literal("MASK").optional().describe("Mask profane words with a grawlix string."),
  })
  .strict()
  .describe("Settings that modify the translation output.");

const DOCUMENT = z
  .object({
    content: z
      .string()
      .min(1)
      .max(102400)
      .describe("Base64-encoded document content, at most 100 KB."),
    contentType: z
      .string()
      .max(256)
      .regex(/^[-\w.]+\/[-\w.+]+$/)
      .describe("MIME type: text/html, text/plain or a Word document type."),
  })
  .strict()
  .describe("Content and content type of the document to translate.");

const INPUT_DATA_CONFIG = z
  .object({
    s3Uri: S3_URI,
    contentType: z
      .string()
      .max(256)
      .regex(/^[-\w.]+\/[-\w.+]+$/)
      .describe("MIME type of the input documents."),
  })
  .strict()
  .describe("Input documents location and format for a batch translation job.");

const OUTPUT_DATA_CONFIG = z
  .object({
    s3Uri: S3_URI,
    encryptionKey: ENCRYPTION_KEY.optional(),
  })
  .strict()
  .describe("S3 folder receiving the job output.");

const JOB_FILTER = z
  .object({
    jobName: z.string().min(1).max(256).optional().describe("Filter jobs by name."),
    jobStatus: JOB_STATUS.optional(),
    submittedBeforeTime: z.string().optional().describe("ISO-8601 upper bound on submission time."),
    submittedAfterTime: z.string().optional().describe("ISO-8601 lower bound on submission time."),
  })
  .strict()
  .describe("Filters applied when listing batch translation jobs.");

/* ------------------------------------------------------------------ tool types */

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TranslateClient) => Promise<unknown>;
}

interface ToolMeta {
  readonly operationId: string;
  readonly summary: string;
  readonly shape: z.ZodRawShape;
  readonly call: (client: TranslateClient, input: JsonObject) => Promise<unknown>;
}

function toTags(value: unknown): Tag[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value.map((entry) => {
    const tag = entry as { key: string; value: string };
    return { Key: tag.key, Value: tag.value };
  });
}

function toEncryptionKey(value: unknown): EncryptionKey | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  const key = value as { type: "KMS"; id: string };
  return { Type: key.type, Id: key.id };
}

function toSettings(value: unknown): TranslationSettings | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  const settings = value as { formality?: "FORMAL" | "INFORMAL"; profanity?: "MASK" };
  return { Formality: settings.formality, Profanity: settings.profanity };
}

function toParallelDataConfig(value: unknown): ParallelDataConfig {
  const cfg = value as { s3Uri: string; format: "TSV" | "CSV" | "TMX" };
  return { S3Uri: cfg.s3Uri, Format: cfg.format };
}

function toTerminologyData(value: unknown): TerminologyData {
  const data = value as { file: string; format: "CSV" | "TMX" | "TSV"; directionality?: "UNI" | "MULTI" };
  return { File: data.file, Format: data.format, Directionality: data.directionality };
}

function toDocument(value: unknown): Document {
  const doc = value as { content: string; contentType: string };
  return { Content: doc.content, ContentType: doc.contentType };
}

function toInputDataConfig(value: unknown): InputDataConfig {
  const cfg = value as { s3Uri: string; contentType: string };
  return { S3Uri: cfg.s3Uri, ContentType: cfg.contentType };
}

function toOutputDataConfig(value: unknown): OutputDataConfig {
  const cfg = value as { s3Uri: string; encryptionKey?: unknown };
  return { S3Uri: cfg.s3Uri, EncryptionKey: toEncryptionKey(cfg.encryptionKey) };
}

function toJobFilter(value: unknown): TextTranslationJobFilter | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  const filter = value as {
    jobName?: string;
    jobStatus?: TextTranslationJobFilter["JobStatus"];
    submittedBeforeTime?: string;
    submittedAfterTime?: string;
  };
  return {
    JobName: filter.jobName,
    JobStatus: filter.jobStatus,
    SubmittedBeforeTime: filter.submittedBeforeTime,
    SubmittedAfterTime: filter.submittedAfterTime,
  };
}

function toNames(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value.map((entry) => String(entry));
}

function toMaxResults(value: unknown): number | undefined {
  return value === undefined ? undefined : Number(value);
}

function toNextToken(value: unknown): string | undefined {
  return value === undefined ? undefined : String(value);
}

/* ----------------------------------------------------------------- tool table */

const TOOL_META: ReadonlyArray<ToolMeta> = [
  {
    operationId: "CreateParallelData",
    summary: "Creates a parallel data resource in Amazon Translate by importing an S3 file.",
    shape: {
      name: RESOURCE_NAME,
      parallelDataConfig: PARALLEL_DATA_CONFIG,
      clientToken: CLIENT_TOKEN,
      description: z.string().max(256).optional().describe("Description of the resource."),
      encryptionKey: ENCRYPTION_KEY.optional(),
      tags: TAGS.optional(),
    },
    call: (client, input) =>
      client.createParallelData({
        Name: String(input.name),
        ParallelDataConfig: toParallelDataConfig(input.parallelDataConfig),
        ClientToken: String(input.clientToken),
        Description: input.description === undefined ? undefined : String(input.description),
        EncryptionKey: toEncryptionKey(input.encryptionKey),
        Tags: toTags(input.tags),
      }),
  },
  {
    operationId: "DeleteParallelData",
    summary: "Deletes a parallel data resource in Amazon Translate.",
    shape: { name: RESOURCE_NAME },
    call: (client, input) => client.deleteParallelData({ Name: String(input.name) }),
  },
  {
    operationId: "DeleteTerminology",
    summary: "Deletes a custom terminology so it can no longer be used for translation.",
    shape: { name: RESOURCE_NAME },
    call: (client, input) => client.deleteTerminology({ Name: String(input.name) }),
  },
  {
    operationId: "DescribeTextTranslationJob",
    summary: "Gets the properties of an asynchronous batch translation job.",
    shape: { jobId: JOB_ID },
    call: (client, input) => client.describeTextTranslationJob({ JobId: String(input.jobId) }),
  },
  {
    operationId: "GetParallelData",
    summary: "Provides information about a parallel data resource, including data locations.",
    shape: { name: RESOURCE_NAME },
    call: (client, input) => client.getParallelData({ Name: String(input.name) }),
  },
  {
    operationId: "GetTerminology",
    summary: "Retrieves a custom terminology and its data location.",
    shape: {
      name: RESOURCE_NAME,
      terminologyDataFormat: TERMINOLOGY_DATA_FORMAT.optional(),
    },
    call: (client, input) =>
      client.getTerminology({
        Name: String(input.name),
        TerminologyDataFormat: input.terminologyDataFormat as
          | "CSV"
          | "TMX"
          | "TSV"
          | undefined,
      }),
  },
  {
    operationId: "ImportTerminology",
    summary: "Creates or updates a custom terminology, merging with the OVERWRITE strategy.",
    shape: {
      name: RESOURCE_NAME,
      mergeStrategy: z.literal("OVERWRITE").describe("Merge strategy, only OVERWRITE is supported."),
      terminologyData: z
        .object({
          file: z.string().min(1).describe("Terminology file content, base64-encoded."),
          format: TERMINOLOGY_DATA_FORMAT,
          directionality: DIRECTIONALITY.optional(),
        })
        .strict()
        .describe("Data associated with the custom terminology."),
      description: z.string().max(256).optional().describe("Description of the terminology."),
      encryptionKey: ENCRYPTION_KEY.optional(),
      tags: TAGS.optional(),
    },
    call: (client, input) =>
      client.importTerminology({
        Name: String(input.name),
        MergeStrategy: "OVERWRITE",
        TerminologyData: toTerminologyData(input.terminologyData),
        Description: input.description === undefined ? undefined : String(input.description),
        EncryptionKey: toEncryptionKey(input.encryptionKey),
        Tags: toTags(input.tags),
      }),
  },
  {
    operationId: "ListLanguages",
    summary: "Provides a list of languages (RFC 5646 codes and names) supported by Translate.",
    shape: {
      displayLanguageCode: DISPLAY_LANGUAGE_CODE,
      nextToken: NEXT_TOKEN,
      maxResults: MAX_RESULTS,
    },
    call: (client, input) =>
      client.listLanguages({
        DisplayLanguageCode: input.displayLanguageCode as
          | "de"
          | "en"
          | "es"
          | "fr"
          | "it"
          | "ja"
          | "ko"
          | "pt"
          | "zh"
          | "zh-TW"
          | undefined,
        NextToken: toNextToken(input.nextToken),
        MaxResults: toMaxResults(input.maxResults),
      }),
  },
  {
    operationId: "ListParallelData",
    summary: "Provides a list of your parallel data resources in Amazon Translate.",
    shape: { nextToken: NEXT_TOKEN, maxResults: MAX_RESULTS },
    call: (client, input) =>
      client.listParallelData({
        NextToken: toNextToken(input.nextToken),
        MaxResults: toMaxResults(input.maxResults),
      }),
  },
  {
    operationId: "ListTagsForResource",
    summary: "Lists all tags associated with a given Amazon Translate resource.",
    shape: { resourceArn: RESOURCE_ARN },
    call: (client, input) => client.listTagsForResource({ ResourceArn: String(input.resourceArn) }),
  },
  {
    operationId: "ListTerminologies",
    summary: "Provides a list of custom terminologies associated with your account.",
    shape: { nextToken: NEXT_TOKEN, maxResults: MAX_RESULTS },
    call: (client, input) =>
      client.listTerminologies({
        NextToken: toNextToken(input.nextToken),
        MaxResults: toMaxResults(input.maxResults),
      }),
  },
  {
    operationId: "ListTextTranslationJobs",
    summary: "Gets a list of the batch translation jobs that you have submitted.",
    shape: { filter: JOB_FILTER.optional(), nextToken: NEXT_TOKEN, maxResults: MAX_RESULTS },
    call: (client, input) =>
      client.listTextTranslationJobs({
        Filter: toJobFilter(input.filter),
        NextToken: toNextToken(input.nextToken),
        MaxResults: toMaxResults(input.maxResults),
      }),
  },
  {
    operationId: "StartTextTranslationJob",
    summary: "Starts an asynchronous batch translation job over documents in S3.",
    shape: {
      inputDataConfig: INPUT_DATA_CONFIG,
      outputDataConfig: OUTPUT_DATA_CONFIG,
      dataAccessRoleArn: IAM_ROLE_ARN,
      sourceLanguageCode: LANGUAGE_CODE,
      targetLanguageCodes: z
        .array(LANGUAGE_CODE)
        .min(1)
        .max(10)
        .describe("Target language codes, up to 10."),
      clientToken: CLIENT_TOKEN,
      jobName: z.string().min(1).max(256).optional().describe("Name of the job."),
      terminologyNames: z
        .array(RESOURCE_NAME)
        .optional()
        .describe("Custom terminology resources applied to the job."),
      parallelDataNames: z
        .array(RESOURCE_NAME)
        .optional()
        .describe("Parallel data resources applied to the job."),
      settings: SETTINGS.optional(),
    },
    call: (client, input) =>
      client.startTextTranslationJob({
        InputDataConfig: toInputDataConfig(input.inputDataConfig),
        OutputDataConfig: toOutputDataConfig(input.outputDataConfig),
        DataAccessRoleArn: String(input.dataAccessRoleArn),
        SourceLanguageCode: String(input.sourceLanguageCode),
        TargetLanguageCodes: toNames(input.targetLanguageCodes) ?? [],
        ClientToken: String(input.clientToken),
        JobName: input.jobName === undefined ? undefined : String(input.jobName),
        TerminologyNames: toNames(input.terminologyNames),
        ParallelDataNames: toNames(input.parallelDataNames),
        Settings: toSettings(input.settings),
      }),
  },
  {
    operationId: "StopTextTranslationJob",
    summary: "Stops an asynchronous batch translation job that is in progress.",
    shape: { jobId: JOB_ID },
    call: (client, input) => client.stopTextTranslationJob({ JobId: String(input.jobId) }),
  },
  {
    operationId: "TagResource",
    summary: "Associates tags with an Amazon Translate resource.",
    shape: { resourceArn: RESOURCE_ARN, tags: TAGS },
    call: (client, input) =>
      client.tagResource({
        ResourceArn: String(input.resourceArn),
        Tags: toTags(input.tags) ?? [],
      }),
  },
  {
    operationId: "TranslateDocument",
    summary: "Translates one document from the source language to the target language.",
    shape: {
      document: DOCUMENT,
      sourceLanguageCode: LANGUAGE_CODE,
      targetLanguageCode: LANGUAGE_CODE,
      terminologyNames: z.array(RESOURCE_NAME).optional(),
      settings: SETTINGS.optional(),
    },
    call: (client, input) =>
      client.translateDocument({
        Document: toDocument(input.document),
        SourceLanguageCode: String(input.sourceLanguageCode),
        TargetLanguageCode: String(input.targetLanguageCode),
        TerminologyNames: toNames(input.terminologyNames),
        Settings: toSettings(input.settings),
      }),
  },
  {
    operationId: "TranslateText",
    summary: "Translates input text from the source language to the target language.",
    shape: {
      text: z.string().min(1).max(10000).describe("Text to translate, at most 10,000 bytes."),
      sourceLanguageCode: LANGUAGE_CODE,
      targetLanguageCode: LANGUAGE_CODE,
      terminologyNames: z.array(RESOURCE_NAME).optional(),
      settings: SETTINGS.optional(),
    },
    call: (client, input) =>
      client.translateText({
        Text: String(input.text),
        SourceLanguageCode: String(input.sourceLanguageCode),
        TargetLanguageCode: String(input.targetLanguageCode),
        TerminologyNames: toNames(input.terminologyNames),
        Settings: toSettings(input.settings),
      }),
  },
  {
    operationId: "UntagResource",
    summary: "Removes specific tags associated with an Amazon Translate resource.",
    shape: {
      resourceArn: RESOURCE_ARN,
      tagKeys: z.array(z.string().min(1).max(128)).min(1).max(200).describe("Tag keys to remove."),
    },
    call: (client, input) =>
      client.untagResource({
        ResourceArn: String(input.resourceArn),
        TagKeys: toNames(input.tagKeys) ?? [],
      }),
  },
  {
    operationId: "UpdateParallelData",
    summary: "Updates a parallel data resource by importing a new input file from S3.",
    shape: {
      name: RESOURCE_NAME,
      parallelDataConfig: PARALLEL_DATA_CONFIG,
      clientToken: CLIENT_TOKEN,
      description: z.string().max(256).optional().describe("Description of the resource."),
    },
    call: (client, input) =>
      client.updateParallelData({
        Name: String(input.name),
        ParallelDataConfig: toParallelDataConfig(input.parallelDataConfig),
        ClientToken: String(input.clientToken),
        Description: input.description === undefined ? undefined : String(input.description),
      }),
  },
];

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
    handler: (input: unknown, client?: TranslateClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      return meta.call(client ?? getSharedClient(), parsed);
    },
  };
}

let sharedClient: TranslateClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TranslateClient {
  if (sharedClient === null) {
    sharedClient = new TranslateClient();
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
  client?: TranslateClient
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
