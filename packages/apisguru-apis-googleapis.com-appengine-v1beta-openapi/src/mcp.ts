import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the App Engine Admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-appengine-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

const INCLUDE_EXTRA_DATA = z.enum(["INCLUDE_EXTRA_DATA_UNSPECIFIED", "INCLUDE_EXTRA_DATA_NONE", "INCLUDE_GOOGLE_GENERATED_METADATA"]);
const CERTIFICATE_VIEW = z.enum(["BASIC_CERTIFICATE", "FULL_CERTIFICATE"]);
const VERSION_VIEW = z.enum(["BASIC", "FULL"]);
const ENVIRONMENT = z.enum(["ENVIRONMENT_UNSPECIFIED", "STANDARD", "FLEXIBLE"]);

/** Query parameters accepted by every operation of the API. */
const COMMON_QUERY: Record<string, z.ZodTypeAny> = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().optional().describe("Quota identifier for the caller."),
  upload_protocol: z.string().optional().describe("Upload protocol for media requests."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests."),
};

const PAGE_QUERY: Record<string, z.ZodTypeAny> = {
  pageSize: z.number().int().optional().describe("Maximum results to return per page."),
  pageToken: z.string().optional().describe("Continuation token for fetching the next page."),
};

const FILTER_QUERY: Record<string, z.ZodTypeAny> = {
  filter: z.string().optional().describe("A filter expression narrowing the results."),
  ...PAGE_QUERY,
};

interface EndpointDef {
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly query?: Record<string, z.ZodTypeAny>;
  readonly body?: boolean;
}

