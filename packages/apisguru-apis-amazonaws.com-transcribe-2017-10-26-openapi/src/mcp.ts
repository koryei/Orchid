/**
 * Semantic MCP server for Amazon Transcribe Service (2017-10-26).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Endpoint metadata is read from `SDK_ENDPOINTS`, so the tool surface can never
 * drift from the SDK surface.
 *
 * Hostile-input handling: objects are built with {@link strictObject}, which
 * drops `__proto__`/`constructor`/`prototype` keys instead of merging them, free
 * form JSON is depth- and size-bounded before Zod walks it, and handler errors
 * carry neither the offending input nor any credential.
 */
import { z } from "zod";
import { SDK_ENDPOINTS, TranscribeClient } from "./client";
import { UNSAFE_KEYS, unsafeJsonReason } from "./guard";
import type { JsonObject } from "./transport";

const NAME = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Resource name: 1-200 letters, digits, dot, underscore or hyphen.");
const ARN = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:[^:\s]+:[^:\s]+:[^:\s]*:[^:\s]*:.+$/)
  .describe(
    "ARN of a Transcribe resource, for example arn:aws:transcribe:us-west-2:111122223333:transcription-job/job."
  );
const S3_URI = z
  .string()
  .min(1)
  .max(2000)
  .regex(/^(s3:\/\/|https?:\/\/).+$/)
  .describe("Amazon S3 URI, for example s3://DOC-EXAMPLE-BUCKET/my-file.txt.");
const BUCKET = z
  .string()
  .min(3)
  .max(64)
  .regex(/^[a-z0-9][.-a-z0-9]{1,61}[a-z0-9]$/)
  .describe("Name of the Amazon S3 bucket receiving the transcription output.");
const LANGUAGE = z
  .string()
  .min(2)
  .max(16)
  .describe("Language code such as en-US, matching the language of your data.");
const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of results returned in one page.");
const NEXT_TOKEN = z
  .string()
  .min(1)
  .max(8192)
  .optional()
  .describe("Opaque pagination token returned from a previous truncated listing.");
const NAME_CONTAINS = z
  .string()
  .min(1)
  .max(200)
  .optional()
  .describe("Only return resources whose name contains this string.");
const JOB_STATUS = z
  .enum(["QUEUED", "IN_PROGRESS", "FAILED", "COMPLETED"])
  .optional()
  .describe("Only return jobs in this processing status.");
const MODEL_STATUS = z
  .enum(["IN_PROGRESS", "FAILED", "COMPLETED"])
  .optional()
  .describe("Only return custom language models in this status.");
const STATE = z
  .enum(["PENDING", "READY", "FAILED"])
  .optional()
  .describe("Only return vocabularies in this processing state.");

/** Copies only own enumerable entries, so no key can reach a prototype. */
function copyOwn(value: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (!UNSAFE_KEYS.has(key)) {
      Object.defineProperty(clean, key, {
        value: item,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
  }
  return clean;
}

/** Builds a strict object schema that can never pollute a prototype. */
function strictObject(shape: z.ZodRawShape, description?: string): z.ZodTypeAny {
  const schema = z
    .object(shape)
    .strict()
    .transform((value: Record<string, unknown>) => copyOwn(value));
  return description === undefined ? schema : schema.describe(description);
}

/** Depth- and size-limited free-form JSON value. */
const BOUNDED_JSON: z.ZodTypeAny = z
  .unknown()
  .superRefine((value: unknown, ctx: z.RefinementCtx) => {
    if (value === undefined) {
      return;
    }
    const reason = unsafeJsonReason(value);
    if (reason !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `unsafe JSON: ${reason}` });
    }
  });

const MEDIA = strictObject(
  {
    MediaFileUri: z.string().min(1).max(2000).optional(),
    RedactedMediaFileUri: z.string().min(1).max(2000).optional(),
  },
  "Amazon S3 location of the media file to transcribe."
);
const TAG = strictObject(
  { Key: z.string().min(1).max(128), Value: z.string().max(256) },
  "A key/value tag attached to a Transcribe resource."
);
const TAGS = z.array(TAG).min(1).max(200).optional().describe("Tags attached to the resource.");
const TAG_KEYS = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Tag keys to remove from the resource.");
const JSON_PAYLOAD = BOUNDED_JSON.describe(
  "Nested JSON structure as documented by the Amazon Transcribe API reference."
);
const JSON_LIST = z
  .array(BOUNDED_JSON)
  .min(1)
  .describe("Non-empty list of nested JSON structures as documented by the API reference.");
