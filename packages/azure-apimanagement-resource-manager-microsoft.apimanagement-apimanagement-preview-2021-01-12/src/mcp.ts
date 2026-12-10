import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Azure API Management portal revision API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-12";
const SERVER_VERSION = "0.0.1";

const PORTAL_REVISIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions";
const PORTAL_REVISION_PATH = `${PORTAL_REVISIONS_PATH}/{portalRevisionId}`;

const serviceScopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const revisionScopeShape = {
  ...serviceScopeShape,
  portalRevisionId: z.string().min(1).describe("Developer portal revision identifier"),
};

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the default api-version query value (2021-01-01-preview)");

const listSchema = z
  .object({
    ...serviceScopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter over name, description and isCurrent"),
    top: z.number().int().positive().optional().describe("Number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    apiVersion: apiVersionField,
  })
  .strict();

const revisionSchema = z
  .object({
    ...revisionScopeShape,
    apiVersion: apiVersionField,
  })
  .strict();

const portalRevisionPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Portal revision description"),
    isCurrent: z.boolean().optional().describe("Marks this revision as the publicly accessible one"),
  })
  .strict();

const writeSchema = z
  .object({
    ...revisionScopeShape,
    properties: portalRevisionPropertiesSchema
      .optional()
      .describe("Portal revision properties to write"),
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("Entity tag sent as the If-Match conditional header"),
    apiVersion: apiVersionField,
  })
  .strict();

const updateSchema = z
  .object({
    ...revisionScopeShape,
    properties: portalRevisionPropertiesSchema
      .optional()
      .describe("Portal revision properties to update"),
    ifMatch: z
      .string()
      .min(1)
      .describe("Entity tag sent as the If-Match conditional header (required by PATCH)"),
    apiVersion: apiVersionField,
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
      name: "portal_revision_list_by_service",
      description:
        "Lists the developer portal revisions of an API Management service, with OData $filter/$top/$skip paging.",
      method: "GET",
      path: PORTAL_REVISIONS_PATH,
      operationId: "PortalRevision_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PortalRevisionCollection> =>
          client.listPortalRevisions(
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
      name: "portal_revision_get_entity_tag",
      description:
        "Reads the current ETag of one portal revision with a HEAD request, for conditional updates.",
      method: "HEAD",
      path: PORTAL_REVISION_PATH,
      operationId: "PortalRevision_GetEntityTag",
      inputSchema: revisionSchema,
      handler: (input) =>
        run(revisionSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.getPortalRevisionEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalRevisionId: parsed.portalRevisionId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "portal_revision_get",
      description: "Gets one developer portal revision by its identifier.",
      method: "GET",
      path: PORTAL_REVISION_PATH,
      operationId: "PortalRevision_Get",
      inputSchema: revisionSchema,
      handler: (input) =>
        run(revisionSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.getPortalRevision(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalRevisionId: parsed.portalRevisionId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "portal_revision_create_or_update",
      description:
        "Creates a developer portal revision by publishing the portal, or updates an existing one. Long running operation.",
      method: "PUT",
      path: PORTAL_REVISION_PATH,
      operationId: "PortalRevision_CreateOrUpdate",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.createOrUpdatePortalRevision(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalRevisionId: parsed.portalRevisionId,
            },
            { properties: parsed.properties },
            { ifMatch: parsed.ifMatch, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "portal_revision_update",
      description:
        "Updates the description of a portal revision or makes it current. Requires the If-Match entity tag.",
      method: "PATCH",
      path: PORTAL_REVISION_PATH,
      operationId: "PortalRevision_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.updatePortalRevision(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalRevisionId: parsed.portalRevisionId,
            },
            { properties: parsed.properties },
            { ifMatch: parsed.ifMatch, apiVersion: parsed.apiVersion }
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
