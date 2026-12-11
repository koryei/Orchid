import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
  type PortalConfigCollection,
  type PortalConfigContract,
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

/** Semantic MCP server exposing every operation of the portal configuration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-4";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_CONFIGS_PATH = `${SERVICE_BASE}/portalconfigs`;
const PORTAL_CONFIG_PATH = `${PORTAL_CONFIGS_PATH}/{portalConfigId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const portalConfigIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The identifier of the developer portal configuration");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-05-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity, sent as If-Match for conditional writes");

const delegationSchema = z
  .object({
    delegateRegistration: z.boolean().optional().describe("Delegation of the registration flow"),
    delegateSubscription: z.boolean().optional().describe("Delegation of the subscription flow"),
    delegationUrl: z.string().url().optional().describe("Delegation endpoint URL"),
    validationKey: z.string().optional().describe("Validation key used by the delegation endpoint"),
  })
  .strict();

const signinSchema = z
  .object({
    enabled: z.boolean().optional().describe("Sign-in flow enabled"),
  })
  .strict();

const signupSchema = z
  .object({
    enabled: z.boolean().optional().describe("Sign-up flow enabled"),
    termsOfService: z
      .object({
        consentRequired: z.boolean().optional(),
        enabled: z.boolean().optional(),
        text: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const portalConfigPropertiesSchema = z
  .object({
    delegations: delegationSchema.optional(),
    signin: signinSchema.optional(),
    signup: signupSchema.optional(),
    enableBasicAuth: z.boolean().optional().describe("Enable basic authentication for the portal"),
  })
  .strict()
  .describe("Portal configuration contract properties");

const portalConfigContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: portalConfigPropertiesSchema.optional(),
  })
  .strict()
  .describe("Developer portal configuration contract");

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const portalConfigSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    portalConfigId: portalConfigIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const portalConfigUpsertSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    portalConfigId: portalConfigIdSchema,
    body: portalConfigContractSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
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
      name: "portal_config_list_by_service",
      description: "Lists the developer portal configurations.",
      method: "GET",
      path: PORTAL_CONFIGS_PATH,
      operationId: "PortalConfig_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PortalConfigCollection> =>
          client.portalConfigListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "portal_config_get_entity_tag",
      description: "Gets the entity state (Etag) version of the developer portal configuration.",
      method: "HEAD",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_GetEntityTag",
      inputSchema: portalConfigSchema,
      handler: (input) =>
        run(portalConfigSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.portalConfigGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalConfigId: parsed.portalConfigId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "portal_config_get",
      description: "Get the developer portal configuration.",
      method: "GET",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_Get",
      inputSchema: portalConfigSchema,
      handler: (input) =>
        run(portalConfigSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.portalConfigGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalConfigId: parsed.portalConfigId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "portal_config_update",
      description: "Update the developer portal configuration.",
      method: "PATCH",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_Update",
      inputSchema: portalConfigUpsertSchema,
      handler: (input) =>
        run(portalConfigUpsertSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.portalConfigUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalConfigId: parsed.portalConfigId,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "portal_config_create_or_update",
      description: "Create or update the developer portal configuration.",
      method: "PUT",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_CreateOrUpdate",
      inputSchema: portalConfigUpsertSchema,
      handler: (input) =>
        run(portalConfigUpsertSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.portalConfigCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              portalConfigId: parsed.portalConfigId,
              body: parsed.body,
            },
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
