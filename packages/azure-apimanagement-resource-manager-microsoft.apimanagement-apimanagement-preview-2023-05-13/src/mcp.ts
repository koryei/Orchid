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

/** Semantic MCP server exposing every operation of the developer portal revisions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-13";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const REVISIONS = `${SERVICE_BASE}/portalRevisions`;
const REVISION = `${REVISIONS}/{portalRevisionId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const portalRevisionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Portal revision identifier, unique within the API Management service");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-05-01-preview)");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const revisionFields = {
  ...serviceFields,
  portalRevisionId: portalRevisionIdSchema,
};

const revisionSchema = z.object(revisionFields).strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .min(1)
      .max(1024)
      .optional()
      .describe("OData filter over name, description and isCurrent fields"),
    top: z.number().int().positive().max(500).optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const revisionPropertiesSchema = z
  .object({
    description: z.string().max(2000).optional().describe("Portal revision description"),
    isCurrent: z.boolean().optional().describe("Makes the revision publicly accessible when true"),
  })
  .strict();

const createSchema = z
  .object({
    ...revisionFields,
    body: revisionPropertiesSchema.describe("Developer portal revision properties"),
  })
  .strict();

const updateSchema = z
  .object({
    ...revisionFields,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the current entity state, sent as the If-Match precondition"),
    body: revisionPropertiesSchema.describe("Developer portal revision properties to patch"),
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
        "Lists the developer portal revisions of an API Management service from GET .../portalRevisions, with optional OData filter, top and skip paging parameters.",
      method: "GET",
      path: REVISIONS,
      operationId: "PortalRevision_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PortalRevisionCollection> =>
          client.portalRevisionListByService(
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
        "Reads the ETag of one developer portal revision from HEAD .../portalRevisions/{portalRevisionId}, for conditional requests.",
      method: "HEAD",
      path: REVISION,
      operationId: "PortalRevision_GetEntityTag",
      inputSchema: revisionSchema,
      handler: (input) =>
        run(revisionSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.portalRevisionGetEntityTag(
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
      description: "Gets one developer portal revision by identifier from GET .../portalRevisions/{portalRevisionId}.",
      method: "GET",
      path: REVISION,
      operationId: "PortalRevision_Get",
      inputSchema: revisionSchema,
      handler: (input) =>
        run(revisionSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.portalRevisionGet(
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
        "Creates a new developer portal revision by running the portal publication, or replaces an existing one, via PUT .../portalRevisions/{portalRevisionId}.",
      method: "PUT",
      path: REVISION,
      operationId: "PortalRevision_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.portalRevisionCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalRevisionId: parsed.portalRevisionId,
            },
            { properties: parsed.body },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "portal_revision_update",
      description:
        "Updates the description of a developer portal revision or makes it the current one via PATCH .../portalRevisions/{portalRevisionId}, guarded by the If-Match ETag.",
      method: "PATCH",
      path: REVISION,
      operationId: "PortalRevision_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<PortalRevisionContract> =>
          client.portalRevisionUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalRevisionId: parsed.portalRevisionId,
            },
            { properties: parsed.body },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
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
