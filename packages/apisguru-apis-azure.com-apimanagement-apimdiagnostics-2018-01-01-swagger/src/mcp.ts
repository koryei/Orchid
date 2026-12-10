import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type DiagnosticCollection,
  type DiagnosticContract,
  type EntityTag,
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

/** Semantic MCP server exposing every operation of the Diagnostic API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimdiagnostics-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const diagnosticId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:[\w]+|[\w][\w-]+[\w])$/)
  .describe("Diagnostic identifier. Must be unique in the current API Management service instance.");
const loggerid = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:[\w]+|[\w][\w-]+[\w])$/)
  .describe("Logger identifier. Must be unique in the API Management service instance.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const requiredEtag = z
  .string()
  .min(1)
  .describe("ETag of the entity. Use `*` for an unconditional operation.");
const optionalEtag = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity; omit when creating a new diagnostic.");

const diagnosticContract = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        enabled: z.boolean().describe("Indicates whether a diagnostic should receive data or not."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Diagnostic details.");

const baseShape = { subscriptionId, resourceGroupName, serviceName, apiVersion };
const entityShape = { ...baseShape, diagnosticId };
const loggerShape = { ...entityShape, loggerid };

const pagingShape = {
  filter: z
    .string()
    .min(1)
    .optional()
    .describe("OData filter on id/type with operators ge, le, eq, ne, gt, lt."),
  top: z.number().int().min(1).optional().describe("Number of records to return."),
  skip: z.number().int().min(0).optional().describe("Number of records to skip."),
};

const listSchema = z.object({ ...baseShape, ...pagingShape }).strict();
const getSchema = z.object({ ...entityShape }).strict();
const headSchema = z.object({ ...entityShape }).strict();
const deleteSchema = z.object({ ...entityShape, ifMatch: requiredEtag }).strict();
const updateSchema = z
  .object({ ...entityShape, ifMatch: requiredEtag, body: diagnosticContract })
  .strict();
const createSchema = z
  .object({ ...entityShape, ifMatch: optionalEtag, body: diagnosticContract })
  .strict();
const listLoggersSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const deleteLoggerSchema = z.object({ ...loggerShape }).strict();
const checkLoggerSchema = z.object({ ...loggerShape }).strict();
const createLoggerSchema = z.object({ ...loggerShape }).strict();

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

async function run<Out>(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

interface ServiceArgs {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

function serviceParams(parsed: Record<string, unknown>): ServiceArgs {
  return {
    subscriptionId: String(parsed.subscriptionId),
    resourceGroupName: String(parsed.resourceGroupName),
    serviceName: String(parsed.serviceName),
  };
}

function diagnosticParams(parsed: Record<string, unknown>): ServiceArgs & {
  diagnosticId: string;
  etag?: string;
} {
  const etag = parsed.ifMatch;
  return {
    ...serviceParams(parsed),
    diagnosticId: String(parsed.diagnosticId),
    ...(typeof etag === "string" ? { etag } : {}),
  };
}

function loggerParams(parsed: Record<string, unknown>): ServiceArgs & {
  diagnosticId: string;
  loggerid: string;
} {
  return {
    ...serviceParams(parsed),
    diagnosticId: String(parsed.diagnosticId),
    loggerid: String(parsed.loggerid),
  };
}

function paging(parsed: Record<string, unknown>): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return {
    filter: typeof parsed.filter === "string" ? parsed.filter : undefined,
    top: typeof parsed.top === "number" ? parsed.top : undefined,
    skip: typeof parsed.skip === "number" ? parsed.skip : undefined,
  };
}

function requestOptions(parsed: Record<string, unknown>): { apiVersion?: string } {
  const value = parsed.apiVersion;
  return typeof value === "string" ? { apiVersion: value } : {};
}

function diagnosticBody(parsed: Record<string, unknown>): DiagnosticContract {
  return parsed.body as DiagnosticContract;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_diagnostic_list_by_service",
      description: "Lists all diagnostics of the API Management service instance.",
      ...endpoint("Diagnostic_ListByService"),
      operationId: "Diagnostic_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DiagnosticCollection> =>
          client.listByService({ ...serviceParams(parsed), ...paging(parsed) }, requestOptions(parsed))
        ),
    },
    {
      name: "api_management_diagnostic_delete",
      description: "Deletes the specified Diagnostic.",
      ...endpoint("Diagnostic_Delete"),
      operationId: "Diagnostic_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.delete(diagnosticParams(parsed), requestOptions(parsed));
          return { deleted: true };
        }),
    },
    {
      name: "api_management_diagnostic_get",
      description: "Gets the details of the Diagnostic specified by its identifier.",
      ...endpoint("Diagnostic_Get"),
      operationId: "Diagnostic_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DiagnosticContract> =>
          client.get(diagnosticParams(parsed), requestOptions(parsed))
        ),
    },
    {
      name: "api_management_diagnostic_get_entity_tag",
      description: "Gets the entity state (Etag) version of the Diagnostic specified by its identifier.",
      ...endpoint("Diagnostic_GetEntityTag"),
      operationId: "Diagnostic_GetEntityTag",
      inputSchema: headSchema,
      handler: (input) =>
        run(headSchema, input, async (parsed): Promise<EntityTag> =>
          client.getEntityTag(diagnosticParams(parsed), requestOptions(parsed))
        ),
    },
    {
      name: "api_management_diagnostic_update",
      description: "Updates the details of the Diagnostic specified by its identifier.",
      ...endpoint("Diagnostic_Update"),
      operationId: "Diagnostic_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ updated: true }> => {
          await client.update(diagnosticParams(parsed), diagnosticBody(parsed), requestOptions(parsed));
          return { updated: true };
        }),
    },
    {
      name: "api_management_diagnostic_create_or_update",
      description: "Creates a new Diagnostic or updates an existing one.",
      ...endpoint("Diagnostic_CreateOrUpdate"),
      operationId: "Diagnostic_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DiagnosticContract> =>
          client.createOrUpdate(diagnosticParams(parsed), diagnosticBody(parsed), requestOptions(parsed))
        ),
    },
    {
      name: "api_management_diagnostic_logger_list_by_service",
      description: "Lists all loggers associated with the specified Diagnostic of the service instance.",
      ...endpoint("DiagnosticLogger_ListByService"),
      operationId: "DiagnosticLogger_ListByService",
      inputSchema: listLoggersSchema,
      handler: (input) =>
        run(listLoggersSchema, input, async (parsed): Promise<LoggerCollection> =>
          client.listLoggers(
            { ...diagnosticParams(parsed), ...paging(parsed) },
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "api_management_diagnostic_logger_delete",
      description: "Deletes the specified Logger from Diagnostic.",
      ...endpoint("DiagnosticLogger_Delete"),
      operationId: "DiagnosticLogger_Delete",
      inputSchema: deleteLoggerSchema,
      handler: (input) =>
        run(deleteLoggerSchema, input, async (parsed): Promise<{ detached: true }> => {
          await client.deleteLogger(loggerParams(parsed), requestOptions(parsed));
          return { detached: true };
        }),
    },
    {
      name: "api_management_diagnostic_logger_check_entity_exists",
      description: "Checks that the logger entity specified by identifier is associated with the diagnostic.",
      ...endpoint("DiagnosticLogger_CheckEntityExists"),
      operationId: "DiagnosticLogger_CheckEntityExists",
      inputSchema: checkLoggerSchema,
      handler: (input) =>
        run(checkLoggerSchema, input, async (parsed): Promise<{ exists: true }> => {
          await client.checkLoggerEntityExists(loggerParams(parsed), requestOptions(parsed));
          return { exists: true };
        }),
    },
    {
      name: "api_management_diagnostic_logger_create_or_update",
      description: "Attaches a logger to a diagnostic.",
      ...endpoint("DiagnosticLogger_CreateOrUpdate"),
      operationId: "DiagnosticLogger_CreateOrUpdate",
      inputSchema: createLoggerSchema,
      handler: (input) =>
        run(createLoggerSchema, input, async (parsed): Promise<LoggerContract> =>
          client.createOrUpdateLogger(loggerParams(parsed), requestOptions(parsed))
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
