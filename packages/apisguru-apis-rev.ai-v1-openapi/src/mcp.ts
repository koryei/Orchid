import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Rev.ai Speech-To-Text API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rev.ai-v1-openapi";
const SERVER_VERSION = "0.0.1";

const jobIdSchema = z
  .string()
  .min(1)
  .regex(/^[^/\\]+$/, "Job id must not contain path separators")
  .refine((value) => !value.includes(".."), "Job id must not contain path traversal")
  .describe("Rev.ai job id, e.g. Umx5c6F7pH7r");

const emptySchema = z.object({}).strict();

const accountSchema = emptySchema;

const listJobsSchema = z
  .object({
    limit: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Limits the number of jobs returned, default is 100, max is 1000"),
    starting_after: z
      .string()
      .min(1)
      .optional()
      .describe("Returns jobs submitted before the job with this id, exclusive"),
  })
  .strict();

const customVocabularySchema = z
  .object({
    phrases: z.array(z.string().min(1)).min(1).max(6000).describe("Phrases to bias recognition toward"),
  })
  .strict();

const submitJobSchema = z
  .object({
    media_url: z
      .string()
      .url()
      .max(2048)
      .optional()
      .describe("Direct download media url; required unless a local file is uploaded"),
    metadata: z.string().max(512).optional().describe("Optional metadata stored with the job"),
    callback_url: z.string().url().optional().describe("Webhook invoked when processing completes"),
    language: z
      .enum([
        "en",
        "ar",
        "bg",
        "ca",
        "cmn",
        "cs",
        "da",
        "de",
        "el",
        "es",
        "fi",
        "fr",
        "hi",
        "hr",
        "hu",
        "it",
        "ja",
        "ko",
        "lt",
        "lv",
        "ms",
        "nl",
        "no",
        "pl",
        "pt",
        "ro",
        "ru",
        "sk",
        "sl",
        "sv",
        "tr",
      ])
      .optional()
      .describe("ISO 639 language code of the audio, defaults to en"),
    skip_diarization: z.boolean().optional().describe("Skip speaker diarization"),
    skip_punctuation: z.boolean().optional().describe("Skip punctuation elements"),
    remove_disfluencies: z.boolean().optional().describe("Remove 'ums' and 'uhs'"),
    filter_profanity: z.boolean().optional().describe("Mask profane words"),
    speaker_channels_count: z
      .number()
      .int()
      .min(1)
      .max(8)
      .optional()
      .describe("Total number of unique speaker channels in the audio"),
    delete_after_seconds: z
      .number()
      .int()
      .min(0)
      .max(2_592_000)
      .optional()
      .describe("Seconds after completion when the job is auto-deleted"),
    custom_vocabulary_id: z.string().min(1).optional().describe("Id of a pre-completed custom vocabulary"),
    custom_vocabularies: z
      .array(customVocabularySchema)
      .min(1)
      .max(50)
      .optional()
      .describe("Inline custom vocabulary phrase collections"),
  })
  .strict();

const jobByIdSchema = z.object({ id: jobIdSchema }).strict();

const captionsSchema = z
  .object({
    id: jobIdSchema,
    accept: z
      .enum(["application/x-subrip", "text/vtt"])
      .optional()
      .describe("Caption output MIME type, SRT by default"),
    speaker_channel: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Channel of the job output to caption"),
  })
  .strict();

const transcriptSchema = z
  .object({
    id: jobIdSchema,
    accept: z
      .enum(["application/vnd.rev.transcript.v1.0+json", "text/plain"])
      .optional()
      .describe("Transcript output MIME type, Rev JSON by default"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (typeof data === "string") {
    return { content: [{ type: "text", text: data }] };
  }
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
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

function submitPayload(parsed: z.infer<typeof submitJobSchema>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined) {
      payload[key] = value;
    }
  }
  return payload;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_account",
      description: "Get the developer's Rev.ai account information from GET /account.",
      method: "GET",
      path: "/account",
      operationId: "GetAccount",
      inputSchema: accountSchema,
      handler: (input) => run(accountSchema, input, async () => client.getAccount()),
    },
    {
      name: "get_list_of_jobs",
      description:
        "List transcription jobs submitted within the last 30 days in reverse chronological order from GET /jobs.",
      method: "GET",
      path: "/jobs",
      operationId: "GetListOfJobs",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(listJobsSchema, input, async (parsed) =>
          client.getListOfJobs({ limit: parsed.limit, starting_after: parsed.starting_after })
        ),
    },
    {
      name: "submit_transcription_job",
      description:
        "Start an asynchronous speech-to-text job for a media file from POST /jobs, either by media url or by job options.",
      method: "POST",
      path: "/jobs",
      operationId: "SubmitTranscriptionJob",
      inputSchema: submitJobSchema,
      handler: (input) =>
        run(submitJobSchema, input, async (parsed) => client.submitTranscriptionJob(submitPayload(parsed))),
    },
    {
      name: "get_job_by_id",
      description: "Return information about a single transcription job from GET /jobs/{id}.",
      method: "GET",
      path: "/jobs/{id}",
      operationId: "GetJobById",
      inputSchema: jobByIdSchema,
      handler: (input) => run(jobByIdSchema, input, async (parsed) => client.getJobById(parsed.id)),
    },
    {
      name: "delete_job_by_id",
      description:
        "Permanently delete a completed transcription job and all of its media and transcript data via DELETE /jobs/{id}.",
      method: "DELETE",
      path: "/jobs/{id}",
      operationId: "DeleteJobById",
      inputSchema: jobByIdSchema,
      handler: (input) =>
        run(jobByIdSchema, input, async (parsed) => {
          await client.deleteJobById(parsed.id);
          return { deleted: parsed.id };
        }),
    },
    {
      name: "get_captions",
      description: "Return SRT or VTT captions for a completed transcription job from GET /jobs/{id}/captions.",
      method: "GET",
      path: "/jobs/{id}/captions",
      operationId: "GetCaptions",
      inputSchema: captionsSchema,
      handler: (input) =>
        run(captionsSchema, input, async (parsed) =>
          client.getCaptions(parsed.id, { accept: parsed.accept, speaker_channel: parsed.speaker_channel })
        ),
    },
    {
      name: "get_transcript_by_id",
      description:
        "Return the Rev JSON or plaintext transcript of a completed transcription job from GET /jobs/{id}/transcript.",
      method: "GET",
      path: "/jobs/{id}/transcript",
      operationId: "GetTranscriptById",
      inputSchema: transcriptSchema,
      handler: (input) =>
        run(transcriptSchema, input, async (parsed) =>
          client.getTranscriptById(parsed.id, { accept: parsed.accept })
        ),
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
