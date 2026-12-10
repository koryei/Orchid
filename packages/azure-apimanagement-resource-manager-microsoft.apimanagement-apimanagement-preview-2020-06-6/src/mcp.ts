import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type DiagnosticContract } from "./client";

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

/** Semantic MCP server exposing every operation of the API Management Diagnostics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-6";
const SERVER_VERSION = "0.0.1";

const DIAGNOSTICS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/{diagnosticId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).optional().describe("Resource group name"),
  serviceName: z.string().min(1).optional().describe("API Management service name"),
};

const diagnosticContractSchema: z.ZodType<DiagnosticContract> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        alwaysLog: z.string().optional(),
        loggerId: z.string().optional(),
        verbosity: z.string().optional(),
        sampling: z
          .object({
            samplingType: z.string().optional(),
            percentage: z.number().min(0).max(100).optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData $filter expression, e.g. name eq 'applicationinsights'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ ...scopeShape, diagnosticId: z.string().min(1).describe("Diagnostic identifier") }).strict();

const createSchema = z
  .object({
    ...scopeShape,
    diagnosticId: z.string().min(1).describe("Diagnostic identifier"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
    body: diagnosticContractSchema.describe("Diagnostic create parameters"),
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    diagnosticId: z.string().min(1).describe("Diagnostic identifier"),
    ifMatch: z.string().min(1).describe("ETag of the entity to update (If-Match, required)"),
    body: diagnosticContractSchema.describe("Diagnostic update parameters"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    diagnosticId: z.string().min(1).describe("Diagnostic identifier"),
    ifMatch: z.string().min(1).describe("ETag of the entity to delete (If-Match, required)"),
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
      description: `Lists all diagnostics of the API Management service instance (GET ${DIAGNOSTICS_PATH}).`,
      method: "GET",
      path: DIAGNOSTICS_PATH,
      operationId: "Diagnostic_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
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
      description: `Gets the entity state (ETag) of a diagnostic (HEAD ${DIAGNOSTIC_PATH}).`,
      method: "HEAD",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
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
      description: `Gets the details of a diagnostic (GET ${DIAGNOSTIC_PATH}).`,
      method: "GET",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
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
      description: `Creates a new diagnostic or updates an existing one (PUT ${DIAGNOSTIC_PATH}).`,
      method: "PUT",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createOrUpdateDiagnostic({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            diagnosticId: parsed.diagnosticId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "diagnostic_update",
      description: `Updates the details of a diagnostic (PATCH ${DIAGNOSTIC_PATH}).`,
      method: "PATCH",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.updateDiagnostic({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            diagnosticId: parsed.diagnosticId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "diagnostic_delete",
      description: `Deletes the specified diagnostic (DELETE ${DIAGNOSTIC_PATH}).`,
      method: "DELETE",
      path: DIAGNOSTIC_PATH,
      operationId: "Diagnostic_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.deleteDiagnostic({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            diagnosticId: parsed.diagnosticId,
            ifMatch: parsed.ifMatch,
          });
          return { deleted: parsed.diagnosticId };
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
