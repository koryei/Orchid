/**
 * Semantic MCP server for Amazon Polly (2016-06-10).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PollyClient,
  SDK_ENDPOINTS,
  type DescribeVoicesInput,
  type JsonObject,
  type StartSpeechSynthesisTaskInput,
  type SynthesizeSpeechInput,
} from "./client";

const LEXICON_NAME = z
  .string()
  .min(1)
  .max(20)
  .regex(/^[0-9A-Za-z]{1,20}$/)
  .describe("Name of the pronunciation lexicon: 1-20 alphanumeric characters, case-sensitive.");
const TASK_ID = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9_-]{1,100}$/)
  .describe("Amazon Polly generated identifier for a speech synthesis task.");
const NEXT_TOKEN = z
  .string()
  .min(0)
  .max(4096)
  .optional()
  .describe("Opaque pagination token returned from a previous truncated listing.");
const ENGINE = z
  .enum(["standard", "neural"])
  .optional()
  .describe("Engine (standard or neural) used when processing the input text.");
const LANGUAGE_CODE = z
  .string()
  .min(1)
  .max(16)
  .optional()
  .describe("Language tag such as en-US, used to filter voices or disambiguate a bilingual voice.");
const INCLUDE_ADDITIONAL_LANGUAGE_CODES = z
  .boolean()
  .optional()
  .describe("Return bilingual voices that use the requested language as an additional language.");
const TASK_STATUS = z
  .enum(["scheduled", "inProgress", "completed", "failed"])
  .optional()
  .describe("Filter the listed speech synthesis tasks by status.");
const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of speech synthesis tasks returned in one page.");
const OUTPUT_FORMAT = z
  .enum(["json", "mp3", "ogg_vorbis", "pcm"])
  .describe("Encoding of the returned output: audio stream (mp3, ogg_vorbis, pcm) or speech marks (json).");
const TEXT = z.string().min(1).describe("Input text to synthesize, SSML when textType is ssml.");
const TEXT_TYPE = z
  .enum(["ssml", "text"])
  .optional()
  .describe("Whether the input text is plain text or SSML.");
const VOICE_ID = z
  .string()
  .min(1)
  .max(64)
  .describe("Polly voice ID, for example Joanna or Matthew, as returned by describeVoices.");
const SAMPLE_RATE = z
  .string()
  .regex(/^\d{4,5}$/)
  .optional()
  .describe('Audio frequency in Hz: 8000, 16000, 22050 or 24000 for mp3/ogg_vorbis, 8000 or 16000 for pcm.');
const LEXICON_NAMES = z
  .array(LEXICON_NAME)
  .max(5)
  .optional()
  .describe("Pronunciation lexicons applied during synthesis when their language matches the voice.");
const SPEECH_MARK_TYPES = z
  .array(z.enum(["sentence", "ssml", "viseme", "word"]))
  .max(4)
  .optional()
  .describe("Kinds of speech marks returned for the input text.");
const S3_BUCKET = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z0-9][.-a-z0-9]{1,61}[a-z0-9]$/)
  .describe("Amazon S3 bucket that receives the synthesized output file.");
const S3_KEY_PREFIX = z
  .string()
  .max(800)
  .regex(/^[0-9a-zA-Z/!\-_.*'():;$@=+,?&]*$/)
  .optional()
  .describe("Amazon S3 key prefix for the output speech file.");
const SNS_TOPIC_ARN = z
  .string()
  .max(2048)
  .regex(/^arn:aws(-(cn|iso(-b)?|us-gov))?:sns:[a-z0-9_-]{1,50}:\d{12}:[a-zA-Z0-9_-]{1,256}$/)
  .optional()
  .describe("SNS topic ARN notified about the status of the synthesis task.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PollyClient) => Promise<unknown>;
}

type ToolCall = (client: PollyClient, input: JsonObject) => Promise<unknown>;

interface ToolMeta {
  readonly operationId: string;
  readonly summary: string;
  readonly shape: z.ZodRawShape;
  readonly call: ToolCall;
}

function toVoicesInput(input: JsonObject): DescribeVoicesInput {
  const params: DescribeVoicesInput = {};
  const engine = input.engine;
  if (engine !== undefined) {
    params.Engine = engine as DescribeVoicesInput["Engine"];
  }
  const languageCode = input.languageCode;
  if (languageCode !== undefined) {
    params.LanguageCode = String(languageCode);
  }
  const include = input.includeAdditionalLanguageCodes;
  if (include !== undefined) {
    params.IncludeAdditionalLanguageCodes = Boolean(include);
  }
  const nextToken = input.nextToken;
  if (nextToken !== undefined) {
    params.NextToken = String(nextToken);
  }
  return params;
}

function toSpeechInput(input: JsonObject): SynthesizeSpeechInput {
  const params: SynthesizeSpeechInput = {
    OutputFormat: input.outputFormat as SynthesizeSpeechInput["OutputFormat"],
    Text: String(input.text),
    VoiceId: String(input.voiceId),
  };
  const engine = input.engine;
  if (engine !== undefined) {
    params.Engine = engine as SynthesizeSpeechInput["Engine"];
  }
  const languageCode = input.languageCode;
  if (languageCode !== undefined) {
    params.LanguageCode = String(languageCode);
  }
  const lexiconNames = input.lexiconNames;
  if (Array.isArray(lexiconNames)) {
    params.LexiconNames = lexiconNames.map((name) => String(name));
  }
  const sampleRate = input.sampleRate;
  if (sampleRate !== undefined) {
    params.SampleRate = String(sampleRate);
  }
  const marks = input.speechMarkTypes;
  if (Array.isArray(marks)) {
    params.SpeechMarkTypes = marks as SynthesizeSpeechInput["SpeechMarkTypes"];
  }
  const textType = input.textType;
  if (textType !== undefined) {
    params.TextType = textType as SynthesizeSpeechInput["TextType"];
  }
  return params;
}

function toTaskInput(input: JsonObject): StartSpeechSynthesisTaskInput {
  const params: StartSpeechSynthesisTaskInput = {
    OutputFormat: input.outputFormat as StartSpeechSynthesisTaskInput["OutputFormat"],
    OutputS3BucketName: String(input.outputS3BucketName),
    Text: String(input.text),
    VoiceId: String(input.voiceId),
  };
  const engine = input.engine;
  if (engine !== undefined) {
    params.Engine = engine as StartSpeechSynthesisTaskInput["Engine"];
  }
  const languageCode = input.languageCode;
  if (languageCode !== undefined) {
    params.LanguageCode = String(languageCode);
  }
  const lexiconNames = input.lexiconNames;
  if (Array.isArray(lexiconNames)) {
    params.LexiconNames = lexiconNames.map((name) => String(name));
  }
  const keyPrefix = input.outputS3KeyPrefix;
  if (keyPrefix !== undefined) {
    params.OutputS3KeyPrefix = String(keyPrefix);
  }
  const sampleRate = input.sampleRate;
  if (sampleRate !== undefined) {
    params.SampleRate = String(sampleRate);
  }
  const topicArn = input.snsTopicArn;
  if (topicArn !== undefined) {
    params.SnsTopicArn = String(topicArn);
  }
  const marks = input.speechMarkTypes;
  if (Array.isArray(marks)) {
    params.SpeechMarkTypes = marks as StartSpeechSynthesisTaskInput["SpeechMarkTypes"];
  }
  const textType = input.textType;
  if (textType !== undefined) {
    params.TextType = textType as StartSpeechSynthesisTaskInput["TextType"];
  }
  return params;
}

const TOOL_META: ReadonlyArray<ToolMeta> = [
  {
    operationId: "DeleteLexicon",
    summary: "Deletes a stored pronunciation lexicon so it is no longer usable for synthesis.",
    shape: { lexiconName: LEXICON_NAME },
    call: (client, input) => client.deleteLexicon({ LexiconName: String(input.lexiconName) }),
  },
  {
    operationId: "GetLexicon",
    summary: "Returns the PLS content and metadata of a stored pronunciation lexicon.",
    shape: { lexiconName: LEXICON_NAME },
    call: (client, input) => client.getLexicon({ LexiconName: String(input.lexiconName) }),
  },
  {
    operationId: "PutLexicon",
    summary: "Stores a PLS pronunciation lexicon, overwriting any lexicon with the same name.",
    shape: {
      lexiconName: LEXICON_NAME,
      content: z
        .string()
        .min(1)
        .max(200_000)
        .describe("Content of the lexicon as PLS string data."),
    },
    call: (client, input) =>
      client.putLexicon({
        LexiconName: String(input.lexiconName),
        Content: String(input.content),
      }),
  },
  {
    operationId: "DescribeVoices",
    summary: "Lists the voices available for speech synthesis, optionally filtered by language.",
    shape: {
      engine: ENGINE,
      languageCode: LANGUAGE_CODE,
      includeAdditionalLanguageCodes: INCLUDE_ADDITIONAL_LANGUAGE_CODES,
      nextToken: NEXT_TOKEN,
    },
    call: (client, input) => client.describeVoices(toVoicesInput(input)),
  },
  {
    operationId: "GetSpeechSynthesisTask",
    summary: "Retrieves one speech synthesis task, including its status and S3 output link.",
    shape: { taskId: TASK_ID },
    call: (client, input) => client.getSpeechSynthesisTask({ TaskId: String(input.taskId) }),
  },
  {
    operationId: "ListLexicons",
    summary: "Lists the pronunciation lexicons stored in the region with their attributes.",
    shape: { nextToken: NEXT_TOKEN },
    call: (client, input) =>
      client.listLexicons(
        input.nextToken === undefined ? {} : { NextToken: String(input.nextToken) }
      ),
  },
  {
    operationId: "ListSpeechSynthesisTasks",
    summary: "Lists speech synthesis tasks ordered by creation date, filterable by status.",
    shape: { maxResults: MAX_RESULTS, nextToken: NEXT_TOKEN, status: TASK_STATUS },
    call: (client, input) =>
      client.listSpeechSynthesisTasks({
        MaxResults: input.maxResults === undefined ? undefined : Number(input.maxResults),
        NextToken: input.nextToken === undefined ? undefined : String(input.nextToken),
        Status: input.status as "scheduled" | "inProgress" | "completed" | "failed" | undefined,
      }),
  },
  {
    operationId: "StartSpeechSynthesisTask",
    summary: "Starts an asynchronous synthesis task that writes its audio output to S3.",
    shape: {
      engine: ENGINE,
      languageCode: LANGUAGE_CODE,
      lexiconNames: LEXICON_NAMES,
      outputFormat: OUTPUT_FORMAT,
      outputS3BucketName: S3_BUCKET,
      outputS3KeyPrefix: S3_KEY_PREFIX,
      sampleRate: SAMPLE_RATE,
      snsTopicArn: SNS_TOPIC_ARN,
      speechMarkTypes: SPEECH_MARK_TYPES,
      text: TEXT,
      textType: TEXT_TYPE,
      voiceId: VOICE_ID,
    },
    call: (client, input) => client.startSpeechSynthesisTask(toTaskInput(input)),
  },
  {
    operationId: "SynthesizeSpeech",
    summary: "Synthesizes plain text or SSML into a stream of audio bytes or speech marks.",
    shape: {
      engine: ENGINE,
      languageCode: LANGUAGE_CODE,
      lexiconNames: LEXICON_NAMES,
      outputFormat: OUTPUT_FORMAT,
      sampleRate: SAMPLE_RATE,
      speechMarkTypes: SPEECH_MARK_TYPES,
      text: TEXT,
      textType: TEXT_TYPE,
      voiceId: VOICE_ID,
    },
    call: (client, input) => client.synthesizeSpeech(toSpeechInput(input)),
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
    handler: (input: unknown, client?: PollyClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      return meta.call(client ?? getSharedClient(), parsed);
    },
  };
}

let sharedClient: PollyClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PollyClient {
  if (sharedClient === null) {
    sharedClient = new PollyClient();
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
  client?: PollyClient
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