const ENDPOINTS: readonly EndpointDef[] = [
  { description: "Creates an App Engine application for a Google Cloud project.", method: "POST", path: "/v1beta/apps", operationId: "appengine.apps.create", body: true },
  { description: "Gets information about an application.", method: "GET", path: "/v1beta/apps/{appsId}", operationId: "appengine.apps.get", query: { includeExtraData: INCLUDE_EXTRA_DATA.optional().describe("Options to include extra data.") } },
  { description: "Updates the specified Application resource.", method: "PATCH", path: "/v1beta/apps/{appsId}", operationId: "appengine.apps.patch", query: { updateMask: z.string().optional().describe("Standard field mask for the set of fields to update.") }, body: true },
  { description: "Lists all SSL certificates the user is authorized to administer.", method: "GET", path: "/v1beta/apps/{appsId}/authorizedCertificates", operationId: "appengine.apps.authorizedCertificates.list", query: { ...PAGE_QUERY, view: CERTIFICATE_VIEW.optional().describe("Controls the set of fields returned.") } },
  { description: "Uploads the specified SSL certificate.", method: "POST", path: "/v1beta/apps/{appsId}/authorizedCertificates", operationId: "appengine.apps.authorizedCertificates.create", body: true },
  { description: "Deletes the specified SSL certificate.", method: "DELETE", path: "/v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", operationId: "appengine.apps.authorizedCertificates.delete" },
  { description: "Gets the specified SSL certificate.", method: "GET", path: "/v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", operationId: "appengine.apps.authorizedCertificates.get", query: { view: CERTIFICATE_VIEW.optional().describe("Controls the set of fields returned.") } },
  { description: "Updates the specified SSL certificate.", method: "PATCH", path: "/v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", operationId: "appengine.apps.authorizedCertificates.patch", query: { updateMask: z.string().optional().describe("Standard field mask for the set of fields to update.") }, body: true },
  { description: "Lists all domains the user is authorized to administer.", method: "GET", path: "/v1beta/apps/{appsId}/authorizedDomains", operationId: "appengine.apps.authorizedDomains.list", query: PAGE_QUERY },
  { description: "Lists the domain mappings on an application.", method: "GET", path: "/v1beta/apps/{appsId}/domainMappings", operationId: "appengine.apps.domainMappings.list", query: PAGE_QUERY },
  { description: "Maps a domain to an application.", method: "POST", path: "/v1beta/apps/{appsId}/domainMappings", operationId: "appengine.apps.domainMappings.create", query: { overrideStrategy: z.enum(["UNSPECIFIED_DOMAIN_OVERRIDE_STRATEGY", "STRICT", "OVERRIDE"]).optional().describe("Whether to override existing mappings for this domain.") }, body: true },
  { description: "Deletes the specified domain mapping.", method: "DELETE", path: "/v1beta/apps/{appsId}/domainMappings/{domainMappingsId}", operationId: "appengine.apps.domainMappings.delete" },
  { description: "Gets the specified domain mapping.", method: "GET", path: "/v1beta/apps/{appsId}/domainMappings/{domainMappingsId}", operationId: "appengine.apps.domainMappings.get" },
  { description: "Updates the specified domain mapping.", method: "PATCH", path: "/v1beta/apps/{appsId}/domainMappings/{domainMappingsId}", operationId: "appengine.apps.domainMappings.patch", query: { updateMask: z.string().optional().describe("Standard field mask for the set of fields to update.") }, body: true },
  { description: "Lists the firewall rules of an application.", method: "GET", path: "/v1beta/apps/{appsId}/firewall/ingressRules", operationId: "appengine.apps.firewall.ingressRules.list", query: { matchingAddress: z.string().optional().describe("Only rules matching this IP address are returned."), ...PAGE_QUERY } },
  { description: "Creates a firewall rule for the application.", method: "POST", path: "/v1beta/apps/{appsId}/firewall/ingressRules", operationId: "appengine.apps.firewall.ingressRules.create", body: true },
  { description: "Deletes the specified firewall rule.", method: "DELETE", path: "/v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}", operationId: "appengine.apps.firewall.ingressRules.delete" },
  { description: "Gets the specified firewall rule.", method: "GET", path: "/v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}", operationId: "appengine.apps.firewall.ingressRules.get" },
  { description: "Updates the specified firewall rule.", method: "PATCH", path: "/v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}", operationId: "appengine.apps.firewall.ingressRules.patch", query: { updateMask: z.string().optional().describe("Standard field mask for the set of fields to update.") }, body: true },
  { description: "Replaces the entire firewall ruleset in one bulk operation.", method: "POST", path: "/v1beta/apps/{appsId}/firewall/ingressRules:batchUpdate", operationId: "appengine.apps.firewall.ingressRules.batchUpdate", body: true },
  { description: "Lists information about the supported locations for this service.", method: "GET", path: "/v1beta/apps/{appsId}/locations", operationId: "appengine.apps.locations.list", query: FILTER_QUERY },
  { description: "Gets information about a location.", method: "GET", path: "/v1beta/apps/{appsId}/locations/{locationsId}", operationId: "appengine.apps.locations.get" },
  { description: "Lists operations that match the specified filter in the request.", method: "GET", path: "/v1beta/apps/{appsId}/operations", operationId: "appengine.apps.operations.list", query: FILTER_QUERY },
  { description: "Gets the latest state of a long-running operation.", method: "GET", path: "/v1beta/apps/{appsId}/operations/{operationsId}", operationId: "appengine.apps.operations.get" },
  { description: "Lists all the services in the application.", method: "GET", path: "/v1beta/apps/{appsId}/services", operationId: "appengine.apps.services.list", query: PAGE_QUERY },
  { description: "Deletes the specified service and all enclosed versions.", method: "DELETE", path: "/v1beta/apps/{appsId}/services/{servicesId}", operationId: "appengine.apps.services.delete" },
  { description: "Gets the current configuration of the specified service.", method: "GET", path: "/v1beta/apps/{appsId}/services/{servicesId}", operationId: "appengine.apps.services.get", query: { includeExtraData: INCLUDE_EXTRA_DATA.optional().describe("Options to include extra data.") } },
  { description: "Updates the configuration of the specified service.", method: "PATCH", path: "/v1beta/apps/{appsId}/services/{servicesId}", operationId: "appengine.apps.services.patch", query: { migrateTraffic: z.boolean().optional().describe("Gradually shift traffic to the target versions."), updateMask: z.string().optional().describe("Standard field mask for the set of fields to update.") }, body: true },
  { description: "Lists the versions of a service.", method: "GET", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions", operationId: "appengine.apps.services.versions.list", query: { ...PAGE_QUERY, view: VERSION_VIEW.optional().describe("Controls the set of fields returned.") } },
  { description: "Deploys code and resource files to a new version.", method: "POST", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions", operationId: "appengine.apps.services.versions.create", body: true },
  { description: "Deletes an existing Version resource.", method: "DELETE", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}", operationId: "appengine.apps.services.versions.delete" },
  { description: "Gets the specified Version resource.", method: "GET", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}", operationId: "appengine.apps.services.versions.get", query: { includeExtraData: INCLUDE_EXTRA_DATA.optional().describe("Options to include extra data."), view: VERSION_VIEW.optional().describe("Controls the set of fields returned.") } },
  { description: "Updates the specified Version resource.", method: "PATCH", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}", operationId: "appengine.apps.services.versions.patch", query: { updateMask: z.string().optional().describe("Standard field mask for the set of fields to update.") }, body: true },
  { description: "Lists the instances of a version.", method: "GET", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances", operationId: "appengine.apps.services.versions.instances.list", query: PAGE_QUERY },
  { description: "Stops a running instance.", method: "DELETE", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}", operationId: "appengine.apps.services.versions.instances.delete" },
  { description: "Gets instance information.", method: "GET", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}", operationId: "appengine.apps.services.versions.instances.get" },
  { description: "Enables debugging on a VM instance.", method: "POST", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}:debug", operationId: "appengine.apps.services.versions.instances.debug", body: true },
  { description: "Lists all the available runtimes for the application.", method: "GET", path: "/v1beta/apps/{appsId}:listRuntimes", operationId: "appengine.apps.listRuntimes", query: { environment: ENVIRONMENT.optional().describe("The environment of the application.") } },
  { description: "Recreates the required App Engine features for the application.", method: "POST", path: "/v1beta/apps/{appsId}:repair", operationId: "appengine.apps.repair", body: true },
  { description: "Lists information about the supported locations for a project.", method: "GET", path: "/v1beta/projects/{projectsId}/locations", operationId: "appengine.projects.locations.list", query: FILTER_QUERY },
  { description: "Gets information about a location of a project.", method: "GET", path: "/v1beta/projects/{projectsId}/locations/{locationsId}", operationId: "appengine.projects.locations.get" },
  { description: "Lists all domains the user is authorized to administer for an application.", method: "GET", path: "/v1beta/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains", operationId: "appengine.projects.locations.applications.authorizedDomains.list", query: PAGE_QUERY },
  { description: "Lists operations of a project location.", method: "GET", path: "/v1beta/projects/{projectsId}/locations/{locationsId}/operations", operationId: "appengine.projects.locations.operations.list", query: FILTER_QUERY },
  { description: "Gets the latest state of a long-running operation of a project location.", method: "GET", path: "/v1beta/projects/{projectsId}/locations/{locationsId}/operations/{operationsId}", operationId: "appengine.projects.locations.operations.get" },
];

function pathParamNames(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) {
      names.push(name);
    }
  }
  return names;
}

function toolName(operationId: string): string {
  return operationId.replace(/\./g, "_");
}

function buildSchema(def: EndpointDef): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(def.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}.`);
  }
  Object.assign(shape, COMMON_QUERY, def.query ?? {});
  if (def.body) {
    shape["body"] = z.unknown().optional().describe("JSON request body of the operation.");
  }
  return z.object(shape).strict();
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function buildTool(client: OrchidClient, def: EndpointDef): McpTool {
  const schema = buildSchema(def);
  const pathNames = pathParamNames(def.path);
  const queryNames = [...Object.keys(COMMON_QUERY), ...Object.keys(def.query ?? {})];
  return {
    name: toolName(def.operationId),
    description: `${def.description} (${def.method} ${def.path})`,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input ?? {});
      if (!parsed.success) {
        return { content: [{ type: "text", text: `Invalid input: ${parsed.error.message}` }], isError: true };
      }
      const data: Record<string, unknown> = parsed.data;
      const path: Record<string, string> = {};
      for (const name of pathNames) {
        const value = data[name];
        if (typeof value === "string") {
          path[name] = value;
        }
      }
      const query: Record<string, QueryValue> = {};
      for (const name of queryNames) {
        const value = data[name];
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          query[name] = value;
        }
      }
      try {
        const result = await client.request(def.method, def.path, { path, query, body: data["body"] });
        return { content: [{ type: "text", text: JSON.stringify(result ?? null) }] };
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map((def) => buildTool(client, def));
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
