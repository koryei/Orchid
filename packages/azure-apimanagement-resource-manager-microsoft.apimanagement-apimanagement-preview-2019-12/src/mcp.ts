import { z } from "zod";
import {
  ApiError,
  ApiManagementClient,
  type ClientOptions,
  type DiagnosticCollection,
  type DiagnosticContract,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12";
const SERVER_VERSION = "2019-12-01-preview";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Resource group holding the API Management service");
const serviceName = z.string().min(1).describe("API Management service instance name");
const diagnosticId = z.string().min(1).describe("Diagnostic entity identifier, e.g. applicationinsights");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity for optimistic concurrency, e.g. \"AAAAAAAANSU=\"");

const pipelineDiagnosticSettings = z
  .object({
    request: z.object({ headers: z.array(z.string()) }).partial().optional(),
    response: z.object({ headers: z.array(z.string()) }).partial().optional(),
  })
  .strict();

const diagnosticContract = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        alwaysLog: z.string().optional(),
        loggerId: z.string().optional(),
        sampling: z
          .object({ samplingType: z.string().optional(), samplingCounter: z.number().optional() })
          .strict()
          .optional(),
        frontend: pipelineDiagnosticSettings.optional(),
        backend: pipelineDiagnosticSettings.optional(),
        enableHttpCorrelationHeaders: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Diagnostic contract payload");

const servicePath = { subscriptionId, resourceGroupName, serviceName };
const diagnosticPath = { ...servicePath, diagnosticId };

const listSchema = z
  .object({
    ...servicePath,
    filter: z.string().optional().describe("OData filter, e.g. name eq 'applicationinsights'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const getEntityTagSchema = z.object({ ...diagnosticPath }).strict();

const getSchema = z.object({ ...diagnosticPath }).strict();

const createSchema = z
  .object({
    ...diagnosticPath,
    ifMatch: ifMatch.optional(),
    body: diagnosticContract,
  })
  .strict();

const updateSchema = z
  .object({
    ...diagnosticPath,
    ifMatch,
    body: diagnosticContract,
  })
  .strict();

const deleteSchema = z
  .object({
    ...diagnosticPath,
    ifMatch,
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
    return { content: [{ type: "text", text: parsed.error.message }], isError: true };
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return [
    {
      name: "diagnostic_list_by_service",
      description: "Lists all diagnostics of the API Management service instance (GET /diagnostics).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics",
      operationId: "Diagnostic_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed): Promise<DiagnosticCollection> =>
          client.listDiagnostics({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "diagnostic_get_entity_tag",
      description: "Gets the entity state (ETag) version of a diagnostic (HEAD /diagnostics/{diagnosticId}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
      operationId: "Diagnostic_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, (parsed): Promise<string> =>
          client.getDiagnosticEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            diagnosticId: parsed.diagnosticId,
          })
        ),
    },
    {
      name: "diagnostic_get",
      description: "Gets the details of the Diagnostic specified by its identifier (GET /diagnostics/{diagnosticId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
      operationId: "Diagnostic_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, (parsed): Promise<DiagnosticContract> =>
          client.getDiagnostic({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            diagnosticId: parsed.diagnosticId,
          })
        ),
    },
    {
      name: "diagnostic_create_or_update",
      description: "Creates a new Diagnostic or updates an existing one (PUT /diagnostics/{diagnosticId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
      operationId: "Diagnostic_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed): Promise<DiagnosticContract> =>
          client.createOrUpdateDiagnostic(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
              ifMatch: parsed.ifMatch,
            },
            parsed.body
          )
        ),
    },
    {
      name: "diagnostic_update",
      description: "Updates the details of the Diagnostic specified by its identifier (PATCH /diagnostics/{diagnosticId}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
      operationId: "Diagnostic_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<string> => {
          await client.updateDiagnostic(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
              ifMatch: parsed.ifMatch,
            },
            parsed.body
          );
          return "204 No Content";
        }),
    },
    {
      name: "diagnostic_delete",
      description: "Deletes the specified Diagnostic (DELETE /diagnostics/{diagnosticId}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
      operationId: "Diagnostic_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteDiagnostic({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            diagnosticId: parsed.diagnosticId,
            ifMatch: parsed.ifMatch,
          });
          return "204 No Content";
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());

export type { ClientOptions };
