import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type PortalConfigCollection,
  type PortalConfigContract,
  type PortalConfigUpdate,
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

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-3";
const SERVER_VERSION = "2022-04-01-preview";

const serviceScopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group holding the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const portalConfigScopeSchema = serviceScopeSchema
  .extend({
    portalConfigId: z
      .string()
      .min(1)
      .describe("Portal configuration id, e.g. default or apimdeveloperportal"),
  })
  .strict();

const signinSchema = z
  .object({
    require: z.boolean().optional().describe("Whether sign-in is required to browse the portal"),
    termsOfService: z
      .object({
        require: z.boolean().optional(),
        text: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const delegationSchema = z
  .object({
    subscriptions: z
      .object({ enabled: z.boolean().optional(), delegationUri: z.string().optional() })
      .strict()
      .optional(),
    userRegistration: z
      .object({ enabled: z.boolean().optional(), delegationUri: z.string().optional() })
      .strict()
      .optional(),
    login: z
      .object({ enabled: z.boolean().optional(), delegationUri: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const propertiesSchema = z
  .object({
    enableBasicAuth: z.boolean().optional().describe("Whether HTTP basic authentication is enabled"),
    signin: signinSchema.optional(),
    delegation: delegationSchema.optional(),
    cors: z.object({ allowedOrigins: z.array(z.string()).optional() }).strict().optional(),
    csp: z
      .object({
        enabled: z.boolean().optional(),
        reportUri: z.string().optional(),
        allowedSources: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const updateBodySchema = z
  .object({ properties: propertiesSchema.optional() })
  .strict()
  .describe("Portal configuration payload sent in the request body");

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

const listPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs";
const itemPath = `${listPath}/{portalConfigId}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const updateSchema = portalConfigScopeSchema
    .extend({
      ifMatch: z.string().min(1).describe("ETag of the entity, sent as the If-Match header"),
      body: updateBodySchema,
    })
    .strict();

  return [
    {
      name: "portal_config_list_by_service",
      description:
        "List the developer portal configurations of an API Management service (GET portalconfigs).",
      method: "GET",
      path: listPath,
      operationId: "PortalConfig_ListByService",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed): Promise<PortalConfigCollection> =>
          client.portalConfigListByService(parsed)
        ),
    },
    {
      name: "portal_config_get_entity_tag",
      description:
        "Read the entity tag (ETag) of one developer portal configuration (HEAD portalconfigs/{portalConfigId}).",
      method: "HEAD",
      path: itemPath,
      operationId: "PortalConfig_GetEntityTag",
      inputSchema: portalConfigScopeSchema,
      handler: (input) =>
        run(portalConfigScopeSchema, input, async (parsed): Promise<string> => {
          const etag = await client.portalConfigGetEntityTag(parsed);
          return etag ?? "";
        }),
    },
    {
      name: "portal_config_get",
      description:
        "Get one developer portal configuration (GET portalconfigs/{portalConfigId}).",
      method: "GET",
      path: itemPath,
      operationId: "PortalConfig_Get",
      inputSchema: portalConfigScopeSchema,
      handler: (input) =>
        run(portalConfigScopeSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.portalConfigGet(parsed)
        ),
    },
    {
      name: "portal_config_update",
      description:
        "Update one developer portal configuration (PATCH portalconfigs/{portalConfigId}) using an If-Match ETag.",
      method: "PATCH",
      path: itemPath,
      operationId: "PortalConfig_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.portalConfigUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalConfigId: parsed.portalConfigId,
            },
            parsed.body as PortalConfigUpdate,
            parsed.ifMatch
          )
        ),
    },
    {
      name: "portal_config_create_or_update",
      description:
        "Create or update one developer portal configuration (PUT portalconfigs/{portalConfigId}) using an If-Match ETag.",
      method: "PUT",
      path: itemPath,
      operationId: "PortalConfig_CreateOrUpdate",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.portalConfigCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalConfigId: parsed.portalConfigId,
            },
            parsed.body as PortalConfigUpdate,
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
