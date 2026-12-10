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

/** Semantic MCP server exposing every operation of the API Management spec. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-13";
const SERVER_VERSION = "2020-06-01-preview";

const servicePathShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const revisionPathShape = {
  ...servicePathShape,
  portalRevisionId: z.string().min(1).describe("Developer portal revision identifier"),
};

const revisionPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Revision description"),
    statusDetails: z.string().optional().describe("Human readable status details"),
    status: z.string().optional().describe("Revision status, e.g. completed or failed"),
    isCurrent: z.boolean().optional().describe("Whether this revision is the current portal"),
    createdDateTime: z.string().optional().describe("Creation timestamp (ISO 8601)"),
    updatedDateTime: z.string().optional().describe("Last update timestamp (ISO 8601)"),
  })
  .strict();

const revisionBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: revisionPropertiesSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...servicePathShape,
    filter: z
      .string()
      .optional()
      .describe("OData filter over name, description and isCurrent fields"),
    top: z.number().int().positive().optional().describe("Maximum number of entries to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
  })
  .strict();

const getSchema = z.object({ ...revisionPathShape }).strict();

const getEntityTagSchema = z.object({ ...revisionPathShape }).strict();

const createSchema = z.object({ ...revisionPathShape, body: revisionBodySchema }).strict();

const updateSchema = z
  .object({
    ...revisionPathShape,
    body: revisionBodySchema,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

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
      name: "portal_revision_list_by_service",
      description:
        "Lists developer portal revisions of an API Management service (GET portalRevisions).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions",
      operationId: "PortalRevision_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PortalRevisionCollection> =>
          client.listPortalRevisions(parsed)
        ),
    },
    {
      name: "portal_revision_get_entity_tag",
      description:
        "Reads the ETag of a developer portal revision without a body (HEAD portalRevisions/{portalRevisionId}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
      operationId: "PortalRevision_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed): Promise<{ entityTag: string }> => {
          await client.getPortalRevisionEntityTag(parsed);
          return { entityTag: "ok" };
        }),
    },
    {
      name: "portal_revision_get",
      description:
        "Gets one developer portal revision by identifier (GET portalRevisions/{portalRevisionId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
      operationId: "PortalRevision_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.getPortalRevision(parsed)
        ),
    },
    {
      name: "portal_revision_create_or_update",
      description:
        "Creates or replaces a developer portal revision (PUT portalRevisions/{portalRevisionId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
      operationId: "PortalRevision_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.createOrUpdatePortalRevision(parsed, parsed.body)
        ),
    },
    {
      name: "portal_revision_update",
      description:
        "Updates the description of a portal revision or makes it current (PATCH portalRevisions/{portalRevisionId}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
      operationId: "PortalRevision_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.updatePortalRevision(parsed, parsed.body, { ifMatch: parsed.ifMatch })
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
