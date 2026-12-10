import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type RequestParams } from "./client";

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

/** Semantic MCP server exposing every operation of the Turbine Labs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-turbinelabs.io-1.0-swagger";
const SERVER_VERSION = "1.0";

const jsonBody = z.record(z.unknown()).describe("JSON request body for the operation");

const emptySchema = z.object({}).strict();

const filtersSchema = z
  .object({
    filters: z
      .string()
      .optional()
      .describe("A JSON encoded array of filter objects; treated as a union of intersections"),
  })
  .strict();

const bodySchema = z.object({ body: jsonBody }).strict();

const keySchema = (label: string): z.ZodObject<{ key: z.ZodString }> =>
  z.object({ key: z.string().min(1).describe(`the ${label} key`) }).strict();

const keyBodySchema = (label: string): z.ZodObject<{ key: z.ZodString; body: typeof jsonBody }> =>
  z.object({ key: z.string().min(1).describe(`the ${label} key`), body: jsonBody }).strict();

const keyChecksumSchema = (label: string): z.ZodObject<{ key: z.ZodString; checksum: z.ZodString }> =>
  z
    .object({
      key: z.string().min(1).describe(`the ${label} key`),
      checksum: z.string().min(1).describe("the current checksum of the object being modified"),
    })
    .strict();

const changelogSchema = (label: string): z.ZodObject<{
  key: z.ZodString;
  start: z.ZodOptional<z.ZodNumber>;
  end: z.ZodOptional<z.ZodNumber>;
  max_results: z.ZodOptional<z.ZodNumber>;
  ref_id: z.ZodOptional<z.ZodString>;
  direction: z.ZodOptional<z.ZodEnum<["before", "after"]>>;
}> =>
  z
    .object({
      key: z.string().min(1).describe(`the ${label} key`),
      start: z.number().optional().describe("window start in microseconds since the Unix epoch"),
      end: z.number().optional().describe("window end in microseconds since the Unix epoch"),
      max_results: z.number().int().optional().describe("maximum number of change descriptions to return"),
      ref_id: z.string().optional().describe("pagination reference change ID"),
      direction: z.enum(["before", "after"]).optional().describe("walk before or after the reference ID"),
    })
    .strict();

const adhocSchema = z
  .object({
    filter: z
      .string()
      .optional()
      .describe("JSON encoded FilterSums object describing the change log query"),
  })
  .strict();

const tokenDescriptionSchema = z
  .object({
    description: z.string().max(255).describe("short description of the expected use of the token"),
  })
  .strict();

const instanceSchema = z
  .object({
    clusterKey: z.string().min(1).describe("the cluster to add the instance to"),
    host: z.string().min(1).describe("instance host name"),
    port: z.number().int().describe("instance port"),
    metadata: z
      .array(z.object({ key: z.string(), value: z.string() }).strict())
      .optional()
      .describe("instance metadata key/value pairs"),
  })
  .strict();

const instanceDeleteSchema = z
  .object({
    clusterKey: z.string().min(1).describe("the cluster to remove the instance from"),
    instanceIdentifier: z.string().min(1).describe("the instance to remove, identified as <host>:<port>"),
    checksum: z.string().min(1).describe("the current checksum of the instance"),
  })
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly toParams: (input: z.infer<Schema>) => RequestParams;
}

function defineTool<Schema extends z.ZodTypeAny>(client: OrchidClient, config: ToolConfig<Schema>): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: (input) =>
      run(config.schema, input, (parsed) => client.call(config.method, config.path, config.toParams(parsed))),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "get_self_user",
      description: "Return the user object for the authorized account making the request (GET /admin/user/self).",
      method: "GET",
      path: "/admin/user/self",
      operationId: "getSelfUser",
      schema: emptySchema,
      toParams: () => ({}),
    }),
    defineTool(client, {
      name: "delete_access_token",
      description: "Delete an access token belonging to the authenticated user.",
      method: "DELETE",
      path: "/admin/user/self/access_token/{access-token-key}",
      operationId: "deleteAccessToken",
      schema: keyChecksumSchema("access token"),
      toParams: (parsed) => ({
        pathParams: { "access-token-key": parsed.key },
        query: { checksum: parsed.checksum },
      }),
    }),
    defineTool(client, {
      name: "list_access_tokens",
      description: "List the access tokens configured for the authenticated user.",
      method: "GET",
      path: "/admin/user/self/access_tokens",
      operationId: "listAccessTokens",
      schema: emptySchema,
      toParams: () => ({}),
    }),
    defineTool(client, {
      name: "create_access_token",
      description: "Create a new access token associated with the authenticated user.",
      method: "POST",
      path: "/admin/user/self/access_tokens",
      operationId: "createAccessToken",
      schema: tokenDescriptionSchema,
      toParams: (parsed) => ({ body: { description: parsed.description } }),
    }),
    defineTool(client, {
      name: "query_changelog",
      description: "Run an arbitrary JSON encoded FilterSums query against the organization change log.",
      method: "GET",
      path: "/changelog/adhoc",
      operationId: "queryChangelog",
      schema: adhocSchema,
      toParams: (parsed) => ({ query: { filter: parsed.filter } }),
    }),
    defineTool(client, {
      name: "get_cluster_changelog",
      description: "Return every recorded change related to a cluster.",
      method: "GET",
      path: "/changelog/cluster-graph/{clusterKey}",
      operationId: "getClusterChangelog",
      schema: changelogSchema("cluster"),
      toParams: (parsed) => ({
        pathParams: { clusterKey: parsed.key },
        query: {
          start: parsed.start,
          end: parsed.end,
          max_results: parsed.max_results,
          ref_id: parsed.ref_id,
          direction: parsed.direction,
        },
      }),
    }),
    defineTool(client, {
      name: "get_domain_changelog",
      description: "Return every recorded change related to a domain and its graph.",
      method: "GET",
      path: "/changelog/domain-graph/{domainKey}",
      operationId: "getDomainChangelog",
      schema: changelogSchema("domain"),
      toParams: (parsed) => ({
        pathParams: { domainKey: parsed.key },
        query: {
          start: parsed.start,
          end: parsed.end,
          max_results: parsed.max_results,
          ref_id: parsed.ref_id,
          direction: parsed.direction,
        },
      }),
    }),
    defineTool(client, {
      name: "get_route_changelog",
      description: "Return every recorded change related to a route and its graph.",
      method: "GET",
      path: "/changelog/route-graph/{routeKey}",
      operationId: "getRouteChangelog",
      schema: changelogSchema("route"),
      toParams: (parsed) => ({
        pathParams: { routeKey: parsed.key },
        query: {
          start: parsed.start,
          end: parsed.end,
          max_results: parsed.max_results,
          ref_id: parsed.ref_id,
          direction: parsed.direction,
        },
      }),
    }),
    defineTool(client, {
      name: "get_shared_rules_changelog",
      description: "Return every recorded change related to a shared rules object and its graph.",
      method: "GET",
      path: "/changelog/shared-rules-graph/{sharedRulesKey}",
      operationId: "getSharedRulesChangelog",
      schema: changelogSchema("shared rules"),
      toParams: (parsed) => ({
        pathParams: { sharedRulesKey: parsed.key },
        query: {
          start: parsed.start,
          end: parsed.end,
          max_results: parsed.max_results,
          ref_id: parsed.ref_id,
          direction: parsed.direction,
        },
      }),
    }),
    defineTool(client, {
      name: "get_zone_changelog",
      description: "Return every recorded change in a zone.",
      method: "GET",
      path: "/changelog/zone/{zoneKey}",
      operationId: "getZoneChangelog",
      schema: changelogSchema("zone"),
      toParams: (parsed) => ({
        pathParams: { zoneKey: parsed.key },
        query: {
          start: parsed.start,
          end: parsed.end,
          max_results: parsed.max_results,
          ref_id: parsed.ref_id,
          direction: parsed.direction,
        },
      }),
    }),
    defineTool(client, {
      name: "list_clusters",
      description: "List clusters, optionally filtered by a JSON encoded ClusterFilter array.",
      method: "GET",
      path: "/cluster",
      operationId: "listClusters",
      schema: filtersSchema,
      toParams: (parsed) => ({ query: { filters: parsed.filters } }),
    }),
    defineTool(client, {
      name: "create_cluster",
      description: "Create a cluster from a ClusterCreate document.",
      method: "POST",
      path: "/cluster",
      operationId: "createCluster",
      schema: bodySchema,
      toParams: (parsed) => ({ body: parsed.body }),
    }),
    defineTool(client, {
      name: "delete_cluster",
      description: "Delete an existing cluster, guarded by its current checksum.",
      method: "DELETE",
      path: "/cluster/{clusterKey}",
      operationId: "deleteCluster",
      schema: keyChecksumSchema("cluster"),
      toParams: (parsed) => ({ pathParams: { clusterKey: parsed.key }, query: { checksum: parsed.checksum } }),
    }),
    defineTool(client, {
      name: "get_cluster",
      description: "Fetch a single cluster by key.",
      method: "GET",
      path: "/cluster/{clusterKey}",
      operationId: "getCluster",
      schema: keySchema("cluster"),
      toParams: (parsed) => ({ pathParams: { clusterKey: parsed.key } }),
    }),
    defineTool(client, {
      name: "update_cluster",
      description: "Modify an existing cluster with the supplied Cluster document.",
      method: "PUT",
      path: "/cluster/{clusterKey}",
      operationId: "updateCluster",
      schema: keyBodySchema("cluster"),
      toParams: (parsed) => ({ pathParams: { clusterKey: parsed.key }, body: parsed.body }),
    }),
    defineTool(client, {
      name: "add_cluster_instance",
      description: "Add a new instance (host/port/metadata) to a cluster.",
      method: "POST",
      path: "/cluster/{clusterKey}/instances",
      operationId: "addClusterInstance",
      schema: instanceSchema,
      toParams: (parsed) => ({
        pathParams: { clusterKey: parsed.clusterKey },
        body: {
          host: parsed.host,
          port: parsed.port,
          ...(parsed.metadata === undefined ? {} : { metadata: parsed.metadata }),
        },
      }),
    }),
    defineTool(client, {
      name: "remove_cluster_instance",
      description: "Remove an instance identified as <host>:<port> from a cluster.",
      method: "DELETE",
      path: "/cluster/{clusterKey}/instances/{instanceIdentifier}",
      operationId: "removeClusterInstance",
      schema: instanceDeleteSchema,
      toParams: (parsed) => ({
        pathParams: { clusterKey: parsed.clusterKey, instanceIdentifier: parsed.instanceIdentifier },
        query: { checksum: parsed.checksum },
      }),
    }),
    defineTool(client, {
      name: "list_domains",
      description: "List domains, optionally filtered by a JSON encoded DomainFilter array.",
      method: "GET",
      path: "/domain",
      operationId: "listDomains",
      schema: filtersSchema,
      toParams: (parsed) => ({ query: { filters: parsed.filters } }),
    }),
    defineTool(client, {
      name: "create_domain",
      description: "Create a domain from a DomainCreate document.",
      method: "POST",
      path: "/domain",
      operationId: "createDomain",
      schema: bodySchema,
      toParams: (parsed) => ({ body: parsed.body }),
    }),
    defineTool(client, {
      name: "delete_domain",
      description: "Delete an existing domain, guarded by its current checksum.",
      method: "DELETE",
      path: "/domain/{domainKey}",
      operationId: "deleteDomain",
      schema: keyChecksumSchema("domain"),
      toParams: (parsed) => ({ pathParams: { domainKey: parsed.key }, query: { checksum: parsed.checksum } }),
    }),
    defineTool(client, {
      name: "get_domain",
      description: "Fetch a single domain by key.",
      method: "GET",
      path: "/domain/{domainKey}",
      operationId: "getDomain",
      schema: keySchema("domain"),
      toParams: (parsed) => ({ pathParams: { domainKey: parsed.key } }),
    }),
    defineTool(client, {
      name: "list_listeners",
      description: "List listeners, optionally filtered by a JSON encoded ListenerFilter array.",
      method: "GET",
      path: "/listener",
      operationId: "listListeners",
      schema: filtersSchema,
      toParams: (parsed) => ({ query: { filters: parsed.filters } }),
    }),
    defineTool(client, {
      name: "create_listener",
      description: "Create a listener from a ListenerCreate document.",
      method: "POST",
      path: "/listener",
      operationId: "createListener",
      schema: bodySchema,
      toParams: (parsed) => ({ body: parsed.body }),
    }),
    defineTool(client, {
      name: "delete_listener",
      description: "Delete an existing listener, guarded by its current checksum.",
      method: "DELETE",
      path: "/listener/{listenerKey}",
      operationId: "deleteListener",
      schema: keyChecksumSchema("listener"),
      toParams: (parsed) => ({ pathParams: { listenerKey: parsed.key }, query: { checksum: parsed.checksum } }),
    }),
    defineTool(client, {
      name: "get_listener",
      description: "Fetch a single listener by key.",
      method: "GET",
      path: "/listener/{listenerKey}",
      operationId: "getListener",
      schema: keySchema("listener"),
      toParams: (parsed) => ({ pathParams: { listenerKey: parsed.key } }),
    }),
    defineTool(client, {
      name: "update_listener",
      description: "Modify an existing listener with the supplied Listener document.",
      method: "PUT",
      path: "/listener/{listenerKey}",
      operationId: "updateListener",
      schema: keyBodySchema("listener"),
      toParams: (parsed) => ({ pathParams: { listenerKey: parsed.key }, body: parsed.body }),
    }),
    defineTool(client, {
      name: "list_proxies",
      description: "List proxies, optionally filtered by a JSON encoded ProxyFilter array.",
      method: "GET",
      path: "/proxy",
      operationId: "listProxies",
      schema: filtersSchema,
      toParams: (parsed) => ({ query: { filters: parsed.filters } }),
    }),
    defineTool(client, {
      name: "create_proxy",
      description: "Create a proxy from a ProxyCreate document.",
      method: "POST",
      path: "/proxy",
      operationId: "createProxy",
      schema: bodySchema,
      toParams: (parsed) => ({ body: parsed.body }),
    }),
    defineTool(client, {
      name: "delete_proxy",
      description: "Delete an existing proxy, guarded by its current checksum.",
      method: "DELETE",
      path: "/proxy/{proxyKey}",
      operationId: "deleteProxy",
      schema: keyChecksumSchema("proxy"),
      toParams: (parsed) => ({ pathParams: { proxyKey: parsed.key }, query: { checksum: parsed.checksum } }),
    }),
    defineTool(client, {
      name: "get_proxy",
      description: "Fetch a single proxy by key.",
      method: "GET",
      path: "/proxy/{proxyKey}",
      operationId: "getProxy",
      schema: keySchema("proxy"),
      toParams: (parsed) => ({ pathParams: { proxyKey: parsed.key } }),
    }),
    defineTool(client, {
      name: "list_routes",
      description: "List routes, optionally filtered by a JSON encoded RouteFilter array.",
      method: "GET",
      path: "/route",
      operationId: "listRoutes",
      schema: filtersSchema,
      toParams: (parsed) => ({ query: { filters: parsed.filters } }),
    }),
    defineTool(client, {
      name: "create_route",
      description: "Create a route from a RouteCreate document.",
      method: "POST",
      path: "/route",
      operationId: "createRoute",
      schema: bodySchema,
      toParams: (parsed) => ({ body: parsed.body }),
    }),
    defineTool(client, {
      name: "delete_route",
      description: "Delete an existing route, guarded by its current checksum.",
      method: "DELETE",
      path: "/route/{routeKey}",
      operationId: "deleteRoute",
      schema: keyChecksumSchema("route"),
      toParams: (parsed) => ({ pathParams: { routeKey: parsed.key }, query: { checksum: parsed.checksum } }),
    }),
    defineTool(client, {
      name: "get_route",
      description: "Fetch a single route by key.",
      method: "GET",
      path: "/route/{routeKey}",
      operationId: "getRoute",
      schema: keySchema("route"),
      toParams: (parsed) => ({ pathParams: { routeKey: parsed.key } }),
    }),
    defineTool(client, {
      name: "update_route",
      description: "Modify an existing route with the supplied Route document.",
      method: "PUT",
      path: "/route/{routeKey}",
      operationId: "updateRoute",
      schema: keyBodySchema("route"),
      toParams: (parsed) => ({ pathParams: { routeKey: parsed.key }, body: parsed.body }),
    }),
    defineTool(client, {
      name: "list_shared_rules",
      description: "List shared rules objects, optionally filtered by a JSON encoded SharedRulesFilter array.",
      method: "GET",
      path: "/shared_rules",
      operationId: "listSharedRules",
      schema: filtersSchema,
      toParams: (parsed) => ({ query: { filters: parsed.filters } }),
    }),
    defineTool(client, {
      name: "create_shared_rules",
      description: "Create a shared rules object from a SharedRulesCreate document.",
      method: "POST",
      path: "/shared_rules",
      operationId: "createSharedRules",
      schema: bodySchema,
      toParams: (parsed) => ({ body: parsed.body }),
    }),
    defineTool(client, {
      name: "delete_shared_rules",
      description: "Delete an existing shared rules object, guarded by its current checksum.",
      method: "DELETE",
      path: "/shared_rules/{sharedRulesKey}",
      operationId: "deleteSharedRules",
      schema: keyChecksumSchema("shared rules"),
      toParams: (parsed) => ({
        pathParams: { sharedRulesKey: parsed.key },
        query: { checksum: parsed.checksum },
      }),
    }),
    defineTool(client, {
      name: "get_shared_rules",
      description: "Fetch a single shared rules object by key.",
      method: "GET",
      path: "/shared_rules/{sharedRulesKey}",
      operationId: "getSharedRules",
      schema: keySchema("shared rules"),
      toParams: (parsed) => ({ pathParams: { sharedRulesKey: parsed.key } }),
    }),
    defineTool(client, {
      name: "update_shared_rules",
      description: "Modify an existing shared rules object with the supplied SharedRules document.",
      method: "PUT",
      path: "/shared_rules/{sharedRulesKey}",
      operationId: "updateSharedRules",
      schema: keyBodySchema("shared rules"),
      toParams: (parsed) => ({ pathParams: { sharedRulesKey: parsed.key }, body: parsed.body }),
    }),
    defineTool(client, {
      name: "list_zones",
      description: "List zones, optionally filtered by a JSON encoded ZoneFilter array.",
      method: "GET",
      path: "/zone",
      operationId: "listZones",
      schema: filtersSchema,
      toParams: (parsed) => ({ query: { filters: parsed.filters } }),
    }),
    defineTool(client, {
      name: "create_zone",
      description: "Create a zone from a ZoneCreate document.",
      method: "POST",
      path: "/zone",
      operationId: "createZone",
      schema: bodySchema,
      toParams: (parsed) => ({ body: parsed.body }),
    }),
    defineTool(client, {
      name: "delete_zone",
      description: "Delete an existing zone, guarded by its current checksum.",
      method: "DELETE",
      path: "/zone/{zoneKey}",
      operationId: "deleteZone",
      schema: keyChecksumSchema("zone"),
      toParams: (parsed) => ({ pathParams: { zoneKey: parsed.key }, query: { checksum: parsed.checksum } }),
    }),
    defineTool(client, {
      name: "get_zone",
      description: "Fetch a single zone by key.",
      method: "GET",
      path: "/zone/{zoneKey}",
      operationId: "getZone",
      schema: keySchema("zone"),
      toParams: (parsed) => ({ pathParams: { zoneKey: parsed.key } }),
    }),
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

export type { ClientOptions };
