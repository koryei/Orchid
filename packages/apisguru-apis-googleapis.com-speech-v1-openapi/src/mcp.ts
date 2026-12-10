import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CommonParams,
  type CreateCustomClassRequest,
  type CreatePhraseSetRequest,
  type CustomClass,
  type Empty,
  type ListCustomClassesResponse,
  type ListOperationsResponse,
  type ListPhraseSetResponse,
  type LongRunningRecognizeRequest,
  type Operation,
  type PhraseSet,
  type RecognizeRequest,
  type RecognizeResponse,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Speech-to-Text API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-speech-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent response output"),
  quotaUser: z.string().max(40).optional().describe("Quota identity string"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
  uploadProtocol: z.string().optional().describe("Upload protocol"),
};

const pageFields = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of resources to return"),
  pageToken: z.string().optional().describe("Token from a previous list call"),
};

const phraseSchema = z.object({
  value: z.string().optional(),
  boost: z.number().optional(),
});

const phraseSetSchema = z.object({
  name: z.string().optional(),
  phrases: z.array(phraseSchema).optional(),
  boost: z.number().optional(),
  uid: z.string().optional(),
  state: z.string().optional(),
  etag: z.string().optional(),
  annotations: z.record(z.string()).optional(),
  reconciling: z.boolean().optional(),
  kmsKeyName: z.string().optional(),
  kmsKeyVersionName: z.string().optional(),
  deleteTime: z.string().optional(),
  expireTime: z.string().optional(),
  displayName: z.string().optional(),
});

const classItemSchema = z.object({ value: z.string().optional() });

const customClassSchema = z.object({
  name: z.string().optional(),
  customClassId: z.string().optional(),
  items: z.array(classItemSchema).optional(),
  uid: z.string().optional(),
  state: z.string().optional(),
  etag: z.string().optional(),
  annotations: z.record(z.string()).optional(),
  reconciling: z.boolean().optional(),
  kmsKeyName: z.string().optional(),
  kmsKeyVersionName: z.string().optional(),
  deleteTime: z.string().optional(),
  expireTime: z.string().optional(),
  displayName: z.string().optional(),
});

const wordInfoSchema = z.object({
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  word: z.string().optional(),
  confidence: z.number().optional(),
  speakerTag: z.number().int().optional(),
  speakerLabel: z.string().optional(),
});

const alternativeSchema = z.object({
  transcript: z.string().optional(),
  confidence: z.number().optional(),
  words: z.array(wordInfoSchema).optional(),
});

const speechContextSchema = z.object({
  phrases: z.array(z.string()).optional(),
  boost: z.number().optional(),
});

const adaptationSchema = z.object({
  phraseSets: z.array(phraseSetSchema).optional(),
  phraseSetReferences: z.array(z.string()).optional(),
  customClasses: z.array(customClassSchema).optional(),
  abnfGrammar: z.object({ abnfStrings: z.array(z.string()).optional() }).optional(),
});

const recognitionConfigSchema = z.object({
  encoding: z.string().optional(),
  sampleRateHertz: z.number().int().optional(),
  audioChannelCount: z.number().int().optional(),
  enableSeparateRecognitionPerChannel: z.boolean().optional(),
  languageCode: z.string().optional(),
  maxAlternatives: z.number().int().min(0).max(30).optional(),
  profanityFilter: z.boolean().optional(),
  speechContexts: z.array(speechContextSchema).optional(),
  enableWordTimeOffsets: z.boolean().optional(),
  enableWordConfidence: z.boolean().optional(),
  enableAutomaticPunctuation: z.boolean().optional(),
  diarizationConfig: z
    .object({
      enableSpeakerDiarization: z.boolean().optional(),
      minSpeakerCount: z.number().int().optional(),
      maxSpeakerCount: z.number().int().optional(),
      speakerTag: z.number().int().optional(),
    })
    .optional(),
  metadata: z
    .object({
      interactionType: z.string().optional(),
      industryNaicsCodeOfAudio: z.number().int().optional(),
      microphoneDistance: z.string().optional(),
      originalMediaType: z.string().optional(),
      recordingDeviceType: z.string().optional(),
      recordingDeviceName: z.string().optional(),
      originalMimeType: z.string().optional(),
      audioTopic: z.string().optional(),
    })
    .optional(),
  model: z.string().optional(),
  useEnhanced: z.boolean().optional(),
  alternativeLanguageCodes: z.array(z.string()).max(3).optional(),
  adaptation: adaptationSchema.optional(),
  transcriptNormalization: z
    .object({
      entries: z
        .array(
          z.object({
            search: z.string().optional(),
            replace: z.string().optional(),
            caseSensitive: z.boolean().optional(),
          })
        )
        .optional(),
    })
    .optional(),
  enableSpokenPunctuation: z.boolean().optional(),
  enableSpokenEmojis: z.boolean().optional(),
});

