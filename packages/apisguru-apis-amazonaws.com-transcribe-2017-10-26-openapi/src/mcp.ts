/**
 * Semantic MCP server for Amazon Transcribe Service (2017-10-26).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { SDK_ENDPOINTS, TranscribeClient, type JsonObject, type Media, type Tag } from "./client";

const NAME = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe(
    "Resource name: 1-200 characters of letters, digits, dot, underscore or hyphen (case sensitive)."
  );
const NEXT_TOKEN = z
  .string()
  .min(1)
  .max(8192)
  .optional()
  .describe("Opaque pagination token returned from a previous truncated listing.");
const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of results returned in one page.");
const JOB_STATUS = z
  .enum(["QUEUED", "IN_PROGRESS", "FAILED", "COMPLETED"])
  .optional()
  .describe("Only return jobs in this processing status.");
const MODEL_STATUS = z
  .enum(["IN_PROGRESS", "FAILED", "COMPLETED"])
  .optional()
  .describe("Only return custom language models in this status.");
const VOCABULARY_STATE = z
  .enum(["PENDING", "READY", "FAILED"])
  .optional()
  .describe("Only return vocabularies in this processing state.");
const NAME_CONTAINS = z
  .string()
  .min(1)
  .max(200)
  .optional()
  .describe("Only return resources whose name contains this string (case insensitive).");
const LANGUAGE_CODE = z
  .string()
  .min(2)
  .max(16)
  .describe("Language code such as en-US, matching the language of your data.");
const DATA_ACCESS_ROLE_ARN = z
  .string()
  .min(20)
  .max(2048)
  .regex(
    /^arn:(aws|aws-cn|aws-us-gov|aws-iso-{0,1}[a-z]{0,1}):iam::[0-9]{0,63}:role\/[A-Za-z0-9:_/+=,@.-]{0,1024}$/
  )
  .optional()
  .describe("IAM role ARN granting read access to your Amazon S3 input files.");
const RESOURCE_ARN = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:aws(-[^:]+)?:transcribe:[a-zA-Z0-9-]*:[0-9]{12}:[a-zA-Z-]*\/[0-9a-zA-Z._-]+$/)
  .describe(
    "ARN of a Transcribe resource, for example arn:aws:transcribe:us-west-2:111122223333:transcription-job/job-name."
  );
const TAG = z
  .object({ Key: z.string().min(1).max(128), Value: z.string().max(256) })
  .strict()
  .describe("A key/value tag attached to a Transcribe resource.");
const TAG_ARRAY = z
  .array(TAG)
  .min(1)
  .max(200)
  .describe("Tags to attach to the new resource.");
const TAG_LIST = TAG_ARRAY.optional();
const TAG_KEYS = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Tag keys to remove from the resource.");
const MEDIA = z
  .object({
    MediaFileUri: z.string().min(1).max(2000).optional(),
    RedactedMediaFileUri: z.string().min(1).max(2000).optional(),
  })
  .strict()
  .describe("Amazon S3 location of the media file: MediaFileUri or RedactedMediaFileUri.");
const PHRASES = z
  .array(z.string().min(1).max(256))
  .optional()
  .describe("Inline vocabulary entries; cannot be combined with VocabularyFileUri.");
const WORDS = z
  .array(z.string().min(1).max(256))
  .optional()
  .describe("Inline vocabulary filter terms; cannot be combined with VocabularyFilterFileUri.");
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
const OUTPUT_KEY = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[a-zA-Z0-9-_.!*'()/]{1,1024}$/)
  .optional()
  .describe("Optional key (and sub-folder) for the transcription output object.");
const KMS_KEY_ID = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("KMS key id, alias or ARN used to encrypt the output.");
const KMS_CONTEXT = z
  .record(z.string().min(1).max(2000))
  .optional()
  .describe("Up to 10 plain-text encryption context key/value pairs.");
const JSON_PAYLOAD = z
  .record(z.unknown())
  .describe("Nested JSON structure as documented by the Amazon Transcribe API reference.");
const JSON_LIST = z
  .array(z.record(z.unknown()))
  .min(1)
  .describe("Non-empty list of nested JSON structures as documented by the API reference.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TranscribeClient) => Promise<unknown>;
}

type ToolCall = (client: TranscribeClient, input: JsonObject) => Promise<unknown>;

interface ToolMeta {
  readonly operationId: string;
  readonly summary: string;
  readonly shape: z.ZodRawShape;
  readonly call: ToolCall;
}

/**
 * Narrows a schema-validated tool input to the SDK's typed request shape.
 * The Zod schema already enforced the required fields and their constraints.
 */
