import { z } from "zod";
import {
  ApiError,
  FrontDoorClient,
  type CheckNameAvailabilityInput,
  type ClientOptions,
  type CustomHttpsConfiguration,
  type FrontDoor,
  type PurgeParameters,
  type ResourceType,
  type ValidateCustomDomainInput,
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

/** Semantic MCP server exposing every operation of the Front Door API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-frontdoor-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .string()
  .regex(/^[0-9a-zA-Z][0-9a-zA-Z-]*$/, "Invalid subscription identifier")
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_\-().]*[^.]$/, "Invalid resource group name")
  .describe("Name of the Resource group within the Azure subscription");

const frontDoorNameSchema = z
  .string()
  .regex(/^[a-zA-Z0-9]+([-a-zA-Z0-9]?[a-zA-Z0-9])*$/, "Invalid Front Door name")
  .describe("Name of the Front Door which is globally unique");

const frontendEndpointNameSchema = z
  .string()
  .regex(/^[a-zA-Z0-9]+(-*[a-zA-Z0-9])*$/, "Invalid frontend endpoint name")
  .describe("Name of the Frontend endpoint which is unique within the Front Door");

const resourceIdSchema = z.object({ id: z.string().optional() }).strict();

const frontDoorBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        friendlyName: z.string().optional(),
        enabledState: z.enum(["Enabled", "Disabled"]).optional(),
        backendPools: z.array(z.record(z.unknown())).optional(),
        frontendEndpoints: z.array(z.record(z.unknown())).optional(),
        healthProbeSettings: z.array(z.record(z.unknown())).optional(),
        loadBalancingSettings: z.array(z.record(z.unknown())).optional(),
        routingRules: z.array(z.record(z.unknown())).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const checkNameSchema = z
  .object({
    name: z.string().min(1).describe("The resource name to validate"),
    type: z
      .enum(["Microsoft.Network/frontDoors", "Microsoft.Network/frontDoors/frontendEndpoints"])
      .describe("Type of Front Door resource"),
  })
  .strict();

const httpsConfigurationSchema = z
  .object({
    certificateSource: z.enum(["AzureKeyVault", "FrontDoor"]).optional(),
    protocolType: z.enum(["ServerNameIndication"]).optional(),
    frontDoorCertificateSourceParameters: z
      .object({ certificateType: z.enum(["Dedicated"]).optional() })
      .strict()
      .optional(),
    keyVaultCertificateSourceParameters: z
      .object({
        secretName: z.string().optional(),
        secretVersion: z.string().optional(),
        vault: resourceIdSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const purgeSchema = z
  .object({
    contentPaths: z
      .array(z.string().min(1))
      .min(1)
      .describe("The path to the content to be purged. Can describe a file path or a wild card directory"),
  })
  .strict();

const validateCustomDomainSchema = z
  .object({ hostName: z.string().min(1).describe("The host name of the custom domain. Must be a domain name") })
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

function tool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool {
  return spec;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FrontDoorClient): readonly McpTool[] {
  return [
    tool({
      name: "check_front_door_name_availability",
      description:
        "Check the availability of a Front Door resource name (POST /providers/Microsoft.Network/checkFrontDoorNameAvailability).",
      method: "POST",
      path: "/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      operationId: "CheckFrontDoorNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, (parsed) =>
          client.checkFrontDoorNameAvailability(parsed as CheckNameAvailabilityInput)
        ),
    }),
    tool({
      name: "check_front_door_name_availability_with_subscription",
      description:
        "Check the availability of a Front Door subdomain within a subscription (POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      operationId: "CheckFrontDoorNameAvailabilityWithSubscription",
      inputSchema: z.object({ subscriptionId: subscriptionSchema, body: checkNameSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionSchema, body: checkNameSchema }).strict(),
          input,
          (parsed) =>
            client.checkFrontDoorNameAvailabilityWithSubscription(
              parsed.subscriptionId,
              parsed.body as CheckNameAvailabilityInput
            )
        ),
    }),
    tool({
      name: "front_doors_list",
      description: "List all Front Doors within an Azure subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors",
      operationId: "FrontDoors_List",
      inputSchema: z.object({ subscriptionId: subscriptionSchema }).strict(),
      handler: (input) =>
        run(z.object({ subscriptionId: subscriptionSchema }).strict(), input, (parsed) =>
          client.listFrontDoors(parsed.subscriptionId)
        ),
    }),
    tool({
      name: "front_doors_list_by_resource_group",
      description:
        "List all Front Doors within a resource group under a subscription (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors",
      operationId: "FrontDoors_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId: subscriptionSchema, resourceGroupName: resourceGroupSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionSchema, resourceGroupName: resourceGroupSchema }).strict(),
          input,
          (parsed) => client.listFrontDoorsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    }),
    tool({
      name: "front_doors_delete",
      description:
        "Delete an existing Front Door with the specified parameters (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      operationId: "FrontDoors_Delete",
      inputSchema: z
        .object({
          subscriptionId: subscriptionSchema,
          resourceGroupName: resourceGroupSchema,
          frontDoorName: frontDoorNameSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionSchema,
              resourceGroupName: resourceGroupSchema,
              frontDoorName: frontDoorNameSchema,
            })
            .strict(),
          input,
          (parsed) =>
            client.deleteFrontDoor(parsed.subscriptionId, parsed.resourceGroupName, parsed.frontDoorName)
        ),
    }),
    tool({
      name: "front_doors_get",
      description:
        "Get a Front Door with the specified name under a subscription and resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      operationId: "FrontDoors_Get",
      inputSchema: z
        .object({
          subscriptionId: subscriptionSchema,
          resourceGroupName: resourceGroupSchema,
          frontDoorName: frontDoorNameSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionSchema,
              resourceGroupName: resourceGroupSchema,
              frontDoorName: frontDoorNameSchema,
            })
            .strict(),
          input,
          (parsed) => client.getFrontDoor(parsed.subscriptionId, parsed.resourceGroupName, parsed.frontDoorName)
        ),
    }),
    tool({
      name: "front_doors_create_or_update",
      description:
        "Create a new Front Door with a Front Door name under the specified subscription and resource group (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      operationId: "FrontDoors_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionSchema,
          resourceGroupName: resourceGroupSchema,
          frontDoorName: frontDoorNameSchema,
          body: frontDoorBodySchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionSchema,
              resourceGroupName: resourceGroupSchema,
              frontDoorName: frontDoorNameSchema,
              body: frontDoorBodySchema,
            })
            .strict(),
          input,
          (parsed) =>
            client.createOrUpdateFrontDoor(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.frontDoorName,
              parsed.body as FrontDoor
            )
        ),
    }),
    tool({
      name: "frontend_endpoints_list_by_front_door",
      description:
        "List all frontend endpoints within a Front Door (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints",
      operationId: "FrontendEndpoints_ListByFrontDoor",
      inputSchema: z
        .object({
          subscriptionId: subscriptionSchema,
          resourceGroupName: resourceGroupSchema,
          frontDoorName: frontDoorNameSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionSchema,
              resourceGroupName: resourceGroupSchema,
              frontDoorName: frontDoorNameSchema,
            })
            .strict(),
          input,
          (parsed) =>
            client.listFrontendEndpointsByFrontDoor(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.frontDoorName
            )
        ),
    }),
    tool({
      name: "frontend_endpoints_get",
      description:
        "Get a frontend endpoint with the specified name within the specified Front Door (GET .../frontendEndpoints/{frontendEndpointName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}",
      operationId: "FrontendEndpoints_Get",
      inputSchema: z
        .object({
          subscriptionId: subscriptionSchema,
          resourceGroupName: resourceGroupSchema,
          frontDoorName: frontDoorNameSchema,
          frontendEndpointName: frontendEndpointNameSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionSchema,
              resourceGroupName: resourceGroupSchema,
              frontDoorName: frontDoorNameSchema,
              frontendEndpointName: frontendEndpointNameSchema,
            })
            .strict(),
          input,
          (parsed) =>
            client.getFrontendEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.frontDoorName,
              parsed.frontendEndpointName
            )
        ),
    }),
    tool({
      name: "frontend_endpoints_disable_https",
      description: "Disable a frontendEndpoint for HTTPS traffic (POST .../frontendEndpoints/{frontendEndpointName}/disableHttps).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/disableHttps",
      operationId: "FrontendEndpoints_DisableHttps",
      inputSchema: z
        .object({
          subscriptionId: subscriptionSchema,
          resourceGroupName: resourceGroupSchema,
          frontDoorName: frontDoorNameSchema,
          frontendEndpointName: frontendEndpointNameSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionSchema,
              resourceGroupName: resourceGroupSchema,
              frontDoorName: frontDoorNameSchema,
              frontendEndpointName: frontendEndpointNameSchema,
            })
            .strict(),
          input,
          (parsed) =>
            client.disableHttps(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.frontDoorName,
              parsed.frontendEndpointName
            )
        ),
    }),
    tool({
      name: "frontend_endpoints_enable_https",
      description: "Enable a frontendEndpoint for HTTPS traffic (POST .../frontendEndpoints/{frontendEndpointName}/enableHttps).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/enableHttps",
      operationId: "FrontendEndpoints_EnableHttps",
      inputSchema: z
        .object({
          subscriptionId: subscriptionSchema,
          resourceGroupName: resourceGroupSchema,
          frontDoorName: frontDoorNameSchema,
          frontendEndpointName: frontendEndpointNameSchema,
          body: httpsConfigurationSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionSchema,
              resourceGroupName: resourceGroupSchema,
              frontDoorName: frontDoorNameSchema,
              frontendEndpointName: frontendEndpointNameSchema,
              body: httpsConfigurationSchema,
            })
            .strict(),
          input,
          (parsed) =>
            client.enableHttps(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.frontDoorName,
              parsed.frontendEndpointName,
              parsed.body as CustomHttpsConfiguration
            )
        ),
    }),
    tool({
      name: "endpoints_purge_content",
      description:
        "Remove content from Front Door (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge",
      operationId: "Endpoints_PurgeContent",
      inputSchema: z
        .object({
          subscriptionId: subscriptionSchema,
          resourceGroupName: resourceGroupSchema,
          frontDoorName: frontDoorNameSchema,
          body: purgeSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionSchema,
              resourceGroupName: resourceGroupSchema,
              frontDoorName: frontDoorNameSchema,
              body: purgeSchema,
            })
            .strict(),
          input,
          (parsed) =>
            client.purgeContent(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.frontDoorName,
              parsed.body as PurgeParameters
            )
        ),
    }),
    tool({
      name: "front_doors_validate_custom_domain",
      description:
        "Validate the custom domain mapping in DNS (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain",
      operationId: "FrontDoors_ValidateCustomDomain",
      inputSchema: z
        .object({
          subscriptionId: subscriptionSchema,
          resourceGroupName: resourceGroupSchema,
          frontDoorName: frontDoorNameSchema,
          body: validateCustomDomainSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionSchema,
              resourceGroupName: resourceGroupSchema,
              frontDoorName: frontDoorNameSchema,
              body: validateCustomDomainSchema,
            })
            .strict(),
          input,
          (parsed) =>
            client.validateCustomDomain(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.frontDoorName,
              parsed.body as ValidateCustomDomainInput
            )
        ),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FrontDoorClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const match = tools.find((entry) => entry.name === name);
      if (!match) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return match.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FrontDoorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FrontDoorClient());

export type { ClientOptions, ResourceType };
