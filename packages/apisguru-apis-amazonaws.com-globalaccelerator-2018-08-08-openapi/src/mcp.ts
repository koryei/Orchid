/**
 * Semantic MCP server for AWS Global Accelerator (2018-08-08).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SERVICE_TARGET_PREFIX,
  GlobalAcceleratorClient,
  type AddCustomRoutingEndpointsRequest,
  type AddEndpointsRequest,
  type AdvertiseByoipCidrRequest,
  type AllowCustomRoutingTrafficRequest,
  type CreateAcceleratorRequest,
  type CreateCustomRoutingAcceleratorRequest,
  type CreateCustomRoutingEndpointGroupRequest,
  type CreateCustomRoutingListenerRequest,
  type CreateEndpointGroupRequest,
  type CreateListenerRequest,
  type DeleteAcceleratorRequest,
  type DeleteCustomRoutingAcceleratorRequest,
  type DeleteCustomRoutingEndpointGroupRequest,
  type DeleteCustomRoutingListenerRequest,
  type DeleteEndpointGroupRequest,
  type DeleteListenerRequest,
  type DenyCustomRoutingTrafficRequest,
  type DeprovisionByoipCidrRequest,
  type DescribeAcceleratorAttributesRequest,
  type DescribeAcceleratorRequest,
  type DescribeCustomRoutingAcceleratorAttributesRequest,
  type DescribeCustomRoutingAcceleratorRequest,
  type DescribeCustomRoutingEndpointGroupRequest,
  type DescribeCustomRoutingListenerRequest,
  type DescribeEndpointGroupRequest,
  type DescribeListenerRequest,
  type JsonObject,
  type ListAcceleratorsRequest,
  type ListByoipCidrsRequest,
  type ListCustomRoutingAcceleratorsRequest,
  type ListCustomRoutingEndpointGroupsRequest,
  type ListCustomRoutingListenersRequest,
  type ListCustomRoutingPortMappingsByDestinationRequest,
  type ListCustomRoutingPortMappingsRequest,
  type ListEndpointGroupsRequest,
  type ListListenersRequest,
  type ListTagsForResourceRequest,
  type ProvisionByoipCidrRequest,
  type RemoveCustomRoutingEndpointsRequest,
  type RemoveEndpointsRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateAcceleratorAttributesRequest,
  type UpdateAcceleratorRequest,
  type UpdateCustomRoutingAcceleratorAttributesRequest,
  type UpdateCustomRoutingAcceleratorRequest,
  type UpdateCustomRoutingListenerRequest,
  type UpdateEndpointGroupRequest,
  type UpdateListenerRequest,
  type WithdrawByoipCidrRequest,
} from "./client";
import {
  SecurityError,
  assertNoPrototypePollution,
  assertPayloadSize,
  redactSecrets,
} from "./security";

const arnSchema = z
  .string()
  .min(20)
  .max(1011)
  .regex(/^arn:[\w+=/,.@-]+:[\w+=/,.@-]*:[\w+=/,.@-]*:[0-9]*:[\w+=,.@\-_/]+$/)
  .describe(
    "Amazon Resource Name of a Global Accelerator resource, e.g. arn:aws:globalaccelerator::123456789012:accelerator/1234abcd-abcd-1234-abcd-1234abcdefgh."
  );

const ipAddressSchema = z
  .string()
  .min(1)
  .max(45)
  .describe("An IPv4 or IPv6 address, e.g. 192.0.2.10 or 2001:db8::1.");

const portNumberSchema = z
  .number()
  .int()
  .min(1)
  .max(65535)
  .describe("A TCP or UDP port number, 1-65535.");

const nameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Resource name: alphanumerics, periods and hyphens, not starting or ending with a hyphen or period.");

const genericStringSchema = z.string().min(1).max(255).describe("A short opaque string value.");

const regionSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("AWS Region name where the endpoint group lives, e.g. us-west-2.");

const cidrSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Public IPv4 address range in CIDR notation, e.g. 192.0.2.0/24.");

const idempotencyTokenSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Unique, case-sensitive token ensuring the idempotency of the request.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Number of objects to return in one page, 1-100.");

const portMappingsMaxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(20000)
  .describe("Number of port mappings to return in one page, 1-20000.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Pagination token returned by a previous call.");

const ipAddressTypeSchema = z
  .enum(["IPV4", "DUAL_STACK"])
  .describe("IP address type of the accelerator; custom routing accelerators require IPV4.");

const protocolSchema = z.enum(["TCP", "UDP"]).describe("Protocol for client connections to the listener.");

const clientAffinitySchema = z
  .enum(["NONE", "SOURCE_IP"])
  .describe("Client affinity of the listener; NONE is the default.");

const healthCheckProtocolSchema = z
  .enum(["TCP", "HTTP", "HTTPS"])
  .describe("Protocol used for endpoint health checks; TCP is the default.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("A key/value tag applied to a resource.");

const tagsSchema = z.array(tagSchema).min(0).max(200).describe("Tags applied to a resource.");

const portRangeSchema = z
  .object({ FromPort: portNumberSchema.optional(), ToPort: portNumberSchema.optional() })
  .describe("An inclusive range of ports for a listener.");

const portRangesSchema = z
  .array(portRangeSchema)
  .min(1)
  .max(10)
  .describe("One or more port ranges supported by the listener.");

const portOverrideSchema = z
  .object({ ListenerPort: portNumberSchema.optional(), EndpointPort: portNumberSchema.optional() })
  .describe("Maps a listener port to an endpoint port.");

const portOverridesSchema = z
  .array(portOverrideSchema)
  .min(0)
  .max(10)
  .describe("Overrides of the destination ports used to route traffic to endpoints.");

const endpointConfigurationSchema = z
  .object({
    EndpointId: genericStringSchema.optional().describe("ARN, allocation ID or instance ID of the endpoint."),
    Weight: z.number().int().min(0).max(255).optional().describe("Relative traffic weight, 0-255."),
    ClientIPPreservationEnabled: z
      .boolean()
      .optional()
      .describe("Whether the client IP is preserved for this endpoint."),
  })
  .describe("An endpoint of a standard accelerator.");

const endpointConfigurationsSchema = z
  .array(endpointConfigurationSchema)
  .min(0)
  .max(10)
  .describe("Endpoints of an endpoint group.");

const customRoutingEndpointConfigurationSchema = z
  .object({
    EndpointId: genericStringSchema.optional().describe("VPC subnet ID of the custom routing endpoint."),
  })
  .describe("A VPC subnet endpoint of a custom routing accelerator.");

const customRoutingEndpointConfigurationsSchema = z
  .array(customRoutingEndpointConfigurationSchema)
  .min(1)
  .max(20)
  .describe("VPC subnet endpoints to add to a custom routing accelerator.");

const endpointIdentifierSchema = z
  .object({
    EndpointId: genericStringSchema.describe("ARN, allocation ID or instance ID of the endpoint."),
    ClientIPPreservationEnabled: z
      .boolean()
      .optional()
      .describe("Whether client IP preservation is enabled for the endpoint."),
  })
  .describe("Identifier of an endpoint to remove.");

const endpointIdentifiersSchema = z
  .array(endpointIdentifierSchema)
  .min(1)
  .max(10)
  .describe("Identifiers of the endpoints to remove.");

const customRoutingDestinationConfigurationSchema = z
  .object({
    FromPort: portNumberSchema.describe("First port, inclusive, of the range."),
    ToPort: portNumberSchema.describe("Last port, inclusive, of the range."),
    Protocols: z
      .array(z.enum(["TCP", "UDP"]))
      .min(1)
      .max(2)
      .describe("Protocols accepted by the endpoint group; TCP, UDP or both."),
  })
  .describe("Port range and protocols for a custom routing endpoint group.");

const cidrAuthorizationContextSchema = z
  .object({
    Message: genericStringSchema.describe("Plain-text authorization message for the prefix and account."),
    Signature: genericStringSchema.describe("Signed authorization message for the prefix and account."),
  })
  .describe("Signed document proving that you are authorised to bring an IP range to AWS.");

const trafficDialPercentageSchema = z
  .number()
  .min(0)
  .max(100)
  .describe("Percentage of traffic to send to the Region, 0-100.");

const healthCheckPortSchema = portNumberSchema.describe("Port used for endpoint health checks.");

const healthCheckPathSchema = z
  .string()
  .max(255)
  .regex(/^\/[-a-zA-Z0-9@:%_\\+.~#?&/=]*$/)
  .describe("Destination path for HTTP/S health checks, e.g. /health.");

const healthCheckIntervalSecondsSchema = z
  .number()
  .int()
  .min(10)
  .max(30)
  .describe("Seconds between health checks, 10 or 30.");

const thresholdCountSchema = z
  .number()
  .int()
  .min(1)
  .max(10)
  .describe("Consecutive health checks required to flip an endpoint's health state.");

const destinationAddressesSchema = z
  .array(ipAddressSchema)
  .max(100)
  .describe("EC2 instance IP addresses (destination addresses) in the subnet.");

const destinationPortsSchema = z
  .array(portNumberSchema)
  .max(100)
  .describe("EC2 instance ports (destination ports) in the subnet.");

const flowLogsEnabledSchema = z.boolean().describe("Whether flow logs are enabled.");

const ipAddressesSchema = z
  .array(ipAddressSchema)
  .min(0)
  .max(2)
  .describe("Optionally, one or two BYOIP IPv4 addresses for the accelerator.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: GlobalAcceleratorClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: GlobalAcceleratorClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: GlobalAcceleratorClient) => Promise<unknown>;
}

let sharedClient: GlobalAcceleratorClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): GlobalAcceleratorClient {
  if (sharedClient === null) {
    sharedClient = new GlobalAcceleratorClient();
  }
  return sharedClient;
}

/**
 * Rejects hostile input before it reaches a Zod schema: prototype-polluting
 * keys, unbounded nesting and payloads larger than the transport limit.
 */
