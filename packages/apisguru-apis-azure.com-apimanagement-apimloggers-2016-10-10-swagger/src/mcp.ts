import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LoggerCollection,
  type LoggerContract,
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

/** Semantic MCP server exposing every operation of the Loggers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimloggers-2016-10-10-swagger";
const SERVER_VERSION = "2016-10-10";

const LOGGERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const LOGGER_ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerid}";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/, "Invalid Api Management service name")
  .describe("The name of the API Management service");
const loggerid = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/, "Invalid logger identifier")
  .describe("Logger identifier, unique in the current API Management service instance");
const ifMatch = z
  .string()
  .min(1)
  .describe('The entity state (Etag) version, "*" applies the operation unconditionally');

const serviceFields = { subscriptionId, resourceGroupName, serviceName };

const loggerType = z.enum(["AzureEventHub"]).describe("Logger type: AzureEventHub");

const credentials = z
  .record(z.string(), z.string())
  .describe("The name and SendRule connection string of the event hub");

const listFields = {
  filter: z
    .string()
    .optional()
    .describe(
      "OData filter; `id` supports ge, le, eq, ne, gt, lt with substringof, contains, startswith, endswith, `type` supports eq"
    ),
  top: z.number().int().min(1).optional().describe("Number of records to return"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip"),
};

const loggerCreateSchema = z
  .object({
    ...serviceFields,
    loggerid,
    body: z
      .object({
        credentials,
        description: z.string().optional(),
        isBuffered: z.boolean().optional(),
        type: loggerType,
      })
      .strict()
      .describe("Create parameters"),
  })
  .strict();

const loggerUpdateSchema = z
  .object({
    ...serviceFields,
    loggerid,
    ifMatch,
    body: z
      .object({
        credentials: credentials.optional(),
        description: z.string().optional(),
        isBuffered: z.boolean().optional(),
        type: loggerType,
      })
      .strict()
      .describe("Update parameters"),
  })
  .strict();

const listSchema = z.object({ ...serviceFields, ...listFields }).strict();

const loggerIdSchema = z.object({ ...serviceFields, loggerid }).strict();

const loggerDeleteSchema = z.object({ ...serviceFields, loggerid, ifMatch }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "loggers_list_by_service",
      description:
        "Lists a collection of loggers defined within an Api Management service instance, with optional OData filtering and paging.",
      method: "GET",
      path: LOGGERS_PATH,
      operationId: "Loggers_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          (parsed): Promise<LoggerCollection> =>
            client.loggersList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            })
        ),
    },
    {
      name: "loggers_delete",
      description:
        "Deletes the specified logger of the Api Management service instance. Requires an If-Match entity state version header.",
      method: "DELETE",
      path: LOGGER_ITEM_PATH,
      operationId: "Loggers_Delete",
      inputSchema: loggerDeleteSchema,
      handler: (input) =>
        run(loggerDeleteSchema, input, async (parsed): Promise<string> => {
          await client.loggerDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerid: parsed.loggerid,
            ifMatch: parsed.ifMatch,
          });
          return "deleted";
        }),
    },
    {
      name: "loggers_get",
      description: "Gets the details of the logger specified by its identifier.",
      method: "GET",
      path: LOGGER_ITEM_PATH,
      operationId: "Loggers_Get",
      inputSchema: loggerIdSchema,
      handler: (input) =>
        run(
          loggerIdSchema,
          input,
          (parsed): Promise<LoggerContract> =>
            client.loggerGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerid: parsed.loggerid,
            })
        ),
    },
    {
      name: "loggers_update",
      description:
        "Updates an existing logger of the Api Management service instance. Requires an If-Match entity state version header.",
      method: "PATCH",
      path: LOGGER_ITEM_PATH,
      operationId: "Loggers_Update",
      inputSchema: loggerUpdateSchema,
      handler: (input) =>
        run(loggerUpdateSchema, input, async (parsed): Promise<string> => {
          await client.loggerUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerid: parsed.loggerid,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          });
          return "updated";
        }),
    },
    {
      name: "loggers_create_or_update",
      description: "Creates or updates a logger in the Api Management service instance.",
      method: "PUT",
      path: LOGGER_ITEM_PATH,
      operationId: "Loggers_CreateOrUpdate",
      inputSchema: loggerCreateSchema,
      handler: (input) =>
        run(loggerCreateSchema, input, async (parsed): Promise<string> => {
          await client.loggerCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerid: parsed.loggerid,
            body: parsed.body,
          });
          return "created-or-updated";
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
