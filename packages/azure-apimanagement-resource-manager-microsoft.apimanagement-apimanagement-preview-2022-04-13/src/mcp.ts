/**
 * Semantic MCP server for the Azure API Management Portal Revision API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link ApiManagementClient}.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  type ClientConfig,
  type PortalRevisionCollection,
  type PortalRevisionContract,
  type PortalRevisionEntityTag,
} from "./client.js";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_REVISIONS_PATH = `${SERVICE_PATH}/portalRevisions`;
const PORTAL_REVISION_PATH = `${PORTAL_REVISIONS_PATH}/{portalRevisionId}`;

const subscriptionId = z
  .string()
  .min(1)
  .regex(/^[0-9a-zA-Z-]+$/)
  .describe("The ID of the target subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group. The name is case insensitive.");
const serviceName = z
  .string()
  .min(1)
  .describe("The name of the API Management service.");
const portalRevisionId = z
  .string()
  .min(1)
  .describe("Portal revision identifier. Must be unique in the current API Management service instance.");

const portalRevisionPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Portal revision description."),
    statusDetails: z.string().optional().describe("Portal revision publishing status details."),
    status: z.string().optional().describe("Portal revision publishing status."),
    isCurrent: z.boolean().optional().describe("Indicates if the revision is publicly accessible."),
    createdDateTime: z.string().optional().describe("Portal revision creation date and time (UTC)."),
    updatedDateTime: z.string().optional().describe("Portal revision last update date and time (UTC)."),
  })
  .strict();

const portalRevisionContractSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource ID for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: portalRevisionPropertiesSchema.optional().describe("Portal revision contract properties."),
  })
  .strict();

const serviceScopeShape = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const revisionScopeShape = {
  ...serviceScopeShape,
  portalRevisionId,
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface ServiceScopeInput {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

interface RevisionScopeInput extends ServiceScopeInput {
  readonly portalRevisionId: string;
}

interface ListInput extends ServiceScopeInput {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

interface CreateOrUpdateInput extends RevisionScopeInput {
  readonly body: PortalRevisionContract;
}

interface UpdateInput extends RevisionScopeInput {
  readonly ifMatch: string;
  readonly body: PortalRevisionContract;
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool<ServiceScopeInput & { filter?: string; top?: number; skip?: number }, PortalRevisionCollection>({
    name: "apim_portalRevision_listByService",
    description:
      "Lists the developer portal's revisions for an API Management service instance, with optional OData filtering and paging.",
    method: "GET",
    path: PORTAL_REVISIONS_PATH,
    operationId: "PortalRevision_ListByService",
    inputSchema: z
      .object({
        ...serviceScopeShape,
        filter: z
          .string()
          .optional()
          .describe(
            "OData filter. Supports name and description with ge, le, eq, ne, gt, lt, substringof, contains, startswith and endswith; isCurrent with eq and ne."
          ),
        top: z.number().int().positive().optional().describe("Number of records to return."),
        skip: z.number().int().nonnegative().optional().describe("Number of records to skip."),
      })
      .strict(),
    handler: (input: ListInput, { client }) => client.listPortalRevisions(input),
  }),
  defineTool<RevisionScopeInput, PortalRevisionEntityTag>({
    name: "apim_portalRevision_getEntityTag",
    description:
      "Gets the entity state (ETag) of a developer portal revision; returns the ETag header and HTTP status.",
    method: "HEAD",
    path: PORTAL_REVISION_PATH,
    operationId: "PortalRevision_GetEntityTag",
    inputSchema: z.object({ ...revisionScopeShape }).strict(),
    handler: (input: RevisionScopeInput, { client }) => client.getPortalRevisionEntityTag(input),
  }),
  defineTool<RevisionScopeInput, PortalRevisionContract>({
    name: "apim_portalRevision_get",
    description: "Gets the developer portal's revision specified by its identifier.",
    method: "GET",
    path: PORTAL_REVISION_PATH,
    operationId: "PortalRevision_Get",
    inputSchema: z.object({ ...revisionScopeShape }).strict(),
    handler: (input: RevisionScopeInput, { client }) => client.getPortalRevision(input),
  }),
  defineTool<CreateOrUpdateInput, PortalRevisionContract>({
    name: "apim_portalRevision_createOrUpdate",
    description:
      "Creates a new developer portal revision by running the portal's publishing. The isCurrent property indicates whether the revision is publicly accessible.",
    method: "PUT",
    path: PORTAL_REVISION_PATH,
    operationId: "PortalRevision_CreateOrUpdate",
    inputSchema: z.object({ ...revisionScopeShape, body: portalRevisionContractSchema }).strict(),
    handler: (input: CreateOrUpdateInput, { client }) => client.createOrUpdatePortalRevision(input),
  }),
  defineTool<UpdateInput, PortalRevisionContract>({
    name: "apim_portalRevision_update",
    description: "Updates the description of a portal revision or makes it the current one.",
    method: "PATCH",
    path: PORTAL_REVISION_PATH,
    operationId: "PortalRevision_Update",
    inputSchema: z
      .object({
        ...revisionScopeShape,
        ifMatch: z
          .string()
          .min(1)
          .describe("ETag of the entity. Must match the current entity state for the request to succeed."),
        body: portalRevisionContractSchema,
      })
      .strict(),
    handler: (input: UpdateInput, { client }) => client.updatePortalRevision(input),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ApiManagementClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
