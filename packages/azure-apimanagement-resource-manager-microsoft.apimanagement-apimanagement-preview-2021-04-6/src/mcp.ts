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

/** Semantic MCP server exposing every operation of the Azure API Management Diagnostic provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-6";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const DIAGNOSTICS_PATH = `${SERVICE_BASE}/diagnostics`;
const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/{diagnosticId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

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
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Diagnostic identifier. Must be unique in the current API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, used for optimistic concurrency control");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-04-01-preview)");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter over the diagnostic name field");

const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const dataMaskingEntitySchema = z
  .object({
    mode: z.enum(["Mask", "Hide"]).optional().describe("Data masking mode"),
    value: z.string().min(1).describe("Name of the entity to mask or hide"),
  })
  .strict();

const dataMaskingSchema = z
  .object({
    queryParams: z.array(dataMaskingEntitySchema).optional(),
    headers: z.array(dataMaskingEntitySchema).optional(),
  })
  .strict();

const bodyDiagnosticSettingsSchema = z
  .object({
    bytes: z.number().int().min(1).max(8192).optional().describe("Number of request body bytes to log"),
  })
  .strict();

const httpMessageDiagnosticSchema = z
  .object({
    body: bodyDiagnosticSettingsSchema.optional(),
    dataMasking: dataMaskingSchema.optional(),
    headers: z.array(z.string().min(1)).optional().describe("Array of HTTP headers that should be logged"),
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
    samplingType: z.enum(["fixed"]).optional().describe("Sampling type"),
    percentage: z.number().min(0).max(100).optional().describe("Sampling percentage"),
  })
  .strict();

const diagnosticPropertiesSchema = z
  .object({
    alwaysLog: z.enum(["allErrors"]).optional().describe("Specifies for what type of messages sampling settings should not apply"),
    backend: pipelineDiagnosticSettingsSchema.optional(),
    frontend: pipelineDiagnosticSettingsSchema.optional(),
    httpCorrelationProtocol: z.enum(["None", "Legacy", "W3C"]).optional(),
    logClientIp: z.boolean().optional().describe("Log the client IP address"),
    loggerId: z.string().min(1).describe("Resource Id of a target logger"),
    metrics: z.boolean().optional().describe("Emit custom metrics"),
    operationNameFormat: z.enum(["Name", "Url"]).optional(),
    sampling: samplingSettingsSchema.optional(),
    verbosity: z.enum(["verbose", "information", "error"]).optional(),
  })
  .strict();

const diagnosticContractSchema = z
  .object({
    properties: diagnosticPropertiesSchema.optional(),
  })
  .strict()
  .describe("Diagnostic details");

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const diagnosticListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    filter: filterSchema,
    top: topSchema,
    skip: skipSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const diagnosticSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    diagnosticId: diagnosticIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const diagnosticMutateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    diagnosticId: diagnosticIdSchema,
    ifMatch: ifMatchSchema.optional(),
    body: diagnosticContractSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const diagnosticDeleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    diagnosticId: diagnosticIdSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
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
      name: "diagnostic_list_by_service",
      description: "Lists all diagnostics of the API Management service instance.",
      method: "GET",
      path: DIAGNOSTICS_PATH,
      operationId: "Diagnostic_ListByService",
      inputSchema: diagnosticListSchema,
      handler: (input) =>
        run(diagnosticListSchema, input, async (parsed): Promise<DiagnosticCollection> =>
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
      description: "Gets the entity state (Etag) version of the Diagnostic specified by its identifier.",
      method: "HEAD",
      path: DIAGNOSTIC_PATH,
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
      description: "Gets the details of the Diagnostic specified by its identifier.",
      method: "GET",
      path: DIAGNOSTIC_PATH,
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
      description: "Creates a new Diagnostic or updates an existing one.",
      method: "PUT",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_CreateOrUpdate",
      inputSchema: diagnosticMutateSchema,
      handler: (input) =>
        run(diagnosticMutateSchema, input, async (parsed): Promise<DiagnosticContract> =>
          client.diagnosticCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "diagnostic_update",
      description: "Updates the details of the Diagnostic specified by its identifier.",
      method: "PATCH",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_Update",
      inputSchema: diagnosticMutateSchema,
      handler: (input) =>
        run(diagnosticMutateSchema, input, async (parsed): Promise<DiagnosticContract> =>
          client.diagnosticUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "diagnostic_delete",
      description: "Deletes the specified Diagnostic.",
      method: "DELETE",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_Delete",
      inputSchema: diagnosticDeleteSchema,
      handler: (input) =>
        run(diagnosticDeleteSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.diagnosticDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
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

export type { ClientOptions };
