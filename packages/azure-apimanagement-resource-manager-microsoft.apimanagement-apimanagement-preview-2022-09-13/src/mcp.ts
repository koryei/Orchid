import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PortalRevisionContract,
  type PortalRevisionCollection,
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

/** Semantic MCP server exposing every operation of the ApiManagement API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-13";
const SERVER_VERSION = "2022-09-01-preview";

const scopeShape = {
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const revisionShape = {
  ...scopeShape,
  portalRevisionId: z.string().min(1).describe("Portal revision identifier"),
};

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData filter, e.g. isCurrent eq true"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ ...revisionShape }).strict();

const entityTagSchema = z.object({ ...revisionShape }).strict();

const revisionBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        description: z.string().optional(),
        status: z.enum(["pending", "publishing", "completed", "failed"]).optional(),
        isCurrent: z.boolean().optional(),
        createdDateTime: z.string().optional(),
        updatedDateTime: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const createSchema = z
  .object({
    ...revisionShape,
    body: revisionBodySchema.describe("Portal revision contract payload"),
  })
  .strict();

const updateSchema = z
  .object({
    ...revisionShape,
    ifMatch: z.string().min(1).describe("ETag of the current entity state (If-Match)"),
    body: revisionBodySchema.describe("Portal revision contract patch payload"),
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
  const listPath =
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions";
  const revisionPath = `${listPath}/{portalRevisionId}`;
  return [
    {
      name: "portal_revision_list_by_service",
      description: "Lists the developer portal revisions of an API Management service instance.",
      method: "GET",
      path: listPath,
      operationId: "PortalRevision_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PortalRevisionCollection> =>
          client.listPortalRevisions({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "portal_revision_get_entity_tag",
      description: "Gets the ETag of a developer portal revision without fetching its body.",
      method: "HEAD",
      path: revisionPath,
      operationId: "PortalRevision_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed): Promise<string | null> =>
          client.getPortalRevisionEntityTag({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            portalRevisionId: parsed.portalRevisionId,
          })
        ),
    },
    {
      name: "portal_revision_get",
      description: "Gets the developer portal revision specified by its identifier.",
      method: "GET",
      path: revisionPath,
      operationId: "PortalRevision_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.getPortalRevision({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            portalRevisionId: parsed.portalRevisionId,
          })
        ),
    },
    {
      name: "portal_revision_create_or_update",
      description: "Creates a developer portal revision by publishing the portal.",
      method: "PUT",
      path: revisionPath,
      operationId: "PortalRevision_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.createOrUpdatePortalRevision(
            {
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalRevisionId: parsed.portalRevisionId,
            },
            parsed.body
          )
        ),
    },
    {
      name: "portal_revision_update",
      description: "Updates the description of a portal revision or makes it current.",
      method: "PATCH",
      path: revisionPath,
      operationId: "PortalRevision_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.updatePortalRevision(
            {
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalRevisionId: parsed.portalRevisionId,
            },
            parsed.body,
            parsed.ifMatch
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
