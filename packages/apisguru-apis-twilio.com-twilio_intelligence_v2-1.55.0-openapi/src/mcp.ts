/**
 * Semantic MCP server for the Twilio Intelligence API (v2).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { IntelligenceClient } from "./client";
import { IntelligenceClient as IntelligenceClientImpl } from "./client";

/** Twilio Account SID, e.g. `AC` followed by 32 hex characters. */
const accountSid = z
  .string()
  .regex(/^AC[0-9a-fA-F]{32}$/, "must be a 34 character Account SID starting with AC");

/** Twilio Service SID, e.g. `GA` followed by 32 hex characters. */
const serviceSidPattern = z
  .string()
  .regex(/^GA[0-9a-fA-F]{32}$/, "must be a 34 character Service SID starting with GA");

/** Twilio Transcript SID, e.g. `GT` followed by 32 hex characters. */
const transcriptSidPattern = z
  .string()
  .regex(/^GT[0-9a-fA-F]{32}$/, "must be a 34 character Transcript SID starting with GT");

/** Twilio Language Understanding operator SID, e.g. `LY` followed by 32 hex characters. */
const operatorSidPattern = z
  .string()
  .regex(/^LY[0-9a-fA-F]{32}$/, "must be a 34 character operator SID starting with LY");

/** Shared pagination query parameters. */
const paginationShape = {
  /** How many resources to return in each list page (1 - 1000, default 50). */
  PageSize: z.number().int().min(1).max(1000).optional(),
  /** The page index. This value is simply for client state. */
  Page: z.number().int().min(0).optional(),
  /** The page token, provided by the API. */
  PageToken: z.string().optional(),
};

/** HTTP method used by a Service webhook. */
const httpMethod = z.enum(["GET", "POST", "NULL"]);

/** Schema for tools that take no arguments. */
export const emptyInputSchema = z.object({}).strict();

/** Input schema for the Service list tool. */
export const listServiceSchema = z.object({ ...paginationShape }).strict();

/** Input schema for the Service create tool. */
export const createServiceSchema = z
  .object({
    /** Provides a unique and addressable name assigned by the developer. */
    UniqueName: z.string().min(1),
    /** Automatically redact PII from all transcripts made on this service. */
    AutoRedaction: z.boolean().optional(),
    /** Automatically transcribe all recordings made on the account. */
    AutoTranscribe: z.boolean().optional(),
    /** Allow Twilio to use customer data to improve its speech models. */
    DataLogging: z.boolean().optional(),
    /** Human readable description of this resource, up to 64 characters. */
    FriendlyName: z.string().optional(),
    /** The default language code of the audio. */
    LanguageCode: z.string().optional(),
    /** Automatically redact PII from all transcript media made on this service. */
    MediaRedaction: z.boolean().optional(),
    /** The HTTP method for the Webhook. One of `GET` or `POST`. */
    WebhookHttpMethod: httpMethod.optional(),
    /** The URL Twilio will request when executing the Webhook. */
    WebhookUrl: z.string().optional(),
  })
  .strict();

/** Input schema for the Service fetch and delete tools. */
export const serviceSidSchema = z.object({ Sid: serviceSidPattern }).strict();

/** Input schema for the Service update tool. */
export const updateServiceSchema = z
  .object({
    Sid: serviceSidPattern,
    AutoRedaction: z.boolean().optional(),
    AutoTranscribe: z.boolean().optional(),
    DataLogging: z.boolean().optional(),
    FriendlyName: z.string().optional(),
    LanguageCode: z.string().optional(),
    MediaRedaction: z.boolean().optional(),
    UniqueName: z.string().min(1).optional(),
    WebhookHttpMethod: httpMethod.optional(),
    WebhookUrl: z.string().optional(),
    /** Optimistic concurrency header; the update is rejected when it does not match. */
    IfMatch: z.string().optional(),
  })
  .strict();