function guardToolInput(toolName: string, input: unknown): void {
  assertNoPrototypePollution(input);
  let serialised: string | undefined;
  try {
    serialised = JSON.stringify(input);
  } catch {
    throw new SecurityError(`Tool ${toolName} received a payload that is not serialisable JSON`);
  }
  if (serialised !== undefined) {
    assertPayloadSize(serialised);
  }
}

/** Replaces a thrown error with one whose message carries no credentials. */
function redactError(error: unknown): Error {
  if (error instanceof SecurityError) {
    return error;
  }
  const redacted = new Error(redactSecrets(error instanceof Error ? error.message : String(error)));
  redacted.name = error instanceof Error ? error.name : "Error";
  return redacted;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: GlobalAcceleratorClient): Promise<unknown> => {
      guardToolInput(spec.name, input);
      let parsed: z.infer<S>;
      try {
        parsed = spec.inputSchema.parse(input) as z.infer<S>;
      } catch (error) {
        throw redactError(error);
      }
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

const paginationShape = {
  MaxResults: maxResultsSchema.optional(),
  NextToken: nextTokenSchema.optional(),
};

const portMappingPaginationShape = {
  MaxResults: portMappingsMaxResultsSchema.optional(),
  NextToken: nextTokenSchema.optional(),
};

const acceleratorAttributesShape = {
  FlowLogsEnabled: flowLogsEnabledSchema.optional(),
  FlowLogsS3Bucket: genericStringSchema.optional().describe("S3 bucket receiving the flow logs."),
  FlowLogsS3Prefix: genericStringSchema.optional().describe("S3 prefix for the flow log objects."),
};

const endpointGroupOptionsShape = {
  EndpointConfigurations: endpointConfigurationsSchema.optional(),
  TrafficDialPercentage: trafficDialPercentageSchema.optional(),
  HealthCheckPort: healthCheckPortSchema.optional(),
  HealthCheckProtocol: healthCheckProtocolSchema.optional(),
  HealthCheckPath: healthCheckPathSchema.optional(),
  HealthCheckIntervalSeconds: healthCheckIntervalSecondsSchema.optional(),
  ThresholdCount: thresholdCountSchema.optional(),
  PortOverrides: portOverridesSchema.optional(),
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddCustomRoutingEndpoints",
    description: "Associates VPC subnet endpoints with a custom routing accelerator.",
    method: "POST",
    path: targetPath("AddCustomRoutingEndpoints"),
    inputSchema: z.object({
      EndpointConfigurations: customRoutingEndpointConfigurationsSchema,
      EndpointGroupArn: arnSchema.describe("ARN of the endpoint group."),
    }),
    handler: (input, client) =>
      client.addCustomRoutingEndpoints(input as AddCustomRoutingEndpointsRequest),
  }),
  defineTool({
    name: "AddEndpoints",
    description: "Adds endpoints to an endpoint group.",
    method: "POST",
    path: targetPath("AddEndpoints"),
    inputSchema: z.object({
      EndpointConfigurations: endpointConfigurationsSchema,
      EndpointGroupArn: arnSchema.describe("ARN of the endpoint group."),
    }),
    handler: (input, client) => client.addEndpoints(input as AddEndpointsRequest),
  }),
  defineTool({
    name: "AdvertiseByoipCidr",
    description: "Advertises a provisioned BYOIP address range so traffic starts routing to AWS.",
    method: "POST",
    path: targetPath("AdvertiseByoipCidr"),
    inputSchema: z.object({ Cidr: cidrSchema.describe("Exact provisioned range to advertise.") }),
    handler: (input, client) => client.advertiseByoipCidr(input as AdvertiseByoipCidrRequest),
  }),
  defineTool({
    name: "AllowCustomRoutingTraffic",
    description: "Allows traffic to specific destinations in a VPC subnet endpoint.",
    method: "POST",
    path: targetPath("AllowCustomRoutingTraffic"),
    inputSchema: z.object({
      EndpointGroupArn: arnSchema.describe("ARN of the endpoint group."),
      EndpointId: genericStringSchema.describe("VPC subnet ID of the endpoint."),
      DestinationAddresses: destinationAddressesSchema.optional(),
      DestinationPorts: destinationPortsSchema.optional(),
      AllowAllTrafficToEndpoint: z
        .boolean()
        .optional()
        .describe("Allow every destination in the subnet to receive traffic."),
    }),
    handler: (input, client) =>
      client.allowCustomRoutingTraffic(input as AllowCustomRoutingTrafficRequest),
  }),
  defineTool({
    name: "CreateAccelerator",
    description: "Creates a standard accelerator with optional BYOIP addresses and tags.",
    method: "POST",
    path: targetPath("CreateAccelerator"),
    inputSchema: z.object({
      Name: nameSchema,
      IpAddressType: ipAddressTypeSchema.optional(),
      IpAddresses: ipAddressesSchema.optional(),
      Enabled: z.boolean().optional().describe("Whether the accelerator is enabled; defaults to true."),
      IdempotencyToken: idempotencyTokenSchema,
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createAccelerator(input as CreateAcceleratorRequest),
  }),
  defineTool({
    name: "CreateCustomRoutingAccelerator",
    description: "Creates a custom routing accelerator that maps ports to VPC subnet destinations.",
    method: "POST",
    path: targetPath("CreateCustomRoutingAccelerator"),
    inputSchema: z.object({
      Name: nameSchema,
      IpAddressType: ipAddressTypeSchema.optional(),
      IpAddresses: ipAddressesSchema.optional(),
      Enabled: z.boolean().optional().describe("Whether the accelerator is enabled; defaults to true."),
      IdempotencyToken: idempotencyTokenSchema,
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) =>
      client.createCustomRoutingAccelerator(input as CreateCustomRoutingAcceleratorRequest),
  }),
  defineTool({
    name: "CreateCustomRoutingEndpointGroup",
    description: "Creates an endpoint group for a custom routing accelerator listener.",
    method: "POST",
    path: targetPath("CreateCustomRoutingEndpointGroup"),
    inputSchema: z.object({
      ListenerArn: arnSchema.describe("ARN of the custom routing listener."),
      EndpointGroupRegion: regionSchema,
      DestinationConfigurations: z
        .array(customRoutingDestinationConfigurationSchema)
        .min(1)
        .max(100)
        .describe("Port ranges and protocols all endpoints in the group accept traffic on."),
      IdempotencyToken: idempotencyTokenSchema,
    }),
    handler: (input, client) =>
      client.createCustomRoutingEndpointGroup(input as CreateCustomRoutingEndpointGroupRequest),
  }),
  defineTool({
    name: "CreateCustomRoutingListener",
    description: "Creates a listener for a custom routing accelerator on a port range.",
    method: "POST",
    path: targetPath("CreateCustomRoutingListener"),
    inputSchema: z.object({
      AcceleratorArn: arnSchema.describe("ARN of the custom routing accelerator."),
      PortRanges: portRangesSchema,
      IdempotencyToken: idempotencyTokenSchema,
    }),
    handler: (input, client) =>
      client.createCustomRoutingListener(input as CreateCustomRoutingListenerRequest),
  }),
  defineTool({
    name: "CreateEndpointGroup",
    description: "Creates an endpoint group for a standard accelerator listener.",
    method: "POST",
    path: targetPath("CreateEndpointGroup"),
    inputSchema: z.object({
      ListenerArn: arnSchema.describe("ARN of the listener."),
      EndpointGroupRegion: regionSchema,
      ...endpointGroupOptionsShape,
      IdempotencyToken: idempotencyTokenSchema,
    }),
    handler: (input, client) => client.createEndpointGroup(input as CreateEndpointGroupRequest),
  }),
  defineTool({
    name: "CreateListener",
    description: "Creates a listener that processes inbound client connections for an accelerator.",
    method: "POST",
    path: targetPath("CreateListener"),
    inputSchema: z.object({
      AcceleratorArn: arnSchema.describe("ARN of the accelerator."),
      PortRanges: portRangesSchema,
      Protocol: protocolSchema,
      ClientAffinity: clientAffinitySchema.optional(),
      IdempotencyToken: idempotencyTokenSchema,
    }),
    handler: (input, client) => client.createListener(input as CreateListenerRequest),
  }),
  defineTool({
    name: "DeleteAccelerator",
    description: "Deletes a disabled accelerator with no dependent resources.",
    method: "POST",
    path: targetPath("DeleteAccelerator"),
    inputSchema: z.object({ AcceleratorArn: arnSchema.describe("ARN of the accelerator.") }),
    handler: (input, client) => client.deleteAccelerator(input as DeleteAcceleratorRequest),
  }),
  defineTool({
    name: "DeleteCustomRoutingAccelerator",
    description: "Deletes a disabled custom routing accelerator with no dependent resources.",
    method: "POST",
    path: targetPath("DeleteCustomRoutingAccelerator"),
    inputSchema: z.object({ AcceleratorArn: arnSchema.describe("ARN of the accelerator.") }),
    handler: (input, client) =>
      client.deleteCustomRoutingAccelerator(input as DeleteCustomRoutingAcceleratorRequest),
  }),
  defineTool({
    name: "DeleteCustomRoutingEndpointGroup",
    description: "Deletes an endpoint group from a custom routing listener.",
    method: "POST",
    path: targetPath("DeleteCustomRoutingEndpointGroup"),
    inputSchema: z.object({ EndpointGroupArn: arnSchema.describe("ARN of the endpoint group.") }),
    handler: (input, client) =>
      client.deleteCustomRoutingEndpointGroup(input as DeleteCustomRoutingEndpointGroupRequest),
  }),
  defineTool({
    name: "DeleteCustomRoutingListener",
    description: "Deletes a listener from a custom routing accelerator.",
    method: "POST",
    path: targetPath("DeleteCustomRoutingListener"),
    inputSchema: z.object({ ListenerArn: arnSchema.describe("ARN of the listener.") }),
    handler: (input, client) =>
      client.deleteCustomRoutingListener(input as DeleteCustomRoutingListenerRequest),
  }),
  defineTool({
    name: "DeleteEndpointGroup",
    description: "Deletes an endpoint group from a listener.",
    method: "POST",
    path: targetPath("DeleteEndpointGroup"),
    inputSchema: z.object({ EndpointGroupArn: arnSchema.describe("ARN of the endpoint group.") }),
    handler: (input, client) => client.deleteEndpointGroup(input as DeleteEndpointGroupRequest),
  }),
  defineTool({
    name: "DeleteListener",
    description: "Deletes a listener from an accelerator.",
    method: "POST",
    path: targetPath("DeleteListener"),
    inputSchema: z.object({ ListenerArn: arnSchema.describe("ARN of the listener.") }),
    handler: (input, client) => client.deleteListener(input as DeleteListenerRequest),
  }),
  defineTool({
    name: "DenyCustomRoutingTraffic",
    description: "Denies traffic to specific destinations in a VPC subnet endpoint.",
    method: "POST",
    path: targetPath("DenyCustomRoutingTraffic"),
    inputSchema: z.object({
      EndpointGroupArn: arnSchema.describe("ARN of the endpoint group."),
      EndpointId: genericStringSchema.describe("VPC subnet ID of the endpoint."),
      DestinationAddresses: destinationAddressesSchema.optional(),
      DestinationPorts: destinationPortsSchema.optional(),
      DenyAllTrafficToEndpoint: z
        .boolean()
        .optional()
        .describe("Deny every destination in the subnet from receiving traffic."),
    }),
    handler: (input, client) =>
      client.denyCustomRoutingTraffic(input as DenyCustomRoutingTrafficRequest),
  }),
  defineTool({
    name: "DeprovisionByoipCidr",
    description: "Releases a BYOIP address range and deletes its address pool.",
    method: "POST",
    path: targetPath("DeprovisionByoipCidr"),
    inputSchema: z.object({ Cidr: cidrSchema.describe("Provisioned address range to release.") }),
    handler: (input, client) => client.deprovisionByoipCidr(input as DeprovisionByoipCidrRequest),
  }),
  defineTool({
    name: "DescribeAccelerator",
    description: "Describes a standard accelerator.",
    method: "POST",
    path: targetPath("DescribeAccelerator"),
    inputSchema: z.object({ AcceleratorArn: arnSchema.describe("ARN of the accelerator.") }),
    handler: (input, client) => client.describeAccelerator(input as DescribeAcceleratorRequest),
  }),
  defineTool({
    name: "DescribeAcceleratorAttributes",
    description: "Describes the attributes, such as flow logs, of a standard accelerator.",
    method: "POST",
    path: targetPath("DescribeAcceleratorAttributes"),
    inputSchema: z.object({ AcceleratorArn: arnSchema.describe("ARN of the accelerator.") }),
    handler: (input, client) =>
      client.describeAcceleratorAttributes(input as DescribeAcceleratorAttributesRequest),
  }),
  defineTool({
    name: "DescribeCustomRoutingAccelerator",
    description: "Describes a custom routing accelerator.",
    method: "POST",
    path: targetPath("DescribeCustomRoutingAccelerator"),
    inputSchema: z.object({ AcceleratorArn: arnSchema.describe("ARN of the accelerator.") }),
    handler: (input, client) =>
      client.describeCustomRoutingAccelerator(input as DescribeCustomRoutingAcceleratorRequest),
  }),
  defineTool({
    name: "DescribeCustomRoutingAcceleratorAttributes",
    description: "Describes the attributes of a custom routing accelerator.",
    method: "POST",
    path: targetPath("DescribeCustomRoutingAcceleratorAttributes"),
    inputSchema: z.object({ AcceleratorArn: arnSchema.describe("ARN of the accelerator.") }),
    handler: (input, client) =>
      client.describeCustomRoutingAcceleratorAttributes(
        input as DescribeCustomRoutingAcceleratorAttributesRequest
      ),
  }),
  defineTool({
    name: "DescribeCustomRoutingEndpointGroup",
    description: "Describes an endpoint group of a custom routing accelerator.",
    method: "POST",
    path: targetPath("DescribeCustomRoutingEndpointGroup"),
    inputSchema: z.object({ EndpointGroupArn: arnSchema.describe("ARN of the endpoint group.") }),
    handler: (input, client) =>
      client.describeCustomRoutingEndpointGroup(input as DescribeCustomRoutingEndpointGroupRequest),
  }),
  defineTool({
    name: "DescribeCustomRoutingListener",
    description: "Describes a listener of a custom routing accelerator.",
    method: "POST",
    path: targetPath("DescribeCustomRoutingListener"),
    inputSchema: z.object({ ListenerArn: arnSchema.describe("ARN of the listener.") }),
    handler: (input, client) =>
      client.describeCustomRoutingListener(input as DescribeCustomRoutingListenerRequest),
  }),
  defineTool({
    name: "DescribeEndpointGroup",
    description: "Describes a standard accelerator endpoint group.",
    method: "POST",
    path: targetPath("DescribeEndpointGroup"),
    inputSchema: z.object({ EndpointGroupArn: arnSchema.describe("ARN of the endpoint group.") }),
    handler: (input, client) => client.describeEndpointGroup(input as DescribeEndpointGroupRequest),
  }),
  defineTool({
    name: "DescribeListener",
    description: "Describes a listener.",
    method: "POST",
    path: targetPath("DescribeListener"),
    inputSchema: z.object({ ListenerArn: arnSchema.describe("ARN of the listener.") }),
    handler: (input, client) => client.describeListener(input as DescribeListenerRequest),
  }),
  defineTool({
    name: "ListAccelerators",
    description: "Lists the standard accelerators for an AWS account.",
    method: "POST",
    path: targetPath("ListAccelerators"),
    inputSchema: z.object(paginationShape),
    handler: (input, client) => client.listAccelerators(input as ListAcceleratorsRequest),
  }),
  defineTool({
    name: "ListByoipCidrs",
    description: "Lists BYOIP address ranges with their state and state-change history.",
    method: "POST",
    path: targetPath("ListByoipCidrs"),
    inputSchema: z.object(paginationShape),
    handler: (input, client) => client.listByoipCidrs(input as ListByoipCidrsRequest),
  }),
  defineTool({
    name: "ListCustomRoutingAccelerators",
    description: "Lists the custom routing accelerators for an AWS account.",
    method: "POST",
    path: targetPath("ListCustomRoutingAccelerators"),
    inputSchema: z.object(paginationShape),
    handler: (input, client) =>
      client.listCustomRoutingAccelerators(input as ListCustomRoutingAcceleratorsRequest),
  }),
  defineTool({
    name: "ListCustomRoutingEndpointGroups",
    description: "Lists the endpoint groups associated with a custom routing listener.",
    method: "POST",
    path: targetPath("ListCustomRoutingEndpointGroups"),
    inputSchema: z.object({
      ListenerArn: arnSchema.describe("ARN of the listener."),
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.listCustomRoutingEndpointGroups(input as ListCustomRoutingEndpointGroupsRequest),
  }),
  defineTool({
    name: "ListCustomRoutingListeners",
    description: "Lists the listeners of a custom routing accelerator.",
    method: "POST",
    path: targetPath("ListCustomRoutingListeners"),
    inputSchema: z.object({
      AcceleratorArn: arnSchema.describe("ARN of the accelerator."),
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.listCustomRoutingListeners(input as ListCustomRoutingListenersRequest),
  }),
  defineTool({
    name: "ListCustomRoutingPortMappings",
    description: "Lists the public-to-destination port mappings of a custom routing accelerator.",
    method: "POST",
    path: targetPath("ListCustomRoutingPortMappings"),
    inputSchema: z.object({
      AcceleratorArn: arnSchema.describe("ARN of the accelerator."),
      EndpointGroupArn: arnSchema.optional().describe("ARN of the endpoint group."),
      ...portMappingPaginationShape,
    }),
    handler: (input, client) =>
      client.listCustomRoutingPortMappings(input as ListCustomRoutingPortMappingsRequest),
  }),
  defineTool({
    name: "ListCustomRoutingPortMappingsByDestination",
    description: "Lists the port mappings for one EC2 instance destination in a VPC subnet endpoint.",
    method: "POST",
    path: targetPath("ListCustomRoutingPortMappingsByDestination"),
    inputSchema: z.object({
      EndpointId: genericStringSchema.describe("VPC subnet ID."),
      DestinationAddress: genericStringSchema.describe("Endpoint IP address in the VPC subnet."),
      ...portMappingPaginationShape,
    }),
    handler: (input, client) =>
      client.listCustomRoutingPortMappingsByDestination(
        input as ListCustomRoutingPortMappingsByDestinationRequest
      ),
  }),
  defineTool({
    name: "ListEndpointGroups",
    description: "Lists the endpoint groups associated with a listener.",
    method: "POST",
    path: targetPath("ListEndpointGroups"),
    inputSchema: z.object({
      ListenerArn: arnSchema.describe("ARN of the listener."),
      ...paginationShape,
    }),
    handler: (input, client) => client.listEndpointGroups(input as ListEndpointGroupsRequest),
  }),
  defineTool({
    name: "ListListeners",
    description: "Lists the listeners of an accelerator.",
    method: "POST",
    path: targetPath("ListListeners"),
    inputSchema: z.object({
      AcceleratorArn: arnSchema.describe("ARN of the accelerator."),
      ...paginationShape,
    }),
    handler: (input, client) => client.listListeners(input as ListListenersRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags for an accelerator.",
    method: "POST",
    path: targetPath("ListTagsForResource"),
    inputSchema: z.object({ ResourceArn: arnSchema.describe("ARN of the resource to list tags for.") }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ProvisionByoipCidr",
    description: "Provisions a BYOIP address range and creates the corresponding address pool.",
    method: "POST",
    path: targetPath("ProvisionByoipCidr"),
    inputSchema: z.object({
      Cidr: cidrSchema.describe("Public IPv4 range, most specific prefix /24."),
      CidrAuthorizationContext: cidrAuthorizationContextSchema,
    }),
    handler: (input, client) => client.provisionByoipCidr(input as ProvisionByoipCidrRequest),
  }),
  defineTool({
    name: "RemoveCustomRoutingEndpoints",
    description: "Removes endpoints from a custom routing accelerator.",
    method: "POST",
    path: targetPath("RemoveCustomRoutingEndpoints"),
    inputSchema: z.object({
      EndpointIds: z
        .array(genericStringSchema)
        .min(1)
        .describe("VPC subnet IDs of the endpoints to remove."),
      EndpointGroupArn: arnSchema.describe("ARN of the endpoint group."),
    }),
    handler: (input, client) =>
      client.removeCustomRoutingEndpoints(input as RemoveCustomRoutingEndpointsRequest),
  }),
  defineTool({
    name: "RemoveEndpoints",
    description: "Removes endpoints from an endpoint group.",
    method: "POST",
    path: targetPath("RemoveEndpoints"),
    inputSchema: z.object({
      EndpointIdentifiers: endpointIdentifiersSchema,
      EndpointGroupArn: arnSchema.describe("ARN of the endpoint group."),
    }),
    handler: (input, client) => client.removeEndpoints(input as RemoveEndpointsRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a Global Accelerator resource.",
    method: "POST",
    path: targetPath("TagResource"),
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("ARN of the resource to tag."),
      Tags: tagsSchema,
    }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a Global Accelerator resource.",
    method: "POST",
    path: targetPath("UntagResource"),
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("ARN of the resource to untag."),
      TagKeys: z
        .array(z.string().min(1).max(128))
        .min(0)
        .max(200)
        .describe("Tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateAccelerator",
    description: "Updates the name, IP address type or enabled state of a standard accelerator.",
    method: "POST",
    path: targetPath("UpdateAccelerator"),
    inputSchema: z.object({
      AcceleratorArn: arnSchema.describe("ARN of the accelerator."),
      Name: nameSchema.optional(),
      IpAddressType: ipAddressTypeSchema.optional(),
      Enabled: z.boolean().optional().describe("Whether the accelerator is enabled."),
    }),
    handler: (input, client) => client.updateAccelerator(input as UpdateAcceleratorRequest),
  }),
  defineTool({
    name: "UpdateAcceleratorAttributes",
    description: "Updates the flow log attributes of a standard accelerator.",
    method: "POST",
    path: targetPath("UpdateAcceleratorAttributes"),
    inputSchema: z.object({
      AcceleratorArn: arnSchema.describe("ARN of the accelerator."),
      ...acceleratorAttributesShape,
    }),
    handler: (input, client) =>
      client.updateAcceleratorAttributes(input as UpdateAcceleratorAttributesRequest),
  }),
  defineTool({
    name: "UpdateCustomRoutingAccelerator",
    description: "Updates the name, IP address type or enabled state of a custom routing accelerator.",
    method: "POST",
    path: targetPath("UpdateCustomRoutingAccelerator"),
    inputSchema: z.object({
      AcceleratorArn: arnSchema.describe("ARN of the accelerator."),
      Name: nameSchema.optional(),
      IpAddressType: ipAddressTypeSchema.optional(),
      Enabled: z.boolean().optional().describe("Whether the accelerator is enabled."),
    }),
    handler: (input, client) =>
      client.updateCustomRoutingAccelerator(input as UpdateCustomRoutingAcceleratorRequest),
  }),
  defineTool({
    name: "UpdateCustomRoutingAcceleratorAttributes",
    description: "Updates the flow log attributes of a custom routing accelerator.",
    method: "POST",
    path: targetPath("UpdateCustomRoutingAcceleratorAttributes"),
    inputSchema: z.object({
      AcceleratorArn: arnSchema.describe("ARN of the accelerator."),
      ...acceleratorAttributesShape,
    }),
    handler: (input, client) =>
      client.updateCustomRoutingAcceleratorAttributes(
        input as UpdateCustomRoutingAcceleratorAttributesRequest
      ),
  }),
  defineTool({
    name: "UpdateCustomRoutingListener",
    description: "Updates the port ranges of a custom routing listener.",
    method: "POST",
    path: targetPath("UpdateCustomRoutingListener"),
    inputSchema: z.object({
      ListenerArn: arnSchema.describe("ARN of the listener."),
      PortRanges: portRangesSchema,
    }),
    handler: (input, client) =>
      client.updateCustomRoutingListener(input as UpdateCustomRoutingListenerRequest),
  }),
  defineTool({
    name: "UpdateEndpointGroup",
    description: "Updates the endpoints, traffic dial and health check settings of an endpoint group.",
    method: "POST",
    path: targetPath("UpdateEndpointGroup"),
    inputSchema: z.object({
      EndpointGroupArn: arnSchema.describe("ARN of the endpoint group."),
      ...endpointGroupOptionsShape,
    }),
    handler: (input, client) => client.updateEndpointGroup(input as UpdateEndpointGroupRequest),
  }),
  defineTool({
    name: "UpdateListener",
    description: "Updates the port ranges, protocol or client affinity of a listener.",
    method: "POST",
    path: targetPath("UpdateListener"),
    inputSchema: z.object({
      ListenerArn: arnSchema.describe("ARN of the listener."),
      PortRanges: portRangesSchema.optional(),
      Protocol: protocolSchema.optional(),
      ClientAffinity: clientAffinitySchema.optional(),
    }),
    handler: (input, client) => client.updateListener(input as UpdateListenerRequest),
  }),
  defineTool({
    name: "WithdrawByoipCidr",
    description: "Stops advertising a BYOIP address range.",
    method: "POST",
    path: targetPath("WithdrawByoipCidr"),
    inputSchema: z.object({ Cidr: cidrSchema.describe("Address range, in CIDR notation.") }),
    handler: (input, client) => client.withdrawByoipCidr(input as WithdrawByoipCidrRequest),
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
  client?: GlobalAcceleratorClient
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
