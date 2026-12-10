import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type EntityState,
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

/** Semantic MCP server exposing every operation of the Logger API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimloggers-2017-03-01-swagger";
const SERVER_VERSION = "2017-03-01";

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const LOGGERS_PATH = `${SERVICE_PREFIX}/loggers`;
const LOGGER_PATH = `${LOGGERS_PATH}/{loggerid}`;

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
  .describe("Logger identifier. Must be unique in the API Management service instance");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request (defaults to 2017-03-01)");
const ifMatch = z
  .string()
  .min(1)
  .describe('ETag of the entity; "*" applies the operation unconditionally');

const serviceFields = { subscriptionId, resourceGroupName, serviceName };

const loggerType = z
  .enum(["azureEventHub", "applicationInsights"])
  .describe("Logger type: Azure Event Hub or Azure Application Insights");

const credentialsSchema = z
  .record(z.string())
  .describe(
    "The name and SendRule connection string of the event hub for azureEventHub logger, or the instrumentation key for applicationInsights logger"
  );

const samplingPropertiesSchema = z
  .object({
    evaluationInterval: z.string().optional().describe("Rate re-evaluation interval in ISO8601"),
    initialPercentage: z.number().optional().describe("Initial sampling rate"),
    maxPercentage: z.number().optional().describe("Maximum allowed rate of sampling"),
    maxTelemetryItemsPerSecond: z
      .number()
      .int()
      .optional()
      .describe("Target rate of telemetry items per second"),
    minPercentage: z.number().optional().describe("Minimum allowed rate of sampling"),
    movingAverageRatio: z
      .number()
      .optional()
      .describe("Moving average ratio assigned to the most recent value"),
    percentage: z.number().optional().describe("Rate of sampling for fixed-rate sampling"),
    percentageDecreaseTimeout: z
      .string()
      .optional()
      .describe("Duration in ISO8601 after which the sampling rate may be lowered"),
    percentageIncreaseTimeout: z
      .string()
      .optional()
      .describe("Duration in ISO8601 after which the sampling rate may be increased"),
    samplingType: z.enum(["fixed", "adaptive"]).optional().describe("Sampling type"),
  })
  .strict()
  .describe("Sampling settings for an ApplicationInsights logger");

const samplingContractSchema = z
  .object({ properties: samplingPropertiesSchema.optional() })
  .strict()
  .describe("Sampling settings contract");

const propertiesSchema = z
  .object({
    credentials: credentialsSchema,
    description: z.string().max(256).optional().describe("Logger description"),
    isBuffered: z
      .boolean()
      .optional()
      .describe("Whether records are buffered in the logger before publishing (default true)"),
    loggerType,
    sampling: samplingContractSchema.optional(),
  })
  .strict()
  .describe("Logger entity properties");

const loggerContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: propertiesSchema.optional().describe("Logger details"),
  })
  .strict()
  .describe("Logger details");

const loggerUpdateParametersSchema = z
  .object({
    credentials: credentialsSchema.optional(),
    description: z.string().optional().describe("Logger description"),
    isBuffered: z
      .boolean()
      .optional()
      .describe("Whether records are buffered in the logger before publishing (default true)"),
    loggerType: loggerType.optional(),
  })
  .strict()
  .describe("Parameters supplied to the Update Logger operation");

const loggerUpdateContractSchema = z
  .object({ properties: loggerUpdateParametersSchema.optional() })
  .strict()
  .describe("Logger update contract");

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .optional()
      .describe(
        "OData filter; id supports ge, le, eq, ne, gt, lt with substringof, contains, startswith, endswith and type supports eq"
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion,
  })
  .strict();

const getSchema = z.object({ ...serviceFields, loggerid, apiVersion }).strict();

const headSchema = z.object({ ...serviceFields, loggerid, apiVersion }).strict();

const deleteSchema = z.object({ ...serviceFields, loggerid, ifMatch, apiVersion }).strict();

const updateSchema = z
  .object({
    ...serviceFields,
    loggerid,
    ifMatch,
    body: loggerUpdateContractSchema,
    apiVersion,
  })
  .strict();

const createSchema = z
  .object({
    ...serviceFields,
    loggerid,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity; not required when creating, required when updating"),
    body: loggerContractSchema,
    apiVersion,
  })
  .strict();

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
      name: "logger_list_by_service",
      description:
        "Lists a collection of loggers in the specified API Management service instance, with OData filtering and paging.",
      method: "GET",
      path: LOGGERS_PATH,
      operationId: "Logger_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LoggerCollection> => client.loggersList(parsed)),
    },
    {
      name: "logger_delete",
      description:
        "Deletes the specified logger. Requires an If-Match entity state version, or * for an unconditional delete.",
      method: "DELETE",
      path: LOGGER_PATH,
      operationId: "Logger_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.loggerDelete(parsed);
          return "deleted";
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
        run(getSchema, input, async (parsed): Promise<LoggerContract> => client.loggerGet(parsed)),
    },
    {
      name: "logger_get_entity_tag",
      description: "Gets the entity state (Etag) version of the logger specified by its identifier.",
      method: "HEAD",
      path: LOGGER_PATH,
      operationId: "Logger_GetEntityTag",
      inputSchema: headSchema,
      handler: (input) =>
        run(headSchema, input, async (parsed): Promise<EntityState> => client.loggerGetEntityTag(parsed)),
    },
    {
      name: "logger_update",
      description:
        "Updates an existing logger. Requires an If-Match entity state version, or * for an unconditional update.",
      method: "PATCH",
      path: LOGGER_PATH,
      operationId: "Logger_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<string> => {
          await client.loggerUpdate(parsed);
          return "updated";
        }),
    },
    {
      name: "logger_create_or_update",
      description:
        "Creates or updates a logger. If-Match is optional when creating and required when updating the entity.",
      method: "PUT",
      path: LOGGER_PATH,
      operationId: "Logger_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<LoggerContract> =>
          client.loggerCreateOrUpdate(parsed)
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
