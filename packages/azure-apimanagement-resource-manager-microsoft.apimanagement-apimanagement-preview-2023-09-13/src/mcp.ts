import { z } from "zod";
import {
  ApiError,
  ApiManagementClient,
  createClient,
  type ClientOptions,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the API Management revisions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-13";
const SERVER_VERSION = "0.0.1";

const serviceSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const revisionSchema = serviceSchema
  .extend({
    portalRevisionId: z.string().min(1).describe("Developer portal revision identifier"),
  })
  .strict();

const listSchema = serviceSchema
  .extend({
    filter: z.string().min(1).optional().describe("OData $filter, e.g. isCurrent eq true"),
    top: z.number().int().positive().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
  })
  .strict();

const revisionBodySchema = z
  .object({
    description: z.string().optional().describe("Revision description"),
    isCurrent: z.boolean().optional().describe("Whether the revision is publicly accessible"),
  })
  .strict();

const getSchema = revisionSchema;
const etagSchema = revisionSchema;
const createSchema = revisionSchema.extend({ body: revisionBodySchema });
const updateSchema = revisionSchema.extend({
  body: revisionBodySchema,
  ifMatch: z.string().min(1).optional().describe("If-Match entity tag, defaults to *"),
});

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

function toBody(input: z.infer<typeof revisionBodySchema>): PortalRevisionContract {
  const properties: { description?: string; isCurrent?: boolean } = {};
  if (input.description !== undefined) {
    properties.description = input.description;
  }
  if (input.isCurrent !== undefined) {
    properties.isCurrent = input.isCurrent;
  }
  return { properties };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return [
    {
      name: "portal_revision_list_by_service",
      description: "List the developer portal revisions of an API Management service (GET portalRevisions).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions",
      operationId: "PortalRevision_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PortalRevisionCollection> =>
          client.listByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { $filter: parsed.filter, $top: parsed.top, $skip: parsed.skip }
          )
        ),
    },
    {
      name: "portal_revision_get_entity_tag",
      description: "Read the entity tag (ETag) of one portal revision with a HEAD request.",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
      operationId: "PortalRevision_GetEntityTag",
      inputSchema: etagSchema,
      handler: (input) =>
        run(etagSchema, input, async (parsed): Promise<EntityTagResult> => client.getEntityTag(parsed)),
    },
    {
      name: "portal_revision_get",
      description: "Fetch a single developer portal revision by identifier.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
      operationId: "PortalRevision_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PortalRevisionContract> => client.get(parsed)),
    },
    {
      name: "portal_revision_create_or_update",
      description: "Create a new developer portal revision by publishing the portal.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
      operationId: "PortalRevision_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalRevisionId: parsed.portalRevisionId,
            },
            toBody(parsed.body)
          )
        ),
    },
    {
      name: "portal_revision_update",
      description: "Update a revision description or make the revision current (PATCH, requires If-Match).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
      operationId: "PortalRevision_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalRevisionId: parsed.portalRevisionId,
            },
            toBody(parsed.body),
            { ifMatch: parsed.ifMatch }
          )
        ),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(createClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(createClient());

export type { ClientOptions };
