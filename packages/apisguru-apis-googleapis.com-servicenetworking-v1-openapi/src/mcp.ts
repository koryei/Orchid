import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Service Networking API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-servicenetworking-v1-openapi";
const SERVER_VERSION = "0.0.1";

const resourceName = z
  .string()
  .min(1)
  .describe(
    "Resource name, e.g. services/servicenetworking.googleapis.com/projects/12345/global/networks/default"
  );
const parentName = z
  .string()
  .min(1)
  .describe("Parent resource, e.g. services/servicenetworking.googleapis.com");

const body = z
  .record(z.unknown())
  .optional()
  .describe("JSON request body exactly as defined by the OpenAPI request schema");

const nameShape = { name: resourceName };
const parentShape = { parent: parentName };

const nameSchema = z.object(nameShape).strict();
const nameBodySchema = z.object({ ...nameShape, body }).strict();
const dnsZonesGetSchema = z
  .object({
    ...nameShape,
    includeUsedIpRanges: z.boolean().optional().describe("Include the used IP ranges in the result"),
    pageSize: z.number().int().min(0).optional().describe("Standard list page size"),
    pageToken: z.string().optional().describe("Standard list page token"),
  })
  .strict();
const connectionsPatchSchema = z
  .object({
    ...nameShape,
    force: z.boolean().optional().describe("Force removal of previously allocated ranges"),
    updateMask: z.string().optional().describe("Update mask, defaults to *"),
    body,
  })
  .strict();

const parentSchema = z.object(parentShape).strict();
const parentBodySchema = z.object({ ...parentShape, body }).strict();
const connectionsListSchema = z
  .object({
    ...parentShape,
    network: z
      .string()
      .optional()
      .describe("Consumer VPC network: projects/{project}/global/networks/{network}"),
  })
  .strict();
const dnsRecordSetsGetSchema = z
  .object({
    ...parentShape,
    consumerNetwork: z.string().min(1).describe("Consumer network owning the record set"),
    domain: z.string().min(1).describe("Domain name of the zone containing the record set"),
    type: z.string().min(1).describe("Record set type, e.g. A"),
    zone: z.string().min(1).describe("Name of the zone containing the record set"),
  })
  .strict();
