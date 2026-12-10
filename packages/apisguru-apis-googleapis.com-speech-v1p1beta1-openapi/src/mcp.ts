import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CreateCustomClassRequest,
  type CreatePhraseSetRequest,
  type LongRunningRecognizeRequest,
  type PhraseSet,
  type RecognizeRequest,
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

/** Shape of the query parameters shared by every Speech-to-Text operation. */
interface CommonQueryParams {
  "$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-speech-v1p1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonParams = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector for a partial response."),
  key: z.string().min(1).optional().describe("API key for the request."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return response with indentation."),
  quotaUser: z.string().min(1).optional().describe("Opaque quota identifier (<= 40 chars)."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol, e.g. media."),
};

const resourceName = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/my-project/locations/global/phraseSets/my-set");

const phraseSchema = z
  .object({
    value: z.string().optional().describe("The phrase itself."),
    boost: z.number().optional().describe("Hint boost overriding the phrase set boost."),
  })
  .strict();

const phraseSetSchema = z
  .object({
    name: z.string().optional().describe("The resource name of the phrase set."),
    phrases: z.array(phraseSchema).optional().describe("A list of words and phrases."),
    boost: z.number().optional().describe("Hint boost applied to every phrase in the set."),
    uid: z.string().optional().describe("System-assigned unique identifier."),
    state: z.enum(["STATE_UNSPECIFIED", "ACTIVE", "DELETED"]).optional().describe("Lifecycle state."),
    etag: z.string().optional().describe("Server-computed checksum."),
    displayName: z.string().optional().describe("Human-readable name."),
    annotations: z.record(z.string()).optional().describe("Arbitrary user annotations."),
    reconciling: z.boolean().optional().describe("Whether the resource is being updated."),
  })
  .strict();

const classItemSchema = z
  .object({
    value: z.string().optional().describe("The class item's value."),
  })
  .strict();

const customClassSchema = z
  .object({
    name: z.string().optional().describe("The resource name of the custom class."),
    customClassId: z.string().optional().describe("The resource id of the custom class."),
    items: z.array(classItemSchema).optional().describe("A collection of class items."),
    uid: z.string().optional().describe("System-assigned unique identifier."),
    state: z.enum(["STATE_UNSPECIFIED", "ACTIVE", "DELETED"]).optional().describe("Lifecycle state."),
    etag: z.string().optional().describe("Server-computed checksum."),
    displayName: z.string().optional().describe("Human-readable name."),
    annotations: z.record(z.string()).optional().describe("Arbitrary user annotations."),
    reconciling: z.boolean().optional().describe("Whether the resource is being updated."),
  })
  .strict();

const recognitionAudioSchema = z
  .object({
    content: z.string().optional().describe("Base64-encoded audio bytes."),
    uri: z.string().optional().describe("Cloud Storage URI of the audio, e.g. gs://bucket/object"),
  })
  .strict();

const recognitionConfigSchema = z
  .object({
    encoding: z
      .enum([
        "ENCODING_UNSPECIFIED",
        "LINEAR16",
        "FLAC",
        "MULAW",
        "AMR",
        "AMR_WB",
        "OGG_OPUS",
        "SPEEX_WITH_HEADER_BYTE",
        "MP3",
        "WEBM_OPUS",
      ])
      .optional()
      .describe("Encoding of the audio data."),
    sampleRateHertz: z.number().int().optional().describe("Sample rate in Hertz (8000-48000)."),
    languageCode: z.string().min(1).optional().describe("BCP-47 language tag, e.g. en-US."),
    maxAlternatives: z.number().int().optional().describe("Maximum recognition hypotheses (0-30)."),
    model: z.string().min(1).optional().describe("Model to select for the request."),
    audioChannelCount: z.number().int().optional().describe("Number of channels in the audio."),
    enableAutomaticPunctuation: z.boolean().optional().describe("Add punctuation to hypotheses."),
    enableWordTimeOffsets: z.boolean().optional().describe("Include word-level time offsets."),
    enableWordConfidence: z.boolean().optional().describe("Include word-level confidence."),
    enableSpeakerDiarization: z.boolean().optional().describe("Enable speaker detection."),
    profanityFilter: z.boolean().optional().describe("Filter profanities from results."),
    useEnhanced: z.boolean().optional().describe("Use an enhanced recognition model."),
  })
  .strict();

const transcriptOutputConfigSchema = z
  .object({
    gcsUri: z.string().min(1).optional().describe("Cloud Storage URI for the recognition results."),
  })
  .strict();

const recognizeSchema = z
  .object({
    ...commonParams,
    config: recognitionConfigSchema.optional().describe("How to process the request."),
    audio: recognitionAudioSchema.optional().describe("The audio data to be recognized."),
  })
  .strict();

const longRunningRecognizeSchema = z
  .object({
    ...commonParams,
    config: recognitionConfigSchema.optional().describe("How to process the request."),
    audio: recognitionAudioSchema.optional().describe("The audio data to be recognized."),
    outputConfig: transcriptOutputConfigSchema
      .optional()
      .describe("Optional destination for the recognition results."),
  })
  .strict();

const listOperationsSchema = z
  .object({
    ...commonParams,
    filter: z.string().optional().describe("The standard list filter."),
    name: z.string().optional().describe("The name of the operation's parent resource."),
    pageSize: z.number().int().optional().describe("The standard list page size."),
    pageToken: z.string().optional().describe("The standard list page token."),
  })
  .strict();

const getOperationSchema = z
  .object({
    ...commonParams,
    name: resourceName,
  })
  .strict();

const deletePhraseSetSchema = z
  .object({
    ...commonParams,
    name: resourceName,
  })
  .strict();

const getPhraseSetSchema = z
  .object({
    ...commonParams,
    name: resourceName,
  })
  .strict();

const patchPhraseSetSchema = z
  .object({
    ...commonParams,
    name: resourceName,
    updateMask: z.string().optional().describe("The list of fields to be updated."),
    phraseSet: phraseSetSchema.describe("The phrase set fields to update."),
  })
  .strict();

const listCustomClassesSchema = z
  .object({
    ...commonParams,
    parent: z
      .string()
      .min(1)
      .describe("Parent collection, e.g. projects/p/locations/global/customClasses"),
    pageSize: z.number().int().optional().describe("Maximum number of custom classes to return."),
    pageToken: z.string().optional().describe("Page token from a previous ListCustomClass call."),
  })
  .strict();

const createCustomClassSchema = z
  .object({
    ...commonParams,
    parent: z
      .string()
      .min(1)
      .describe("Parent collection, e.g. projects/p/locations/global/customClasses"),
    customClass: customClassSchema.describe("The custom class to create."),
    customClassId: z
      .string()
      .min(1)
      .optional()
      .describe("Id to use for the custom class resource name."),
  })
  .strict();

const listPhraseSetsSchema = z
  .object({
    ...commonParams,
    parent: z.string().min(1).describe("Parent resource, e.g. projects/p/locations/global"),
    pageSize: z.number().int().optional().describe("Maximum number of phrase sets to return."),
    pageToken: z.string().optional().describe("Page token from a previous ListPhraseSet call."),
  })
  .strict();

const createPhraseSetSchema = z
  .object({
    ...commonParams,
    parent: z.string().min(1).describe("Parent resource, e.g. projects/p/locations/global"),
    phraseSet: phraseSetSchema.describe("The phrase set to create."),
    phraseSetId: z.string().min(1).optional().describe("Id to use for the phrase set resource name."),
  })
  .strict();

const COMMON_QUERY_KEYS: readonly (keyof CommonQueryParams)[] = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function commonQuery(parsed: CommonQueryParams): Record<string, string | boolean> {
  const query: Record<string, string | boolean> = {};
  for (const key of COMMON_QUERY_KEYS) {
    const value = parsed[key];
    if (value !== undefined) {
      query[key] = value;
    }
  }
  return query;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Lists operations that match the specified filter, returning their name, metadata and done state. GET /v1p1beta1/operations",
      method: "GET",
      path: "/v1p1beta1/operations",
      operationId: "speech.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations({
            ...commonQuery(parsed),
            filter: parsed.filter,
            name: parsed.name,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "operations_get",
      description:
        "Gets the latest state of a long-running operation so its result can be polled. GET /v1p1beta1/operations/{name}",
      method: "GET",
      path: "/v1p1beta1/operations/{name}",
      operationId: "speech.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed) =>
          client.getOperation(parsed.name, commonQuery(parsed))
        ),
    },
    {
      name: "speech_longrunningrecognize",
      description:
        "Performs asynchronous speech recognition and returns an Operation whose response holds the transcript. POST /v1p1beta1/speech:longrunningrecognize",
      method: "POST",
      path: "/v1p1beta1/speech:longrunningrecognize",
      operationId: "speech.speech.longrunningrecognize",
      inputSchema: longRunningRecognizeSchema,
      handler: (input) =>
        run(longRunningRecognizeSchema, input, async (parsed) => {
          const body: LongRunningRecognizeRequest = {};
          if (parsed.config !== undefined) body.config = parsed.config;
          if (parsed.audio !== undefined) body.audio = parsed.audio;
          if (parsed.outputConfig !== undefined) body.outputConfig = parsed.outputConfig;
          return client.longRunningRecognize(body, commonQuery(parsed));
        }),
    },
    {
      name: "speech_recognize",
      description:
        "Performs synchronous speech recognition and returns the transcript for the supplied audio. POST /v1p1beta1/speech:recognize",
      method: "POST",
      path: "/v1p1beta1/speech:recognize",
      operationId: "speech.speech.recognize",
      inputSchema: recognizeSchema,
      handler: (input) =>
        run(recognizeSchema, input, async (parsed) => {
          const body: RecognizeRequest = {};
          if (parsed.config !== undefined) body.config = parsed.config;
          if (parsed.audio !== undefined) body.audio = parsed.audio;
          return client.recognize(body, commonQuery(parsed));
        }),
    },
    {
      name: "phraseSets_delete",
      description: "Deletes a phrase set resource by name. DELETE /v1p1beta1/{name}",
      method: "DELETE",
      path: "/v1p1beta1/{name}",
      operationId: "speech.projects.locations.phraseSets.delete",
      inputSchema: deletePhraseSetSchema,
      handler: (input) =>
        run(deletePhraseSetSchema, input, async (parsed) =>
          client.deletePhraseSet(parsed.name, commonQuery(parsed))
        ),
    },
    {
      name: "phraseSets_get",
      description: "Retrieves a phrase set resource by name. GET /v1p1beta1/{name}",
      method: "GET",
      path: "/v1p1beta1/{name}",
      operationId: "speech.projects.locations.phraseSets.get",
      inputSchema: getPhraseSetSchema,
      handler: (input) =>
        run(getPhraseSetSchema, input, async (parsed) =>
          client.getPhraseSet(parsed.name, commonQuery(parsed))
        ),
    },
    {
      name: "phraseSets_patch",
      description:
        "Updates a phrase set, optionally restricting the change to an update mask. PATCH /v1p1beta1/{name}",
      method: "PATCH",
      path: "/v1p1beta1/{name}",
      operationId: "speech.projects.locations.phraseSets.patch",
      inputSchema: patchPhraseSetSchema,
      handler: (input) =>
        run(patchPhraseSetSchema, input, async (parsed) => {
          const body: PhraseSet = parsed.phraseSet;
          return client.updatePhraseSet(parsed.name, body, {
            ...commonQuery(parsed),
            updateMask: parsed.updateMask,
          });
        }),
    },
    {
      name: "customClasses_list",
      description:
        "Lists the custom classes owned by a parent collection with pagination support. GET /v1p1beta1/{parent}/customClasses",
      method: "GET",
      path: "/v1p1beta1/{parent}/customClasses",
      operationId: "speech.projects.locations.customClasses.list",
      inputSchema: listCustomClassesSchema,
      handler: (input) =>
        run(listCustomClassesSchema, input, async (parsed) =>
          client.listCustomClasses(parsed.parent, {
            ...commonQuery(parsed),
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "customClasses_create",
      description:
        "Creates a custom class of words or phrases used for speech adaptation. POST /v1p1beta1/{parent}/customClasses",
      method: "POST",
      path: "/v1p1beta1/{parent}/customClasses",
      operationId: "speech.projects.locations.customClasses.create",
      inputSchema: createCustomClassSchema,
      handler: (input) =>
        run(createCustomClassSchema, input, async (parsed) => {
          const body: CreateCustomClassRequest = { customClass: parsed.customClass };
          if (parsed.customClassId !== undefined) body.customClassId = parsed.customClassId;
          return client.createCustomClass(parsed.parent, body, commonQuery(parsed));
        }),
    },
    {
      name: "phraseSets_list",
      description:
        "Lists the phrase sets owned by a parent resource with pagination support. GET /v1p1beta1/{parent}/phraseSets",
      method: "GET",
      path: "/v1p1beta1/{parent}/phraseSets",
      operationId: "speech.projects.locations.phraseSets.list",
      inputSchema: listPhraseSetsSchema,
      handler: (input) =>
        run(listPhraseSetsSchema, input, async (parsed) =>
          client.listPhraseSets(parsed.parent, {
            ...commonQuery(parsed),
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "phraseSets_create",
      description:
        "Creates a phrase set of hint phrases that favour specific words in recognition results. POST /v1p1beta1/{parent}/phraseSets",
      method: "POST",
      path: "/v1p1beta1/{parent}/phraseSets",
      operationId: "speech.projects.locations.phraseSets.create",
      inputSchema: createPhraseSetSchema,
      handler: (input) =>
        run(createPhraseSetSchema, input, async (parsed) => {
          const body: CreatePhraseSetRequest = { phraseSet: parsed.phraseSet };
          if (parsed.phraseSetId !== undefined) body.phraseSetId = parsed.phraseSetId;
          return client.createPhraseSet(parsed.parent, body, commonQuery(parsed));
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

export type { ClientOptions };
