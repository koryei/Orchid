import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiResult,
  type ClientOptions,
  type JsonValue,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-8";
const SERVER_VERSION = "0.0.1";

const listPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const itemPath = `${listPath}/{diagnosticId}`;

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ])
);

const idSegment = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^/\\?#]+$/, "must not contain / \\ ? or #")
  .describe("Azure resource identifier segment");

const scopeShape = {
  subscriptionId: idSegment.describe("Azure subscription identifier"),
  resourceGroupName: idSegment.describe("Resource group containing the API Management service"),
  serviceName: idSegment.describe("API Management service name"),
};

const diagnosticId = idSegment.describe("Diagnostic identifier, e.g. applicationinsights");

const listSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. name eq 'applicationinsights' (sent as $filter)"),
    top: z.number().int().positive().max(1000).optional().describe("Maximum records to return ($top)"),
    skip: z.number().int().nonnegative().optional().describe("Records to skip ($skip)"),
  })
  .strict();

const getSchema = z.object({ ...scopeShape, diagnosticId }).strict();

const createSchema = z
  .object({
    ...scopeShape,
    diagnosticId,
    body: jsonValueSchema.describe("Diagnostic contract payload as JSON"),
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("Entity tag for optimistic concurrency (If-Match), '*' to force"),
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    diagnosticId,
    body: jsonValueSchema.describe("Diagnostic update payload as JSON"),
    ifMatch: z.string().min(1).describe("Entity tag for optimistic concurrency (If-Match, required)"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    diagnosticId,
    ifMatch: z.string().min(1).describe("Entity tag for optimistic concurrency (If-Match, required)"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "OK" }] };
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

function envelope(result: ApiResult<unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { status: result.status };
  if (result.etag !== null) {
    out.etag = result.etag;
  }
  if (result.data !== undefined) {
    out.body = result.data;
  }
  return out;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"} ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input: ${detail}`));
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
        "Lists all diagnostics of the API Management service instance. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics.",
      method: "GET",
      path: listPath,
      operationId: "Diagnostic_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          envelope(
            await client.diagnosticListByService({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            })
          )
        ),
    },
    {
      name: "diagnostic_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the Diagnostic specified by its identifier. HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}.",
      method: "HEAD",
      path: itemPath,
      operationId: "Diagnostic_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          envelope(
            await client.diagnosticGetEntityTag({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
            })
          )
        ),
    },
    {
      name: "diagnostic_get",
      description:
        "Gets the details of the Diagnostic specified by its identifier. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}.",
      method: "GET",
      path: itemPath,
      operationId: "Diagnostic_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          envelope(
            await client.diagnosticGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
            })
          )
        ),
    },
    {
      name: "diagnostic_create_or_update",
      description:
        "Creates a new Diagnostic or updates an existing one. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}.",
      method: "PUT",
      path: itemPath,
      operationId: "Diagnostic_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          envelope(
            await client.diagnosticCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
              body: parsed.body,
              ifMatch: parsed.ifMatch,
            })
          )
        ),
    },
    {
      name: "diagnostic_update",
      description:
        "Updates the details of the Diagnostic specified by its identifier. PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}.",
      method: "PATCH",
      path: itemPath,
      operationId: "Diagnostic_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          envelope(
            await client.diagnosticUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
              body: parsed.body,
              ifMatch: parsed.ifMatch,
            })
          )
        ),
    },
    {
      name: "diagnostic_delete",
      description:
        "Deletes the specified Diagnostic. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}.",
      method: "DELETE",
      path: itemPath,
      operationId: "Diagnostic_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          envelope(
            await client.diagnosticDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              diagnosticId: parsed.diagnosticId,
              ifMatch: parsed.ifMatch,
            })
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
