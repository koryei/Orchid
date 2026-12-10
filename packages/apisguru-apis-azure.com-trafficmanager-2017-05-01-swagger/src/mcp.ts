import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
  type DeleteOperationResult,
  type Endpoint,
  type Profile,
  type ProfileListResult,
  type TrafficManagerGeographicHierarchy,
  type TrafficManagerNameAvailability,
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

/** Semantic MCP server exposing every operation of the Traffic Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-trafficmanager-2017-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const CHECK_NAME_AVAILABILITY_PATH = "/providers/Microsoft.Network/checkTrafficManagerNameAvailability";
const GEOGRAPHIC_HIERARCHIES_PATH = "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default";
const PROFILES_SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILES_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}";
const ENDPOINT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-05-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group containing the Traffic Manager resource");

const profileNameSchema = z.string().min(1).describe("The name of the Traffic Manager profile");

const endpointTypeSchema = z
  .string()
  .min(1)
  .describe("The type of the Traffic Manager endpoint, e.g. ExternalEndpoints or AzureEndpoints");

const endpointNameSchema = z.string().min(1).describe("The name of the Traffic Manager endpoint");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const dnsConfigSchema = z
  .object({
    fqdn: z.string().optional(),
    relativeName: z.string().optional(),
    ttl: z.number().optional(),
  })
  .strict();

const monitorConfigSchema = z
  .object({
    intervalInSeconds: z.number().optional(),
    path: z.string().optional(),
    port: z.number().optional(),
    profileMonitorStatus: z
      .enum(["CheckingEndpoints", "Online", "Degraded", "Disabled", "Inactive"])
      .optional(),
    protocol: z.enum(["HTTP", "HTTPS", "TCP"]).optional(),
    timeoutInSeconds: z.number().optional(),
    toleratedNumberOfFailures: z.number().optional(),
  })
  .strict();

const endpointPropertiesSchema = z
  .object({
    endpointLocation: z.string().optional(),
    endpointMonitorStatus: z
      .enum(["CheckingEndpoint", "Online", "Degraded", "Disabled", "Inactive", "Stopped"])
      .optional(),
    endpointStatus: z.enum(["Enabled", "Disabled"]).optional(),
    geoMapping: z.array(z.string()).optional(),
    minChildEndpoints: z.number().optional(),
    priority: z.number().optional(),
    target: z.string().optional(),
    targetResourceId: z.string().optional(),
    weight: z.number().optional(),
  })
  .strict();

const endpointSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: endpointPropertiesSchema.optional(),
  })
  .strict();

const profilePropertiesSchema = z
  .object({
    dnsConfig: dnsConfigSchema.optional(),
    endpoints: z.array(endpointSchema).optional(),
    monitorConfig: monitorConfigSchema.optional(),
    profileStatus: z.enum(["Enabled", "Disabled"]).optional(),
    trafficRoutingMethod: z.enum(["Performance", "Priority", "Weighted", "Geographic"]).optional(),
  })
  .strict();

const profileSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema.optional(),
    properties: profilePropertiesSchema.optional(),
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    name: z.string().optional(),
    type: z.string().optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const apiVersionOnlySchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const profileParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const profileBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    apiVersion: apiVersionSchema,
    body: profileSchema,
  })
  .strict();

const endpointParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    endpointType: endpointTypeSchema,
    endpointName: endpointNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const endpointBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    endpointType: endpointTypeSchema,
    endpointName: endpointNameSchema,
    apiVersion: apiVersionSchema,
    body: endpointSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "profiles_check_traffic_manager_relative_dns_name_availability",
      description:
        "Checks the availability of a Traffic Manager Relative DNS name via POST " +
        `${CHECK_NAME_AVAILABILITY_PATH}.`,
      method: "POST",
      path: CHECK_NAME_AVAILABILITY_PATH,
      operationId: "Profiles_CheckTrafficManagerRelativeDnsNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<TrafficManagerNameAvailability> => {
            const body: CheckTrafficManagerRelativeDnsNameAvailabilityParameters = {
              name: parsed.name,
              type: parsed.type,
            };
            return client.checkTrafficManagerRelativeDnsNameAvailability(
              body,
              { apiVersion: parsed.apiVersion },
            );
          }
        ),
    },
    {
      name: "geographic_hierarchies_get_default",
      description:
        "Gets the default Geographic Hierarchy used by the Geographic traffic routing method via GET " +
        `${GEOGRAPHIC_HIERARCHIES_PATH}.`,
      method: "GET",
      path: GEOGRAPHIC_HIERARCHIES_PATH,
      operationId: "GeographicHierarchies_GetDefault",
      inputSchema: apiVersionOnlySchema,
      handler: (input) =>
        run(
          apiVersionOnlySchema,
          input,
          async (parsed): Promise<TrafficManagerGeographicHierarchy> =>
            client.geographicHierarchiesGetDefault({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "profiles_list_by_subscription",
      description: `Lists all Traffic Manager profiles within a subscription via GET ${PROFILES_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: PROFILES_SUBSCRIPTION_PATH,
      operationId: "Profiles_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ProfileListResult> =>
            client.profilesListBySubscription({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "profiles_list_by_resource_group",
      description: `Lists all Traffic Manager profiles within a resource group via GET ${PROFILES_GROUP_PATH}.`,
      method: "GET",
      path: PROFILES_GROUP_PATH,
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ProfileListResult> =>
            client.profilesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "profiles_get",
      description: `Gets a Traffic Manager profile via GET ${PROFILE_PATH}.`,
      method: "GET",
      path: PROFILE_PATH,
      operationId: "Profiles_Get",
      inputSchema: profileParamsSchema,
      handler: (input) =>
        run(
          profileParamsSchema,
          input,
          async (parsed): Promise<Profile> =>
            client.profilesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              profileName: parsed.profileName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "profiles_create_or_update",
      description: `Creates or updates a Traffic Manager profile via PUT ${PROFILE_PATH}.`,
      method: "PUT",
      path: PROFILE_PATH,
      operationId: "Profiles_CreateOrUpdate",
      inputSchema: profileBodySchema,
      handler: (input) =>
        run(
          profileBodySchema,
          input,
          async (parsed): Promise<Profile> =>
            client.profilesCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "profiles_update",
      description: `Updates a Traffic Manager profile via PATCH ${PROFILE_PATH}.`,
      method: "PATCH",
      path: PROFILE_PATH,
      operationId: "Profiles_Update",
      inputSchema: profileBodySchema,
      handler: (input) =>
        run(
          profileBodySchema,
          input,
          async (parsed): Promise<Profile> =>
            client.profilesUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "profiles_delete",
      description: `Deletes a Traffic Manager profile via DELETE ${PROFILE_PATH}.`,
      method: "DELETE",
      path: PROFILE_PATH,
      operationId: "Profiles_Delete",
      inputSchema: profileParamsSchema,
      handler: (input) =>
        run(
          profileParamsSchema,
          input,
          async (parsed): Promise<DeleteOperationResult | undefined> =>
            client.profilesDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              profileName: parsed.profileName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "endpoints_get",
      description: `Gets a Traffic Manager endpoint via GET ${ENDPOINT_PATH}.`,
      method: "GET",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Get",
      inputSchema: endpointParamsSchema,
      handler: (input) =>
        run(
          endpointParamsSchema,
          input,
          async (parsed): Promise<Endpoint> =>
            client.endpointsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              profileName: parsed.profileName,
              endpointType: parsed.endpointType,
              endpointName: parsed.endpointName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "endpoints_create_or_update",
      description: `Creates or updates a Traffic Manager endpoint via PUT ${ENDPOINT_PATH}.`,
      method: "PUT",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_CreateOrUpdate",
      inputSchema: endpointBodySchema,
      handler: (input) =>
        run(
          endpointBodySchema,
          input,
          async (parsed): Promise<Endpoint> =>
            client.endpointsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                endpointType: parsed.endpointType,
                endpointName: parsed.endpointName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "endpoints_update",
      description: `Updates a Traffic Manager endpoint via PATCH ${ENDPOINT_PATH}.`,
      method: "PATCH",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Update",
      inputSchema: endpointBodySchema,
      handler: (input) =>
        run(
          endpointBodySchema,
          input,
          async (parsed): Promise<Endpoint> =>
            client.endpointsUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                endpointType: parsed.endpointType,
                endpointName: parsed.endpointName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "endpoints_delete",
      description: `Deletes a Traffic Manager endpoint via DELETE ${ENDPOINT_PATH}.`,
      method: "DELETE",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Delete",
      inputSchema: endpointParamsSchema,
      handler: (input) =>
        run(
          endpointParamsSchema,
          input,
          async (parsed): Promise<DeleteOperationResult | undefined> =>
            client.endpointsDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              profileName: parsed.profileName,
              endpointType: parsed.endpointType,
              endpointName: parsed.endpointName,
              apiVersion: parsed.apiVersion,
            })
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
