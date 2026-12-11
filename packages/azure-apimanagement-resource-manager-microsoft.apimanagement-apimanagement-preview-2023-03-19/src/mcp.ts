import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LoggerCollection,
  type LoggerContract,
  type LoggerUpdateContract,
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

/** Semantic MCP server exposing every operation of the Azure API Management Logger API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-19";
const SERVER_VERSION = "0.0.1";

const LOGGERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const LOGGER_PATH = `${LOGGERS_PATH}/{loggerId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group owning the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const loggerIdField = z.string().min(1).describe("Logger identifier");

const loggerPropertiesSchema = z
  .object({
    loggerType: z.string().min(1).describe("Logger type, e.g. azureEventHub or applicationInsights"),
    description: z.string().optional().describe("Human readable description"),
    credentials: z.record(z.string()).optional().describe("Logger credentials keyed by name"),
    isBuffered: z.boolean().optional().describe("Whether events are buffered before publishing"),
    resourceId: z.string().optional().describe("Azure resource identifier of the event sink"),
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
        loggerType: z.string().min(1).optional(),
        description: z.string().optional(),
        credentials: z.record(z.string()).optional(),
        isBuffered: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const ifMatchField = z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)");

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("OData $filter expression over name/description/loggerType/resourceId"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const getTagSchema = z
  .object({
    ...scopeShape,
    loggerId: loggerIdField,
  })
  .strict();

const getSchema = getTagSchema;

const createSchema = z
  .object({
    ...scopeShape,
    loggerId: loggerIdField,
    body: loggerContractSchema.describe("Logger create parameters"),
    ifMatch: ifMatchField,
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    loggerId: loggerIdField,
    body: loggerUpdateSchema.describe("Logger update parameters"),
    ifMatch: ifMatchField,
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    loggerId: loggerIdField,
    ifMatch: ifMatchField,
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

type ScopeInput = z.infer<typeof getTagSchema>;

function scopeParams(parsed: ScopeInput): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  loggerId: string;
} {
  return {
    subscriptionId: parsed.subscriptionId ?? "",
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    loggerId: parsed.loggerId,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "logger_list_by_service",
      description:
        "Lists a collection of loggers in the specified API Management service instance (GET loggers).",
      method: "GET",
      path: LOGGERS_PATH,
      operationId: "Logger_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<LoggerCollection> =>
            client.listLoggers({
              subscriptionId: parsed.subscriptionId ?? "",
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            })
        ),
    },
    {
      name: "logger_get_entity_tag",
      description: "Gets the entity state (ETag) version of a logger specified by its identifier (HEAD logger).",
      method: "HEAD",
      path: LOGGER_PATH,
      operationId: "Logger_GetEntityTag",
      inputSchema: getTagSchema,
      handler: (input) =>
        run(getTagSchema, input, async (parsed) => {
          const result = await client.getLoggerEntityTag(scopeParams(parsed));
          return { status: result.status, etag: result.etag };
        }),
    },
    {
      name: "logger_get",
      description: "Gets the details of the logger specified by its identifier (GET logger).",
      method: "GET",
      path: LOGGER_PATH,
      operationId: "Logger_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<LoggerContract> => client.getLogger(scopeParams(parsed))
        ),
    },
    {
      name: "logger_create_or_update",
      description: "Creates or updates a logger entity in the API Management service (PUT logger).",
      method: "PUT",
      path: LOGGER_PATH,
      operationId: "Logger_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) => {
          const result = await client.createOrUpdateLogger(
            scopeParams({ ...parsed, loggerId: parsed.loggerId }),
            parsed.body,
            { ifMatch: parsed.ifMatch }
          );
          return { status: result.status, etag: result.etag, data: result.data };
        }),
    },
    {
      name: "logger_update",
      description: "Updates an existing logger entity in the API Management service (PATCH logger).",
      method: "PATCH",
      path: LOGGER_PATH,
      operationId: "Logger_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) => {
          const result = await client.updateLogger(
            scopeParams({ ...parsed, loggerId: parsed.loggerId }),
            parsed.body as LoggerUpdateContract,
            { ifMatch: parsed.ifMatch }
          );
          return { status: result.status, etag: result.etag, data: result.data };
        }),
    },
    {
      name: "logger_delete",
      description: "Deletes the specified logger from the API Management service (DELETE logger).",
      method: "DELETE",
      path: LOGGER_PATH,
      operationId: "Logger_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(
          deleteSchema,
          input,
          async (parsed): Promise<{ status: number }> => ({
            status: await client.deleteLogger(scopeParams(parsed), { ifMatch: parsed.ifMatch }),
          })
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