/** Input schema for the Transcript list tool. */
export const listTranscriptSchema = z
  .object({
    ServiceSid: serviceSidPattern.optional(),
    BeforeStartTime: z.string().optional(),
    AfterStartTime: z.string().optional(),
    BeforeDateCreated: z.string().optional(),
    AfterDateCreated: z.string().optional(),
    Status: z.string().optional(),
    LanguageCode: z.string().optional(),
    SourceSid: z.string().optional(),
    ...paginationShape,
  })
  .strict();

/** Input schema for the Transcript create tool. */
export const createTranscriptSchema = z
  .object({
    ServiceSid: serviceSidPattern,
    /** JSON object describing Media Channel including Source and Participants. */
    Channel: z.record(z.unknown()),
    /** Client provided metadata, maximum of 64 double-byte UTF8 characters. */
    CustomerKey: z.string().optional(),
    /** ISO 8601 timestamp of when the Transcript's media started. */
    MediaStartTime: z.string().optional(),
  })
  .strict();

/** Input schema for the Transcript fetch and delete tools. */
export const transcriptSidSchema = z.object({ Sid: transcriptSidPattern }).strict();

/** Input schema for the media fetch tool. */
export const fetchMediaSchema = z
  .object({
    Sid: transcriptSidPattern,
    /** Grant access to PII redacted/unredacted media. */
    Redacted: z.boolean().optional(),
  })
  .strict();

/** Input schema for the operator result list tool. */
export const listOperatorResultSchema = z
  .object({
    TranscriptSid: transcriptSidPattern,
    Redacted: z.boolean().optional(),
    ...paginationShape,
  })
  .strict();

/** Input schema for the operator result fetch tool. */
export const fetchOperatorResultSchema = z
  .object({
    TranscriptSid: transcriptSidPattern,
    OperatorSid: operatorSidPattern,
    Redacted: z.boolean().optional(),
  })
  .strict();

/** Input schema for the sentence list tool. */
export const listSentenceSchema = z
  .object({
    TranscriptSid: transcriptSidPattern,
    Redacted: z.boolean().optional(),
    ...paginationShape,
  })
  .strict();

