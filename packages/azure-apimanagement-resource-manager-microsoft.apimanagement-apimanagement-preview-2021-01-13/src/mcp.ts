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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-13";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const LOGGERS = `${SERVICE_BASE}/loggers`;
const LOGGER = `${LOGGERS}/{loggerId}`;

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
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Logger identifier. Must be unique in the API Management service instance");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-01-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, used for optimistic concurrency");

const loggerTypeSchema = z
  .enum(["azureEventHub", "applicationInsights", "azureMonitor"])
  .describe("Type of the logger");

const credentialsSchema = z
  .record(z.string())
  .describe("Logger credentials, e.g. { name, connectionString } for Event Hub");

const loggerContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: z
      .object({
        loggerType: loggerTypeSchema.optional(),
        description: z.string().optional().describe("Logger description"),
        credentials: credentialsSchema.optional(),
        isBuffered: z.boolean().optional().describe("Whether records are buffered in the logger before publishing"),
        resourceId: z.string().optional().describe("Azure resource ID of the log target"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Logger entity contract payload");

const loggerUpdateContractSchema = z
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
  .strict()
  .describe("Logger update contract payload");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .optional()
      .describe("OData filter, e.g. name eq 'myLogger' or startswith(description,'api')"),
    top: z.number().int().positive().max(500).optional().describe("Number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z
  .object({
    ...serviceFields,
    loggerId: loggerIdSchema,
  })
  .strict();

const createSchema = z
  .object({
    ...serviceFields,
    loggerId: loggerIdSchema,
    ifMatch: ifMatchSchema.optional(),
    body: loggerContractSchema,
  })
  .strict();

const updateSchema = z
  .object({
    ...serviceFields,
    loggerId: loggerIdSchema,
    ifMatch: ifMatchSchema,
    body: loggerUpdateContractSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...serviceFields,
    loggerId: loggerIdSchema,
    ifMatch: ifMatchSchema,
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
        "Lists a collection of loggers in the specified API Management service instance from GET .../service/{serviceName}/loggers, with OData $filter/$top/$skip paging.",
      method: "GET",
      path: LOGGERS,
      operationId: "Logger_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LoggerCollection> =>
          client.loggerListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "logger_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of a logger from HEAD .../loggers/{loggerId}; returns the ETag header value.",
      method: "HEAD",
      path: LOGGER,
      operationId: "Logger_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<string> =>
          (await client.loggerGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
            },
            { apiVersion: parsed.apiVersion }
          )) ?? ""
        ),
    },
    {
      name: "logger_get",
      description:
        "Gets the details of the logger specified by its identifier from GET .../loggers/{loggerId}.",
      method: "GET",
      path: LOGGER,
      operationId: "Logger_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<LoggerContract> =>
          client.loggerGet(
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
        "Creates or updates a logger via PUT .../loggers/{loggerId}, optionally conditioned on an ETag with If-Match.",
      method: "PUT",
      path: LOGGER,
      operationId: "Logger_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<LoggerContract> =>
          client.loggerCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
              ifMatch: parsed.ifMatch,
              body: parsed.body as LoggerContract,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "logger_update",
      description:
        "Updates an existing logger via PATCH .../loggers/{loggerId}; If-Match is required by the API.",
      method: "PATCH",
      path: LOGGER,
      operationId: "Logger_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<LoggerContract> =>
          client.loggerUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
              ifMatch: parsed.ifMatch,
              body: parsed.body as LoggerUpdateContract,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "logger_delete",
      description:
        "Deletes the specified logger via DELETE .../loggers/{loggerId}; If-Match is required by the API.",
      method: "DELETE",
      path: LOGGER,
      operationId: "Logger_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ status: number }> => {
          const response = await client.loggerDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { status: response.status };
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
