import { z } from "zod";
import {
  ApiError,
  AutopilotClient,
  type ClientOptions,
  type HttpMethod,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the Twilio Autopilot API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_autopilot_v1-1.53.0-openapi";
const SERVER_VERSION = "1.53.0";

/** Hard ceilings that keep hostile payloads from exhausting the worker. */
export const MAX_STRING_LENGTH = 4096;
export const MAX_PAYLOAD_BYTES = 16_384;
export const MAX_PAYLOAD_DEPTH = 6;
export const MAX_PAYLOAD_NODES = 256;

const shortText = z.string().max(MAX_STRING_LENGTH);
const sid = z.string().min(1).max(34).describe("Twilio resource SID or unique name");
const pageSize = z.number().int().min(1).max(1000).optional().describe("Resources per page, default 50, max 1000");
const page = z.number().int().min(0).optional().describe("Page index used for client state");
const pageToken = shortText.optional().describe("Page token provided by the API");
const language = shortText.optional().describe("ISO language-country tag such as en-US");

/** Nesting depth of a JSON-like value (scalars are depth 0). */
export function payloadDepth(value: unknown, depth = 0): number {
  if (depth > MAX_PAYLOAD_DEPTH) {
    return depth;
  }
  if (Array.isArray(value)) {
    let max = depth;
    for (const item of value) {
      max = Math.max(max, payloadDepth(item, depth + 1));
    }
    return max;
  }
  if (value !== null && typeof value === "object") {
    let max = depth;
    for (const item of Object.values(value as Record<string, unknown>)) {
      max = Math.max(max, payloadDepth(item, depth + 1));
    }
    return max;
  }
  return depth;
}

/** Number of nodes in a JSON-like value. */
export function payloadNodes(value: unknown): number {
  if (Array.isArray(value)) {
    return 1 + value.reduce<number>((sum, item) => sum + payloadNodes(item), 0);
  }
  if (value !== null && typeof value === "object") {
    return (
      1 +
      Object.values(value as Record<string, unknown>).reduce<number>(
        (sum, item) => sum + payloadNodes(item),
        0
      )
    );
  }
  return 1;
}

/**
 * Structured JSON payload guard: bounded depth, bounded node count and a
 * bounded serialised size, so a deeply nested or oversized document is
 * refused instead of being walked without limit.
 */
export function safeJsonPayload(value: unknown): boolean {
  if (payloadDepth(value) > MAX_PAYLOAD_DEPTH) {
    return false;
  }
  if (payloadNodes(value) > MAX_PAYLOAD_NODES) {
    return false;
  }
  const serialized = JSON.stringify(value);
  return serialized === undefined || serialized.length <= MAX_PAYLOAD_BYTES;
}

const jsonish = z
  .union([z.string().max(MAX_PAYLOAD_BYTES), z.record(z.unknown()), z.array(z.unknown())])
  .refine(safeJsonPayload, {
    message: `JSON payload must be at most ${MAX_PAYLOAD_BYTES} bytes, depth ${MAX_PAYLOAD_DEPTH} and ${MAX_PAYLOAD_NODES} nodes`,
  })
  .optional()
  .describe("JSON payload, accepted as a raw string or a structured value");

const pageShape = { PageSize: pageSize, Page: page, PageToken: pageToken };

const createAssistantShape = {
  CallbackEvents: shortText.optional().describe("Reserved callback events value"),
  CallbackUrl: shortText.optional().describe("Reserved callback URL"),
  Defaults: jsonish,
  FriendlyName: z.string().max(255).optional().describe("Human readable description, up to 255 chars"),
  LogQueries: z.boolean().optional().describe("Whether queries are logged after training"),
  StyleSheet: jsonish,
  UniqueName: z.string().max(64).optional().describe("Application defined unique identifier"),
};

const updateAssistantShape = {
  ...createAssistantShape,
  DevelopmentStage: shortText.optional().describe("String describing the state of the assistant"),
};

const fieldTypeShape = {
  FriendlyName: z.string().max(255).optional().describe("Human readable description, up to 255 chars"),
  UniqueName: z.string().max(64).optional().describe("Application defined unique identifier"),
};

const fieldValueShape = {
  Language: shortText.optional().describe("ISO language-country tag of the value"),
  SynonymOf: shortText.optional().describe("Word the field value is a synonym of"),
  Value: shortText.optional().describe("Field value data"),
};

const taskShape = {
  Actions: jsonish,
  ActionsUrl: shortText.optional().describe("URL from which the Assistant can fetch actions"),
  FriendlyName: z.string().max(255).optional().describe("Human readable description, up to 255 chars"),
  UniqueName: z.string().max(64).optional().describe("Application defined unique identifier"),
};

const sampleShape = {
  Language: shortText.optional().describe("ISO language-country tag of the sample"),
  SourceChannel: shortText
    .optional()
    .describe("Channel the sample was captured from: voice, sms, chat, alexa, google-assistant or slack"),
  TaggedText: shortText.optional().describe("Example utterance, may contain field tag blocks"),
};

const webhookShape = {
  Events: shortText.optional().describe("Space separated events this webhook subscribes to"),
  UniqueName: z.string().max(64).optional().describe("Application defined unique identifier"),
  WebhookMethod: shortText.optional().describe("HTTP method used when calling the webhook URL"),
  WebhookUrl: shortText.optional().describe("URL associated with this webhook"),
};

/** Flatten a parsed tool input into a query or form bag, dropping omitted keys. */
function bag(input: object, omit: readonly string[] = []): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(input)) {
    if (omit.includes(key) || value === undefined || value === null) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (typeof value === "object") {
      out[key] = JSON.stringify(value);
    }
  }
  return out;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Secrets registered with the server; always stripped from tool output. */
