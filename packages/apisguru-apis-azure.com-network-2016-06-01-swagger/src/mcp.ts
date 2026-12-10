import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ParamValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-2016-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const pathParamSchema = z.record(z.string().min(1)).optional();
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(queryValueSchema).optional();
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]).optional();
const headersSchema = z.record(z.string()).optional();

/** Strict, shared input schema for every generated operation tool. */
export const TOOL_INPUT_SCHEMA = z
  .object({
    pathParams: pathParamSchema.describe("Values for {placeholder} segments of the operation path"),
    query: querySchema.describe("Query-string parameters such as $expand, ipAddress or domainNameLabel"),
    body: bodySchema.describe("JSON request body for PUT, POST and PATCH operations"),
    headers: headersSchema.describe("Extra HTTP headers for this call"),
  })
  .strict();

/** Parsed input shared by every tool handler. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

interface OperationDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
}

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const VS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute";

const OPERATIONS: readonly OperationDefinition[] = [
  { method: "GET", path: `${SUB}/applicationGateways`, operationId: "ApplicationGateways_ListAll", description: "Retrieves all the application gateways in a subscription." },
  { method: "GET", path: `${SUB}/expressRouteCircuits`, operationId: "ExpressRouteCircuits_ListAll", description: "Retrieves all the ExpressRouteCircuits in a subscription." },
  { method: "GET", path: `${SUB}/expressRouteServiceProviders`, operationId: "ExpressRouteServiceProviders_List", description: "Retrieves all the available ExpressRouteServiceProviders." },
  { method: "GET", path: `${SUB}/loadBalancers`, operationId: "LoadBalancers_ListAll", description: "Retrieves all the load balancers in a subscription." },
  { method: "GET", path: `${SUB}/locations/{location}/CheckDnsNameAvailability`, operationId: "CheckDnsNameAvailability", description: "Checks whether a domain name in the cloudapp.net zone is available for use." },
  { method: "GET", path: `${SUB}/locations/{location}/usages`, operationId: "Usages_List", description: "Lists compute usages for a subscription." },
  { method: "GET", path: `${SUB}/networkInterfaces`, operationId: "NetworkInterfaces_ListAll", description: "Retrieves all the network interfaces in a subscription." },
  { method: "GET", path: `${SUB}/networkSecurityGroups`, operationId: "NetworkSecurityGroups_ListAll", description: "Returns all network security groups in a subscription." },
  { method: "GET", path: `${SUB}/publicIPAddresses`, operationId: "PublicIPAddresses_ListAll", description: "Retrieves all the public IP addresses in a subscription." },
  { method: "GET", path: `${SUB}/routeTables`, operationId: "RouteTables_ListAll", description: "Returns all route tables in a subscription." },
  { method: "GET", path: `${SUB}/virtualNetworks`, operationId: "VirtualNetworks_ListAll", description: "Returns all virtual networks in a subscription." },
  { method: "GET", path: `${RG}/applicationGateways`, operationId: "ApplicationGateways_List", description: "Retrieves all the application gateways in a resource group." },
  { method: "DELETE", path: `${RG}/applicationGateways/{applicationGatewayName}`, operationId: "ApplicationGateways_Delete", description: "Deletes the specified application gateway." },
  { method: "GET", path: `${RG}/applicationGateways/{applicationGatewayName}`, operationId: "ApplicationGateways_Get", description: "Retrieves information about the specified application gateway." },
  { method: "PUT", path: `${RG}/applicationGateways/{applicationGatewayName}`, operationId: "ApplicationGateways_CreateOrUpdate", description: "Creates or updates an application gateway." },
  { method: "POST", path: `${RG}/applicationGateways/{applicationGatewayName}/start`, operationId: "ApplicationGateways_Start", description: "Starts an application gateway." },
  { method: "POST", path: `${RG}/applicationGateways/{applicationGatewayName}/stop`, operationId: "ApplicationGateways_Stop", description: "Stops an application gateway." },
  { method: "GET", path: `${RG}/connections`, operationId: "VirtualNetworkGatewayConnections_List", description: "Retrieves all virtual network gateway connections created in a resource group." },
  { method: "DELETE", path: `${RG}/connections/{virtualNetworkGatewayConnectionName}`, operationId: "VirtualNetworkGatewayConnections_Delete", description: "Deletes the specified virtual network gateway connection." },
  { method: "GET", path: `${RG}/connections/{virtualNetworkGatewayConnectionName}`, operationId: "VirtualNetworkGatewayConnections_Get", description: "Retrieves the specified virtual network gateway connection." },
  { method: "PUT", path: `${RG}/connections/{virtualNetworkGatewayConnectionName}`, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate", description: "Creates or updates a virtual network gateway connection." },
  { method: "GET", path: `${RG}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_GetSharedKey", description: "Retrieves the shared key of a virtual network gateway connection." },
  { method: "PUT", path: `${RG}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_SetSharedKey", description: "Sets the shared key of a virtual network gateway connection." },
  { method: "POST", path: `${RG}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`, operationId: "VirtualNetworkGatewayConnections_ResetSharedKey", description: "Resets the shared key of a virtual network gateway connection." },
  { method: "GET", path: `${RG}/expressRouteCircuits`, operationId: "ExpressRouteCircuits_List", description: "Retrieves all the ExpressRouteCircuits in a resource group." },
  { method: "DELETE", path: `${RG}/expressRouteCircuits/{circuitName}`, operationId: "ExpressRouteCircuits_Delete", description: "Deletes the specified ExpressRouteCircuit." },
  { method: "GET", path: `${RG}/expressRouteCircuits/{circuitName}`, operationId: "ExpressRouteCircuits_Get", description: "Retrieves information about the specified ExpressRouteCircuit." },
  { method: "PUT", path: `${RG}/expressRouteCircuits/{circuitName}`, operationId: "ExpressRouteCircuits_CreateOrUpdate", description: "Creates or updates an ExpressRouteCircuit." },
  { method: "GET", path: `${RG}/expressRouteCircuits/{circuitName}/authorizations`, operationId: "ExpressRouteCircuitAuthorizations_List", description: "Retrieves all the authorizations in an ExpressRouteCircuit." },
  { method: "DELETE", path: `${RG}/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`, operationId: "ExpressRouteCircuitAuthorizations_Delete", description: "Deletes the specified authorization from an ExpressRouteCircuit." },
  { method: "GET", path: `${RG}/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`, operationId: "ExpressRouteCircuitAuthorizations_Get", description: "Retrieves the specified authorization from an ExpressRouteCircuit." },
  { method: "PUT", path: `${RG}/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`, operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate", description: "Creates or updates an authorization in an ExpressRouteCircuit." },
  { method: "GET", path: `${RG}/expressRouteCircuits/{circuitName}/peerings`, operationId: "ExpressRouteCircuitPeerings_List", description: "Retrieves all the peerings in an ExpressRouteCircuit." },
  { method: "DELETE", path: `${RG}/expressRouteCircuits/{circuitName}/peerings/{peeringName}`, operationId: "ExpressRouteCircuitPeerings_Delete", description: "Deletes the specified peering from an ExpressRouteCircuit." },
  { method: "GET", path: `${RG}/expressRouteCircuits/{circuitName}/peerings/{peeringName}`, operationId: "ExpressRouteCircuitPeerings_Get", description: "Retrieves the specified peering from an ExpressRouteCircuit." },
  { method: "PUT", path: `${RG}/expressRouteCircuits/{circuitName}/peerings/{peeringName}`, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate", description: "Creates or updates a peering in an ExpressRouteCircuit." },
  { method: "POST", path: `${RG}/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}`, operationId: "ExpressRouteCircuits_ListArpTable", description: "Retrieves the currently advertised ARP table of an ExpressRouteCircuit peering." },
  { method: "POST", path: `${RG}/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}`, operationId: "ExpressRouteCircuits_ListRoutesTable", description: "Retrieves the currently advertised routes table of an ExpressRouteCircuit peering." },
  { method: "POST", path: `${RG}/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}`, operationId: "ExpressRouteCircuits_ListRoutesTableSummary", description: "Retrieves the currently advertised routes table summary of an ExpressRouteCircuit peering." },
  { method: "GET", path: `${RG}/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats`, operationId: "ExpressRouteCircuits_GetPeeringStats", description: "Retrieves the stats of an ExpressRouteCircuit peering." },
  { method: "GET", path: `${RG}/expressRouteCircuits/{circuitName}/stats`, operationId: "ExpressRouteCircuits_GetStats", description: "Retrieves the stats of an ExpressRouteCircuit." },
  { method: "GET", path: `${RG}/loadBalancers`, operationId: "LoadBalancers_List", description: "Retrieves all the load balancers in a resource group." },
  { method: "DELETE", path: `${RG}/loadBalancers/{loadBalancerName}`, operationId: "LoadBalancers_Delete", description: "Deletes the specified load balancer." },
  { method: "GET", path: `${RG}/loadBalancers/{loadBalancerName}`, operationId: "LoadBalancers_Get", description: "Retrieves information about the specified load balancer." },
  { method: "PUT", path: `${RG}/loadBalancers/{loadBalancerName}`, operationId: "LoadBalancers_CreateOrUpdate", description: "Creates or updates a load balancer." },
  { method: "GET", path: `${RG}/localNetworkGateways`, operationId: "LocalNetworkGateways_List", description: "Retrieves all the local network gateways in a resource group." },
  { method: "DELETE", path: `${RG}/localNetworkGateways/{localNetworkGatewayName}`, operationId: "LocalNetworkGateways_Delete", description: "Deletes the specified local network gateway." },
  { method: "GET", path: `${RG}/localNetworkGateways/{localNetworkGatewayName}`, operationId: "LocalNetworkGateways_Get", description: "Retrieves the specified local network gateway." },
  { method: "PUT", path: `${RG}/localNetworkGateways/{localNetworkGatewayName}`, operationId: "LocalNetworkGateways_CreateOrUpdate", description: "Creates or updates a local network gateway." },
  { method: "GET", path: `${RG}/networkInterfaces`, operationId: "NetworkInterfaces_List", description: "Retrieves all the network interfaces in a resource group." },
  { method: "DELETE", path: `${RG}/networkInterfaces/{networkInterfaceName}`, operationId: "NetworkInterfaces_Delete", description: "Deletes the specified network interface." },
  { method: "GET", path: `${RG}/networkInterfaces/{networkInterfaceName}`, operationId: "NetworkInterfaces_Get", description: "Retrieves information about the specified network interface." },
  { method: "PUT", path: `${RG}/networkInterfaces/{networkInterfaceName}`, operationId: "NetworkInterfaces_CreateOrUpdate", description: "Creates or updates a network interface." },
  { method: "POST", path: `${RG}/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups`, operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups", description: "Retrieves all the network security groups applied on a network interface." },
  { method: "POST", path: `${RG}/networkInterfaces/{networkInterfaceName}/effectiveRouteTable`, operationId: "NetworkInterfaces_GetEffectiveRouteTable", description: "Retrieves all the route tables applied on a network interface." },
  { method: "GET", path: `${RG}/networkSecurityGroups`, operationId: "NetworkSecurityGroups_List", description: "Returns all network security groups in a resource group." },
  { method: "DELETE", path: `${RG}/networkSecurityGroups/{networkSecurityGroupName}`, operationId: "NetworkSecurityGroups_Delete", description: "Deletes the specified network security group." },
  { method: "GET", path: `${RG}/networkSecurityGroups/{networkSecurityGroupName}`, operationId: "NetworkSecurityGroups_Get", description: "Retrieves information about the specified network security group." },
  { method: "PUT", path: `${RG}/networkSecurityGroups/{networkSecurityGroupName}`, operationId: "NetworkSecurityGroups_CreateOrUpdate", description: "Creates or updates a network security group." },
  { method: "GET", path: `${RG}/networkSecurityGroups/{networkSecurityGroupName}/securityRules`, operationId: "SecurityRules_List", description: "Retrieves all the security rules in a network security group." },
  { method: "DELETE", path: `${RG}/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`, operationId: "SecurityRules_Delete", description: "Deletes the specified network security rule." },
  { method: "GET", path: `${RG}/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`, operationId: "SecurityRules_Get", description: "Retrieves information about the specified network security rule." },
  { method: "PUT", path: `${RG}/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`, operationId: "SecurityRules_CreateOrUpdate", description: "Creates or updates a security rule in a network security group." },
  { method: "GET", path: `${RG}/publicIPAddresses`, operationId: "PublicIPAddresses_List", description: "Retrieves all the public IP addresses in a resource group." },
  { method: "DELETE", path: `${RG}/publicIPAddresses/{publicIpAddressName}`, operationId: "PublicIPAddresses_Delete", description: "Deletes the specified public IP address." },
  { method: "GET", path: `${RG}/publicIPAddresses/{publicIpAddressName}`, operationId: "PublicIPAddresses_Get", description: "Retrieves information about the specified public IP address." },
  { method: "PUT", path: `${RG}/publicIPAddresses/{publicIpAddressName}`, operationId: "PublicIPAddresses_CreateOrUpdate", description: "Creates or updates a static or dynamic public IP address." },
  { method: "GET", path: `${RG}/routeTables`, operationId: "RouteTables_List", description: "Returns all route tables in a resource group." },
  { method: "DELETE", path: `${RG}/routeTables/{routeTableName}`, operationId: "RouteTables_Delete", description: "Deletes the specified route table." },
  { method: "GET", path: `${RG}/routeTables/{routeTableName}`, operationId: "RouteTables_Get", description: "Retrieves information about the specified route table." },
  { method: "PUT", path: `${RG}/routeTables/{routeTableName}`, operationId: "RouteTables_CreateOrUpdate", description: "Creates or updates a route table." },
  { method: "GET", path: `${RG}/routeTables/{routeTableName}/routes`, operationId: "Routes_List", description: "Retrieves all the routes in a route table." },
  { method: "DELETE", path: `${RG}/routeTables/{routeTableName}/routes/{routeName}`, operationId: "Routes_Delete", description: "Deletes the specified route from a route table." },
  { method: "GET", path: `${RG}/routeTables/{routeTableName}/routes/{routeName}`, operationId: "Routes_Get", description: "Retrieves the specified route from a route table." },
  { method: "PUT", path: `${RG}/routeTables/{routeTableName}/routes/{routeName}`, operationId: "Routes_CreateOrUpdate", description: "Creates or updates a route in a route table." },
  { method: "GET", path: `${RG}/virtualNetworkGateways`, operationId: "VirtualNetworkGateways_List", description: "Retrieves all the virtual network gateways in a resource group." },
  { method: "DELETE", path: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}`, operationId: "VirtualNetworkGateways_Delete", description: "Deletes the specified virtual network gateway." },
  { method: "GET", path: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}`, operationId: "VirtualNetworkGateways_Get", description: "Retrieves the specified virtual network gateway." },
  { method: "PUT", path: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}`, operationId: "VirtualNetworkGateways_CreateOrUpdate", description: "Creates or updates a virtual network gateway." },
  { method: "POST", path: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`, operationId: "VirtualNetworkGateways_Generatevpnclientpackage", description: "Generates a VPN client package for a point-to-site client of a virtual network gateway." },
  { method: "POST", path: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`, operationId: "VirtualNetworkGateways_Reset", description: "Resets the primary of the specified virtual network gateway." },
  { method: "GET", path: `${RG}/virtualNetworks`, operationId: "VirtualNetworks_List", description: "Returns all virtual networks in a resource group." },
  { method: "DELETE", path: `${RG}/virtualNetworks/{virtualNetworkName}`, operationId: "VirtualNetworks_Delete", description: "Deletes the specified virtual network." },
  { method: "GET", path: `${RG}/virtualNetworks/{virtualNetworkName}`, operationId: "VirtualNetworks_Get", description: "Retrieves information about the specified virtual network." },
  { method: "PUT", path: `${RG}/virtualNetworks/{virtualNetworkName}`, operationId: "VirtualNetworks_CreateOrUpdate", description: "Creates or updates a virtual network." },
  { method: "GET", path: `${RG}/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`, operationId: "VirtualNetworks_CheckIPAddressAvailability", description: "Checks whether a private IP address is available for use." },
  { method: "GET", path: `${RG}/virtualNetworks/{virtualNetworkName}/subnets`, operationId: "Subnets_List", description: "Retrieves all the subnets in a virtual network." },
  { method: "DELETE", path: `${RG}/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}`, operationId: "Subnets_Delete", description: "Deletes the specified subnet." },
  { method: "GET", path: `${RG}/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}`, operationId: "Subnets_Get", description: "Retrieves information about the specified subnet." },
  { method: "PUT", path: `${RG}/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}`, operationId: "Subnets_CreateOrUpdate", description: "Creates or updates a subnet in a virtual network." },
  { method: "GET", path: `${RG}/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings`, operationId: "VirtualNetworkPeerings_List", description: "Retrieves all the peerings in a virtual network." },
  { method: "DELETE", path: `${RG}/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`, operationId: "VirtualNetworkPeerings_Delete", description: "Deletes the specified virtual network peering." },
  { method: "GET", path: `${RG}/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`, operationId: "VirtualNetworkPeerings_Get", description: "Retrieves information about the specified virtual network peering." },
  { method: "PUT", path: `${RG}/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`, operationId: "VirtualNetworkPeerings_CreateOrUpdate", description: "Creates or updates a peering in a virtual network." },
  { method: "GET", path: `${VS}/virtualMachineScaleSets/{virtualMachineScaleSetName}/networkInterfaces`, operationId: "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces", description: "Retrieves all network interfaces in a virtual machine scale set." },
  { method: "GET", path: `${VS}/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces`, operationId: "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces", description: "Retrieves all network interfaces in a virtual machine of a virtual machine scale set." },
  { method: "GET", path: `${VS}/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}`, operationId: "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface", description: "Retrieves the specified network interface in a virtual machine scale set." },
];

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

function sanitizeName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function toPathParams(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.pathParams ?? {})) {
    out[key] = value;
  }
  return out;
}

function toQuery(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.query ?? {})) {
    out[key] = value;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => ({
    name: sanitizeName(operation.operationId),
    description: `${operation.description} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: TOOL_INPUT_SCHEMA,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = TOOL_INPUT_SCHEMA.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        const data = await client.call(operation.method, operation.path, toPathParams(parsed.data), {
          query: toQuery(parsed.data),
          body: parsed.data.body,
          headers: parsed.data.headers,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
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
