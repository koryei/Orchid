import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LoggerCollection,
  type LoggerContract,
  type LoggerType,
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

/** Semantic MCP server exposing every operation of the logger service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-18";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const LOGGERS_PATH = `${SERVICE_BASE}/loggers`;
const LOGGER_PATH = `${SERVICE_BASE}/loggers/{loggerId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const loggerIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9-_.]+$/)
  .describe("Logger identifier. Must be unique in the API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, used for optimistic concurrency");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-05-01-preview)");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const serviceSchema = z.object(serviceFields).strict();

const listSchema = z
  .object({
    ...serviceFields,
    $filter: z.string().optional().describe("OData filter expression over the logger collection"),
    $top: z.number().int().min(1).optional().describe("Number of records to return"),
    $skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const loggerSchema = z.object({ ...serviceFields, loggerId: loggerIdSchema }).strict();

const loggerWriteSchema = z
  .object({
    ...serviceFields,
    loggerId: loggerIdSchema,
    ifMatch: ifMatchSchema.optional(),
    body: z.record(z.unknown()).describe("Logger contract payload"),
  })
  .strict();

const loggerMutationSchema = z
  .object({
    ...serviceFields,
    loggerId: loggerIdSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

const loggerUpdateSchema = z
  .object({
    ...serviceFields,
    loggerId: loggerIdSchema,
    ifMatch: ifMatchSchema,
    body: z.record(z.unknown()).describe("Logger update contract payload"),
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
      description:
        "Lists a collection of loggers in the specified API Management service instance from GET .../service/{serviceName}/loggers, with OData $filter, $top and $skip paging.",
      method: "GET",
      path: LOGGERS_PATH,
      operationId: "Logger_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LoggerCollection> =>
          client.loggersListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              $filter: parsed.$filter,
              $top: parsed.$top,
              $skip: parsed.$skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "logger_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the logger specified by its identifier via HEAD .../loggers/{loggerId}.",
      method: "HEAD",
      path: LOGGER_PATH,
      operationId: "Logger_GetEntityTag",
      inputSchema: loggerSchema,
      handler: (input) =>
        run(loggerSchema, input, async (parsed): Promise<{ status: number; etag: string | null }> => {
          const response = await client.loggersGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { status: response.status, etag: response.headers.get("ETag") };
        }),
    },
    {
      name: "logger_get",
      description: "Gets the details of the logger specified by its identifier from GET .../loggers/{loggerId}.",
      method: "GET",
      path: LOGGER_PATH,
      operationId: "Logger_Get",
      inputSchema: loggerSchema,
      handler: (input) =>
        run(loggerSchema, input, async (parsed): Promise<LoggerContract> =>
          client.loggersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "logger_create_or_update",
      description:
        "Creates or updates a logger with PUT .../loggers/{loggerId}; an optional If-Match header enables update of an existing entity.",
      method: "PUT",
      path: LOGGER_PATH,
      operationId: "Logger_CreateOrUpdate",
      inputSchema: loggerWriteSchema,
      handler: (input) =>
        run(loggerWriteSchema, input, async (parsed): Promise<LoggerContract> =>
          client.loggersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
              ifMatch: parsed.ifMatch,
            },
            parsed.body as LoggerContract,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "logger_update",
      description:
        "Updates an existing logger with PATCH .../loggers/{loggerId}; the If-Match header is mandatory.",
      method: "PATCH",
      path: LOGGER_PATH,
      operationId: "Logger_Update",
      inputSchema: loggerUpdateSchema,
      handler: (input) =>
        run(loggerUpdateSchema, input, async (parsed): Promise<LoggerContract> =>
          client.loggersUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
              ifMatch: parsed.ifMatch,
            },
            parsed.body as LoggerUpdateContract,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "logger_delete",
      description: "Deletes the specified logger with DELETE .../loggers/{loggerId}; the If-Match header is mandatory.",
      method: "DELETE",
      path: LOGGER_PATH,
      operationId: "Logger_Delete",
      inputSchema: loggerMutationSchema,
      handler: (input) =>
        run(loggerMutationSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.loggersDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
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

export type { ClientOptions, LoggerType };