const PHRASES = z
  .array(z.string().min(1).max(256))
  .optional()
  .describe("Inline vocabulary entries; cannot be combined with VocabularyFileUri.");
const WORDS = z
  .array(z.string().min(1).max(256))
  .optional()
  .describe("Inline filter terms; cannot be combined with VocabularyFilterFileUri.");
const OPTIONAL_S3 = S3_URI.optional();
const OPTIONAL_KMS = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("KMS key id, alias or ARN used to encrypt the output.");
const KMS_CONTEXT = z
  .record(z.string().max(2000))
  .superRefine((value: Record<string, string>, ctx: z.RefinementCtx) => {
    for (const key of Object.keys(value)) {
      if (UNSAFE_KEYS.has(key) || key.length > 200) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "unsafe encryption context key",
        });
        return;
      }
    }
  })
  .optional()
  .describe("Up to 10 plain-text encryption context key/value pairs.");
const OUTPUT_KEY = z
  .string()
  .min(1)
  .max(1024)
  .optional()
  .describe("Optional key (and sub-folder) for the transcription output object.");
const DATA_ROLE = z
  .string()
  .min(20)
  .max(2048)
  .optional()
  .describe("IAM role ARN granting read access to your Amazon S3 input files.");
const INPUT_TYPE = z
  .enum(["REAL_TIME", "POST_CALL"])
  .optional()
  .describe("Whether the category applies to streaming or batch jobs.");
const SAMPLE_RATE = z
  .number()
  .int()
  .min(8000)
  .max(48000)
  .optional()
  .describe("Audio sample rate in hertz.");
const MEDIA_FORMAT = z
  .enum(["mp3", "mp4", "wav", "flac", "ogg", "amr", "webm"])
  .optional()
  .describe("Format of the input media file.");

/** Short human summary per operation, used as the tool description prefix. */
const SUMMARIES: Readonly<Record<string, string>> = {
  CreateCallAnalyticsCategory: "Creates a Call Analytics category that flags conditions in calls.",
  CreateLanguageModel: "Creates a custom language model from training data in S3.",
  CreateMedicalVocabulary: "Creates a custom medical vocabulary from a file stored in S3.",
  CreateVocabulary: "Creates a custom vocabulary from inline phrases or a file in S3.",
  CreateVocabularyFilter: "Creates a vocabulary filter that masks, removes or flags words.",
  DeleteCallAnalyticsCategory: "Deletes a Call Analytics category by name.",
  DeleteCallAnalyticsJob: "Deletes a Call Analytics job by name.",
  DeleteLanguageModel: "Deletes a custom language model by name.",
  DeleteMedicalTranscriptionJob: "Deletes a medical transcription job by name.",
  DeleteMedicalVocabulary: "Deletes a custom medical vocabulary by name.",
  DeleteTranscriptionJob: "Deletes a transcription job by name.",
  DeleteVocabulary: "Deletes a custom vocabulary by name.",
  DeleteVocabularyFilter: "Deletes a vocabulary filter by name.",
  DescribeLanguageModel: "Returns details about a custom language model.",
  GetCallAnalyticsCategory: "Returns the rules and properties of a Call Analytics category.",
  GetCallAnalyticsJob: "Returns status and transcript URIs of a Call Analytics job.",
  GetMedicalTranscriptionJob: "Returns status and transcript URI of a medical transcription job.",
  GetMedicalVocabulary: "Returns the state and metadata of a custom medical vocabulary.",
  GetTranscriptionJob: "Returns status and transcript URIs of a transcription job.",
  GetVocabulary: "Returns the state and metadata of a custom vocabulary.",
  GetVocabularyFilter: "Returns the download URI and metadata of a vocabulary filter.",
  ListCallAnalyticsCategories: "Lists Call Analytics categories with their rules.",
  ListCallAnalyticsJobs: "Lists Call Analytics jobs, filtered by status or name.",
  ListLanguageModels: "Lists custom language models, filtered by status or name.",
  ListMedicalTranscriptionJobs: "Lists medical transcription jobs, filtered by status or name.",
  ListMedicalVocabularies: "Lists custom medical vocabularies, filtered by state or name.",
  ListTagsForResource: "Lists all tags attached to the specified Transcribe resource ARN.",
  ListTranscriptionJobs: "Lists transcription jobs, filtered by status or name.",
  ListVocabularies: "Lists custom vocabularies, filtered by state or name.",
  ListVocabularyFilters: "Lists custom vocabulary filters, filtered by name substring.",
  StartCallAnalyticsJob: "Starts a Call Analytics job for a customer service call.",
  StartMedicalTranscriptionJob: "Starts a medical transcription job.",
  StartTranscriptionJob: "Starts a transcription job for a media file stored in S3.",
  TagResource: "Adds one or more key/value tags to a Transcribe resource.",
  UntagResource: "Removes the specified tag keys from a Transcribe resource.",
  UpdateCallAnalyticsCategory: "Overwrites the rules of an existing Call Analytics category.",
  UpdateMedicalVocabulary: "Overwrites an existing custom medical vocabulary.",
  UpdateVocabulary: "Overwrites an existing custom vocabulary.",
  UpdateVocabularyFilter: "Overwrites an existing custom vocabulary filter.",
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TranscribeClient) => Promise<unknown>;
}

