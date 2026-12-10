import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PortalRevisionCollection,
  type PortalRevisionContract,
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

/** Semantic MCP server exposing every operation of the Azure API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-11";
const SERVER_VERSION = "2021-12-01-preview";

const SERVICE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions";
const REVISION = `${SERVICE}/{portalRevisionId}`;

const scopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const listSchema = scopeSchema
  .extend({
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. \"name eq 'rev1'\" (name, description, isCurrent)"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const revisionSchema = scopeSchema
  .extend({
    portalRevisionId: z.string().min(1).describe("Portal revision identifier"),
  })
  .strict();

const revisionBodySchema = z
  .object({
    description: z.string().optional().describe("Portal revision description"),
    isCurrent: z.boolean().optional().describe("Whether the revision is publicly accessible"),
  })
  .strict();

const createSchema = revisionSchema
  .extend({
    body: revisionBodySchema.describe("Portal revision contract payload"),
  })
  .strict();

const updateSchema = revisionSchema
  .extend({
    ifMatch: z.string().min(1).describe("ETag from the HEAD operation (If-Match header)"),
    body: revisionBodySchema.describe("Portal revision contract payload"),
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function toContract(body: { description?: string; isCurrent?: boolean }): PortalRevisionContract {
  const properties: { description?: string; isCurrent?: boolean } = {};
  if (body.description !== undefined) {
    properties.description = body.description;
  }
  if (body.isCurrent !== undefined) {
    properties.isCurrent = body.isCurrent;
  }
  return { properties };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "portal_revision_list_by_service",
      description:
        "Lists developer portal's revisions for an API Management service (GET portalRevisions).",
      method: "GET",
      path: SERVICE,
      operationId: "PortalRevision_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PortalRevisionCollection> =>
          client.portalRevisionListByService(parsed)
        ),
    },
    {
      name: "portal_revision_get_entity_tag",
      description:
        "Gets the ETag of a developer portal revision without its body (HEAD portalRevisions/{id}).",
      method: "HEAD",
      path: REVISION,
      operationId: "PortalRevision_GetEntityTag",
      inputSchema: revisionSchema,
      handler: (input) =>
        run(revisionSchema, input, async (parsed): Promise<{ etag: string | null }> =>
          client.portalRevisionGetEntityTag(parsed)
        ),
    },
    {
      name: "portal_revision_get",
      description: "Gets the developer portal revision specified by its identifier (GET portalRevisions/{id}).",
      method: "GET",
      path: REVISION,
      operationId: "PortalRevision_Get",
      inputSchema: revisionSchema,
      handler: (input) =>
        run(revisionSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.portalRevisionGet(parsed)
        ),
    },
    {
      name: "portal_revision_create_or_update",
      description:
        "Creates a new developer portal revision by publishing the portal (PUT portalRevisions/{id}).",
      method: "PUT",
      path: REVISION,
      operationId: "PortalRevision_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.portalRevisionCreateOrUpdate(parsed, toContract(parsed.body))
        ),
    },
    {
      name: "portal_revision_update",
      description:
        "Updates the description of a portal revision or makes it current (PATCH portalRevisions/{id}).",
      method: "PATCH",
      path: REVISION,
      operationId: "PortalRevision_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.portalRevisionUpdate(
            { ...parsed, ifMatch: parsed.ifMatch },
            toContract(parsed.body)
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
