import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Application,
  type ApplicationPayload,
  type ApplicationResponseCollection,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Application API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nexmo.com-application.v2-2.1.4-openapi";
const SERVER_VERSION = "2.1.4";

const webhookTargetSchema = z
  .object({
    address: z.string().min(1).optional().describe("Webhook URL Vonage will call"),
    http_method: z.string().min(1).optional().describe("HTTP method used for the webhook"),
    connection_timeout: z.number().int().min(300).max(1000).optional(),
    socket_timeout: z.number().int().min(1000).optional(),
  })
  .strict();

const capabilitiesSchema = z
  .object({
    meetings: z
      .object({
        webhooks: z
          .object({
            recording_changed: webhookTargetSchema.optional(),
            room_changed: webhookTargetSchema.optional(),
            session_changed: webhookTargetSchema.optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    messages: z
      .object({
        version: z.string().min(1).optional(),
        webhooks: z
          .object({
            inbound_url: webhookTargetSchema.optional(),
            status_url: webhookTargetSchema.optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    rtc: z
      .object({
        leg_persistence_time: z.number().int().min(1).max(31).optional(),
        signed_callbacks: z.boolean().optional(),
        webhooks: z.object({ event_url: webhookTargetSchema.optional() }).strict().optional(),
      })
      .strict()
      .optional(),
    vbc: z.object({}).strict().optional(),
    verify: z
      .object({
        version: z.literal("v2").optional(),
        webhooks: z.object({ status_url: webhookTargetSchema.optional() }).strict().optional(),
      })
      .strict()
      .optional(),
    voice: z
      .object({
        conversation_ttl: z.number().int().positive().optional(),
        payments: z
          .object({
            gateways: z
              .array(
                z
                  .object({
                    credential: z.string().min(1).optional(),
                    mode: z.enum(["test", "live"]).optional(),
                    type: z.string().min(1).optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
          .optional(),
        signed_callbacks: z.boolean().optional(),
        webhooks: z
          .object({
            answer_url: webhookTargetSchema.optional(),
            event_url: webhookTargetSchema.optional(),
            fallback_answer_url: webhookTargetSchema.optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const privacySchema = z
  .object({
    improve_ai: z.boolean().optional().describe("Allow Vonage to use the content to improve its AI"),
  })
  .strict();

const applicationIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the application, e.g. 78d335fa-323d-0114-9c3d-d6f0d48968cf");

const listSchema = z
  .object({
    page_size: z.number().int().min(1).max(100).optional().describe("Applications per page"),
    page: z.number().int().min(1).optional().describe("Current page number (starts at 1)"),
  })
  .strict();

const createSchema = z
  .object({
    name: z.string().min(1).describe("Application name"),
    capabilities: capabilitiesSchema.optional(),
    keys: z.object({ public_key: z.string().min(1).optional() }).strict().optional(),
    privacy: privacySchema.optional(),
  })
  .strict();

const getSchema = z.object({ id: applicationIdSchema }).strict();

const updateSchema = createSchema
  .extend({ id: applicationIdSchema })
  .describe("Application fields to write, plus the target application id");

const deleteSchema = z.object({ id: applicationIdSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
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

function toPayload(parsed: {
  readonly name: string;
  readonly capabilities?: z.infer<typeof capabilitiesSchema>;
  readonly keys?: { readonly public_key?: string };
  readonly privacy?: z.infer<typeof privacySchema>;
}): ApplicationPayload {
  return {
    name: parsed.name,
    ...(parsed.capabilities === undefined ? {} : { capabilities: parsed.capabilities }),
    ...(parsed.keys === undefined ? {} : { keys: parsed.keys }),
    ...(parsed.privacy === undefined ? {} : { privacy: parsed.privacy }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_applications",
      description:
        "List available Vonage applications with optional pagination (GET /). Returns the page of applications with totals.",
      method: "GET",
      path: "/",
      operationId: "listApplication",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApplicationResponseCollection> =>
          client.listApplications({ page_size: parsed.page_size, page: parsed.page })
        ),
    },
    {
      name: "create_application",
      description:
        "Create a Vonage application with capabilities (voice, messages, rtc, verify, meetings, vbc), keys and privacy config (POST /).",
      method: "POST",
      path: "/",
      operationId: "createApplication",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Application> =>
          client.createApplication(toPayload(parsed))
        ),
    },
    {
      name: "get_application",
      description: "Get a single Vonage application by its id (GET /{id}).",
      method: "GET",
      path: "/{id}",
      operationId: "getApplication",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Application> =>
          client.getApplication(parsed.id)
        ),
    },
    {
      name: "update_application",
      description:
        "Update an existing Vonage application by id, replacing its name, capabilities, keys and privacy config (PUT /{id}).",
      method: "PUT",
      path: "/{id}",
      operationId: "updateApplication",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Application> =>
          client.updateApplication(parsed.id, toPayload(parsed))
        ),
    },
    {
      name: "delete_application",
      description: "Delete a Vonage application by id. This cannot be undone (DELETE /{id}).",
      method: "DELETE",
      path: "/{id}",
      operationId: "deleteApplication",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> => {
          await client.deleteApplication(parsed.id);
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