let sharedClient: TranscribeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TranscribeClient {
  if (sharedClient === null) {
    sharedClient = new TranscribeClient();
  }
  return sharedClient;
}

/** Request field shape per operation; required fields keep the schema strict. */
function shapeFor(operationId: string): z.ZodRawShape {
  switch (operationId) {
    case "CreateCallAnalyticsCategory":
      return { CategoryName: NAME, Rules: JSON_LIST, InputType: INPUT_TYPE };
    case "CreateLanguageModel":
      return {
        LanguageCode: LANGUAGE,
        BaseModelName: z.enum(["NarrowBand", "WideBand"]),
        ModelName: NAME,
        InputDataConfig: JSON_PAYLOAD,
        Tags: TAGS,
      };
    case "CreateMedicalVocabulary":
      return { VocabularyName: NAME, LanguageCode: LANGUAGE, VocabularyFileUri: S3_URI, Tags: TAGS };
    case "CreateVocabulary":
      return {
        VocabularyName: NAME,
        LanguageCode: LANGUAGE,
        Phrases: PHRASES,
        VocabularyFileUri: OPTIONAL_S3,
        Tags: TAGS,
        DataAccessRoleArn: DATA_ROLE,
      };
    case "CreateVocabularyFilter":
      return {
        VocabularyFilterName: NAME,
        LanguageCode: LANGUAGE,
        Words: WORDS,
        VocabularyFilterFileUri: OPTIONAL_S3,
        Tags: TAGS,
        DataAccessRoleArn: DATA_ROLE,
      };
    case "DeleteCallAnalyticsCategory":
    case "GetCallAnalyticsCategory":
      return { CategoryName: NAME };
    case "DeleteCallAnalyticsJob":
    case "GetCallAnalyticsJob":
      return { CallAnalyticsJobName: NAME };
    case "DeleteLanguageModel":
    case "DescribeLanguageModel":
      return { ModelName: NAME };
    case "DeleteMedicalTranscriptionJob":
    case "GetMedicalTranscriptionJob":
      return { MedicalTranscriptionJobName: NAME };
    case "DeleteMedicalVocabulary":
    case "GetMedicalVocabulary":
      return { VocabularyName: NAME };
    case "DeleteTranscriptionJob":
    case "GetTranscriptionJob":
      return { TranscriptionJobName: NAME };
    case "DeleteVocabulary":
    case "GetVocabulary":
      return { VocabularyName: NAME };
    case "DeleteVocabularyFilter":
    case "GetVocabularyFilter":
      return { VocabularyFilterName: NAME };
    case "ListCallAnalyticsCategories":
      return { MaxResults: MAX_RESULTS, NextToken: NEXT_TOKEN };
    case "ListCallAnalyticsJobs":
    case "ListMedicalTranscriptionJobs":
    case "ListTranscriptionJobs":
      return {
        Status: JOB_STATUS,
        JobNameContains: NAME_CONTAINS,
        MaxResults: MAX_RESULTS,
        NextToken: NEXT_TOKEN,
      };
    case "ListLanguageModels":
      return {
        StatusEquals: MODEL_STATUS,
        NameContains: NAME_CONTAINS,
        MaxResults: MAX_RESULTS,
        NextToken: NEXT_TOKEN,
      };
    case "ListMedicalVocabularies":
    case "ListVocabularies":
      return {
        MaxResults: MAX_RESULTS,
        NextToken: NEXT_TOKEN,
        StateEquals: STATE,
        NameContains: NAME_CONTAINS,
      };
    case "ListTagsForResource":
      return { ResourceArn: ARN };
    case "TagResource":
      return { ResourceArn: ARN, Tags: z.array(TAG).min(1).max(200) };
    case "UntagResource":
      return { ResourceArn: ARN, TagKeys: TAG_KEYS };
    case "ListVocabularyFilters":
      return { MaxResults: MAX_RESULTS, NextToken: NEXT_TOKEN, NameContains: NAME_CONTAINS };
    case "StartCallAnalyticsJob":
      return {
        CallAnalyticsJobName: NAME,
        Media: MEDIA,
        OutputLocation: OPTIONAL_S3,
        OutputEncryptionKMSKeyId: OPTIONAL_KMS,
        DataAccessRoleArn: DATA_ROLE,
        Settings: JSON_PAYLOAD.optional(),
        ChannelDefinitions: z.array(BOUNDED_JSON).min(2).max(2).optional(),
      };
    case "StartMedicalTranscriptionJob":
      return {
        MedicalTranscriptionJobName: NAME,
        LanguageCode: LANGUAGE,
        Media: MEDIA,
        OutputBucketName: BUCKET,
        Specialty: z.enum(["PRIMARYCARE"]),
        Type: z.enum(["CONVERSATION", "DICTATION"]),
        MediaSampleRateHertz: SAMPLE_RATE,
        MediaFormat: MEDIA_FORMAT,
        OutputKey: OUTPUT_KEY,
        OutputEncryptionKMSKeyId: OPTIONAL_KMS,
        KMSEncryptionContext: KMS_CONTEXT,
        Settings: JSON_PAYLOAD.optional(),
        ContentIdentificationType: z.enum(["PHI"]).optional(),
        Tags: TAGS,
      };
    case "StartTranscriptionJob":
      return {
        TranscriptionJobName: NAME,
        Media: MEDIA,
        LanguageCode: z.string().min(2).max(16).optional(),
        MediaSampleRateHertz: SAMPLE_RATE,
        MediaFormat: MEDIA_FORMAT,
        OutputBucketName: BUCKET.optional(),
        OutputKey: OUTPUT_KEY,
        OutputEncryptionKMSKeyId: OPTIONAL_KMS,
        KMSEncryptionContext: KMS_CONTEXT,
        Settings: JSON_PAYLOAD.optional(),
        ModelSettings: JSON_PAYLOAD.optional(),
        JobExecutionSettings: JSON_PAYLOAD.optional(),
        ContentRedaction: JSON_PAYLOAD.optional(),
        IdentifyLanguage: z.boolean().optional(),
        IdentifyMultipleLanguages: z.boolean().optional(),
        LanguageOptions: z.array(z.string().min(2).max(16)).min(1).optional(),
        Subtitles: JSON_PAYLOAD.optional(),
        Tags: TAGS,
        LanguageIdSettings: JSON_PAYLOAD.optional(),
        ToxicityDetection: z.array(BOUNDED_JSON).optional(),
      };
    case "UpdateCallAnalyticsCategory":
      return { CategoryName: NAME, Rules: JSON_LIST, InputType: INPUT_TYPE };
    case "UpdateMedicalVocabulary":
      return { VocabularyName: NAME, LanguageCode: LANGUAGE, VocabularyFileUri: S3_URI };
    case "UpdateVocabulary":
      return {
        VocabularyName: NAME,
        LanguageCode: LANGUAGE,
        Phrases: PHRASES,
        VocabularyFileUri: OPTIONAL_S3,
        DataAccessRoleArn: DATA_ROLE,
      };
    case "UpdateVocabularyFilter":
      return {
        VocabularyFilterName: NAME,
        Words: WORDS,
        VocabularyFilterFileUri: OPTIONAL_S3,
        DataAccessRoleArn: DATA_ROLE,
      };
    default:
      throw new Error(`No input schema defined for ${operationId}`);
  }
}

function buildTool(endpoint: {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}): McpTool {
  const schema = strictObject(shapeFor(endpoint.operationId));
  const summary = SUMMARIES[endpoint.operationId] ?? `Calls ${endpoint.operationId}.`;
  return {
    name: endpoint.operationId,
    description: `${summary} Calls ${endpoint.method} ${endpoint.path}.`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: TranscribeClient): Promise<unknown> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return Promise.reject(
          new Error(
            `Invalid input for ${endpoint.operationId}: ${parsed.error.issues
              .map((issue) => `${issue.path.join(".") || "input"} ${issue.message}`)
              .join("; ")}`
          )
        );
      }
      return (client ?? getSharedClient()).invoke(endpoint.operationId, parsed.data as JsonObject);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = SDK_ENDPOINTS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: TranscribeClient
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
