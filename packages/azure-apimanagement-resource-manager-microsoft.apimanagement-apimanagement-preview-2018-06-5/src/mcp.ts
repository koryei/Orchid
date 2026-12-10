import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DiagnosticContract,
  type DiagnosticList,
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

/** Semantic MCP server exposing every operation of the Diagnostics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-5";
const SERVER_VERSION = "0.0.1";
const DIAGNOSTICS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/{diagnosticId}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-06-01-preview");

const scopeShape = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service, e.g. apimService1"),
  apiVersion: apiVersionSchema,
};

const diagnosticId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Diagnostic identifier, unique in the API Management service instance");

const httpMessageSchema = z
  .object({
    body: z
      .object({
        bytes: z
          .number()
          .int()
          .min(0)
          .max(8192)
          .optional()
          .describe("Number of body bytes to log"),
      })
      .strict()
      .optional(),
    headers: z.array(z.string()).optional().describe("Array of HTTP headers to log"),
  })
  .strict();

const pipelineSchema = z
  .object({
    request: httpMessageSchema.optional(),
    response: httpMessageSchema.optional(),
  })
  .strict();

const diagnosticBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID (read-only)"),
    name: z.string().optional().describe("Resource name (read-only)"),
    type: z.string().optional().describe("Resource type (read-only)"),
    properties: z
      .object({
        alwaysLog: z
          .enum(["allErrors"])
          .optional()
          .describe("Specifies for what type of messages sampling settings should not apply"),
        backend: pipelineSchema
          .optional()
          .describe("Diagnostic settings for messages to the backend"),
        enableHttpCorrelationHeaders: z.boolean().optional(),
        frontend: pipelineSchema
          .optional()
          .describe("Diagnostic settings for messages to the frontend"),
        loggerId: z.string().min(1).describe("Resource Id of a target logger"),
        sampling: z
          .object({
            percentage: z.number().min(0).max(100).optional(),
            samplingType: z.enum(["fixed"]).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listByServiceSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter over name: ge, le, eq, ne, gt, lt with substringof, contains"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ ...scopeShape, diagnosticId }).strict();

const getEntityTagSchema = z.object({ ...scopeShape, diagnosticId }).strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    diagnosticId,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity, required when updating an existing diagnostic"),
    body: diagnosticBodySchema.describe("Create parameters"),
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    diagnosticId,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or * for an unconditional update"),
    body: diagnosticBodySchema.describe("Diagnostic update parameters"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    diagnosticId,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or * for an unconditional update"),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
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
        "Lists all diagnostics of the Azure API Management service instance (GET .../diagnostics).",
      method: "GET",
      path: DIAGNOSTICS_PATH,
      operationId: "Diagnostic_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(
          listByServiceSchema,
          input,
          async (parsed): Promise<DiagnosticList> =>
            client.diagnosticListByService({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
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
        run(deleteSchema, input, async (parsed): Promise<{ status: number }> => ({
          status: await client.diagnosticDelete({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            diagnosticId: parsed.diagnosticId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          }),
        })),
    },
    {
      name: "diagnostic_get",
      description:
        "Gets the details of the Diagnostic specified by its identifier (GET .../diagnostics/{diagnosticId}).",
      method: "GET",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<DiagnosticContract> =>
            client.diagnosticGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "diagnostic_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the Diagnostic specified by its identifier (HEAD .../diagnostics/{diagnosticId}).",
      method: "HEAD",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(
          getEntityTagSchema,
          input,
          async (parsed): Promise<{ etag: string | null }> => ({
            etag:
              (await client.diagnosticGetEntityTag({
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                diagnosticId: parsed.diagnosticId,
                apiVersion: parsed.apiVersion,
              })) ?? null,
          })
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
        run(updateSchema, input, async (parsed): Promise<{ status: number }> => ({
          status: await client.diagnosticUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            diagnosticId: parsed.diagnosticId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          }),
        })),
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
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<DiagnosticContract> =>
            client.diagnosticCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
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
