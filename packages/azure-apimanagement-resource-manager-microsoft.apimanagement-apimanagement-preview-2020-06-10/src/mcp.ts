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

/** Semantic MCP server exposing every operation of the Azure API Management logger API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-10";
const SERVER_VERSION = "0.0.1";

const LOGGERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const LOGGER_PATH = `${LOGGERS_PATH}/{loggerId}`;

const credentialsSchema = z.record(z.string());

const loggerTypeSchema = z.enum(["azureEventHub", "applicationInsights"]);

const loggerPropertiesSchema = z
  .object({
    loggerType: loggerTypeSchema.describe("Logger sink kind"),
    description: z.string().optional().describe("Human readable description"),
    credentials: credentialsSchema.describe("Sink credentials, e.g. { name, connectionString }"),
    isBuffered: z.boolean().optional().describe("Buffer events before publishing"),
    resourceId: z.string().optional().describe("ARM resource id of the sink"),
  })
  .strict();

const loggerContractSchema = z
  .object({
    id: z.string().optional(),
    type: z.string().optional(),
    name: z.string().optional(),
    properties: loggerPropertiesSchema.optional(),
  })
  .strict();

const loggerUpdateSchema = z
  .object({
    properties: z
      .object({
        loggerType: loggerTypeSchema.optional(),
        description: z.string().optional(),
        credentials: credentialsSchema.optional(),
        isBuffered: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const scopeSchema = z
  .object({
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).optional().describe("Resource group name"),
    serviceName: z.string().min(1).optional().describe("API Management service name"),
  })
  .strict();

const loggerIdSchema = z.string().min(1).describe("Logger identifier");

const listSchema = scopeSchema
  .extend({
    $filter: z.string().min(1).optional().describe("OData filter expression"),
    $top: z.number().int().nonnegative().optional().describe("Maximum number of records"),
    $skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = scopeSchema.extend({ loggerId: loggerIdSchema.optional() }).strict();

const createSchema = scopeSchema
  .extend({
    loggerId: loggerIdSchema.optional(),
    body: loggerContractSchema.describe("Logger create parameters"),
    ifMatch: z.string().min(1).optional().describe("ETag of the current entity"),
  })
  .strict();

const updateSchema = scopeSchema
  .extend({
    loggerId: loggerIdSchema.optional(),
    body: loggerUpdateSchema.describe("Logger update parameters"),
    ifMatch: z.string().min(1).describe("ETag of the current entity"),
  })
  .strict();

const deleteSchema = scopeSchema
  .extend({
    loggerId: loggerIdSchema.optional(),
    ifMatch: z.string().min(1).describe("ETag of the current entity"),
  })
  .strict();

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
      name: "logger_list_by_service",
      description: "Lists a collection of loggers in the specified service instance.",
      method: "GET",
      path: LOGGERS_PATH,
      operationId: "Logger_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LoggerCollection> =>
          client.listLoggers({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            $filter: parsed.$filter,
            $top: parsed.$top,
            $skip: parsed.$skip,
          })
        ),
    },
    {
      name: "logger_get_entity_tag",
      description: "Gets the entity state (Etag) version of the logger specified by its identifier.",
      method: "HEAD",
      path: LOGGER_PATH,
      operationId: "Logger_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<string> => {
          const etag = await client.getLoggerEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerId: parsed.loggerId,
          });
          return etag ?? "";
        }),
    },
    {
      name: "logger_get",
      description: "Gets the details of the logger specified by its identifier.",
      method: "GET",
      path: LOGGER_PATH,
      operationId: "Logger_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<LoggerContract> =>
          client.getLogger({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerId: parsed.loggerId,
          })
        ),
    },
    {
      name: "logger_create_or_update",
      description: "Creates or updates a logger.",
      method: "PUT",
      path: LOGGER_PATH,
      operationId: "Logger_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<LoggerContract> =>
          client.createOrUpdateLogger({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerId: parsed.loggerId,
            body: parsed.body,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "logger_update",
      description: "Updates an existing logger.",
      method: "PATCH",
      path: LOGGER_PATH,
      operationId: "Logger_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<LoggerContract> =>
          client.updateLogger({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerId: parsed.loggerId,
            body: parsed.body,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "logger_delete",
      description: "Deletes the specified logger.",
      method: "DELETE",
      path: LOGGER_PATH,
      operationId: "Logger_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteLogger({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            loggerId: parsed.loggerId,
            ifMatch: parsed.ifMatch,
          });
          return "deleted";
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
