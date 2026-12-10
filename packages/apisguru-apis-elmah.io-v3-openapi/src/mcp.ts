import { z } from "zod";
import {
  ApiError,
  ElmahClient,
  type CreateBulkMessageResult,
  type CreateDeploymentResult,
  type CreateLogResult,
  type CreateMessageResult,
  type Deployment,
  type Log,
  type Message,
  type MessagesResult,
  type UptimeCheck,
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

/** Semantic MCP server exposing every operation of the elmah.io API v3. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-elmah.io-v3-openapi";
const SERVER_VERSION = "3.0.0";

const idSchema = z.string().min(1).describe("Resource ID (24-character elmah.io ID)");
const logIdSchema = z.string().min(1).describe("The ID of the log");
const searchSchema = z
  .object({
    query: z.string().optional().describe("Lucene query"),
    from: z.string().optional().describe("Search from this date (ISO 8601)"),
    to: z.string().optional().describe("Search to this date (ISO 8601)"),
  })
  .strict();

const itemSchema = z
  .object({ key: z.string().optional(), value: z.string().optional() })
  .strict();

const breadcrumbSchema = z
  .object({
    action: z.string().optional(),
    dateTime: z.string().optional(),
    message: z.string().optional(),
    severity: z.string().optional(),
  })
  .strict();

const messageFields = {
  application: z.string().optional(),
  breadcrumbs: z.array(breadcrumbSchema).optional(),
  category: z.string().optional(),
  code: z.string().optional(),
  cookies: z.array(itemSchema).optional(),
  correlationId: z.string().optional(),
  data: z.array(itemSchema).optional(),
  dateTime: z.string().optional(),
  detail: z.string().optional(),
  form: z.array(itemSchema).optional(),
  hostname: z.string().optional(),
  method: z.string().optional(),
  queryString: z.array(itemSchema).optional(),
  serverVariables: z.array(itemSchema).optional(),
  severity: z.string().optional(),
  source: z.string().optional(),
  statusCode: z.number().int().optional(),
  title: z.string().optional(),
  titleTemplate: z.string().optional(),
  type: z.string().optional(),
  url: z.string().optional(),
  user: z.string().optional(),
  version: z.string().optional(),
};

const createMessageSchema = z.object(messageFields).strict();

const createDeploymentSchema = z
  .object({
    version: z.string().min(1).max(256).describe("Version number of this deployment (required)"),
    created: z.string().optional(),
    description: z.string().max(8192).optional(),
    logId: z.string().optional(),
    userEmail: z.string().max(320).optional(),
    userName: z.string().max(256).optional(),
  })
  .strict();

const createHeartbeatSchema = z
  .object({
    application: z.string().max(256).optional(),
    reason: z.string().max(8192).optional(),
    result: z.string().max(9).optional().describe("Healthy, Degraded or Unhealthy"),
    took: z.number().int().optional(),
    version: z.string().max(256).optional(),
  })
  .strict();

const createLogSchema = z
  .object({
    name: z.string().min(1).max(256).describe("Name of the new log (required)"),
    color: z.string().optional(),
    disabled: z.boolean().optional(),
    environmentName: z.string().optional(),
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
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function voidResult(): McpToolResult {
  return { content: [{ type: "text", text: "OK" }] };
}

function defineTool<Schema extends z.ZodTypeAny>(tool: McpTool<Schema>): McpTool {
  return tool as McpTool;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ElmahClient): readonly McpTool[] {
  return [
    defineTool({
      name: "deployments_get_all",
      description: "Fetch a list of deployments (GET /v3/deployments).",
      method: "GET",
      path: "/v3/deployments",
      operationId: "Deployments_GetAll",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<Deployment[]> => client.deploymentsGetAll()),
    }),
    defineTool({
      name: "deployments_create",
      description: "Create a new deployment (POST /v3/deployments).",
      method: "POST",
      path: "/v3/deployments",
      operationId: "Deployments_Create",
      inputSchema: createDeploymentSchema,
      handler: (input) =>
        run(
          createDeploymentSchema,
          input,
          async (parsed): Promise<CreateDeploymentResult> => client.deploymentsCreate(parsed)
        ),
    }),
    defineTool({
      name: "deployments_delete",
      description: "Delete a deployment by its ID (DELETE /v3/deployments/{id}).",
      method: "DELETE",
      path: "/v3/deployments/{id}",
      operationId: "Deployments_Delete",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema }).strict(), input, async (parsed): Promise<string> => {
          await client.deploymentsDelete(parsed.id);
          return "OK";
        }),
    }),
    defineTool({
      name: "deployments_get",
      description: "Fetch a deployment by its ID (GET /v3/deployments/{id}).",
      method: "GET",
      path: "/v3/deployments/{id}",
      operationId: "Deployments_Get",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema }).strict(), input, async (parsed): Promise<Deployment> =>
          client.deploymentsGet(parsed.id)
        ),
    }),
    defineTool({
      name: "heartbeats_create",
      description: "Create a new heartbeat for a heartbeat check (POST /v3/heartbeats/{logId}/{id}).",
      method: "POST",
      path: "/v3/heartbeats/{logId}/{id}",
      operationId: "Heartbeats_Create",
      inputSchema: z
        .object({ logId: logIdSchema, id: idSchema, heartbeat: createHeartbeatSchema.optional() })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ logId: logIdSchema, id: idSchema, heartbeat: createHeartbeatSchema.optional() })
            .strict(),
          input,
          async (parsed): Promise<string> => {
            await client.heartbeatsCreate(parsed.logId, parsed.id, parsed.heartbeat ?? {});
            return "OK";
          }
        ),
    }),
    defineTool({
      name: "logs_get_all",
      description: "Fetch a list of logs (GET /v3/logs).",
      method: "GET",
      path: "/v3/logs",
      operationId: "Logs_GetAll",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<Log[]> => client.logsGetAll()),
    }),
    defineTool({
      name: "logs_create",
      description: "Create a new log (POST /v3/logs).",
      method: "POST",
      path: "/v3/logs",
      operationId: "Logs_Create",
      inputSchema: createLogSchema,
      handler: (input) =>
        run(createLogSchema, input, async (parsed): Promise<CreateLogResult> => client.logsCreate(parsed)),
    }),
    defineTool({
      name: "logs_get",
      description: "Fetch a log by its ID (GET /v3/logs/{id}).",
      method: "GET",
      path: "/v3/logs/{id}",
      operationId: "Logs_Get",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema }).strict(), input, async (parsed): Promise<Log> =>
          client.logsGet(parsed.id)
        ),
    }),
    defineTool({
      name: "logs_diagnose",
      description: "Help diagnose logging problems for a log (GET /v3/logs/{id}/_diagnose).",
      method: "GET",
      path: "/v3/logs/{id}/_diagnose",
      operationId: "Logs_Diagnose",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema }).strict(), input, async (parsed): Promise<string[]> =>
          client.logsDiagnose(parsed.id)
        ),
    }),
    defineTool({
      name: "logs_disable",
      description: "Disable a log by its ID (POST /v3/logs/{id}/_disable).",
      method: "POST",
      path: "/v3/logs/{id}/_disable",
      operationId: "Logs_Disable",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema }).strict(), input, async (parsed): Promise<string> => {
          await client.logsDisable(parsed.id);
          return "OK";
        }),
    }),
    defineTool({
      name: "logs_enable",
      description: "Enable a log by its ID (POST /v3/logs/{id}/_enable).",
      method: "POST",
      path: "/v3/logs/{id}/_enable",
      operationId: "Logs_Enable",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema }).strict(), input, async (parsed): Promise<string> => {
          await client.logsEnable(parsed.id);
          return "OK";
        }),
    }),
    defineTool({
      name: "messages_delete_all",
      description: "Delete a list of messages by log ID and query (DELETE /v3/messages/{logId}).",
      method: "DELETE",
      path: "/v3/messages/{logId}",
      operationId: "Messages_DeleteAll",
      inputSchema: z.object({ logId: logIdSchema, search: searchSchema.optional() }).strict(),
      handler: (input) =>
        run(
          z.object({ logId: logIdSchema, search: searchSchema.optional() }).strict(),
          input,
          async (parsed): Promise<string> => {
            await client.messagesDeleteAll(parsed.logId, parsed.search ?? {});
            return "OK";
          }
        ),
    }),
    defineTool({
      name: "messages_get_all",
      description: "Fetch messages from a log, with paging and query filters (GET /v3/messages/{logId}).",
      method: "GET",
      path: "/v3/messages/{logId}",
      operationId: "Messages_GetAll",
      inputSchema: z
        .object({
          logId: logIdSchema,
          pageIndex: z.number().int().optional().describe("The page number of the result"),
          pageSize: z.number().int().optional().describe("Messages per page (max 100, default 15)"),
          query: z.string().optional().describe("Full-text or Lucene query"),
          from: z.string().optional().describe("Search from this date and time"),
          to: z.string().optional().describe("Search to this date and time"),
          includeHeaders: z.boolean().optional().describe("Include headers, cookies and server variables"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              logId: logIdSchema,
              pageIndex: z.number().int().optional(),
              pageSize: z.number().int().optional(),
              query: z.string().optional(),
              from: z.string().optional(),
              to: z.string().optional(),
              includeHeaders: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<MessagesResult> => {
            const { logId, ...params } = parsed;
            return client.messagesGetAll(logId, params);
          }
        ),
    }),
    defineTool({
      name: "messages_create",
      description: "Create a new message in a log (POST /v3/messages/{logId}).",
      method: "POST",
      path: "/v3/messages/{logId}",
      operationId: "Messages_Create",
      inputSchema: z.object({ logId: logIdSchema, message: createMessageSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ logId: logIdSchema, message: createMessageSchema }).strict(),
          input,
          async (parsed): Promise<CreateMessageResult> =>
            client.messagesCreate(parsed.logId, parsed.message)
        ),
    }),
    defineTool({
      name: "messages_create_bulk",
      description: "Create one or more new messages in a log (POST /v3/messages/{logId}/_bulk).",
      method: "POST",
      path: "/v3/messages/{logId}/_bulk",
      operationId: "Messages_CreateBulk",
      inputSchema: z
        .object({ logId: logIdSchema, messages: z.array(createMessageSchema).min(1) })
        .strict(),
      handler: (input) =>
        run(
          z.object({ logId: logIdSchema, messages: z.array(createMessageSchema).min(1) }).strict(),
          input,
          async (parsed): Promise<CreateBulkMessageResult[]> =>
            client.messagesCreateBulk(parsed.logId, parsed.messages)
        ),
    }),
    defineTool({
      name: "messages_fix_all",
      description: "Mark a list of messages as fixed by log ID and query (POST /v3/messages/{logId}/_fix).",
      method: "POST",
      path: "/v3/messages/{logId}/_fix",
      operationId: "Messages_FixAll",
      inputSchema: z.object({ logId: logIdSchema, search: searchSchema.optional() }).strict(),
      handler: (input) =>
        run(
          z.object({ logId: logIdSchema, search: searchSchema.optional() }).strict(),
          input,
          async (parsed): Promise<string> => {
            await client.messagesFixAll(parsed.logId, parsed.search ?? {});
            return "OK";
          }
        ),
    }),
    defineTool({
      name: "messages_delete",
      description: "Delete a message by its ID (DELETE /v3/messages/{logId}/{id}).",
      method: "DELETE",
      path: "/v3/messages/{logId}/{id}",
      operationId: "Messages_Delete",
      inputSchema: z.object({ logId: logIdSchema, id: idSchema }).strict(),
      handler: (input) =>
        run(z.object({ logId: logIdSchema, id: idSchema }).strict(), input, async (parsed) => {
          await client.messagesDelete(parsed.logId, parsed.id);
          return voidResult();
        }),
    }),
    defineTool({
      name: "messages_get",
      description: "Fetch a message by its ID (GET /v3/messages/{logId}/{id}).",
      method: "GET",
      path: "/v3/messages/{logId}/{id}",
      operationId: "Messages_Get",
      inputSchema: z.object({ logId: logIdSchema, id: idSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ logId: logIdSchema, id: idSchema }).strict(),
          input,
          async (parsed): Promise<Message> => client.messagesGet(parsed.logId, parsed.id)
        ),
    }),
    defineTool({
      name: "messages_fix",
      description: "Fix a message by its ID (POST /v3/messages/{logId}/{id}/_fix).",
      method: "POST",
      path: "/v3/messages/{logId}/{id}/_fix",
      operationId: "Messages_Fix",
      inputSchema: z
        .object({
          logId: logIdSchema,
          id: idSchema,
          markAllAsFixed: z.boolean().optional().describe("Fix all instances of the log message"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ logId: logIdSchema, id: idSchema, markAllAsFixed: z.boolean().optional() })
            .strict(),
          input,
          async (parsed): Promise<string> => {
            await client.messagesFix(parsed.logId, parsed.id, parsed.markAllAsFixed ?? false);
            return "OK";
          }
        ),
    }),
    defineTool({
      name: "messages_hide",
      description: "Hide a message by its ID (POST /v3/messages/{logId}/{id}/_hide).",
      method: "POST",
      path: "/v3/messages/{logId}/{id}/_hide",
      operationId: "Messages_Hide",
      inputSchema: z.object({ logId: logIdSchema, id: idSchema }).strict(),
      handler: (input) =>
        run(z.object({ logId: logIdSchema, id: idSchema }).strict(), input, async (parsed) => {
          await client.messagesHide(parsed.logId, parsed.id);
          return voidResult();
        }),
    }),
    defineTool({
      name: "sourcemaps_create_or_update",
      description:
        "Create or update a translation from a minified JavaScript path to its minified file and source map (POST /v3/sourcemaps/{logId}).",
      method: "POST",
      path: "/v3/sourcemaps/{logId}",
      operationId: "SourceMaps_CreateOrUpdate",
      inputSchema: z
        .object({
          logId: logIdSchema,
          path: z.string().max(2048).describe("URL or relative path of the minified JavaScript file"),
          sourceMap: z.string().describe("Contents of the source map (.map) file"),
          minifiedJavaScript: z.string().describe("Contents of the minified JavaScript (.js) file"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              logId: logIdSchema,
              path: z.string().max(2048),
              sourceMap: z.string(),
              minifiedJavaScript: z.string(),
            })
            .strict(),
          input,
          async (parsed): Promise<string> => {
            await client.sourceMapsCreateOrUpdate(parsed.logId, {
              path: parsed.path,
              sourceMap: parsed.sourceMap,
              minifiedJavaScript: parsed.minifiedJavaScript,
            });
            return "OK";
          }
        ),
    }),
    defineTool({
      name: "uptime_checks_get_all",
      description: "Fetch a list of uptime checks (GET /v3/uptimechecks).",
      method: "GET",
      path: "/v3/uptimechecks",
      operationId: "UptimeChecks_GetAll",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(
          z.object({}).strict(),
          input,
          async (): Promise<UptimeCheck[]> => client.uptimeChecksGetAll()
        ),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ElmahClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ElmahClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ElmahClient());
