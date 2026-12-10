import { z } from "zod";
import {
  ApiError,
  IxApiClient,
  type ClientOptions,
  type QueryParams,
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

interface OperationMeta {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly name: string;
  readonly description: string;
  readonly pathParams?: readonly string[];
  readonly body?: "required" | "optional";
}

const OPERATIONS: readonly OperationMeta[] = [
  { operationId: "accounts_list", method: "GET", path: "/accounts", name: "accounts_list", description: "List accounts managed by or visible to the authorized account." },
  { operationId: "accounts_create", method: "POST", path: "/accounts", name: "accounts_create", description: "Create a new account.", body: "required" },
  { operationId: "accounts_destroy", method: "DELETE", path: "/accounts/{id}", name: "accounts_destroy", description: "Delete an account when its services and configs are decommissioned.", pathParams: ["id"] },
  { operationId: "accounts_read", method: "GET", path: "/accounts/{id}", name: "accounts_read", description: "Get a single account by id.", pathParams: ["id"] },
  { operationId: "accounts_partial_update", method: "PATCH", path: "/accounts/{id}", name: "accounts_partial_update", description: "Update parts of an account.", pathParams: ["id"], body: "required" },
  { operationId: "accounts_update", method: "PUT", path: "/accounts/{id}", name: "accounts_update", description: "Update the entire account.", pathParams: ["id"], body: "required" },
  { operationId: "auth_token_refresh", method: "POST", path: "/auth/refresh", name: "auth_token_refresh", description: "Reauthenticate with a refresh token and issue a new token pair.", body: "required" },
  { operationId: "auth_token_create", method: "POST", path: "/auth/token", name: "auth_token_create", description: "Authenticate an API user with api_key and api_secret.", body: "required" },
  { operationId: "connections_list", method: "GET", path: "/connections", name: "connections_list", description: "List all connections." },
  { operationId: "connections_read", method: "GET", path: "/connections/{id}", name: "connections_read", description: "Read a connection by id.", pathParams: ["id"] },
  { operationId: "contacts_list", method: "GET", path: "/contacts", name: "contacts_list", description: "List contacts managed by the authorized account." },
  { operationId: "contacts_create", method: "POST", path: "/contacts", name: "contacts_create", description: "Create a new contact.", body: "required" },
  { operationId: "contacts_destroy", method: "DELETE", path: "/contacts/{id}", name: "contacts_destroy", description: "Remove a contact that is no longer referenced.", pathParams: ["id"] },
  { operationId: "contacts_read", method: "GET", path: "/contacts/{id}", name: "contacts_read", description: "Get a contact by id.", pathParams: ["id"] },
  { operationId: "contacts_partial_update", method: "PATCH", path: "/contacts/{id}", name: "contacts_partial_update", description: "Update parts of a contact.", pathParams: ["id"], body: "required" },
  { operationId: "contacts_update", method: "PUT", path: "/contacts/{id}", name: "contacts_update", description: "Update a contact.", pathParams: ["id"], body: "required" },
  { operationId: "devices_list", method: "GET", path: "/devices", name: "devices_list", description: "List available devices." },
  { operationId: "devices_read", method: "GET", path: "/devices/{id}", name: "devices_read", description: "Get a specific device by id.", pathParams: ["id"] },
  { operationId: "facilities_list", method: "GET", path: "/facilities", name: "facilities_list", description: "Get a filtered list of facilities." },
  { operationId: "facilities_read", method: "GET", path: "/facilities/{id}", name: "facilities_read", description: "Retrieve a facility by id.", pathParams: ["id"] },
  { operationId: "api_health_read", method: "GET", path: "/health", name: "api_health_read", description: "Get the IX-API service health status." },
  { operationId: "api_implementation_read", method: "GET", path: "/implementation", name: "api_implementation_read", description: "Get the API implementation details and supported types." },
  { operationId: "ips_list", method: "GET", path: "/ips", name: "ips_list", description: "List all ip addresses and prefixes." },
  { operationId: "ips_create", method: "POST", path: "/ips", name: "ips_create", description: "Add an ip host address or network prefix.", body: "required" },
  { operationId: "ips_read", method: "GET", path: "/ips/{id}", name: "ips_read", description: "Get a single ip address by id.", pathParams: ["id"] },
  { operationId: "ips_partial_update", method: "PATCH", path: "/ips/{id}", name: "ips_partial_update", description: "Update parts of an ip address.", pathParams: ["id"], body: "required" },
  { operationId: "ips_update", method: "PUT", path: "/ips/{id}", name: "ips_update", description: "Update an ip address object.", pathParams: ["id"], body: "required" },
  { operationId: "macs_list", method: "GET", path: "/macs", name: "macs_list", description: "List all mac addresses managed by the authorized customer." },
  { operationId: "macs_create", method: "POST", path: "/macs", name: "macs_create", description: "Register a mac address.", body: "required" },
  { operationId: "macs_destroy", method: "DELETE", path: "/macs/{id}", name: "macs_destroy", description: "Remove a mac address.", pathParams: ["id"] },
  { operationId: "macs_read", method: "GET", path: "/macs/{id}", name: "macs_read", description: "Get a single mac address by id.", pathParams: ["id"] },
  { operationId: "member_joining_rules_list", method: "GET", path: "/member-joining-rules", name: "member_joining_rules_list", description: "Get a list of member joining rules." },
  { operationId: "member_joining_rules_create", method: "POST", path: "/member-joining-rules", name: "member_joining_rules_create", description: "Create a member joining rule.", body: "required" },
  { operationId: "member_joining_rules_destroy", method: "DELETE", path: "/member-joining-rules/{id}", name: "member_joining_rules_destroy", description: "Delete a member joining rule.", pathParams: ["id"] },
  { operationId: "member_joining_rules_read", method: "GET", path: "/member-joining-rules/{id}", name: "member_joining_rules_read", description: "Get a single member joining rule.", pathParams: ["id"] },
  { operationId: "member_joining_rules_partial_update", method: "PATCH", path: "/member-joining-rules/{id}", name: "member_joining_rules_partial_update", description: "Partially update a member joining rule.", pathParams: ["id"], body: "required" },
  { operationId: "member_joining_rules_update", method: "PUT", path: "/member-joining-rules/{id}", name: "member_joining_rules_update", description: "Update a member joining rule.", pathParams: ["id"], body: "required" },
  { operationId: "metro_area_networks_list", method: "GET", path: "/metro-area-networks", name: "metro_area_networks_list", description: "List all metro area networks." },
  { operationId: "metro_area_networks_read", method: "GET", path: "/metro-area-networks/{id}", name: "metro_area_networks_read", description: "Retrieve a metro area network.", pathParams: ["id"] },
  { operationId: "metro_areas_list", method: "GET", path: "/metro-areas", name: "metro_areas_list", description: "List all metro areas." },
  { operationId: "metro_areas_read", method: "GET", path: "/metro-areas/{id}", name: "metro_areas_read", description: "Get a single metro area.", pathParams: ["id"] },
  { operationId: "network_feature_configs_list", method: "GET", path: "/network-feature-configs", name: "network_feature_configs_list", description: "Get all network feature configs." },
  { operationId: "network_feature_configs_create", method: "POST", path: "/network-feature-configs", name: "network_feature_configs_create", description: "Create a configuration for a network feature.", body: "required" },
  { operationId: "network_feature_configs_destroy", method: "DELETE", path: "/network-feature-configs/{id}", name: "network_feature_configs_destroy", description: "Request decommissioning of a network feature config.", pathParams: ["id"] },
  { operationId: "network_feature_configs_read", method: "GET", path: "/network-feature-configs/{id}", name: "network_feature_configs_read", description: "Get a single network feature config.", pathParams: ["id"] },
  { operationId: "network_feature_configs_partial_update", method: "PATCH", path: "/network-feature-configs/{id}", name: "network_feature_configs_partial_update", description: "Update parts of a network feature config.", pathParams: ["id"], body: "required" },
  { operationId: "network_feature_configs_update", method: "PUT", path: "/network-feature-configs/{id}", name: "network_feature_configs_update", description: "Update a network feature config.", pathParams: ["id"], body: "required" },
  { operationId: "network_features_list", method: "GET", path: "/network-features", name: "network_features_list", description: "List available network features." },
  { operationId: "network_features_read", method: "GET", path: "/network-features/{id}", name: "network_features_read", description: "Get a single network feature by id.", pathParams: ["id"] },
  { operationId: "network_service_configs_list", method: "GET", path: "/network-service-configs", name: "network_service_configs_list", description: "Get all network service configs." },
  { operationId: "network_service_configs_create", method: "POST", path: "/network-service-configs", name: "network_service_configs_create", description: "Create a network service config.", body: "required" },
  { operationId: "network_service_configs_destroy", method: "DELETE", path: "/network-service-configs/{id}", name: "network_service_configs_destroy", description: "Request decommissioning of a network service config.", pathParams: ["id"], body: "optional" },
  { operationId: "network_service_configs_read", method: "GET", path: "/network-service-configs/{id}", name: "network_service_configs_read", description: "Get a network service config.", pathParams: ["id"] },
  { operationId: "network_service_configs_partial_update", method: "PATCH", path: "/network-service-configs/{id}", name: "network_service_configs_partial_update", description: "Update parts of an existing network service config.", pathParams: ["id"], body: "required" },
  { operationId: "network_service_configs_update", method: "PUT", path: "/network-service-configs/{id}", name: "network_service_configs_update", description: "Update an existing network service config.", pathParams: ["id"], body: "required" },
  { operationId: "network_service_config_cancellation_policy_read", method: "GET", path: "/network-service-configs/{id}/cancellation-policy", name: "network_service_config_cancellation_policy_read", description: "Query the cancellation policy of a network service config.", pathParams: ["id"] },
  { operationId: "network_services_list", method: "GET", path: "/network-services", name: "network_services_list", description: "List available network services." },
  { operationId: "network_services_create", method: "POST", path: "/network-services", name: "network_services_create", description: "Create a new network service.", body: "required" },
  { operationId: "network_services_destroy", method: "DELETE", path: "/network-services/{id}", name: "network_services_destroy", description: "Request decommissioning of a network service.", pathParams: ["id"], body: "optional" },
  { operationId: "network_services_read", method: "GET", path: "/network-services/{id}", name: "network_services_read", description: "Get a specific network service by id.", pathParams: ["id"] },
  { operationId: "network_services_partial_update", method: "PATCH", path: "/network-services/{id}", name: "network_services_partial_update", description: "Partially update a network service.", pathParams: ["id"], body: "required" },
  { operationId: "network_services_update", method: "PUT", path: "/network-services/{id}", name: "network_services_update", description: "Update a network service.", pathParams: ["id"], body: "required" },
  { operationId: "network_service_cancellation_policy_read", method: "GET", path: "/network-services/{id}/cancellation-policy", name: "network_service_cancellation_policy_read", description: "Query the cancellation policy of a network service.", pathParams: ["id"] },
  { operationId: "network_service_change_request_destroy", method: "DELETE", path: "/network-services/{id}/change-request", name: "network_service_change_request_destroy", description: "Retract or reject a change to the network service.", pathParams: ["id"] },
  { operationId: "network_service_change_request_read", method: "GET", path: "/network-services/{id}/change-request", name: "network_service_change_request_read", description: "Get the pending change request of a network service.", pathParams: ["id"] },
  { operationId: "network-service-change-request_create", method: "POST", path: "/network-services/{id}/change-request", name: "network_service_change_request_create", description: "Request a change to the network service.", pathParams: ["id"], body: "required" },
  { operationId: "pops_list", method: "GET", path: "/pops", name: "pops_list", description: "List all points of presence." },
  { operationId: "pops_read", method: "GET", path: "/pops/{id}", name: "pops_read", description: "Get a single point of presence.", pathParams: ["id"] },
  { operationId: "ports_list", method: "GET", path: "/ports", name: "ports_list", description: "List all ports." },
  { operationId: "ports_read", method: "GET", path: "/ports/{id}", name: "ports_read", description: "Retrieve a port.", pathParams: ["id"] },
  { operationId: "product_offerings_list", method: "GET", path: "/product-offerings", name: "product_offerings_list", description: "List all filtered product offerings available on the platform." },
  { operationId: "product_offerings_read", method: "GET", path: "/product-offerings/{id}", name: "product_offerings_read", description: "Get a single product offering by id.", pathParams: ["id"] },
  { operationId: "role_assignments_list", method: "GET", path: "/role-assignments", name: "role_assignments_list", description: "List all role assignments for a contact." },
  { operationId: "role_assignments_create", method: "POST", path: "/role-assignments", name: "role_assignments_create", description: "Assign a role to a contact.", body: "required" },
  { operationId: "role_assignments_destroy", method: "DELETE", path: "/role-assignments/{assignment_id}", name: "role_assignments_destroy", description: "Remove a role assignment from a contact.", pathParams: ["assignment_id"] },
  { operationId: "role_assignments_read", method: "GET", path: "/role-assignments/{assignment_id}", name: "role_assignments_read", description: "Get a role assignment for a contact.", pathParams: ["assignment_id"] },
  { operationId: "roles_list", method: "GET", path: "/roles", name: "roles_list", description: "List all roles available." },
  { operationId: "roles_read", method: "GET", path: "/roles/{id}", name: "roles_read", description: "Get a single role.", pathParams: ["id"] },
];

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

function buildSchema(op: OperationMeta): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of op.pathParams ?? []) {
    shape[param] = identifier(param);
  }
  if (op.method === "GET") {
    shape["query"] = querySchema.optional();
  }
  if (op.body === "required") {
    shape["body"] = z.unknown().describe("JSON request body as defined by the OpenAPI schema");
  } else if (op.body === "optional") {
    shape["body"] = z.unknown().optional().describe("Optional JSON request body");
  }
  return z.object(shape).strict();
}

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

function readQuery(parsed: Record<string, unknown>): QueryParams | undefined {
  const raw = parsed["query"];
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  return raw as QueryParams;
}

async function run<S extends z.ZodTypeAny>(
  schema: S,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: z.infer<S>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

function buildTool(client: IxApiClient, op: OperationMeta): McpTool {
  const inputSchema = buildSchema(op);
  return {
    name: op.name,
    description: op.description,
    method: op.method,
    path: op.path,
    operationId: op.operationId,
    inputSchema,
    handler: (input: unknown) =>
      run(inputSchema, input, async (parsed) => {
        const pathParams: Record<string, string> = {};
        for (const param of op.pathParams ?? []) {
          pathParams[param] = String(parsed[param]);
        }
        return client.requestOperation(op.operationId, {
          path: pathParams,
          query: readQuery(parsed),
          body: parsed["body"],
        });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IxApiClient): readonly McpTool[] {
  return OPERATIONS.map((op) => buildTool(client, op));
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
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IxApiClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IxApiClient());

export type { ClientOptions };