/** Re-exported Account SID schema for callers building their own tools. */
export const accountSidSchema = accountSid;

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: IntelligenceClient, args: unknown) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "list_service",
    description: "Retrieves a list of all Intelligence Services for an account, one page at a time.",
    method: "GET",
    path: "/v2/Services",
    operationId: "ListService",
    inputSchema: listServiceSchema,
    handler: async (client, args) => client.listService(listServiceSchema.parse(args)),
  },
  {
    name: "create_service",
    description:
      "Creates a new Intelligence Service for the account, optionally configuring auto transcription, PII redaction and a webhook.",
    method: "POST",
    path: "/v2/Services",
    operationId: "CreateService",
    inputSchema: createServiceSchema,
    handler: async (client, args) => client.createService(createServiceSchema.parse(args)),
  },
  {
    name: "delete_service",
    description: "Deletes a specific Intelligence Service identified by its Service SID.",
    method: "DELETE",
    path: "/v2/Services/{Sid}",
    operationId: "DeleteService",
    inputSchema: serviceSidSchema,
    handler: async (client, args) => {
      const { Sid } = serviceSidSchema.parse(args);
      await client.deleteService(Sid);
      return { deleted: true, sid: Sid };
    },
  },
  {
    name: "fetch_service",
    description: "Fetches a specific Intelligence Service by its Service SID.",
    method: "GET",
    path: "/v2/Services/{Sid}",
    operationId: "FetchService",
    inputSchema: serviceSidSchema,
    handler: async (client, args) => client.fetchService(serviceSidSchema.parse(args).Sid),
  },
  {
    name: "update_service",
    description:
      "Updates a specific Intelligence Service. Supports the If-Match header for optimistic concurrency.",
    method: "POST",
    path: "/v2/Services/{Sid}",
    operationId: "UpdateService",
    inputSchema: updateServiceSchema,
    handler: async (client, args) => {
      const { Sid, IfMatch, ...rest } = updateServiceSchema.parse(args);
      return client.updateService(Sid, rest, IfMatch ? { headers: { "If-Match": IfMatch } } : undefined);
    },
  },
  {
    name: "list_transcript",
    description:
      "Retrieves a page of Transcripts for a service, filterable by start time, creation date, status, language and source SID.",
    method: "GET",
    path: "/v2/Transcripts",
    operationId: "ListTranscript",
    inputSchema: listTranscriptSchema,
    handler: async (client, args) => client.listTranscript(listTranscriptSchema.parse(args)),
  },
  {
    name: "create_transcript",
    description:
      "Creates a new Transcript for a Service from a media channel description and optional client metadata.",
    method: "POST",
    path: "/v2/Transcripts",
    operationId: "CreateTranscript",
    inputSchema: createTranscriptSchema,
    handler: async (client, args) => client.createTranscript(createTranscriptSchema.parse(args)),
  },
  {
    name: "delete_transcript",
    description: "Deletes a specific Transcript identified by its Transcript SID.",
    method: "DELETE",
    path: "/v2/Transcripts/{Sid}",
    operationId: "DeleteTranscript",
    inputSchema: transcriptSidSchema,
    handler: async (client, args) => {
      const { Sid } = transcriptSidSchema.parse(args);
      await client.deleteTranscript(Sid);
      return { deleted: true, sid: Sid };
    },
  },
  {
    name: "fetch_transcript",
    description: "Fetches a specific Transcript by its Transcript SID.",
    method: "GET",
    path: "/v2/Transcripts/{Sid}",
    operationId: "FetchTranscript",
    inputSchema: transcriptSidSchema,
    handler: async (client, args) => client.fetchTranscript(transcriptSidSchema.parse(args).Sid),
  },
  {
    name: "fetch_media",
    description:
      "Returns download URLs for a Transcript's media when available, optionally restricted to redacted media.",
    method: "GET",
    path: "/v2/Transcripts/{Sid}/Media",
    operationId: "FetchMedia",
    inputSchema: fetchMediaSchema,
    handler: async (client, args) => {
      const { Sid, ...rest } = fetchMediaSchema.parse(args);
      return client.fetchMedia(Sid, rest);
    },
  },
  {
    name: "list_operator_result",
    description:
      "Retrieves a page of Language Understanding Operator Results for a Transcript.",
    method: "GET",
    path: "/v2/Transcripts/{TranscriptSid}/OperatorResults",
    operationId: "ListOperatorResult",
    inputSchema: listOperatorResultSchema,
    handler: async (client, args) => {
      const { TranscriptSid, ...rest } = listOperatorResultSchema.parse(args);
      return client.listOperatorResult(TranscriptSid, rest);
    },
  },
  {
    name: "fetch_operator_result",
    description:
      "Fetches a specific Language Understanding Operator Result for a Transcript by operator SID.",
    method: "GET",
    path: "/v2/Transcripts/{TranscriptSid}/OperatorResults/{OperatorSid}",
    operationId: "FetchOperatorResult",
    inputSchema: fetchOperatorResultSchema,
    handler: async (client, args) => {
      const { TranscriptSid, OperatorSid, ...rest } = fetchOperatorResultSchema.parse(args);
      return client.fetchOperatorResult(TranscriptSid, OperatorSid, rest);
    },
  },
  {
    name: "list_sentence",
    description: "Retrieves a page of Sentences for a Transcript, optionally redacted for PII.",
    method: "GET",
    path: "/v2/Transcripts/{TranscriptSid}/Sentences",
    operationId: "ListSentence",
    inputSchema: listSentenceSchema,
    handler: async (client, args) => {
      const { TranscriptSid, ...rest } = listSentenceSchema.parse(args);
      return client.listSentence(TranscriptSid, rest);
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(
  client: IntelligenceClient,
  name: string,
  args: unknown,
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: IntelligenceClient = new IntelligenceClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
