/**
 * Semantic MCP server for the AWS Elemental MediaConnect API (2018-11-14).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { MediaConnectClient, type JsonObject } from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name (ARN) of the target MediaConnect resource.");

const nameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Name of the nested resource, unique among its siblings.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Maximum number of results to return per page (1-1000).");

const nextTokenSchema = z
  .string()
  .optional()
  .describe("Opaque pagination token returned by a previous truncated response.");

const jsonArraySchema = z
  .array(z.record(z.string(), z.unknown()))
  .min(1)
  .describe("Non-empty array of request objects for the operation.");

const bodySchema = z
  .record(z.string(), z.unknown())
  .describe("Request payload fields exactly as documented by the MediaConnect API.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MediaConnectClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MediaConnectClient) => Promise<unknown>;
}

let sharedClient: MediaConnectClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MediaConnectClient {
  if (sharedClient === null) {
    sharedClient = new MediaConnectClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: MediaConnectClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddBridgeOutputs",
    description: "Adds outputs to an existing MediaConnect bridge.",
    method: "POST",
    path: "/v1/bridges/{bridgeArn}/outputs",
    inputSchema: z.object({ bridgeArn: arnSchema, outputs: jsonArraySchema }),
    handler: (input, client) => client.addBridgeOutputs(input),
  }),
  defineTool({
    name: "AddBridgeSources",
    description: "Adds sources to an existing MediaConnect bridge.",
    method: "POST",
    path: "/v1/bridges/{bridgeArn}/sources",
    inputSchema: z.object({ bridgeArn: arnSchema, sources: jsonArraySchema }),
    handler: (input, client) => client.addBridgeSources(input),
  }),
  defineTool({
    name: "AddFlowMediaStreams",
    description: "Adds media streams to an existing flow.",
    method: "POST",
    path: "/v1/flows/{flowArn}/mediaStreams",
    inputSchema: z.object({ flowArn: arnSchema, mediaStreams: jsonArraySchema }),
    handler: (input, client) => client.addFlowMediaStreams(input),
  }),
  defineTool({
    name: "AddFlowOutputs",
    description: "Adds outputs to an existing flow, up to 50 outputs per flow.",
    method: "POST",
    path: "/v1/flows/{flowArn}/outputs",
    inputSchema: z.object({ flowArn: arnSchema, outputs: jsonArraySchema }),
    handler: (input, client) => client.addFlowOutputs(input),
  }),
  defineTool({
    name: "AddFlowSources",
    description: "Adds sources to an existing flow.",
    method: "POST",
    path: "/v1/flows/{flowArn}/source",
    inputSchema: z.object({ flowArn: arnSchema, sources: jsonArraySchema }),
    handler: (input, client) => client.addFlowSources(input),
  }),
  defineTool({
    name: "AddFlowVpcInterfaces",
    description: "Adds VPC interfaces to an existing flow.",
    method: "POST",
    path: "/v1/flows/{flowArn}/vpcInterfaces",
    inputSchema: z.object({ flowArn: arnSchema, vpcInterfaces: jsonArraySchema }),
    handler: (input, client) => client.addFlowVpcInterfaces(input),
  }),
  defineTool({
    name: "CreateBridge",
    description: "Creates a new bridge. The request must include one source.",
    method: "POST",
    path: "/v1/bridges",
    inputSchema: bodySchema,
    handler: (input, client) => client.createBridge(input),
  }),
  defineTool({
    name: "ListBridges",
    description: "Lists bridges for the account, optionally filtered by ARN.",
    method: "GET",
    path: "/v1/bridges",
    inputSchema: z.object({
      filterArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    handler: (input, client) => client.listBridges(input),
  }),
  defineTool({
    name: "CreateFlow",
    description: "Creates a new flow from one source plus optional outputs and entitlements.",
    method: "POST",
    path: "/v1/flows",
    inputSchema: bodySchema,
    handler: (input, client) => client.createFlow(input),
  }),
  defineTool({
    name: "ListFlows",
    description: "Lists flows associated with the account.",
    method: "GET",
    path: "/v1/flows",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    handler: (input, client) => client.listFlows(input),
  }),
  defineTool({
    name: "CreateGateway",
    description: "Creates a gateway with at least one network, up to four.",
    method: "POST",
    path: "/v1/gateways",
    inputSchema: bodySchema,
    handler: (input, client) => client.createGateway(input),
  }),
  defineTool({
    name: "ListGateways",
    description: "Lists gateways associated with the account.",
    method: "GET",
    path: "/v1/gateways",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    handler: (input, client) => client.listGateways(input),
  }),
  defineTool({
    name: "DeleteBridge",
    description: "Deletes a bridge. The bridge must be stopped first.",
    method: "DELETE",
    path: "/v1/bridges/{bridgeArn}",
    inputSchema: z.object({ bridgeArn: arnSchema }),
    handler: (input, client) => client.deleteBridge(input),
  }),
  defineTool({
    name: "DescribeBridge",
    description: "Returns the details of a bridge.",
    method: "GET",
    path: "/v1/bridges/{bridgeArn}",
    inputSchema: z.object({ bridgeArn: arnSchema }),
    handler: (input, client) => client.describeBridge(input),
  }),
  defineTool({
    name: "UpdateBridge",
    description: "Updates the failover configuration or gateway limits of a bridge.",
    method: "PUT",
    path: "/v1/bridges/{bridgeArn}",
    inputSchema: z.object({ bridgeArn: arnSchema, body: bodySchema }),
    handler: (input, client) => client.updateBridge(input),
  }),
  defineTool({
    name: "DeleteFlow",
    description: "Deletes a flow. The flow must be stopped first.",
    method: "DELETE",
    path: "/v1/flows/{flowArn}",
    inputSchema: z.object({ flowArn: arnSchema }),
    handler: (input, client) => client.deleteFlow(input),
  }),
  defineTool({
    name: "DescribeFlow",
    description: "Returns flow details: ARN, name, availability zone, source, outputs and entitlements.",
    method: "GET",
    path: "/v1/flows/{flowArn}",
    inputSchema: z.object({ flowArn: arnSchema }),
    handler: (input, client) => client.describeFlow(input),
  }),
  defineTool({
    name: "UpdateFlow",
    description: "Updates the failover or maintenance configuration of a flow.",
    method: "PUT",
    path: "/v1/flows/{flowArn}",
    inputSchema: z.object({ flowArn: arnSchema, body: bodySchema }),
    handler: (input, client) => client.updateFlow(input),
  }),
  defineTool({
    name: "DeleteGateway",
    description: "Deletes a gateway after deregistering its instances and deleting its bridges.",
    method: "DELETE",
    path: "/v1/gateways/{gatewayArn}",
    inputSchema: z.object({ gatewayArn: arnSchema }),
    handler: (input, client) => client.deleteGateway(input),
  }),
  defineTool({
    name: "DescribeGateway",
    description: "Returns gateway details: ARN, name, CIDR blocks and networks.",
    method: "GET",
    path: "/v1/gateways/{gatewayArn}",
    inputSchema: z.object({ gatewayArn: arnSchema }),
    handler: (input, client) => client.describeGateway(input),
  }),
  defineTool({
    name: "DeregisterGatewayInstance",
    description: "Deregisters a gateway instance, optionally forcing past running bridges.",
    method: "DELETE",
    path: "/v1/gateway-instances/{gatewayInstanceArn}",
    inputSchema: z.object({
      gatewayInstanceArn: arnSchema,
      force: z.boolean().optional().describe("Deregister even if bridges are running."),
    }),
    handler: (input, client) => client.deregisterGatewayInstance(input),
  }),
  defineTool({
    name: "DescribeGatewayInstance",
    description: "Returns the details of a gateway instance.",
    method: "GET",
    path: "/v1/gateway-instances/{gatewayInstanceArn}",
    inputSchema: z.object({ gatewayInstanceArn: arnSchema }),
    handler: (input, client) => client.describeGatewayInstance(input),
  }),
  defineTool({
    name: "UpdateGatewayInstance",
    description: "Updates the bridge placement configuration of a gateway instance.",
    method: "PUT",
    path: "/v1/gateway-instances/{gatewayInstanceArn}",
    inputSchema: z.object({
      gatewayInstanceArn: arnSchema,
      bridgePlacement: z
        .enum(["AVAILABLE", "LOCKED"])
        .optional()
        .describe("Whether the instance may host new bridges."),
    }),
    handler: (input, client) => client.updateGatewayInstance(input),
  }),
  defineTool({
    name: "DescribeOffering",
    description: "Returns the details of an offering: description, duration, bandwidth and price.",
    method: "GET",
    path: "/v1/offerings/{offeringArn}",
    inputSchema: z.object({ offeringArn: arnSchema }),
    handler: (input, client) => client.describeOffering(input),
  }),
  defineTool({
    name: "PurchaseOffering",
    description: "Submits a request to purchase an offering as a named reservation.",
    method: "POST",
    path: "/v1/offerings/{offeringArn}",
    inputSchema: z.object({
      offeringArn: arnSchema,
      reservationName: z.string().min(1).describe("Name for the new reservation."),
      start: z.string().min(1).describe("UTC start time in YYYY-MM-DDTHH:mm:SSZ form."),
    }),
    handler: (input, client) => client.purchaseOffering(input),
  }),
  defineTool({
    name: "DescribeReservation",
    description: "Returns the details of a reservation, including its offering terms.",
    method: "GET",
    path: "/v1/reservations/{reservationArn}",
    inputSchema: z.object({ reservationArn: arnSchema }),
    handler: (input, client) => client.describeReservation(input),
  }),
  defineTool({
    name: "GrantFlowEntitlements",
    description: "Grants entitlements to an existing flow.",
    method: "POST",
    path: "/v1/flows/{flowArn}/entitlements",
    inputSchema: z.object({ flowArn: arnSchema, entitlements: jsonArraySchema }),
    handler: (input, client) => client.grantFlowEntitlements(input),
  }),
  defineTool({
    name: "ListEntitlements",
    description: "Lists all entitlements that have been granted to this account.",
    method: "GET",
    path: "/v1/entitlements",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    handler: (input, client) => client.listEntitlements(input),
  }),
  defineTool({
    name: "ListGatewayInstances",
    description: "Lists gateway instances, optionally filtered by gateway ARN.",
    method: "GET",
    path: "/v1/gateway-instances",
    inputSchema: z.object({
      filterArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    handler: (input, client) => client.listGatewayInstances(input),
  }),
  defineTool({
    name: "ListOfferings",
    description: "Lists offerings available to this account in the current region.",
    method: "GET",
    path: "/v1/offerings",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    handler: (input, client) => client.listOfferings(input),
  }),
  defineTool({
    name: "ListReservations",
    description: "Lists all reservations purchased by this account in the current region.",
    method: "GET",
    path: "/v1/reservations",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    handler: (input, client) => client.listReservations(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags on an AWS Elemental MediaConnect resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates the specified tags with a MediaConnect resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tags: z.record(z.string(), z.string()).describe("Map of tag key to tag value."),
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "RemoveBridgeOutput",
    description: "Removes an output from a bridge.",
    method: "DELETE",
    path: "/v1/bridges/{bridgeArn}/outputs/{outputName}",
    inputSchema: z.object({ bridgeArn: arnSchema, outputName: nameSchema }),
    handler: (input, client) => client.removeBridgeOutput(input),
  }),
  defineTool({
    name: "UpdateBridgeOutput",
    description: "Updates an existing bridge output.",
    method: "PUT",
    path: "/v1/bridges/{bridgeArn}/outputs/{outputName}",
    inputSchema: z.object({ bridgeArn: arnSchema, outputName: nameSchema, body: bodySchema }),
    handler: (input, client) => client.updateBridgeOutput(input),
  }),
  defineTool({
    name: "RemoveBridgeSource",
    description: "Removes a source from a bridge.",
    method: "DELETE",
    path: "/v1/bridges/{bridgeArn}/sources/{sourceName}",
    inputSchema: z.object({ bridgeArn: arnSchema, sourceName: nameSchema }),
    handler: (input, client) => client.removeBridgeSource(input),
  }),
  defineTool({
    name: "UpdateBridgeSource",
    description: "Updates an existing bridge source.",
    method: "PUT",
    path: "/v1/bridges/{bridgeArn}/sources/{sourceName}",
    inputSchema: z.object({ bridgeArn: arnSchema, sourceName: nameSchema, body: bodySchema }),
    handler: (input, client) => client.updateBridgeSource(input),
  }),
  defineTool({
    name: "RemoveFlowMediaStream",
    description: "Removes a media stream that is not associated with a source or output.",
    method: "DELETE",
    path: "/v1/flows/{flowArn}/mediaStreams/{mediaStreamName}",
    inputSchema: z.object({ flowArn: arnSchema, mediaStreamName: nameSchema }),
    handler: (input, client) => client.removeFlowMediaStream(input),
  }),
  defineTool({
    name: "UpdateFlowMediaStream",
    description: "Updates an existing media stream.",
    method: "PUT",
    path: "/v1/flows/{flowArn}/mediaStreams/{mediaStreamName}",
    inputSchema: z.object({ flowArn: arnSchema, mediaStreamName: nameSchema, body: bodySchema }),
    handler: (input, client) => client.updateFlowMediaStream(input),
  }),
  defineTool({
    name: "RemoveFlowOutput",
    description: "Removes an output from a flow that has no entitlement attached.",
    method: "DELETE",
    path: "/v1/flows/{flowArn}/outputs/{outputArn}",
    inputSchema: z.object({ flowArn: arnSchema, outputArn: arnSchema }),
    handler: (input, client) => client.removeFlowOutput(input),
  }),
  defineTool({
    name: "UpdateFlowOutput",
    description: "Updates an existing flow output.",
    method: "PUT",
    path: "/v1/flows/{flowArn}/outputs/{outputArn}",
    inputSchema: z.object({ flowArn: arnSchema, outputArn: arnSchema, body: bodySchema }),
    handler: (input, client) => client.updateFlowOutput(input),
  }),
  defineTool({
    name: "RemoveFlowSource",
    description: "Removes a source from a flow that has more than one source.",
    method: "DELETE",
    path: "/v1/flows/{flowArn}/source/{sourceArn}",
    inputSchema: z.object({ flowArn: arnSchema, sourceArn: arnSchema }),
    handler: (input, client) => client.removeFlowSource(input),
  }),
  defineTool({
    name: "UpdateFlowSource",
    description: "Updates the source of a flow.",
    method: "PUT",
    path: "/v1/flows/{flowArn}/source/{sourceArn}",
    inputSchema: z.object({ flowArn: arnSchema, sourceArn: arnSchema, body: bodySchema }),
    handler: (input, client) => client.updateFlowSource(input),
  }),
  defineTool({
    name: "RemoveFlowVpcInterface",
    description: "Removes a VPC interface that no source or output references.",
    method: "DELETE",
    path: "/v1/flows/{flowArn}/vpcInterfaces/{vpcInterfaceName}",
    inputSchema: z.object({ flowArn: arnSchema, vpcInterfaceName: nameSchema }),
    handler: (input, client) => client.removeFlowVpcInterface(input),
  }),
  defineTool({
    name: "RevokeFlowEntitlement",
    description: "Revokes an entitlement from a flow, removing the associated output.",
    method: "DELETE",
    path: "/v1/flows/{flowArn}/entitlements/{entitlementArn}",
    inputSchema: z.object({ flowArn: arnSchema, entitlementArn: arnSchema }),
    handler: (input, client) => client.revokeFlowEntitlement(input),
  }),
  defineTool({
    name: "UpdateFlowEntitlement",
    description: "Updates an entitlement's description, subscribers and encryption.",
    method: "PUT",
    path: "/v1/flows/{flowArn}/entitlements/{entitlementArn}",
    inputSchema: z.object({ flowArn: arnSchema, entitlementArn: arnSchema, body: bodySchema }),
    handler: (input, client) => client.updateFlowEntitlement(input),
  }),
  defineTool({
    name: "StartFlow",
    description: "Starts a flow.",
    method: "POST",
    path: "/v1/flows/start/{flowArn}",
    inputSchema: z.object({ flowArn: arnSchema }),
    handler: (input, client) => client.startFlow(input),
  }),
  defineTool({
    name: "StopFlow",
    description: "Stops a flow.",
    method: "POST",
    path: "/v1/flows/stop/{flowArn}",
    inputSchema: z.object({ flowArn: arnSchema }),
    handler: (input, client) => client.stopFlow(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes the specified tag keys from a MediaConnect resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z.array(z.string()).min(1).describe("Tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateBridgeState",
    description: "Updates the state of a bridge to ACTIVE, STANDBY or DELETED.",
    method: "PUT",
    path: "/v1/bridges/{bridgeArn}/state",
    inputSchema: z.object({
      bridgeArn: arnSchema,
      desiredState: z.enum(["ACTIVE", "STANDBY", "DELETED"]).describe("Target bridge state."),
    }),
    handler: (input, client) => client.updateBridgeState(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: MediaConnectClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
