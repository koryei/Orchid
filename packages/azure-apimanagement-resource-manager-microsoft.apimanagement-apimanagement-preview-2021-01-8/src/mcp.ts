import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DiagnosticCollection,
  type DiagnosticContract,
  type ClientOptions,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the Diagnostic provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-8";
const SERVER_VERSION = "0.0.1";

const DIAGNOSTICS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/{diagnosticId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const diagnosticIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Diagnostic identifier. Must be unique in the current API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; must match the current state from a GET or be '*' for unconditional update");

const optionalIfMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity; not required when creating, required when updating");

const filterSchema = z
  .string()
  .optional()
  .describe("OData filter over the name field (operators ge, le, eq, ne, gt, lt)");

const topSchema = z.number().int().min(1).optional().describe("Number of records to return");

const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const bodyDiagnosticSchema = z
  .object({
    bytes: z.number().int().min(0).max(8192).optional().describe("Number of request body bytes to log"),
  })
  .strict();

const httpMessageSchema = z
  .object({
    body: bodyDiagnosticSchema.optional(),
    headers: z.array(z.string()).optional().describe("Array of HTTP Headers to log"),
  })
  .strict();

const pipelineSchema = z
  .object({
    request: httpMessageSchema.optional(),
    response: httpMessageSchema.optional(),
  })
  .strict();

const samplingSchema = z
  .object({
    percentage: z.number().min(0).max(100).optional().describe("Rate of sampling for fixed-rate sampling"),
    samplingType: z.literal("fixed").optional(),
  })
  .strict();

const diagnosticPropertiesSchema = z
  .object({
    alwaysLog: z.literal("allErrors").optional(),
    backend: pipelineSchema.optional(),
    frontend: pipelineSchema.optional(),
    httpCorrelationProtocol: z.enum(["None", "Legacy", "W3C"]).optional(),
    logClientIp: z.boolean().optional(),
    loggerId: z.string().min(1).describe("Resource Id of a target logger"),
    sampling: samplingSchema.optional(),
    verbosity: z.enum(["verbose", "information", "error"]).optional(),
  })
  .strict();

const diagnosticParametersSchema = z
  .object({
    properties: diagnosticPropertiesSchema.optional().describe("Diagnostic Entity Properties"),
  })
  .strict();

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-01-01-preview)");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const listByServiceSchema = z
  .object({
    ...scopeShape,
    filter: filterSchema,
    top: topSchema,
    skip: skipSchema,
  })
  .strict();

const diagnosticSchema = z
  .object({
    ...scopeShape,
    diagnosticId: diagnosticIdSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    diagnosticId: diagnosticIdSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    diagnosticId: diagnosticIdSchema,
    ifMatch: ifMatchSchema,
    parameters: diagnosticParametersSchema.describe("Diagnostic Update parameters"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    diagnosticId: diagnosticIdSchema,
    ifMatch: optionalIfMatchSchema,
    parameters: diagnosticParametersSchema.describe("Create parameters"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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

type DiagnosticScope = z.infer<typeof diagnosticSchema>;

function scopeOf(parsed: DiagnosticScope): DiagnosticScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    diagnosticId: parsed.diagnosticId,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "diagnostic_list_by_service",
      description:
        "Lists all diagnostics of the API Management service instance (GET .../diagnostics).",
      method: "GET",
      path: DIAGNOSTICS_PATH,
      operationId: "Diagnostic_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<DiagnosticCollection> =>
          client.diagnosticListByService(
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
      name: "diagnostic_get",
      description:
        "Gets the details of the Diagnostic specified by its identifier (GET .../diagnostics/{diagnosticId}).",
      method: "GET",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_Get",
      inputSchema: diagnosticSchema,
      handler: (input) =>
        run(diagnosticSchema, input, async (parsed): Promise<DiagnosticContract> =>
          client.diagnosticGet(scopeOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "diagnostic_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the Diagnostic specified by its identifier (HEAD .../diagnostics/{diagnosticId}).",
      method: "HEAD",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_GetEntityTag",
      inputSchema: diagnosticSchema,
      handler: (input) =>
        run(diagnosticSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.diagnosticGetEntityTag(scopeOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "diagnostic_create_or_update",
      description:
        "Creates a new Diagnostic or updates an existing one (PUT .../diagnostics/{diagnosticId}).",
      method: "PUT",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DiagnosticContract> =>
          client.diagnosticCreateOrUpdate(
            { ...scopeOf(parsed), ifMatch: parsed.ifMatch, parameters: parsed.parameters },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "diagnostic_update",
      description:
        "Updates the details of the Diagnostic specified by its identifier (PATCH .../diagnostics/{diagnosticId}).",
      method: "PATCH",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<void> =>
          client.diagnosticUpdate(
            { ...scopeOf(parsed), ifMatch: parsed.ifMatch, parameters: parsed.parameters },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "diagnostic_delete",
      description: "Deletes the specified Diagnostic (DELETE .../diagnostics/{diagnosticId}).",
      method: "DELETE",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.diagnosticDelete(
            { ...scopeOf(parsed), ifMatch: parsed.ifMatch },
            { apiVersion: parsed.apiVersion }
          )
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
