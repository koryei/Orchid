import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure CDN Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cdn-2019-12-31-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Azure Subscription ID");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("Name of the resource group within the Azure subscription");
const profileName = z.string().min(1).describe("CDN profile name, unique within the resource group");
const endpointName = z.string().min(1).describe("CDN endpoint name, unique globally under the profile");
const customDomainName = z.string().min(1).describe("Custom domain name within the endpoint");
const originGroupName = z.string().min(1).describe("Origin group name, unique within the endpoint");
const originName = z.string().min(1).describe("Origin name, unique within the endpoint");
const requestBody = z.record(z.string(), z.unknown()).describe("JSON request body of the operation");

const PATH_FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId,
  resourceGroupName,
  profileName,
  endpointName,
  customDomainName,
  originGroupName,
  originName,
};

interface OperationMeta {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly body?: boolean;
}

const OPERATIONS: readonly OperationMeta[] = [
  {
    id: "CheckNameAvailability",
    name: "check_name_availability",
    description: "Check the availability of a globally unique CDN endpoint name.",
    body: true,
  },
  {
    id: "EdgeNodes_List",
    name: "edge_nodes_list",
    description: "List the global edge node points of presence used to deliver CDN content.",
  },
  {
    id: "Operations_List",
    name: "operations_list",
    description: "List every available operation of the CDN REST API.",
  },
  {
    id: "CheckNameAvailabilityWithSubscription",
    name: "check_name_availability_with_subscription",
    description: "Check the availability of a globally unique CDN endpoint name within a subscription.",
    body: true,
  },
  {
    id: "ResourceUsage_List",
    name: "resource_usage_list",
    description: "Check quota and actual usage of the CDN profiles under a subscription.",
  },
  { id: "Profiles_List", name: "profiles_list", description: "List all CDN profiles in a subscription." },
  {
    id: "ValidateProbe",
    name: "validate_probe",
    description: "Check whether a probe path is valid and the file can be accessed.",
    body: true,
  },
  {
    id: "Profiles_ListByResourceGroup",
    name: "profiles_list_by_resource_group",
    description: "List all CDN profiles within a resource group.",
  },
  {
    id: "Profiles_Delete",
    name: "profiles_delete",
    description: "Delete a CDN profile and all of its sub-resources.",
  },
  { id: "Profiles_Get", name: "profiles_get", description: "Get a CDN profile by name." },
  {
    id: "Profiles_Update",
    name: "profiles_update",
    description: "Update the tags of an existing CDN profile.",
    body: true,
  },
  { id: "Profiles_Create", name: "profiles_create", description: "Create a CDN profile.", body: true },
  {
    id: "Profiles_ListResourceUsage",
    name: "profiles_list_resource_usage",
    description: "Check quota and usage of endpoints under a CDN profile.",
  },
  {
    id: "Endpoints_ListByProfile",
    name: "endpoints_list_by_profile",
    description: "List the CDN endpoints of a profile.",
  },
  { id: "Endpoints_Delete", name: "endpoints_delete", description: "Delete a CDN endpoint." },
  { id: "Endpoints_Get", name: "endpoints_get", description: "Get a CDN endpoint by name." },
  { id: "Endpoints_Update", name: "endpoints_update", description: "Update a CDN endpoint.", body: true },
  { id: "Endpoints_Create", name: "endpoints_create", description: "Create a CDN endpoint.", body: true },
  {
    id: "Endpoints_ListResourceUsage",
    name: "endpoints_list_resource_usage",
    description: "Check quota and usage of geo filters and custom domains under an endpoint.",
  },
  {
    id: "CustomDomains_ListByEndpoint",
    name: "custom_domains_list_by_endpoint",
    description: "List the custom domains of an endpoint.",
  },
  {
    id: "CustomDomains_Delete",
    name: "custom_domains_delete",
    description: "Delete a custom domain from an endpoint.",
  },
  { id: "CustomDomains_Get", name: "custom_domains_get", description: "Get a custom domain." },
  {
    id: "CustomDomains_Create",
    name: "custom_domains_create",
    description: "Create a custom domain within an endpoint.",
    body: true,
  },
  {
    id: "CustomDomains_DisableCustomHttps",
    name: "custom_domains_disable_custom_https",
    description: "Disable HTTPS delivery of a custom domain.",
  },
  {
    id: "CustomDomains_EnableCustomHttps",
    name: "custom_domains_enable_custom_https",
    description: "Enable HTTPS delivery of a custom domain.",
    body: true,
  },
  {
    id: "Endpoints_LoadContent",
    name: "endpoints_load_content",
    description: "Pre-load content into a CDN endpoint.",
    body: true,
  },
  {
    id: "OriginGroups_ListByEndpoint",
    name: "origin_groups_list_by_endpoint",
    description: "List the origin groups of an endpoint.",
  },
  { id: "OriginGroups_Delete", name: "origin_groups_delete", description: "Delete an origin group." },
  { id: "OriginGroups_Get", name: "origin_groups_get", description: "Get an origin group." },
  {
    id: "OriginGroups_Update",
    name: "origin_groups_update",
    description: "Update an origin group.",
    body: true,
  },
  {
    id: "OriginGroups_Create",
    name: "origin_groups_create",
    description: "Create an origin group within an endpoint.",
    body: true,
  },
  {
    id: "Origins_ListByEndpoint",
    name: "origins_list_by_endpoint",
    description: "List the origins of an endpoint.",
  },
  { id: "Origins_Delete", name: "origins_delete", description: "Delete an origin." },
  { id: "Origins_Get", name: "origins_get", description: "Get an origin." },
  { id: "Origins_Update", name: "origins_update", description: "Update an origin.", body: true },
  { id: "Origins_Create", name: "origins_create", description: "Create an origin.", body: true },
  {
    id: "Endpoints_PurgeContent",
    name: "endpoints_purge_content",
    description: "Purge content from a CDN endpoint.",
    body: true,
  },
  { id: "Endpoints_Start", name: "endpoints_start", description: "Start a stopped CDN endpoint." },
  { id: "Endpoints_Stop", name: "endpoints_stop", description: "Stop a running CDN endpoint." },
  {
    id: "Endpoints_ValidateCustomDomain",
    name: "endpoints_validate_custom_domain",
    description: "Validate that a custom domain maps to the correct CDN endpoint in DNS.",
    body: true,
  },
  {
    id: "Profiles_GenerateSsoUri",
    name: "profiles_generate_sso_uri",
    description: "Generate a dynamic SSO URI for the CDN supplemental portal.",
  },
  {
    id: "Profiles_ListSupportedOptimizationTypes",
    name: "profiles_list_supported_optimization_types",
    description: "List the supported optimization types of a profile.",
  },
];

const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

function pathNames(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

function buildSchema(template: string, withBody: boolean): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathNames(template)) {
    const field = PATH_FIELDS[name];
    if (!field) {
      throw new Error(`No schema for path parameter "${name}"`);
    }
    shape[name] = field;
  }
  if (withBody) {
    shape.body = requestBody;
  }
  return z.object(shape).strict();
}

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => {
    const endpoint = ENDPOINTS_BY_ID.get(operation.id);
    if (!endpoint) {
      throw new Error(`Operation "${operation.id}" is not part of SDK_ENDPOINTS`);
    }
    const schema = buildSchema(endpoint.path, operation.body === true);
    const names = pathNames(endpoint.path);
    return {
      name: operation.name,
      description: `${operation.description} (${endpoint.method} ${endpoint.path})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(`Invalid input: ${parsed.error.issues.map((i) => i.message).join("; ")}`));
        }
        const values = parsed.data as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const name of names) {
          pathParams[name] = String(values[name]);
        }
        const hasBody = Object.prototype.hasOwnProperty.call(values, "body");
        try {
          const result = await client.call(endpoint.operationId, pathParams, hasBody ? { body: values.body } : {});
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