const dnsRecordSetsListSchema = z
  .object({
    ...parentShape,
    consumerNetwork: z.string().min(1).describe("Consumer network owning the record sets"),
    zone: z.string().min(1).describe("Private DNS zone name in the producer host project"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message =
    error instanceof z.ZodError
      ? error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ")
      : error instanceof Error
        ? error.message
        : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function withInput<T>(
  outcome: z.SafeParseReturnType<unknown, T>,
  action: (data: T) => Promise<unknown>
): Promise<McpToolResult> {
  if (!outcome.success) {
    return errorResult(outcome.error);
  }
  try {
    return textResult(await action(outcome.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "peered_dns_domains_delete",
      description: "Deletes a peered DNS domain (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "servicenetworking.services.projects.global.networks.peeredDnsDomains.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        withInput(nameSchema.safeParse(input), (parsed) => client.peeredDnsDomainsDelete({ name: parsed.name })),
    },
    {
      name: "dns_zones_get",
      description: "Retrieves a DNS zone pair for a network (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "servicenetworking.services.projects.global.networks.dnsZones.get",
      inputSchema: dnsZonesGetSchema,
      handler: (input) =>
        withInput(dnsZonesGetSchema.safeParse(input), (parsed) =>
          client.dnsZonesGet({
            name: parsed.name,
            includeUsedIpRanges: parsed.includeUsedIpRanges,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "connections_patch",
      description: "Updates the allocated ranges assigned to a connection (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "servicenetworking.services.connections.patch",
      inputSchema: connectionsPatchSchema,
      handler: (input) =>
        withInput(connectionsPatchSchema.safeParse(input), (parsed) =>
          client.connectionsPatch(
            { name: parsed.name, force: parsed.force, updateMask: parsed.updateMask },
            parsed.body
          )
        ),
    },
    {
      name: "connections_delete_connection",
      description: "Deletes a private service access connection (POST /v1/{name}).",
      method: "POST",
      path: "/v1/{name}",
      operationId: "servicenetworking.services.connections.deleteConnection",
      inputSchema: nameBodySchema,
      handler: (input) =>
        withInput(nameBodySchema.safeParse(input), (parsed) =>
          client.connectionsDeleteConnection({ name: parsed.name }, parsed.body)
        ),
    },
    {
      name: "get_vpc_service_controls",
      description: "Reports the VPC Service Controls state of a connection (GET /v1/{name}/vpcServiceControls).",
      method: "GET",
      path: "/v1/{name}/vpcServiceControls",
      operationId: "servicenetworking.services.projects.global.networks.getVpcServiceControls",
      inputSchema: nameSchema,
      handler: (input) =>
        withInput(nameSchema.safeParse(input), (parsed) => client.getVpcServiceControls({ name: parsed.name })),
    },
    {
      name: "operations_cancel",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "servicenetworking.operations.cancel",
      inputSchema: nameBodySchema,
      handler: (input) =>
        withInput(nameBodySchema.safeParse(input), (parsed) =>
          client.operationsCancel({ name: parsed.name }, parsed.body)
        ),
    },
    {
      name: "connections_list",
      description: "Lists the private connections configured in a consumer VPC network (GET /v1/{parent}/connections).",
      method: "GET",
      path: "/v1/{parent}/connections",
      operationId: "servicenetworking.services.connections.list",
      inputSchema: connectionsListSchema,
      handler: (input) =>
        withInput(connectionsListSchema.safeParse(input), (parsed) =>
          client.connectionsList({ parent: parsed.parent, network: parsed.network })
        ),
    },
    {
      name: "connections_create",
      description: "Creates a private connection peering the consumer VPC network (POST /v1/{parent}/connections).",
      method: "POST",
      path: "/v1/{parent}/connections",
      operationId: "servicenetworking.services.connections.create",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.connectionsCreate({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "dns_record_sets_add",
      description: "Adds a DNS record set to a private DNS zone (POST /v1/{parent}/dnsRecordSets:add).",
      method: "POST",
      path: "/v1/{parent}/dnsRecordSets:add",
      operationId: "servicenetworking.services.dnsRecordSets.add",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.dnsRecordSetsAdd({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "dns_record_sets_get",
      description: "Retrieves a DNS record set from a private zone (GET /v1/{parent}/dnsRecordSets:get).",
      method: "GET",
      path: "/v1/{parent}/dnsRecordSets:get",
      operationId: "servicenetworking.services.dnsRecordSets.get",
      inputSchema: dnsRecordSetsGetSchema,
      handler: (input) =>
        withInput(dnsRecordSetsGetSchema.safeParse(input), (parsed) =>
          client.dnsRecordSetsGet({
            parent: parsed.parent,
            consumerNetwork: parsed.consumerNetwork,
            domain: parsed.domain,
            type: parsed.type,
            zone: parsed.zone,
          })
        ),
    },
    {
      name: "dns_record_sets_list",
      description: "Lists the DNS record sets available in a private zone (GET /v1/{parent}/dnsRecordSets:list).",
      method: "GET",
      path: "/v1/{parent}/dnsRecordSets:list",
      operationId: "servicenetworking.services.dnsRecordSets.list",
      inputSchema: dnsRecordSetsListSchema,
      handler: (input) =>
        withInput(dnsRecordSetsListSchema.safeParse(input), (parsed) =>
          client.dnsRecordSetsList({ parent: parsed.parent, consumerNetwork: parsed.consumerNetwork, zone: parsed.zone })
        ),
    },
    {
      name: "dns_record_sets_remove",
      description: "Removes a DNS record set from a private DNS zone (POST /v1/{parent}/dnsRecordSets:remove).",
      method: "POST",
      path: "/v1/{parent}/dnsRecordSets:remove",
      operationId: "servicenetworking.services.dnsRecordSets.remove",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.dnsRecordSetsRemove({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "dns_record_sets_update",
      description: "Updates a DNS record set in a private DNS zone (POST /v1/{parent}/dnsRecordSets:update).",
      method: "POST",
      path: "/v1/{parent}/dnsRecordSets:update",
      operationId: "servicenetworking.services.dnsRecordSets.update",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.dnsRecordSetsUpdate({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "dns_zones_add",
      description: "Adds private and peering DNS zones (POST /v1/{parent}/dnsZones:add).",
      method: "POST",
      path: "/v1/{parent}/dnsZones:add",
      operationId: "servicenetworking.services.dnsZones.add",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) => client.dnsZonesAdd({ parent: parsed.parent }, parsed.body)),
    },
    {
      name: "dns_zones_list",
      description: "Lists DNS zone pairs of a network (GET /v1/{parent}/dnsZones:list).",
      method: "GET",
      path: "/v1/{parent}/dnsZones:list",
      operationId: "servicenetworking.services.projects.global.networks.dnsZones.list",
      inputSchema: parentSchema,
      handler: (input) =>
        withInput(parentSchema.safeParse(input), (parsed) => client.dnsZonesList({ parent: parsed.parent })),
    },
    {
      name: "dns_zones_remove",
      description: "Removes private and peering DNS zones (POST /v1/{parent}/dnsZones:remove).",
      method: "POST",
      path: "/v1/{parent}/dnsZones:remove",
      operationId: "servicenetworking.services.dnsZones.remove",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.dnsZonesRemove({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "peered_dns_domains_list",
      description: "Lists peered DNS domains for a connection (GET /v1/{parent}/peeredDnsDomains).",
      method: "GET",
      path: "/v1/{parent}/peeredDnsDomains",
      operationId: "servicenetworking.services.projects.global.networks.peeredDnsDomains.list",
      inputSchema: parentSchema,
      handler: (input) =>
        withInput(parentSchema.safeParse(input), (parsed) => client.peeredDnsDomainsList({ parent: parsed.parent })),
    },
    {
      name: "peered_dns_domains_create",
      description: "Creates a peered DNS domain (POST /v1/{parent}/peeredDnsDomains).",
      method: "POST",
      path: "/v1/{parent}/peeredDnsDomains",
      operationId: "servicenetworking.services.projects.global.networks.peeredDnsDomains.create",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.peeredDnsDomainsCreate({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "roles_add",
      description: "Adds IAM roles in the shared VPC host project (POST /v1/{parent}/roles:add).",
      method: "POST",
      path: "/v1/{parent}/roles:add",
      operationId: "servicenetworking.services.roles.add",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) => client.rolesAdd({ parent: parsed.parent }, parsed.body)),
    },
    {
      name: "add_subnetwork",
      description: "Provisions a subnet in a peered service network (POST /v1/{parent}:addSubnetwork).",
      method: "POST",
      path: "/v1/{parent}:addSubnetwork",
      operationId: "servicenetworking.services.addSubnetwork",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.addSubnetwork({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "disable_vpc_service_controls",
      description: "Disables VPC Service Controls for a connection (PATCH /v1/{parent}:disableVpcServiceControls).",
      method: "PATCH",
      path: "/v1/{parent}:disableVpcServiceControls",
      operationId: "servicenetworking.services.disableVpcServiceControls",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.disableVpcServiceControls({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "enable_vpc_service_controls",
      description: "Enables VPC Service Controls for a connection (PATCH /v1/{parent}:enableVpcServiceControls).",
      method: "PATCH",
      path: "/v1/{parent}:enableVpcServiceControls",
      operationId: "servicenetworking.services.enableVpcServiceControls",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.enableVpcServiceControls({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "search_range",
      description: "Finds a currently unused range within allocated ranges (POST /v1/{parent}:searchRange).",
      method: "POST",
      path: "/v1/{parent}:searchRange",
      operationId: "servicenetworking.services.searchRange",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.searchRange({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "update_consumer_config",
      description: "Updates the consumer configuration of a connection (PATCH /v1/{parent}:updateConsumerConfig).",
      method: "PATCH",
      path: "/v1/{parent}:updateConsumerConfig",
      operationId: "servicenetworking.services.projects.global.networks.updateConsumerConfig",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) =>
          client.updateConsumerConfig({ parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "validate",
      description: "Validates the consumer network, project and requested range (POST /v1/{parent}:validate).",
      method: "POST",
      path: "/v1/{parent}:validate",
      operationId: "servicenetworking.services.validate",
      inputSchema: parentBodySchema,
      handler: (input) =>
        withInput(parentBodySchema.safeParse(input), (parsed) => client.validate({ parent: parsed.parent }, parsed.body)),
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