function req<T extends JsonObject>(input: JsonObject): T {
  return input as T;
}

function mediaOf(value: unknown): Media {
  return value as Media;
}

const TOOL_META: ReadonlyArray<ToolMeta> = [
  {
    operationId: "CreateCallAnalyticsCategory",
    summary: "Creates a Call Analytics category that flags specified conditions in your calls.",
    shape: {
      CategoryName: NAME,
      Rules: JSON_LIST.describe("1-20 rules that define the category."),
      InputType: z
        .enum(["REAL_TIME", "POST_CALL"])
        .optional()
        .describe(
          "Whether the category applies to streaming (REAL_TIME) or batch (POST_CALL) jobs."
        ),
    },
    call: (client, input) => client.createCallAnalyticsCategory(req(input)),
  },
  {
    operationId: "CreateLanguageModel",
    summary: "Creates a custom language model from training and optional tuning data in S3.",
    shape: {
      LanguageCode: LANGUAGE_CODE,
      BaseModelName: z
        .enum(["NarrowBand", "WideBand"])
        .describe("Base model: WideBand for audio at 16 kHz or more, NarrowBand below that."),
      ModelName: NAME,
      InputDataConfig: JSON_PAYLOAD.describe(
        "S3Uri, DataAccessRoleArn and optional TuningDataS3Uri for your training data."
      ),
      Tags: TAG_LIST,
    },
    call: (client, input) => client.createLanguageModel(req(input)),
  },
  {
    operationId: "CreateMedicalVocabulary",
    summary: "Creates a custom medical vocabulary from a text file stored in Amazon S3.",
    shape: {
      VocabularyName: NAME,
      LanguageCode: LANGUAGE_CODE,
      VocabularyFileUri: S3_URI,
      Tags: TAG_LIST,
    },
    call: (client, input) => client.createMedicalVocabulary(req(input)),
  },
  {
    operationId: "CreateVocabulary",
    summary: "Creates a custom vocabulary from inline phrases or a file stored in Amazon S3.",
    shape: {
      VocabularyName: NAME,
      LanguageCode: LANGUAGE_CODE,
      Phrases: PHRASES,
      VocabularyFileUri: S3_URI.optional(),
      Tags: TAG_LIST,
      DataAccessRoleArn: DATA_ACCESS_ROLE_ARN,
    },
    call: (client, input) => client.createVocabulary(req(input)),
  },
  {
    operationId: "CreateVocabularyFilter",
    summary: "Creates a vocabulary filter that can mask, remove or flag words in a transcript.",
    shape: {
      VocabularyFilterName: NAME,
      LanguageCode: LANGUAGE_CODE,
      Words: WORDS,
      VocabularyFilterFileUri: S3_URI.optional(),
      Tags: TAG_LIST,
      DataAccessRoleArn: DATA_ACCESS_ROLE_ARN,
    },
    call: (client, input) => client.createVocabularyFilter(req(input)),
  },
  {
    operationId: "DeleteCallAnalyticsCategory",
    summary: "Deletes a Call Analytics category by name.",
    shape: { CategoryName: NAME },
    call: (client, input) => client.deleteCallAnalyticsCategory(req(input)),
  },
  {
    operationId: "DeleteCallAnalyticsJob",
    summary: "Deletes a Call Analytics job by name.",
    shape: { CallAnalyticsJobName: NAME },
    call: (client, input) => client.deleteCallAnalyticsJob(req(input)),
  },
  {
    operationId: "DeleteLanguageModel",
    summary: "Deletes a custom language model by name.",
    shape: { ModelName: NAME },
    call: (client, input) => client.deleteLanguageModel(req(input)),
  },
  {
    operationId: "DeleteMedicalTranscriptionJob",
    summary: "Deletes a medical transcription job by name.",
    shape: { MedicalTranscriptionJobName: NAME },
    call: (client, input) => client.deleteMedicalTranscriptionJob(req(input)),
  },
  {
    operationId: "DeleteMedicalVocabulary",
    summary: "Deletes a custom medical vocabulary by name.",
    shape: { VocabularyName: NAME },
    call: (client, input) => client.deleteMedicalVocabulary(req(input)),
  },
  {
    operationId: "DeleteTranscriptionJob",
    summary: "Deletes a transcription job by name.",
    shape: { TranscriptionJobName: NAME },
    call: (client, input) => client.deleteTranscriptionJob(req(input)),
  },
  {
    operationId: "DeleteVocabulary",
    summary: "Deletes a custom vocabulary by name.",
    shape: { VocabularyName: NAME },
    call: (client, input) => client.deleteVocabulary(req(input)),
  },
  {
    operationId: "DeleteVocabularyFilter",
    summary: "Deletes a custom vocabulary filter by name.",
    shape: { VocabularyFilterName: NAME },
    call: (client, input) => client.deleteVocabularyFilter(req(input)),
  },
  {
    operationId: "DescribeLanguageModel",
    summary: "Returns details about a custom language model, including base model upgrades.",
    shape: { ModelName: NAME },
    call: (client, input) => client.describeLanguageModel(req(input)),
  },
  {
    operationId: "GetCallAnalyticsCategory",
    summary: "Returns the rules and properties of a Call Analytics category.",
    shape: { CategoryName: NAME },
    call: (client, input) => client.getCallAnalyticsCategory(req(input)),
  },
  {
    operationId: "GetCallAnalyticsJob",
    summary: "Returns status, transcript URIs and settings of a Call Analytics job.",
    shape: { CallAnalyticsJobName: NAME },
    call: (client, input) => client.getCallAnalyticsJob(req(input)),
  },
  {
    operationId: "GetMedicalTranscriptionJob",
    summary: "Returns status and transcript URI of a medical transcription job.",
    shape: { MedicalTranscriptionJobName: NAME },
    call: (client, input) => client.getMedicalTranscriptionJob(req(input)),
  },
  {
    operationId: "GetMedicalVocabulary",
    summary: "Returns the state, download URI and metadata of a custom medical vocabulary.",
    shape: { VocabularyName: NAME },
    call: (client, input) => client.getMedicalVocabulary(req(input)),
  },
  {
    operationId: "GetTranscriptionJob",
    summary: "Returns status, transcript URIs and settings of a transcription job.",
    shape: { TranscriptionJobName: NAME },
    call: (client, input) => client.getTranscriptionJob(req(input)),
  },
  {
    operationId: "GetVocabulary",
    summary: "Returns the state, download URI and metadata of a custom vocabulary.",
    shape: { VocabularyName: NAME },
    call: (client, input) => client.getVocabulary(req(input)),
  },
  {
    operationId: "GetVocabularyFilter",
    summary: "Returns the download URI and metadata of a custom vocabulary filter.",
    shape: { VocabularyFilterName: NAME },
    call: (client, input) => client.getVocabularyFilter(req(input)),
  },
  {
    operationId: "ListCallAnalyticsCategories",
    summary: "Lists Call Analytics categories together with the rules of each category.",
    shape: { MaxResults: MAX_RESULTS, NextToken: NEXT_TOKEN },
    call: (client, input) => client.listCallAnalyticsCategories(input),
  },
  {
    operationId: "ListCallAnalyticsJobs",
    summary: "Lists Call Analytics jobs, optionally filtered by status or name substring.",
    shape: {
      Status: JOB_STATUS,
      JobNameContains: NAME_CONTAINS,
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
    },
    call: (client, input) => client.listCallAnalyticsJobs(input),
  },
  {
    operationId: "ListLanguageModels",
    summary: "Lists custom language models, optionally filtered by status or name substring.",
    shape: {
      StatusEquals: MODEL_STATUS,
      NameContains: NAME_CONTAINS,
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
    },
    call: (client, input) => client.listLanguageModels(input),
  },
  {
    operationId: "ListMedicalTranscriptionJobs",
    summary: "Lists medical transcription jobs, optionally filtered by status or name substring.",
    shape: {
      Status: JOB_STATUS,
      JobNameContains: NAME_CONTAINS,
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
    },
    call: (client, input) => client.listMedicalTranscriptionJobs(input),
  },
  {
    operationId: "ListMedicalVocabularies",
    summary: "Lists custom medical vocabularies filtered by state or name substring.",
    shape: {
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
      StateEquals: VOCABULARY_STATE,
      NameContains: NAME_CONTAINS,
    },
    call: (client, input) => client.listMedicalVocabularies(input),
  },
  {
    operationId: "ListTagsForResource",
    summary: "Lists all tags attached to the specified Transcribe resource ARN.",
    shape: { ResourceArn: RESOURCE_ARN },
    call: (client, input) => client.listTagsForResource(req(input)),
  },
  {
    operationId: "ListTranscriptionJobs",
    summary: "Lists transcription jobs, optionally filtered by status or name substring.",
    shape: {
      Status: JOB_STATUS,
      JobNameContains: NAME_CONTAINS,
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
    },
    call: (client, input) => client.listTranscriptionJobs(input),
  },
  {
    operationId: "ListVocabularies",
    summary: "Lists custom vocabularies filtered by state or name substring.",
    shape: {
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
      StateEquals: VOCABULARY_STATE,
      NameContains: NAME_CONTAINS,
    },
    call: (client, input) => client.listVocabularies(input),
  },
  {
    operationId: "ListVocabularyFilters",
    summary: "Lists custom vocabulary filters filtered by name substring.",
    shape: { MaxResults: MAX_RESULTS, NextToken: NEXT_TOKEN, NameContains: NAME_CONTAINS },
    call: (client, input) => client.listVocabularyFilters(input),
  },
  {
    operationId: "StartCallAnalyticsJob",
    summary: "Starts a Call Analytics job that transcribes and analyses a customer service call.",
    shape: {
      CallAnalyticsJobName: NAME,
      Media: MEDIA,
      OutputLocation: S3_URI.optional(),
      OutputEncryptionKMSKeyId: KMS_KEY_ID,
      DataAccessRoleArn: DATA_ACCESS_ROLE_ARN,
      Settings: JSON_PAYLOAD.optional().describe(
        "Content redaction, language identification and custom vocabulary settings."
      ),
      ChannelDefinitions: z
        .array(z.record(z.unknown()))
        .min(2)
        .max(2)
        .optional()
        .describe("Exactly two channel definitions mapping speaker roles to audio channels."),
    },
    call: (client, input) =>
      client.startCallAnalyticsJob(req({ ...input, Media: mediaOf(input.Media) })),
  },
  {
    operationId: "StartMedicalTranscriptionJob",
    summary: "Starts a medical transcription job for a dictation or doctor-patient conversation.",
    shape: {
      MedicalTranscriptionJobName: NAME,
      LanguageCode: LANGUAGE_CODE,
      Media: MEDIA,
      OutputBucketName: BUCKET,
      Specialty: z
        .enum(["PRIMARYCARE"])
        .describe("Medical specialty; PRIMARYCARE is the only batch value."),
      Type: z
        .enum(["CONVERSATION", "DICTATION"])
        .describe("Whether the media holds one speaker (DICTATION) or a conversation."),
      MediaSampleRateHertz: z
        .number()
        .int()
        .min(16000)
        .max(48000)
        .optional()
        .describe("Audio sample rate in hertz."),
      MediaFormat: z
        .enum(["mp3", "mp4", "wav", "flac", "ogg", "amr", "webm"])
        .optional()
        .describe("Format of the input media file."),
      OutputKey: OUTPUT_KEY,
      OutputEncryptionKMSKeyId: KMS_KEY_ID,
      KMSEncryptionContext: KMS_CONTEXT,
      Settings: JSON_PAYLOAD.optional().describe(
        "Channel identification, alternative transcriptions, speaker partitioning and vocabulary settings."
      ),
      ContentIdentificationType: z
        .enum(["PHI"])
        .optional()
        .describe("Set to PHI to label personal health information."),
      Tags: TAG_LIST,
    },
    call: (client, input) =>
      client.startMedicalTranscriptionJob(req({ ...input, Media: mediaOf(input.Media) })),
  },
  {
    operationId: "StartTranscriptionJob",
    summary: "Starts a transcription job for a media file stored in Amazon S3.",
    shape: {
      TranscriptionJobName: NAME,
      Media: MEDIA,
      LanguageCode: z
        .string()
        .min(2)
        .max(16)
        .optional()
        .describe("Spoken language, if you already know it."),
      MediaSampleRateHertz: z
        .number()
        .int()
        .min(8000)
        .max(48000)
        .optional()
        .describe("Audio sample rate in hertz."),
      MediaFormat: z
        .enum(["mp3", "mp4", "wav", "flac", "ogg", "amr", "webm"])
        .optional()
        .describe("Format of the input media file."),
      OutputBucketName: BUCKET.optional(),
      OutputKey: OUTPUT_KEY,
      OutputEncryptionKMSKeyId: KMS_KEY_ID,
      KMSEncryptionContext: KMS_CONTEXT,
      Settings: JSON_PAYLOAD.optional().describe(
        "Additional transcription settings for your request."
      ),
      ModelSettings: JSON_PAYLOAD.optional().describe(
        "Custom language model to apply, via LanguageModelName."
      ),
      JobExecutionSettings: JSON_PAYLOAD.optional().describe(
        "Job queueing options such as AllowDeferredExecution."
      ),
      ContentRedaction: JSON_PAYLOAD.optional().describe("PII redaction settings for the transcript."),
      IdentifyLanguage: z.boolean().optional().describe("Enable automatic language identification."),
      IdentifyMultipleLanguages: z
        .boolean()
        .optional()
        .describe("Enable automatic multi-language identification."),
      LanguageOptions: z
        .array(z.string().min(2).max(16))
        .min(1)
        .optional()
        .describe("Language codes that may be present in your media."),
      Subtitles: JSON_PAYLOAD.optional().describe(
        "Subtitle output formats (WebVTT, SubRip) for your media."
      ),
      Tags: TAG_LIST,
      LanguageIdSettings: JSON_PAYLOAD.optional().describe(
        "Per-language custom vocabulary, filter and language model names."
      ),
      ToxicityDetection: z
        .array(z.record(z.unknown()))
        .optional()
        .describe("Toxic speech detection settings, one entry per detection type."),
    },
    call: (client, input) =>
      client.startTranscriptionJob(req({ ...input, Media: mediaOf(input.Media) })),
  },
  {
    operationId: "TagResource",
    summary: "Adds one or more key/value tags to a Transcribe resource.",
    shape: { ResourceArn: RESOURCE_ARN, Tags: TAG_ARRAY },
    call: (client, input) => client.tagResource(req(input)),
  },
  {
    operationId: "UntagResource",
    summary: "Removes the specified tag keys from a Transcribe resource.",
    shape: { ResourceArn: RESOURCE_ARN, TagKeys: TAG_KEYS },
    call: (client, input) => client.untagResource(req(input)),
  },
  {
    operationId: "UpdateCallAnalyticsCategory",
    summary: "Overwrites the rules of an existing Call Analytics category.",
    shape: {
      CategoryName: NAME,
      Rules: JSON_LIST.describe("1-20 rules that replace the current category rules."),
      InputType: z
        .enum(["REAL_TIME", "POST_CALL"])
        .optional()
        .describe("Must match the input type the category was created with."),
    },
    call: (client, input) => client.updateCallAnalyticsCategory(req(input)),
  },
  {
    operationId: "UpdateMedicalVocabulary",
    summary: "Overwrites an existing custom medical vocabulary with new contents.",
    shape: { VocabularyName: NAME, LanguageCode: LANGUAGE_CODE, VocabularyFileUri: S3_URI },
    call: (client, input) => client.updateMedicalVocabulary(req(input)),
  },
  {
    operationId: "UpdateVocabulary",
    summary: "Overwrites an existing custom vocabulary with new phrases or file contents.",
    shape: {
      VocabularyName: NAME,
      LanguageCode: LANGUAGE_CODE,
      Phrases: PHRASES,
      VocabularyFileUri: S3_URI.optional(),
      DataAccessRoleArn: DATA_ACCESS_ROLE_ARN,
    },
    call: (client, input) => client.updateVocabulary(req(input)),
  },
  {
    operationId: "UpdateVocabularyFilter",
    summary: "Overwrites an existing custom vocabulary filter with a new list of words.",
    shape: {
      VocabularyFilterName: NAME,
      Words: WORDS,
      VocabularyFilterFileUri: S3_URI.optional(),
      DataAccessRoleArn: DATA_ACCESS_ROLE_ARN,
    },
    call: (client, input) => client.updateVocabularyFilter(req(input)),
  },
];

function buildTool(meta: ToolMeta): McpTool {
  const endpoint = SDK_ENDPOINTS.find((spec) => spec.operationId === meta.operationId);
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
    handler: (input: unknown, client?: TranscribeClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      return meta.call(client ?? getSharedClient(), parsed);
    },
  };
}

let sharedClient: TranscribeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TranscribeClient {
  if (sharedClient === null) {
    sharedClient = new TranscribeClient();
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