const secrets = new Set<string>();

/** Register a credential so it is redacted from every tool result. */
export function registerSecret(value: string | undefined): void {
  if (value !== undefined && value.length >= 4) {
    secrets.add(value);
  }
}

/** Replace every registered secret and any basic-auth blob in a message. */
export function redact(message: string): string {
  let out = message;
  for (const secret of secrets) {
    out = out.split(secret).join("[redacted]");
  }
  return out
    .replace(/Basic\s+[A-Za-z0-9+/=]+/gi, "Basic [redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/("(?:auth_?token|password|secret|token)"\s*:\s*")[^"]*"/gi, '$1[redacted]"');
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redact(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
        parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ")
      )
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly call: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(
  def: ToolDefinition<Schema>
): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input) => run(def.schema, input, def.call),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AutopilotClient): readonly McpTool[] {
  return [
    defineTool({
      name: "list_assistant",
      description: "List the Assistant resources of the account, optionally paged.",
      method: "GET",
      path: "/v1/Assistants",
      operationId: "ListAssistant",
      schema: z.object({ ...pageShape }).strict(),
      call: (i) => client.listAssistant(bag(i)),
    }),
    defineTool({
      name: "create_assistant",
      description: "Create a new Assistant for the account.",
      method: "POST",
      path: "/v1/Assistants",
      operationId: "CreateAssistant",
      schema: z.object({ ...createAssistantShape }).strict(),
      call: (i) => client.createAssistant(bag(i)),
    }),
    defineTool({
      name: "update_restore_assistant",
      description: "Restore a previously deleted Assistant from its backup.",
      method: "POST",
      path: "/v1/Assistants/Restore",
      operationId: "UpdateRestoreAssistant",
      schema: z
        .object({ Assistant: z.string().min(1).max(34).describe("SID or unique name of the Assistant to restore") })
        .strict(),
      call: (i) => client.updateRestoreAssistant(bag(i)),
    }),
    defineTool({
      name: "fetch_defaults",
      description: "Fetch the default task links of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Defaults",
      operationId: "FetchDefaults",
      schema: z.object({ AssistantSid: sid }).strict(),
      call: (i) => client.fetchDefaults(i.AssistantSid),
    }),
    defineTool({
      name: "update_defaults",
      description: "Update the default task links of an Assistant.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Defaults",
      operationId: "UpdateDefaults",
      schema: z.object({ AssistantSid: sid, Defaults: jsonish }).strict(),
      call: (i) => client.updateDefaults(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "fetch_dialogue",
      description: "Fetch a single Dialogue of an Assistant by SID.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Dialogues/{Sid}",
      operationId: "FetchDialogue",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.fetchDialogue(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "list_field_type",
      description: "List the custom FieldType resources of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/FieldTypes",
      operationId: "ListFieldType",
      schema: z.object({ AssistantSid: sid, ...pageShape }).strict(),
      call: (i) => client.listFieldType(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "create_field_type",
      description: "Create a custom FieldType under an Assistant.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/FieldTypes",
      operationId: "CreateFieldType",
      schema: z.object({ AssistantSid: sid, ...fieldTypeShape }).strict(),
      call: (i) => client.createFieldType(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "list_field_value",
      description: "List the values of a FieldType, optionally filtered by language.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues",
      operationId: "ListFieldValue",
      schema: z.object({ AssistantSid: sid, FieldTypeSid: sid, Language: language, ...pageShape }).strict(),
      call: (i) =>
        client.listFieldValue(i.AssistantSid, i.FieldTypeSid, bag(i, ["AssistantSid", "FieldTypeSid"])),
    }),
    defineTool({
      name: "create_field_value",
      description: "Create a value for a FieldType.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues",
      operationId: "CreateFieldValue",
      schema: z.object({ AssistantSid: sid, FieldTypeSid: sid, ...fieldValueShape }).strict(),
      call: (i) =>
        client.createFieldValue(i.AssistantSid, i.FieldTypeSid, bag(i, ["AssistantSid", "FieldTypeSid"])),
    }),
    defineTool({
      name: "delete_field_value",
      description: "Delete a FieldValue from a FieldType.",
      method: "DELETE",
      path: "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}",
      operationId: "DeleteFieldValue",
      schema: z.object({ AssistantSid: sid, FieldTypeSid: sid, Sid: sid }).strict(),
      call: (i) => client.deleteFieldValue(i.AssistantSid, i.FieldTypeSid, i.Sid),
    }),
    defineTool({
      name: "fetch_field_value",
      description: "Fetch one FieldValue of a FieldType.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}",
      operationId: "FetchFieldValue",
      schema: z.object({ AssistantSid: sid, FieldTypeSid: sid, Sid: sid }).strict(),
      call: (i) => client.fetchFieldValue(i.AssistantSid, i.FieldTypeSid, i.Sid),
    }),
    defineTool({
      name: "delete_field_type",
      description: "Delete a custom FieldType from an Assistant.",
      method: "DELETE",
      path: "/v1/Assistants/{AssistantSid}/FieldTypes/{Sid}",
      operationId: "DeleteFieldType",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.deleteFieldType(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "fetch_field_type",
      description: "Fetch one custom FieldType of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/FieldTypes/{Sid}",
      operationId: "FetchFieldType",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.fetchFieldType(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "update_field_type",
      description: "Update the friendly or unique name of a FieldType.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/FieldTypes/{Sid}",
      operationId: "UpdateFieldType",
      schema: z.object({ AssistantSid: sid, Sid: sid, ...fieldTypeShape }).strict(),
      call: (i) => client.updateFieldType(i.AssistantSid, i.Sid, bag(i, ["AssistantSid", "Sid"])),
    }),
    defineTool({
      name: "list_model_build",
      description: "List the ModelBuild resources of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/ModelBuilds",
      operationId: "ListModelBuild",
      schema: z.object({ AssistantSid: sid, ...pageShape }).strict(),
      call: (i) => client.listModelBuild(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "create_model_build",
      description: "Trigger a new model build for an Assistant.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/ModelBuilds",
      operationId: "CreateModelBuild",
      schema: z
        .object({
          AssistantSid: sid,
          StatusCallback: shortText.optional().describe("URL called with POST status updates"),
          UniqueName: z.string().max(64).optional().describe("Application defined unique identifier"),
        })
        .strict(),
      call: (i) => client.createModelBuild(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "delete_model_build",
      description: "Delete a ModelBuild of an Assistant.",
      method: "DELETE",
      path: "/v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}",
      operationId: "DeleteModelBuild",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.deleteModelBuild(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "fetch_model_build",
      description: "Fetch one ModelBuild of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}",
      operationId: "FetchModelBuild",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.fetchModelBuild(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "update_model_build",
      description: "Update the unique name of a ModelBuild.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}",
      operationId: "UpdateModelBuild",
      schema: z
        .object({
          AssistantSid: sid,
          Sid: sid,
          UniqueName: z.string().max(64).optional().describe("Application defined unique identifier"),
        })
        .strict(),
      call: (i) => client.updateModelBuild(i.AssistantSid, i.Sid, bag(i, ["AssistantSid", "Sid"])),
    }),
    defineTool({
      name: "list_query",
      description: "List Query resources of an Assistant with language, model build, status and dialogue filters.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Queries",
      operationId: "ListQuery",
      schema: z
        .object({
          AssistantSid: sid,
          Language: language,
          ModelBuild: shortText.optional().describe("SID or unique name of the ModelBuild"),
          Status: shortText.optional().describe("pending-review, reviewed or discarded"),
          DialogueSid: shortText.optional().describe("SID of the Dialogue"),
          ...pageShape,
        })
        .strict(),
      call: (i) => client.listQuery(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "create_query",
      description: "Submit a natural language query to an Assistant.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Queries",
      operationId: "CreateQuery",
      schema: z
        .object({
          AssistantSid: sid,
          Language: z.string().min(1).max(35).describe("ISO language-country tag such as en-US"),
          ModelBuild: shortText.optional().describe("SID or unique name of the ModelBuild to query"),
          Query: z.string().min(1).max(2048).describe("End user natural language input, up to 2048 characters"),
          Tasks: shortText.optional().describe("Comma separated task unique names limiting the query"),
        })
        .strict(),
      call: (i) => client.createQuery(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "delete_query",
      description: "Delete a Query of an Assistant.",
      method: "DELETE",
      path: "/v1/Assistants/{AssistantSid}/Queries/{Sid}",
      operationId: "DeleteQuery",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.deleteQuery(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "fetch_query",
      description: "Fetch one Query of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Queries/{Sid}",
      operationId: "FetchQuery",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.fetchQuery(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "update_query",
      description: "Update the status or sample reference of a Query.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Queries/{Sid}",
      operationId: "UpdateQuery",
      schema: z
        .object({
          AssistantSid: sid,
          Sid: sid,
          SampleSid: shortText.optional().describe("SID of the Sample created from the query"),
          Status: shortText.optional().describe("pending-review, reviewed or discarded"),
        })
        .strict(),
      call: (i) => client.updateQuery(i.AssistantSid, i.Sid, bag(i, ["AssistantSid", "Sid"])),
    }),
    defineTool({
      name: "fetch_style_sheet",
      description: "Fetch the style sheet JSON of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/StyleSheet",
      operationId: "FetchStyleSheet",
      schema: z.object({ AssistantSid: sid }).strict(),
      call: (i) => client.fetchStyleSheet(i.AssistantSid),
    }),
    defineTool({
      name: "update_style_sheet",
      description: "Update the style sheet JSON of an Assistant.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/StyleSheet",
      operationId: "UpdateStyleSheet",
      schema: z.object({ AssistantSid: sid, StyleSheet: jsonish }).strict(),
      call: (i) => client.updateStyleSheet(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "list_task",
      description: "List the Task resources of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Tasks",
      operationId: "ListTask",
      schema: z.object({ AssistantSid: sid, ...pageShape }).strict(),
      call: (i) => client.listTask(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "create_task",
      description: "Create a Task under an Assistant.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Tasks",
      operationId: "CreateTask",
      schema: z
        .object({ AssistantSid: sid, ...taskShape, UniqueName: z.string().min(1).max(64) })
        .strict(),
      call: (i) => client.createTask(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "delete_task",
      description: "Delete a Task of an Assistant.",
      method: "DELETE",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{Sid}",
      operationId: "DeleteTask",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.deleteTask(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "fetch_task",
      description: "Fetch one Task of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{Sid}",
      operationId: "FetchTask",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.fetchTask(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "update_task",
      description: "Update the actions or names of a Task.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{Sid}",
      operationId: "UpdateTask",
      schema: z.object({ AssistantSid: sid, Sid: sid, ...taskShape }).strict(),
      call: (i) => client.updateTask(i.AssistantSid, i.Sid, bag(i, ["AssistantSid", "Sid"])),
    }),
    defineTool({
      name: "fetch_task_actions",
      description: "Fetch the JSON actions of a Task.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions",
      operationId: "FetchTaskActions",
      schema: z.object({ AssistantSid: sid, TaskSid: sid }).strict(),
      call: (i) => client.fetchTaskActions(i.AssistantSid, i.TaskSid),
    }),
    defineTool({
      name: "update_task_actions",
      description: "Update the JSON actions of a Task.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions",
      operationId: "UpdateTaskActions",
      schema: z.object({ AssistantSid: sid, TaskSid: sid, Actions: jsonish }).strict(),
      call: (i) => client.updateTaskActions(i.AssistantSid, i.TaskSid, bag(i, ["AssistantSid", "TaskSid"])),
    }),
    defineTool({
      name: "list_field",
      description: "List the Field resources of a Task.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields",
      operationId: "ListField",
      schema: z.object({ AssistantSid: sid, TaskSid: sid, ...pageShape }).strict(),
      call: (i) => client.listField(i.AssistantSid, i.TaskSid, bag(i, ["AssistantSid", "TaskSid"])),
    }),
    defineTool({
      name: "create_field",
      description: "Create a Field on a Task.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields",
      operationId: "CreateField",
      schema: z
        .object({
          AssistantSid: sid,
          TaskSid: sid,
          FieldType: z.string().min(1).max(64).describe("Built-in field type, or unique name or SID of a custom one"),
          UniqueName: z.string().min(1).max(64).describe("Application defined unique identifier"),
        })
        .strict(),
      call: (i) => client.createField(i.AssistantSid, i.TaskSid, bag(i, ["AssistantSid", "TaskSid"])),
    }),
    defineTool({
      name: "delete_field",
      description: "Delete a Field from a Task.",
      method: "DELETE",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}",
      operationId: "DeleteField",
      schema: z.object({ AssistantSid: sid, TaskSid: sid, Sid: sid }).strict(),
      call: (i) => client.deleteField(i.AssistantSid, i.TaskSid, i.Sid),
    }),
    defineTool({
      name: "fetch_field",
      description: "Fetch one Field of a Task.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}",
      operationId: "FetchField",
      schema: z.object({ AssistantSid: sid, TaskSid: sid, Sid: sid }).strict(),
      call: (i) => client.fetchField(i.AssistantSid, i.TaskSid, i.Sid),
    }),
    defineTool({
      name: "list_sample",
      description: "List the Sample resources of a Task, optionally filtered by language.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples",
      operationId: "ListSample",
      schema: z.object({ AssistantSid: sid, TaskSid: sid, Language: language, ...pageShape }).strict(),
      call: (i) => client.listSample(i.AssistantSid, i.TaskSid, bag(i, ["AssistantSid", "TaskSid"])),
    }),
    defineTool({
      name: "create_sample",
      description: "Create a Sample utterance for a Task.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples",
      operationId: "CreateSample",
      schema: z
        .object({
          AssistantSid: sid,
          TaskSid: sid,
          Language: z.string().min(1).max(35).describe("ISO language-country tag of the sample"),
          SourceChannel: shortText.optional().describe("Channel the sample was captured from"),
          TaggedText: z.string().min(1).max(MAX_STRING_LENGTH).describe("Example utterance, may contain field tag blocks"),
        })
        .strict(),
      call: (i) => client.createSample(i.AssistantSid, i.TaskSid, bag(i, ["AssistantSid", "TaskSid"])),
    }),
    defineTool({
      name: "delete_sample",
      description: "Delete a Sample from a Task.",
      method: "DELETE",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}",
      operationId: "DeleteSample",
      schema: z.object({ AssistantSid: sid, TaskSid: sid, Sid: sid }).strict(),
      call: (i) => client.deleteSample(i.AssistantSid, i.TaskSid, i.Sid),
    }),
    defineTool({
      name: "fetch_sample",
      description: "Fetch one Sample of a Task.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}",
      operationId: "FetchSample",
      schema: z.object({ AssistantSid: sid, TaskSid: sid, Sid: sid }).strict(),
      call: (i) => client.fetchSample(i.AssistantSid, i.TaskSid, i.Sid),
    }),
    defineTool({
      name: "update_sample",
      description: "Update the language, channel or text of a Sample.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}",
      operationId: "UpdateSample",
      schema: z.object({ AssistantSid: sid, TaskSid: sid, Sid: sid, ...sampleShape }).strict(),
      call: (i) =>
        client.updateSample(i.AssistantSid, i.TaskSid, i.Sid, bag(i, ["AssistantSid", "TaskSid", "Sid"])),
    }),
    defineTool({
      name: "fetch_task_statistics",
      description: "Fetch sample and field counts for a Task.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Statistics",
      operationId: "FetchTaskStatistics",
      schema: z.object({ AssistantSid: sid, TaskSid: sid }).strict(),
      call: (i) => client.fetchTaskStatistics(i.AssistantSid, i.TaskSid),
    }),
    defineTool({
      name: "list_webhook",
      description: "List the Webhook resources of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Webhooks",
      operationId: "ListWebhook",
      schema: z.object({ AssistantSid: sid, ...pageShape }).strict(),
      call: (i) => client.listWebhook(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "create_webhook",
      description: "Create a Webhook for an Assistant.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Webhooks",
      operationId: "CreateWebhook",
      schema: z
        .object({
          AssistantSid: sid,
          ...webhookShape,
          Events: z.string().min(1).max(MAX_STRING_LENGTH),
          UniqueName: z.string().min(1).max(64),
          WebhookUrl: z.string().min(1).max(MAX_STRING_LENGTH),
        })
        .strict(),
      call: (i) => client.createWebhook(i.AssistantSid, bag(i, ["AssistantSid"])),
    }),
    defineTool({
      name: "delete_webhook",
      description: "Delete a Webhook of an Assistant.",
      method: "DELETE",
      path: "/v1/Assistants/{AssistantSid}/Webhooks/{Sid}",
      operationId: "DeleteWebhook",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.deleteWebhook(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "fetch_webhook",
      description: "Fetch one Webhook of an Assistant.",
      method: "GET",
      path: "/v1/Assistants/{AssistantSid}/Webhooks/{Sid}",
      operationId: "FetchWebhook",
      schema: z.object({ AssistantSid: sid, Sid: sid }).strict(),
      call: (i) => client.fetchWebhook(i.AssistantSid, i.Sid),
    }),
    defineTool({
      name: "update_webhook",
      description: "Update the events, method or URL of a Webhook.",
      method: "POST",
      path: "/v1/Assistants/{AssistantSid}/Webhooks/{Sid}",
      operationId: "UpdateWebhook",
      schema: z.object({ AssistantSid: sid, Sid: sid, ...webhookShape }).strict(),
      call: (i) => client.updateWebhook(i.AssistantSid, i.Sid, bag(i, ["AssistantSid", "Sid"])),
    }),
    defineTool({
      name: "delete_assistant",
      description: "Delete an Assistant by SID or unique name.",
      method: "DELETE",
      path: "/v1/Assistants/{Sid}",
      operationId: "DeleteAssistant",
      schema: z.object({ Sid: sid }).strict(),
      call: (i) => client.deleteAssistant(i.Sid),
    }),
    defineTool({
      name: "fetch_assistant",
      description: "Fetch one Assistant by SID or unique name.",
      method: "GET",
      path: "/v1/Assistants/{Sid}",
      operationId: "FetchAssistant",
      schema: z.object({ Sid: sid }).strict(),
      call: (i) => client.fetchAssistant(i.Sid),
    }),
    defineTool({
      name: "update_assistant",
      description: "Update the configuration of an Assistant.",
      method: "POST",
      path: "/v1/Assistants/{Sid}",
      operationId: "UpdateAssistant",
      schema: z.object({ Sid: sid, ...updateAssistantShape }).strict(),
      call: (i) => client.updateAssistant(i.Sid, bag(i, ["Sid"])),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AutopilotClient, options: ClientOptions = {}): McpServer {
  registerSecret(options.authToken);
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
        return { content: [{ type: "text", text: redact(`Unknown tool: ${name}`) }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AutopilotClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AutopilotClient());

export type { ClientOptions };
