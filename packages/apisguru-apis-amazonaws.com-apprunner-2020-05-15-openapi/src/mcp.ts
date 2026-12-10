/**
 * Semantic MCP server for the AWS App Runner API (2020-05-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AppRunnerClient,
  type AssociateCustomDomainRequest,
  type CreateAutoScalingConfigurationRequest,
  type CreateConnectionRequest,
  type CreateObservabilityConfigurationRequest,
  type CreateServiceRequest,
  type CreateVpcConnectorRequest,
  type CreateVpcIngressConnectionRequest,
  type DeleteAutoScalingConfigurationRequest,
  type DeleteConnectionRequest,
  type DeleteObservabilityConfigurationRequest,
  type DeleteServiceRequest,
  type DeleteVpcConnectorRequest,
  type DeleteVpcIngressConnectionRequest,
  type DescribeAutoScalingConfigurationRequest,
  type DescribeCustomDomainsRequest,
  type DescribeObservabilityConfigurationRequest,
  type DescribeServiceRequest,
  type DescribeVpcConnectorRequest,
  type DescribeVpcIngressConnectionRequest,
  type DisassociateCustomDomainRequest,
  type JsonObject,
  type ListAutoScalingConfigurationsRequest,
  type ListConnectionsRequest,
  type ListObservabilityConfigurationsRequest,
  type ListOperationsRequest,
  type ListServicesRequest,
  type ListTagsForResourceRequest,
  type ListVpcConnectorsRequest,
  type ListVpcIngressConnectionsRequest,
  type PauseServiceRequest,
  type ResumeServiceRequest,
  type StartDeploymentRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateServiceRequest,
  type UpdateVpcIngressConnectionRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name of an App Runner resource.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of records to return in this result page.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).optional().describe("Tag key."),
    Value: z.string().max(256).optional().describe("Tag value."),
  })
  .describe("A metadata key-value pair attached to a resource.");

const tagListSchema = z.array(tagSchema).describe("List of tag key-value pairs.");

const domainNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Root domain, subdomain, or wildcard domain such as *.example.com.");

const vpcIngressConfigurationSchema = z
  .object({
    VpcId: z.string().optional().describe("ID of the VPC used by the VPC endpoint."),
    VpcEndpointId: z.string().optional().describe("ID of the PrivateLink VPC endpoint."),
  })
  .describe("The VPC and PrivateLink endpoint used by a VPC ingress connection.");

const runtimeEnvironmentVariablesSchema = z
  .record(z.string())
  .describe("Environment variables available to the running service.");

const codeRepositorySchema = z
  .object({
    RepositoryUrl: z.string().describe("Location of the source code repository."),
    SourceCodeVersion: z
      .object({
        Type: z.enum(["BRANCH"]).describe("Type of version identifier."),
        Value: z.string().describe("Branch name to deploy."),
      })
      .describe("Version used within the source code repository."),
    CodeConfiguration: z
      .object({
        ConfigurationSource: z.enum(["REPOSITORY", "API"]),
        CodeConfigurationValues: z
          .object({
            Runtime: z.string().describe("Programming language runtime."),
            BuildCommand: z.string().optional(),
            StartCommand: z.string().optional(),
            Port: z.string().optional(),
            RuntimeEnvironmentVariables: runtimeEnvironmentVariablesSchema.optional(),
            RuntimeEnvironmentSecrets: z.record(z.string()).optional(),
          })
          .optional(),
      })
      .optional(),
  })
  .describe("Source code repository configuration.");

const imageRepositorySchema = z
  .object({
    ImageIdentifier: z.string().min(1).max(1024),
    ImageConfiguration: z
      .object({
        RuntimeEnvironmentVariables: runtimeEnvironmentVariablesSchema.optional(),
        StartCommand: z.string().optional(),
        Port: z.string().optional(),
        RuntimeEnvironmentSecrets: z.record(z.string()).optional(),
      })
      .optional(),
    ImageRepositoryType: z.enum(["ECR", "ECR_PUBLIC"]),
  })
  .describe("Source image repository configuration.");

const sourceConfigurationSchema = z
  .object({
    CodeRepository: codeRepositorySchema.optional(),
    ImageRepository: imageRepositorySchema.optional(),
    AutoDeploymentsEnabled: z.boolean().optional(),
    AuthenticationConfiguration: z
      .object({
        ConnectionArn: arnSchema.optional(),
        AccessRoleArn: z.string().optional(),
      })
      .optional(),
  })
  .describe("The source deployed to the service: a code or an image repository.");

const instanceConfigurationSchema = z
  .object({
    Cpu: z.string().optional().describe("CPU units reserved for each instance, e.g. '1 vCPU'."),
    Memory: z.string().optional().describe("Memory reserved for each instance, e.g. '2 GB'."),
    InstanceRoleArn: z.string().optional().describe("IAM role assumed by the service instances."),
  })
  .describe("Runtime configuration of the service instances.");

const encryptionConfigurationSchema = z
  .object({ KmsKey: z.string().describe("ARN of the KMS key used for encryption.") })
  .describe("Custom encryption key configuration.");

const healthCheckConfigurationSchema = z
  .object({
    Protocol: z.enum(["TCP", "HTTP"]).optional(),
    Path: z.string().min(1).optional(),
    Interval: z.number().int().min(1).max(20).optional(),
    Timeout: z.number().int().min(1).max(20).optional(),
    HealthyThreshold: z.number().int().min(1).max(20).optional(),
    UnhealthyThreshold: z.number().int().min(1).max(20).optional(),
  })
  .describe("Health check settings for the service.");

const networkConfigurationSchema = z
  .object({
    EgressConfiguration: z
      .object({
        EgressType: z.enum(["DEFAULT", "VPC"]).optional(),
        VpcConnectorArn: arnSchema.optional(),
      })
      .optional(),
    IngressConfiguration: z
      .object({ IsPubliclyAccessible: z.boolean().optional() })
      .optional(),
  })
  .describe("Network traffic settings for the service.");

const serviceObservabilityConfigurationSchema = z
  .object({
    ObservabilityEnabled: z.boolean(),
    ObservabilityConfigurationArn: arnSchema.optional(),
  })
  .describe("Observability configuration of the service.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AppRunnerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AppRunnerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: AppRunnerClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: AppRunnerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AppRunnerClient {
  if (sharedClient === null) {
    sharedClient = new AppRunnerClient();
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
    handler: (input: unknown, client?: AppRunnerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateCustomDomain",
    description: "Associate your own domain name with the App Runner subdomain URL of a service.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.AssociateCustomDomain",
    inputSchema: z.object({
      ServiceArn: arnSchema,
      DomainName: domainNameSchema,
      EnableWWWSubdomain: z
        .boolean()
        .optional()
        .describe("Also associate the www.<DomainName> subdomain."),
    }),
    handler: (input, client) =>
      client.associateCustomDomain(input as AssociateCustomDomainRequest),
  }),
  defineTool({
    name: "CreateAutoScalingConfiguration",
    description: "Create an App Runner automatic scaling configuration resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.CreateAutoScalingConfiguration",
    inputSchema: z.object({
      AutoScalingConfigurationName: z.string().min(4).max(32),
      MaxConcurrency: z.number().int().min(1).max(200).optional(),
      MinSize: z.number().int().min(1).max(25).optional(),
      MaxSize: z.number().int().min(1).optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) =>
      client.createAutoScalingConfiguration(input as CreateAutoScalingConfigurationRequest),
  }),
  defineTool({
    name: "CreateConnection",
    description: "Create an App Runner connection resource used to reach private repositories.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.CreateConnection",
    inputSchema: z.object({
      ConnectionName: z.string().min(4).max(32),
      ProviderType: z.enum(["GITHUB"]).describe("The source repository provider."),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createConnection(input as CreateConnectionRequest),
  }),
  defineTool({
    name: "CreateObservabilityConfiguration",
    description: "Create an App Runner observability configuration resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.CreateObservabilityConfiguration",
    inputSchema: z.object({
      ObservabilityConfigurationName: z.string().min(4).max(32),
      TraceConfiguration: z
        .object({ Vendor: z.enum(["AWSXRAY"]) })
        .optional()
        .describe("Tracing feature configuration; omit to leave tracing disabled."),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) =>
      client.createObservabilityConfiguration(input as CreateObservabilityConfigurationRequest),
  }),
  defineTool({
    name: "CreateService",
    description: "Create an App Runner service; the first deployment starts automatically.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.CreateService",
    inputSchema: z.object({
      ServiceName: z.string().min(4).max(40),
      SourceConfiguration: sourceConfigurationSchema,
      InstanceConfiguration: instanceConfigurationSchema.optional(),
      Tags: tagListSchema.optional(),
      EncryptionConfiguration: encryptionConfigurationSchema.optional(),
      HealthCheckConfiguration: healthCheckConfigurationSchema.optional(),
      AutoScalingConfigurationArn: arnSchema.optional(),
      NetworkConfiguration: networkConfigurationSchema.optional(),
      ObservabilityConfiguration: serviceObservabilityConfigurationSchema.optional(),
    }),
    handler: (input, client) => client.createService(input as CreateServiceRequest),
  }),
  defineTool({
    name: "CreateVpcConnector",
    description: "Create an App Runner VPC connector resource for a custom Amazon VPC.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.CreateVpcConnector",
    inputSchema: z.object({
      VpcConnectorName: z.string().min(4).max(40),
      Subnets: z.array(z.string()).describe("IDs of subnets of a single Amazon VPC."),
      SecurityGroups: z.array(z.string()).optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createVpcConnector(input as CreateVpcConnectorRequest),
  }),
  defineTool({
    name: "CreateVpcIngressConnection",
    description: "Create an App Runner VPC ingress connection resource for a VPC endpoint.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.CreateVpcIngressConnection",
    inputSchema: z.object({
      ServiceArn: arnSchema,
      VpcIngressConnectionName: z.string().min(4).max(40),
      IngressVpcConfiguration: vpcIngressConfigurationSchema,
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) =>
      client.createVpcIngressConnection(input as CreateVpcIngressConnectionRequest),
  }),
  defineTool({
    name: "DeleteAutoScalingConfiguration",
    description: "Delete an App Runner automatic scaling configuration resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DeleteAutoScalingConfiguration",
    inputSchema: z.object({ AutoScalingConfigurationArn: arnSchema }),
    handler: (input, client) =>
      client.deleteAutoScalingConfiguration(input as DeleteAutoScalingConfigurationRequest),
  }),
  defineTool({
    name: "DeleteConnection",
    description: "Delete an App Runner connection that no running service uses.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DeleteConnection",
    inputSchema: z.object({ ConnectionArn: arnSchema }),
    handler: (input, client) => client.deleteConnection(input as DeleteConnectionRequest),
  }),
  defineTool({
    name: "DeleteObservabilityConfiguration",
    description: "Delete an App Runner observability configuration resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DeleteObservabilityConfiguration",
    inputSchema: z.object({ ObservabilityConfigurationArn: arnSchema }),
    handler: (input, client) =>
      client.deleteObservabilityConfiguration(input as DeleteObservabilityConfigurationRequest),
  }),
  defineTool({
    name: "DeleteService",
    description: "Delete an App Runner service.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DeleteService",
    inputSchema: z.object({ ServiceArn: arnSchema }),
    handler: (input, client) => client.deleteService(input as DeleteServiceRequest),
  }),
  defineTool({
    name: "DeleteVpcConnector",
    description: "Delete an App Runner VPC connector that no running service uses.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DeleteVpcConnector",
    inputSchema: z.object({ VpcConnectorArn: arnSchema }),
    handler: (input, client) => client.deleteVpcConnector(input as DeleteVpcConnectorRequest),
  }),
  defineTool({
    name: "DeleteVpcIngressConnection",
    description: "Delete an App Runner VPC ingress connection resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DeleteVpcIngressConnection",
    inputSchema: z.object({ VpcIngressConnectionArn: arnSchema }),
    handler: (input, client) =>
      client.deleteVpcIngressConnection(input as DeleteVpcIngressConnectionRequest),
  }),
  defineTool({
    name: "DescribeAutoScalingConfiguration",
    description: "Return a full description of an automatic scaling configuration resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DescribeAutoScalingConfiguration",
    inputSchema: z.object({ AutoScalingConfigurationArn: arnSchema }),
    handler: (input, client) =>
      client.describeAutoScalingConfiguration(input as DescribeAutoScalingConfigurationRequest),
  }),
  defineTool({
    name: "DescribeCustomDomains",
    description: "Return a description of the custom domain names associated with a service.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DescribeCustomDomains",
    inputSchema: z.object({
      ServiceArn: arnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.describeCustomDomains(input as DescribeCustomDomainsRequest),
  }),
  defineTool({
    name: "DescribeObservabilityConfiguration",
    description: "Return a full description of an observability configuration resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DescribeObservabilityConfiguration",
    inputSchema: z.object({ ObservabilityConfigurationArn: arnSchema }),
    handler: (input, client) =>
      client.describeObservabilityConfiguration(
        input as DescribeObservabilityConfigurationRequest
      ),
  }),
  defineTool({
    name: "DescribeService",
    description: "Return a full description of an App Runner service.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DescribeService",
    inputSchema: z.object({ ServiceArn: arnSchema }),
    handler: (input, client) => client.describeService(input as DescribeServiceRequest),
  }),
  defineTool({
    name: "DescribeVpcConnector",
    description: "Return a description of an App Runner VPC connector resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DescribeVpcConnector",
    inputSchema: z.object({ VpcConnectorArn: arnSchema }),
    handler: (input, client) => client.describeVpcConnector(input as DescribeVpcConnectorRequest),
  }),
  defineTool({
    name: "DescribeVpcIngressConnection",
    description: "Return a full description of an App Runner VPC ingress connection resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DescribeVpcIngressConnection",
    inputSchema: z.object({ VpcIngressConnectionArn: arnSchema }),
    handler: (input, client) =>
      client.describeVpcIngressConnection(input as DescribeVpcIngressConnectionRequest),
  }),
  defineTool({
    name: "DisassociateCustomDomain",
    description: "Disassociate a custom domain name from an App Runner service.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.DisassociateCustomDomain",
    inputSchema: z.object({ ServiceArn: arnSchema, DomainName: domainNameSchema }),
    handler: (input, client) =>
      client.disassociateCustomDomain(input as DisassociateCustomDomainRequest),
  }),
  defineTool({
    name: "ListAutoScalingConfigurations",
    description: "List active App Runner automatic scaling configurations in the account.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.ListAutoScalingConfigurations",
    inputSchema: z.object({
      AutoScalingConfigurationName: z.string().min(4).max(32).optional(),
      LatestOnly: z.boolean().optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listAutoScalingConfigurations(input as ListAutoScalingConfigurationsRequest),
  }),
  defineTool({
    name: "ListConnections",
    description: "List the App Runner connections associated with the account.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.ListConnections",
    inputSchema: z.object({
      ConnectionName: z.string().min(4).max(32).optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listConnections(input as ListConnectionsRequest),
  }),
  defineTool({
    name: "ListObservabilityConfigurations",
    description: "List active App Runner observability configurations in the account.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.ListObservabilityConfigurations",
    inputSchema: z.object({
      ObservabilityConfigurationName: z.string().min(4).max(32).optional(),
      LatestOnly: z.boolean().optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listObservabilityConfigurations(input as ListObservabilityConfigurationsRequest),
  }),
  defineTool({
    name: "ListOperations",
    description: "List the operations that occurred on an App Runner service.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.ListOperations",
    inputSchema: z.object({
      ServiceArn: arnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listOperations(input as ListOperationsRequest),
  }),
  defineTool({
    name: "ListServices",
    description: "List the running App Runner services in the account.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.ListServices",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listServices(input as ListServicesRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "List the tags associated with an App Runner resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.ListTagsForResource",
    inputSchema: z.object({ ResourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ListVpcConnectors",
    description: "List the App Runner VPC connectors in the account.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.ListVpcConnectors",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listVpcConnectors(input as ListVpcConnectorsRequest),
  }),
  defineTool({
    name: "ListVpcIngressConnections",
    description: "List the App Runner VPC ingress connections in the account.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.ListVpcIngressConnections",
    inputSchema: z.object({
      Filter: z
        .object({ ServiceArn: arnSchema.optional(), VpcEndpointId: z.string().optional() })
        .optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listVpcIngressConnections(input as ListVpcIngressConnectionsRequest),
  }),
  defineTool({
    name: "PauseService",
    description: "Pause an active App Runner service, reducing compute capacity to zero.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.PauseService",
    inputSchema: z.object({ ServiceArn: arnSchema }),
    handler: (input, client) => client.pauseService(input as PauseServiceRequest),
  }),
  defineTool({
    name: "ResumeService",
    description: "Resume an active App Runner service, provisioning compute capacity.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.ResumeService",
    inputSchema: z.object({ ServiceArn: arnSchema }),
    handler: (input, client) => client.resumeService(input as ResumeServiceRequest),
  }),
  defineTool({
    name: "StartDeployment",
    description: "Initiate a manual deployment of the latest commit or image to a service.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.StartDeployment",
    inputSchema: z.object({ ServiceArn: arnSchema }),
    handler: (input, client) => client.startDeployment(input as StartDeploymentRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Add tags to, or update tag values of, an App Runner resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.TagResource",
    inputSchema: z.object({ ResourceArn: arnSchema, Tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Remove tags from an App Runner resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.UntagResource",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateService",
    description: "Update the source, instance, scaling, health check or network configuration of a service.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.UpdateService",
    inputSchema: z.object({
      ServiceArn: arnSchema,
      SourceConfiguration: sourceConfigurationSchema.optional(),
      InstanceConfiguration: instanceConfigurationSchema.optional(),
      AutoScalingConfigurationArn: arnSchema.optional(),
      HealthCheckConfiguration: healthCheckConfigurationSchema.optional(),
      NetworkConfiguration: networkConfigurationSchema.optional(),
      ObservabilityConfiguration: serviceObservabilityConfigurationSchema.optional(),
    }),
    handler: (input, client) => client.updateService(input as UpdateServiceRequest),
  }),
  defineTool({
    name: "UpdateVpcIngressConnection",
    description: "Update an existing App Runner VPC ingress connection resource.",
    method: "POST",
    path: "/#X-Amz-Target=AppRunner.UpdateVpcIngressConnection",
    inputSchema: z.object({
      VpcIngressConnectionArn: arnSchema,
      IngressVpcConfiguration: vpcIngressConfigurationSchema,
    }),
    handler: (input, client) =>
      client.updateVpcIngressConnection(input as UpdateVpcIngressConnectionRequest),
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
  client?: AppRunnerClient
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
