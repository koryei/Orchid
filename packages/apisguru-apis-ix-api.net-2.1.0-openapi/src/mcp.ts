import { z } from "zod";
import { ApiError, IxApiClient, SDK_ENDPOINTS } from "./client";
import { pathParams } from "./endpoints";
import type { ClientOptions, EndpointSpec, QueryParams } from "./api";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of IX-API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ix-api.net-2.1.0-openapi";
const SERVER_VERSION = "2.1.0";

/** Human-readable summary per operation, keyed by `operationId`. */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  accounts_list: "List accounts managed by or visible to the authorized account.",
  accounts_create: "Create a new account.",
  accounts_destroy: "Delete an account when its services and configs are decommissioned.",
  accounts_read: "Get a single account by id.",
  accounts_partial_update: "Update parts of an account.",
  accounts_update: "Update the entire account.",
  auth_token_refresh: "Reauthenticate with a refresh token and issue a new token pair.",
  auth_token_create: "Authenticate an API user with api_key and api_secret.",
  connections_list: "List all connections.",
  connections_read: "Read a connection by id.",
  contacts_list: "List contacts managed by the authorized account.",
  contacts_create: "Create a new contact.",
  contacts_destroy: "Remove a contact that is no longer referenced.",
  contacts_read: "Get a contact by id.",
  contacts_partial_update: "Update parts of a contact.",
  contacts_update: "Update a contact.",
  devices_list: "List available devices.",
  devices_read: "Get a specific device by id.",
  facilities_list: "Get a filtered list of facilities.",
  facilities_read: "Retrieve a facility by id.",
  api_health_read: "Get the IX-API service health status.",
  api_implementation_read: "Get the API implementation details and supported types.",
  ips_list: "List all ip addresses and prefixes.",
  ips_create: "Add an ip host address or network prefix.",
  ips_read: "Get a single ip address by id.",
  ips_partial_update: "Update parts of an ip address.",
  ips_update: "Update an ip address object.",
  macs_list: "List all mac addresses managed by the authorized customer.",
  macs_create: "Register a mac address.",
  macs_destroy: "Remove a mac address.",
  macs_read: "Get a single mac address by id.",
  member_joining_rules_list: "Get a list of member joining rules.",
  member_joining_rules_create: "Create a member joining rule.",
  member_joining_rules_destroy: "Delete a member joining rule.",
  member_joining_rules_read: "Get a single member joining rule.",
  member_joining_rules_partial_update: "Partially update a member joining rule.",
  member_joining_rules_update: "Update a member joining rule.",
  metro_area_networks_list: "List all metro area networks.",
  metro_area_networks_read: "Retrieve a metro area network.",
  metro_areas_list: "List all metro areas.",
  metro_areas_read: "Get a single metro area.",
  network_feature_configs_list: "Get all network feature configs.",
  network_feature_configs_create: "Create a configuration for a network feature.",
  network_feature_configs_destroy: "Request decommissioning of a network feature config.",
  network_feature_configs_read: "Get a single network feature config.",
  network_feature_configs_partial_update: "Update parts of a network feature config.",
  network_feature_configs_update: "Update a network feature config.",
  network_features_list: "List available network features.",
  network_features_read: "Get a single network feature by id.",
  network_service_configs_list: "Get all network service configs.",
  network_service_configs_create: "Create a network service config.",
  network_service_configs_destroy: "Request decommissioning of a network service config.",
  network_service_configs_read: "Get a network service config.",
  network_service_configs_partial_update: "Update parts of an existing network service config.",
  network_service_configs_update: "Update an existing network service config.",
  network_service_config_cancellation_policy_read:
    "Query the cancellation policy of a network service config.",
  network_services_list: "List available network services.",
  network_services_create: "Create a new network service.",
  network_services_destroy: "Request decommissioning of a network service.",
  network_services_read: "Get a specific network service by id.",
  network_services_partial_update: "Partially update a network service.",
  network_services_update: "Update a network service.",
  network_service_cancellation_policy_read: "Query the cancellation policy of a network service.",
  network_service_change_request_destroy: "Retract or reject a change to the network service.",
  network_service_change_request_read: "Get the pending change request of a network service.",
  "network-service-change-request_create": "Request a change to the network service.",
  pops_list: "List all points of presence.",
  pops_read: "Get a single point of presence.",
  ports_list: "List all ports.",
  ports_read: "Retrieve a port.",
  product_offerings_list: "List all filtered product offerings available on the platform.",
  product_offerings_read: "Get a single product offering by id.",
  role_assignments_list: "List all role assignments for a contact.",
  role_assignments_create: "Assign a role to a contact.",
  role_assignments_destroy: "Remove a role assignment from a contact.",
  role_assignments_read: "Get a role assignment for a contact.",
  roles_list: "List all roles available.",
  roles_read: "Get a single role.",
};

/** Canonical tool name for an operation: `operationId` with `-` as `_`. */
function toolName(operationId: string): string {
  return operationId.replace(/-/g, "_");
}

const queryValueSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);
const querySchema = z.record(queryValueSchema).describe("IX-API filter query parameters");

function identifier(name: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(80)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${name} must be a plain identifier`)
    .describe(`IX-API resource id (${name})`);
}

/** Derive the strict input schema of an operation from its route. */
function buildSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of pathParams(endpoint.path)) {
    shape[param] = identifier(param);
  }
  if (endpoint.method === "GET") {
    shape["query"] = querySchema.optional();
  } else if (endpoint.method === "DELETE") {
    shape["body"] = z.unknown().optional().describe("Optional JSON request body");
  } else {
    shape["body"] = z.unknown().describe("JSON request body as defined by the OpenAPI schema");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function buildTool(client: IxApiClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = buildSchema(endpoint);
  const params = pathParams(endpoint.path);
  return {
    name: toolName(endpoint.operationId),
    description: DESCRIPTIONS[endpoint.operationId] ?? `${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const pathValues: Record<string, string> = {};
      for (const param of params) {
        pathValues[param] = String(values[param]);
      }
      const rawQuery = values["query"];
      try {
        return textResult(
          await client.requestOperation(endpoint.operationId, {
            path: pathValues,
            query: rawQuery !== undefined && rawQuery !== null ? (rawQuery as QueryParams) : undefined,
            body: values["body"],
          })
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IxApiClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IxApiClient): McpServer {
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
      return tool
        ? tool.handler(input)
        : { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IxApiClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IxApiClient());

export type { ClientOptions };
