import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DiagnosticCollection,
  type DiagnosticContract,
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

/** Semantic MCP server exposing every operation of the Azure API Management Diagnostic service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-8";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const DIAGNOSTICS = `${SERVICE_BASE}/diagnostics`;
const DIAGNOSTIC = `${DIAGNOSTICS}/{diagnosticId}`;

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

const serviceNameSchema = z.string().min(1).max(50).describe("The name of the API Management service");

const diagnosticIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?"]+$/)
  .describe("Diagnostic identifier. Must be unique in the current API Management service instance");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2022-04-01-preview)");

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
      .describe("OData filter on name supporting ge, le, eq, ne, gt, lt and substringof/contains/startswith/endswith"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const diagnosticSchema = z
  .object({
    ...serviceFields,
    diagnosticId: diagnosticIdSchema,
  })
  .strict();

const bodyDiagnosticSettingsSchema = z.object({ bytes: z.number().int().min(1).max(8192).optional() }).strict();

const dataMaskingEntitySchema = z
  .object({
    mode: z.enum(["Mask", "Hide"]).optional(),
    value: z.string().optional(),
  })
  .strict();

const dataMaskingSchema = z
  .object({
    headers: z.array(dataMaskingEntitySchema).optional(),
    queryParams: z.array(dataMaskingEntitySchema).optional(),
  })
  .strict();

const httpMessageDiagnosticSchema = z
  .object({
    body: bodyDiagnosticSettingsSchema.optional(),
    dataMasking: dataMaskingSchema.optional(),
    headers: z.array(z.string()).optional(),
  })
  .strict();

const pipelineDiagnosticSettingsSchema = z
  .object({
    request: httpMessageDiagnosticSchema.optional(),
    response: httpMessageDiagnosticSchema.optional(),
  })
  .strict();

const samplingSettingsSchema = z
  .object({
    samplingType: z.literal("fixed").optional(),
    percentage: z.number().min(0).max(100).optional(),
  })
  .strict();

const diagnosticContractSchema = z
  .object({
    alwaysLog: z.literal("allErrors").optional(),
    backend: pipelineDiagnosticSettingsSchema.optional(),
    frontend: pipelineDiagnosticSettingsSchema.optional(),
    httpCorrelationProtocol: z.enum(["None", "Legacy", "W3C"]).optional(),
    logClientIp: z.boolean().optional(),
    loggerId: z.string().min(1).describe("Resource Id of a target logger"),
    metrics: z.boolean().optional(),
    operationNameFormat: z.enum(["Name", "Url"]).optional(),
    sampling: samplingSettingsSchema.optional(),
    verbosity: z.enum(["verbose", "information", "error"]).optional(),
    workspaceId: z.string().optional(),
  })
  .strict();

const etagSchema = z.string().min(1).describe("Entity tag of the current resource state, sent as the If-Match header");

const createSchema = z
  .object({
    ...serviceFields,
    diagnosticId: diagnosticIdSchema,
    etag: etagSchema.optional(),
    diagnostic: diagnosticContractSchema,
  })
  .strict();

const updateSchema = z
  .object({
    ...serviceFields,
    diagnosticId: diagnosticIdSchema,
    etag: etagSchema,
    diagnostic: diagnosticContractSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...serviceFields,
    diagnosticId: diagnosticIdSchema,
    etag: etagSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "diagnostic_list_by_service",
      description:
        "Lists all diagnostics of the API Management service instance from GET .../service/{serviceName}/diagnostics, with OData $filter, $top and $skip paging support.",
      method: "GET",
      path: DIAGNOSTICS,
      operationId: "Diagnostic_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DiagnosticCollection> =>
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
      name: "diagnostic_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of a diagnostic from HEAD .../diagnostics/{diagnosticId} for use in conditional requests.",
      method: "HEAD",
      path: DIAGNOSTIC,
      operationId: "Diagnostic_GetEntityTag",
      inputSchema: diagnosticSchema,
      handler: (input) =>
        run(diagnosticSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.diagnosticGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "diagnostic_get",
      description:
        "Gets the details of the Diagnostic specified by its identifier from GET .../diagnostics/{diagnosticId}.",
      method: "GET",
      path: DIAGNOSTIC,
      operationId: "Diagnostic_Get",
      inputSchema: diagnosticSchema,
      handler: (input) =>
        run(diagnosticSchema, input, async (parsed): Promise<DiagnosticContract> =>
          client.diagnosticGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "diagnostic_create_or_update",
      description:
        "Creates a new Diagnostic or updates an existing one from PUT .../diagnostics/{diagnosticId}; an optional etag is forwarded as If-Match.",
      method: "PUT",
      path: DIAGNOSTIC,
      operationId: "Diagnostic_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DiagnosticContract> =>
          client.diagnosticCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
            },
            parsed.diagnostic,
            { apiVersion: parsed.apiVersion, etag: parsed.etag }
          )
        ),
    },
    {
      name: "diagnostic_update",
      description:
        "Updates the details of the Diagnostic specified by its identifier via PATCH .../diagnostics/{diagnosticId}; the etag is required and sent as If-Match.",
      method: "PATCH",
      path: DIAGNOSTIC,
      operationId: "Diagnostic_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<DiagnosticContract> =>
          client.diagnosticUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
            },
            parsed.diagnostic,
            { apiVersion: parsed.apiVersion, etag: parsed.etag }
          )
        ),
    },
    {
      name: "diagnostic_delete",
      description:
        "Deletes the specified Diagnostic via DELETE .../diagnostics/{diagnosticId}; the etag is required and sent as If-Match.",
      method: "DELETE",
      path: DIAGNOSTIC,
      operationId: "Diagnostic_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.diagnosticDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
            },
            { apiVersion: parsed.apiVersion, etag: parsed.etag }
          );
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
