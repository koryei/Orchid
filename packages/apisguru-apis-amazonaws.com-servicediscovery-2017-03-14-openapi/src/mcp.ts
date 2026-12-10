/**
 * Semantic MCP server for AWS Cloud Map (Service Discovery, 2017-03-14).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SERVICE_TARGET_PREFIX,
  ServiceDiscoveryClient,
  type CreateHttpNamespaceRequest,
  type CreatePrivateDnsNamespaceRequest,
  type CreatePublicDnsNamespaceRequest,
  type CreateServiceRequest,
  type DeleteNamespaceRequest,
  type DeleteServiceRequest,
  type DeregisterInstanceRequest,
  type DiscoverInstancesRequest,
  type GetInstanceRequest,
  type GetInstancesHealthStatusRequest,
  type GetNamespaceRequest,
  type GetOperationRequest,
  type GetServiceRequest,
  type JsonObject,
  type ListInstancesRequest,
  type ListNamespacesRequest,
  type ListOperationsRequest,
  type ListServicesRequest,
  type ListTagsForResourceRequest,
  type RegisterInstanceRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateHttpNamespaceRequest,
  type UpdateInstanceCustomHealthStatusRequest,
  type UpdatePrivateDnsNamespaceRequest,
  type UpdatePublicDnsNamespaceRequest,
  type UpdateServiceRequest,
} from "./client";

const resourceIdSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Identifier of a Cloud Map namespace, service, instance or operation.");

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:[a-z0-9-]+:[a-z0-9-]*:[a-z0-9-]*:[0-9]*:.+$/)
  .describe(
    "Amazon Resource Name of a Cloud Map resource, e.g. arn:aws:servicediscovery:us-east-1:123456789012:namespace/ns-123."
  );

const namespaceNameSchema = z
  .string()
  .min(1)
  .max(253)
  .describe("Name assigned to the namespace, e.g. example.com.");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(127)
  .regex(/^([a-zA-Z0-9_][a-zA-Z0-9-_]{0,61}[a-zA-Z0-9_]|[a-zA-Z0-9])(\.([a-zA-Z0-9_][a-zA-Z0-9-_]{0,61}[a-zA-Z0-9_]|[a-zA-Z0-9]))*$/)
  .describe("Name of the service, e.g. backend or _example._tcp.");

const descriptionSchema = z
  .string()
  .max(1024)
  .describe("Human readable description of the resource.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Key identifier of the tag."),
    Value: z.string().max(256).describe("Value associated with the tag key."),
  })
  .describe("A custom key-value pair associated with a resource.");

const tagListSchema = z
  .array(tagSchema)
  .max(200)
  .describe("Tags to apply to the resource.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .max(200)
  .describe("Tag keys to remove from the resource.");

const attributesSchema = z
  .record(z.string().max(255), z.string().max(1024))
  .describe(
    "Attribute map for the instance, e.g. AWS_INSTANCE_IPV4, AWS_INSTANCE_PORT or custom pairs."
  );

const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return in one page.");

const recordTypeSchema = z.enum(["SRV", "A", "AAAA", "CNAME"]).describe("Route 53 record type.");

const dnsRecordSchema = z
  .object({
    Type: recordTypeSchema,
    TTL: z.number().int().min(0).max(2147483647).describe("Time to live in seconds."),
  })
  .describe("One Route 53 record created for the service.");

const dnsConfigSchema = z
  .object({
    NamespaceId: resourceIdSchema.optional(),
    RoutingPolicy: z.enum(["MULTIVALUE", "WEIGHTED"]).optional(),
    DnsRecords: z.array(dnsRecordSchema).min(1).describe("Records to create on registration."),
  })
  .describe("DNS records and routing policy of a service.");

const healthCheckConfigSchema = z
  .object({
    Type: z.enum(["HTTP", "HTTPS", "TCP"]).describe("Health check protocol."),
    ResourcePath: z.string().max(255).optional().describe("Path requested during checks."),
    FailureThreshold: z.number().int().min(1).max(10).optional(),
  })
  .describe("Route 53 health check configuration.");

const healthCheckCustomConfigSchema = z
  .object({ FailureThreshold: z.number().int().min(1).max(10).optional() })
  .describe("Third-party custom health check configuration.");

const soaSchema = z
  .object({ TTL: z.number().int().min(0).max(2147483647).describe("Negative caching TTL.") })
  .describe("Start of Authority record settings.");

const privateNamespacePropertiesSchema = z
  .object({ DnsProperties: z.object({ SOA: soaSchema }) })
  .describe("DNS properties of a private namespace.");

const publicNamespacePropertiesSchema = z
  .object({ DnsProperties: z.object({ SOA: soaSchema }) })
  .describe("DNS properties of a public namespace.");

const namespaceFilterSchema = z
  .object({
    Name: z.enum(["TYPE", "NAME", "HTTP_NAME"]).describe("Field to filter on."),
    Values: z.array(z.string().min(1).max(255)).min(1).describe("Values applicable to Name."),
    Condition: z.enum(["EQ", "IN", "BETWEEN", "BEGINS_WITH"]).optional(),
  })
  .describe("Filter applied to ListNamespaces.");

const operationFilterSchema = z
  .object({
    Name: z.enum(["NAMESPACE_ID", "SERVICE_ID", "STATUS", "TYPE", "UPDATE_DATE"]),
    Values: z.array(z.string().min(1).max(255)).min(1),
    Condition: z.enum(["EQ", "IN", "BETWEEN", "BEGINS_WITH"]).optional(),
  })
  .describe("Filter applied to ListOperations.");

const serviceFilterSchema = z
  .object({
    Name: z.enum(["NAMESPACE_ID"]),
    Values: z.array(z.string().min(1).max(255)).min(1),
    Condition: z.enum(["EQ", "IN", "BETWEEN", "BEGINS_WITH"]).optional(),
  })
  .describe("Filter applied to ListServices.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ServiceDiscoveryClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ServiceDiscoveryClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ServiceDiscoveryClient) => Promise<unknown>;
}

let sharedClient: ServiceDiscoveryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ServiceDiscoveryClient {
  if (sharedClient === null) {
    sharedClient = new ServiceDiscoveryClient();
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
    handler: (input: unknown, client?: ServiceDiscoveryClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateHttpNamespace",
    description: "Creates an HTTP namespace whose instances are discoverable by API only.",
    method: "POST",
    path: targetPath("CreateHttpNamespace"),
    inputSchema: z.object({
      Name: namespaceNameSchema,
      CreatorRequestId: resourceIdSchema.optional(),
      Description: descriptionSchema.optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createHttpNamespace(input as CreateHttpNamespaceRequest),
  }),
  defineTool({
    name: "CreatePrivateDnsNamespace",
    description: "Creates a private DNS namespace inside a specified Amazon VPC.",
    method: "POST",
    path: targetPath("CreatePrivateDnsNamespace"),
    inputSchema: z.object({
      Name: namespaceNameSchema,
      CreatorRequestId: resourceIdSchema.optional(),
      Description: descriptionSchema.optional(),
      Vpc: resourceIdSchema.describe("ID of the Amazon VPC to associate the namespace with."),
      Tags: tagListSchema.optional(),
      Properties: privateNamespacePropertiesSchema.optional(),
    }),
    handler: (input, client) =>
      client.createPrivateDnsNamespace(input as CreatePrivateDnsNamespaceRequest),
  }),
  defineTool({
    name: "CreatePublicDnsNamespace",
    description: "Creates a public DNS namespace that is visible on the internet.",
    method: "POST",
    path: targetPath("CreatePublicDnsNamespace"),
    inputSchema: z.object({
      Name: z
        .string()
        .min(1)
        .max(253)
        .regex(/^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/)
        .describe("Publicly resolvable namespace name, e.g. example.com."),
      CreatorRequestId: resourceIdSchema.optional(),
      Description: descriptionSchema.optional(),
      Tags: tagListSchema.optional(),
      Properties: publicNamespacePropertiesSchema.optional(),
    }),
    handler: (input, client) =>
      client.createPublicDnsNamespace(input as CreatePublicDnsNamespaceRequest),
  }),
  defineTool({
    name: "CreateService",
    description: "Creates a service defining the DNS records and health checks for instances.",
    method: "POST",
    path: targetPath("CreateService"),
    inputSchema: z.object({
      Name: serviceNameSchema,
      NamespaceId: resourceIdSchema.optional(),
      CreatorRequestId: resourceIdSchema.optional(),
      Description: descriptionSchema.optional(),
      DnsConfig: dnsConfigSchema.optional(),
      HealthCheckConfig: healthCheckConfigSchema.optional(),
      HealthCheckCustomConfig: healthCheckCustomConfigSchema.optional(),
      Tags: tagListSchema.optional(),
      Type: z.enum(["HTTP"]).optional().describe("HTTP services register no DNS records."),
    }),
    handler: (input, client) => client.createService(input as CreateServiceRequest),
  }),
  defineTool({
    name: "DeleteNamespace",
    description: "Deletes a namespace from the current account.",
    method: "POST",
    path: targetPath("DeleteNamespace"),
    inputSchema: z.object({ Id: resourceIdSchema.describe("ID of the namespace to delete.") }),
    handler: (input, client) => client.deleteNamespace(input as DeleteNamespaceRequest),
  }),
  defineTool({
    name: "DeleteService",
    description: "Deletes a specified service.",
    method: "POST",
    path: targetPath("DeleteService"),
    inputSchema: z.object({ Id: resourceIdSchema.describe("ID of the service to delete.") }),
    handler: (input, client) => client.deleteService(input as DeleteServiceRequest),
  }),
  defineTool({
    name: "DeregisterInstance",
    description: "Deletes the DNS records and health check of a registered instance.",
    method: "POST",
    path: targetPath("DeregisterInstance"),
    inputSchema: z.object({
      ServiceId: resourceIdSchema.describe("ID of the service the instance belongs to."),
      InstanceId: resourceIdSchema.describe("ID of the instance to deregister."),
    }),
    handler: (input, client) => client.deregisterInstance(input as DeregisterInstanceRequest),
  }),
  defineTool({
    name: "DiscoverInstances",
    description: "Discovers registered instances for a specified namespace and service.",
    method: "POST",
    path: targetPath("DiscoverInstances"),
    inputSchema: z.object({
      NamespaceName: z.string().min(1).max(1024).describe("HTTP name of the namespace."),
      ServiceName: serviceNameSchema,
      MaxResults: z.number().int().min(1).max(1000).optional(),
      QueryParameters: attributesSchema.optional(),
      OptionalParameters: attributesSchema.optional(),
      HealthStatus: z.enum(["HEALTHY", "UNHEALTHY", "ALL", "HEALTHY_OR_ELSE_ALL"]).optional(),
    }),
    handler: (input, client) => client.discoverInstances(input as DiscoverInstancesRequest),
  }),
  defineTool({
    name: "GetInstance",
    description: "Gets information about a specified instance.",
    method: "POST",
    path: targetPath("GetInstance"),
    inputSchema: z.object({
      ServiceId: resourceIdSchema,
      InstanceId: resourceIdSchema,
    }),
    handler: (input, client) => client.getInstance(input as GetInstanceRequest),
  }),
  defineTool({
    name: "GetInstancesHealthStatus",
    description: "Gets the current health status of one or more instances of a service.",
    method: "POST",
    path: targetPath("GetInstancesHealthStatus"),
    inputSchema: z.object({
      ServiceId: resourceIdSchema.describe("ID of the service the instances belong to."),
      Instances: z.array(resourceIdSchema).min(1).optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.getInstancesHealthStatus(input as GetInstancesHealthStatusRequest),
  }),
  defineTool({
    name: "GetNamespace",
    description: "Gets information about a namespace.",
    method: "POST",
    path: targetPath("GetNamespace"),
    inputSchema: z.object({ Id: resourceIdSchema.describe("ID of the namespace.") }),
    handler: (input, client) => client.getNamespace(input as GetNamespaceRequest),
  }),
  defineTool({
    name: "GetOperation",
    description: "Gets information about an asynchronous operation by its ID.",
    method: "POST",
    path: targetPath("GetOperation"),
    inputSchema: z.object({ OperationId: resourceIdSchema.describe("ID of the operation.") }),
    handler: (input, client) => client.getOperation(input as GetOperationRequest),
  }),
  defineTool({
    name: "GetService",
    description: "Gets the settings for a specified service.",
    method: "POST",
    path: targetPath("GetService"),
    inputSchema: z.object({ Id: resourceIdSchema.describe("ID of the service.") }),
    handler: (input, client) => client.getService(input as GetServiceRequest),
  }),
  defineTool({
    name: "ListInstances",
    description: "Lists summary information about the instances registered with a service.",
    method: "POST",
    path: targetPath("ListInstances"),
    inputSchema: z.object({
      ServiceId: resourceIdSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listInstances(input as ListInstancesRequest),
  }),
  defineTool({
    name: "ListNamespaces",
    description: "Lists summary information about the namespaces of the account.",
    method: "POST",
    path: targetPath("ListNamespaces"),
    inputSchema: z
      .object({
        NextToken: nextTokenSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
        Filters: z.array(namespaceFilterSchema).optional(),
      })
      .optional(),
    handler: (input, client) => client.listNamespaces((input ?? {}) as ListNamespacesRequest),
  }),
  defineTool({
    name: "ListOperations",
    description: "Lists operations that match the specified criteria.",
    method: "POST",
    path: targetPath("ListOperations"),
    inputSchema: z
      .object({
        NextToken: nextTokenSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
        Filters: z.array(operationFilterSchema).optional(),
      })
      .optional(),
    handler: (input, client) => client.listOperations((input ?? {}) as ListOperationsRequest),
  }),
  defineTool({
    name: "ListServices",
    description: "Lists summary information for services associated with namespaces.",
    method: "POST",
    path: targetPath("ListServices"),
    inputSchema: z
      .object({
        NextToken: nextTokenSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
        Filters: z.array(serviceFilterSchema).optional(),
      })
      .optional(),
    handler: (input, client) => client.listServices((input ?? {}) as ListServicesRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists tags for the specified resource.",
    method: "POST",
    path: targetPath("ListTagsForResource"),
    inputSchema: z.object({ ResourceARN: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "RegisterInstance",
    description: "Creates or updates the records and health check of an instance.",
    method: "POST",
    path: targetPath("RegisterInstance"),
    inputSchema: z.object({
      ServiceId: resourceIdSchema,
      InstanceId: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[0-9a-zA-Z_/:.@-]+$/)
        .describe("Identifier associated with the instance."),
      CreatorRequestId: resourceIdSchema.optional(),
      Attributes: attributesSchema,
    }),
    handler: (input, client) => client.registerInstance(input as RegisterInstanceRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds one or more tags to the specified resource.",
    method: "POST",
    path: targetPath("TagResource"),
    inputSchema: z.object({ ResourceARN: arnSchema, Tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified resource.",
    method: "POST",
    path: targetPath("UntagResource"),
    inputSchema: z.object({ ResourceARN: arnSchema, TagKeys: tagKeysSchema }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateHttpNamespace",
    description: "Updates an HTTP namespace.",
    method: "POST",
    path: targetPath("UpdateHttpNamespace"),
    inputSchema: z.object({
      Id: resourceIdSchema,
      UpdaterRequestId: resourceIdSchema.optional(),
      Namespace: z.object({ Description: descriptionSchema }),
    }),
    handler: (input, client) => client.updateHttpNamespace(input as UpdateHttpNamespaceRequest),
  }),
  defineTool({
    name: "UpdateInstanceCustomHealthStatus",
    description: "Changes the health status of a custom health check.",
    method: "POST",
    path: targetPath("UpdateInstanceCustomHealthStatus"),
    inputSchema: z.object({
      ServiceId: resourceIdSchema,
      InstanceId: resourceIdSchema,
      Status: z.enum(["HEALTHY", "UNHEALTHY"]).describe("New status of the instance."),
    }),
    handler: (input, client) =>
      client.updateInstanceCustomHealthStatus(input as UpdateInstanceCustomHealthStatusRequest),
  }),
  defineTool({
    name: "UpdatePrivateDnsNamespace",
    description: "Updates a private DNS namespace.",
    method: "POST",
    path: targetPath("UpdatePrivateDnsNamespace"),
    inputSchema: z.object({
      Id: resourceIdSchema,
      UpdaterRequestId: resourceIdSchema.optional(),
      Namespace: z.object({
        Description: descriptionSchema.optional(),
        Properties: z.object({ DnsProperties: z.object({ SOA: soaSchema }) }).optional(),
      }),
    }),
    handler: (input, client) =>
      client.updatePrivateDnsNamespace(input as UpdatePrivateDnsNamespaceRequest),
  }),
  defineTool({
    name: "UpdatePublicDnsNamespace",
    description: "Updates a public DNS namespace.",
    method: "POST",
    path: targetPath("UpdatePublicDnsNamespace"),
    inputSchema: z.object({
      Id: resourceIdSchema,
      UpdaterRequestId: resourceIdSchema.optional(),
      Namespace: z.object({
        Description: descriptionSchema.optional(),
        Properties: z.object({ DnsProperties: z.object({ SOA: soaSchema }) }).optional(),
      }),
    }),
    handler: (input, client) =>
      client.updatePublicDnsNamespace(input as UpdatePublicDnsNamespaceRequest),
  }),
  defineTool({
    name: "UpdateService",
    description: "Updates the TTL and health check settings of a service.",
    method: "POST",
    path: targetPath("UpdateService"),
    inputSchema: z.object({
      Id: resourceIdSchema,
      Service: z.object({
        Description: descriptionSchema.optional(),
        DnsConfig: z
          .object({ DnsRecords: z.array(dnsRecordSchema).min(1) })
          .optional(),
        HealthCheckConfig: healthCheckConfigSchema.optional(),
      }),
    }),
    handler: (input, client) => client.updateService(input as UpdateServiceRequest),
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
  client?: ServiceDiscoveryClient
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