const audioSchema = z.object({
  content: z.string().optional().describe("Base64 encoded audio bytes"),
  uri: z.string().optional().describe("gs:// Cloud Storage URI of the audio"),
});

const listOperationsSchema = z
  .object({
    filter: z.string().optional().describe("The standard list filter"),
    name: z.string().optional().describe("Name of the operation's parent resource"),
    ...pageFields,
    ...commonFields,
  })
  .strict();

const getOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource"),
    ...commonFields,
  })
  .strict();

const longRunningRecognizeSchema = z
  .object({
    config: recognitionConfigSchema.optional(),
    audio: audioSchema.optional(),
    outputConfig: z.object({ gcsUri: z.string().optional() }).optional(),
    ...commonFields,
  })
  .strict();

const recognizeSchema = z
  .object({
    config: recognitionConfigSchema.optional(),
    audio: audioSchema.optional(),
    ...commonFields,
  })
  .strict();

const phraseSetNameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Phrase set resource name: projects/{project}/locations/{location}/phraseSets/{id}"),
    ...commonFields,
  })
  .strict();

const patchPhraseSetSchema = z
  .object({
    name: z.string().min(1).describe("The resource name of the phrase set"),
    updateMask: z.string().optional().describe("Comma separated list of fields to update"),
    phraseSet: phraseSetSchema.describe("The phrase set fields to update"),
    ...commonFields,
  })
  .strict();

const parentSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Parent resource, e.g. projects/{project}/locations/{location}"),
    ...pageFields,
    ...commonFields,
  })
  .strict();

const createCustomClassSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Parent collection: projects/{project}/locations/{location}/customClasses"),
    customClassId: z.string().min(1).optional().describe("Identifier of the new custom class"),
    customClass: customClassSchema.optional().describe("The custom class to create"),
    ...commonFields,
  })
  .strict();

const createPhraseSetSchema = z
  .object({
    parent: z.string().min(1).describe("Parent resource: projects/{project}/locations/{location}"),
    phraseSetId: z.string().min(1).optional().describe("Identifier of the new phrase set"),
    phraseSet: phraseSetSchema.optional().describe("The phrase set to create"),
    ...commonFields,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(
        parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ")
      )
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_operations",
      description: "List long-running operations matching an optional filter (GET /v1/operations).",
      method: "GET",
      path: "/v1/operations",
      operationId: "speech.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ListOperationsResponse> => {
          return client.listOperations(parsed);
        }),
    },
    {
      name: "get_operation",
      description: "Get the latest state of a long-running operation (GET /v1/operations/{name}).",
      method: "GET",
      path: "/v1/operations/{name}",
      operationId: "speech.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed): Promise<Operation> => {
          const { name, ...params } = parsed;
          return client.getOperation(name, params);
        }),
    },
    {
      name: "long_running_recognize",
      description:
        "Perform asynchronous speech recognition, returning a long-running operation (POST /v1/speech:longrunningrecognize).",
      method: "POST",
      path: "/v1/speech:longrunningrecognize",
      operationId: "speech.speech.longrunningrecognize",
      inputSchema: longRunningRecognizeSchema,
      handler: (input) =>
        run(longRunningRecognizeSchema, input, async (parsed): Promise<Operation> => {
          const { config, audio, outputConfig, ...params } = parsed;
          const body: LongRunningRecognizeRequest = {
            config: config as LongRunningRecognizeRequest["config"],
            audio,
            outputConfig,
          };
          return client.longRunningRecognize(body, params);
        }),
    },
    {
      name: "recognize",
      description: "Perform synchronous speech recognition on supplied audio (POST /v1/speech:recognize).",
      method: "POST",
      path: "/v1/speech:recognize",
      operationId: "speech.speech.recognize",
      inputSchema: recognizeSchema,
      handler: (input) =>
        run(recognizeSchema, input, async (parsed): Promise<RecognizeResponse> => {
          const { config, audio, ...params } = parsed;
          const body: RecognizeRequest = {
            config: config as RecognizeRequest["config"],
            audio,
          };
          return client.recognize(body, params);
        }),
    },
    {
      name: "delete_phrase_set",
      description: "Delete a phrase set by resource name (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "speech.projects.locations.phraseSets.delete",
      inputSchema: phraseSetNameSchema,
      handler: (input) =>
        run(phraseSetNameSchema, input, async (parsed): Promise<Empty> => {
          const { name, ...params } = parsed;
          return client.deletePhraseSet(name, params);
        }),
    },
    {
      name: "get_phrase_set",
      description: "Get a phrase set by resource name (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "speech.projects.locations.phraseSets.get",
      inputSchema: phraseSetNameSchema,
      handler: (input) =>
        run(phraseSetNameSchema, input, async (parsed): Promise<PhraseSet> => {
          const { name, ...params } = parsed;
          return client.getPhraseSet(name, params);
        }),
    },
    {
      name: "patch_phrase_set",
      description: "Update a phrase set, optionally limited by an update mask (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "speech.projects.locations.phraseSets.patch",
      inputSchema: patchPhraseSetSchema,
      handler: (input) =>
        run(patchPhraseSetSchema, input, async (parsed): Promise<PhraseSet> => {
          const { name, phraseSet, updateMask, ...params } = parsed;
          return client.patchPhraseSet(name, phraseSet as PhraseSet, { ...params, updateMask });
        }),
    },
    {
      name: "list_custom_classes",
      description: "List custom classes under a parent resource (GET /v1/{parent}/customClasses).",
      method: "GET",
      path: "/v1/{parent}/customClasses",
      operationId: "speech.projects.locations.customClasses.list",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, async (parsed): Promise<ListCustomClassesResponse> => {
          const { parent, ...params } = parsed;
          return client.listCustomClasses(parent, params);
        }),
    },
    {
      name: "create_custom_class",
      description: "Create a custom class under a parent resource (POST /v1/{parent}/customClasses).",
      method: "POST",
      path: "/v1/{parent}/customClasses",
      operationId: "speech.projects.locations.customClasses.create",
      inputSchema: createCustomClassSchema,
      handler: (input) =>
        run(createCustomClassSchema, input, async (parsed): Promise<CustomClass> => {
          const { parent, customClass, customClassId, ...params } = parsed;
          const body: CreateCustomClassRequest = {
            customClass: customClass as CreateCustomClassRequest["customClass"],
            customClassId,
          };
          return client.createCustomClass(parent, body, params);
        }),
    },
    {
      name: "list_phrase_sets",
      description: "List phrase sets under a parent resource (GET /v1/{parent}/phraseSets).",
      method: "GET",
      path: "/v1/{parent}/phraseSets",
      operationId: "speech.projects.locations.phraseSets.list",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, async (parsed): Promise<ListPhraseSetResponse> => {
          const { parent, ...params } = parsed;
          return client.listPhraseSets(parent, params);
        }),
    },
    {
      name: "create_phrase_set",
      description: "Create a phrase set under a parent resource (POST /v1/{parent}/phraseSets).",
      method: "POST",
      path: "/v1/{parent}/phraseSets",
      operationId: "speech.projects.locations.phraseSets.create",
      inputSchema: createPhraseSetSchema,
      handler: (input) =>
        run(createPhraseSetSchema, input, async (parsed): Promise<PhraseSet> => {
          const { parent, phraseSet, phraseSetId, ...params } = parsed;
          const body: CreatePhraseSetRequest = {
            phraseSet: phraseSet as CreatePhraseSetRequest["phraseSet"],
            phraseSetId,
          };
          return client.createPhraseSet(parent, body, params);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions, CommonParams };
