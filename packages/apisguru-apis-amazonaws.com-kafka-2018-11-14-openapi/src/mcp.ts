/**
 * Semantic MCP server for Amazon Managed Streaming for Apache Kafka
 * (2018-11-14).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  KafkaClient,
  type BatchAssociateScramSecretInput,
  type BatchDisassociateScramSecretInput,
  type CreateClusterInput,
  type CreateClusterV2Input,
  type CreateConfigurationInput,
  type CreateVpcConnectionInput,
  type JsonObject,
  type PutClusterPolicyInput,
  type RebootBrokerInput,
  type RejectClientVpcConnectionInput,
  type TagResourceInput,
  type UpdateBrokerCountInput,
  type UpdateBrokerStorageInput,
  type UpdateBrokerTypeInput,
  type UpdateClusterConfigurationInput,
  type UpdateClusterKafkaVersionInput,
  type UpdateConfigurationInput,
  type UpdateConnectivityInput,
  type UpdateMonitoringInput,
  type UpdateSecurityInput,
  type UpdateStorageInput,
} from "./client";

const arnSchema = (what: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(2048)
    .describe(`Amazon Resource Name (ARN) of the ${what}.`);

const clusterArnSchema = arnSchema("MSK cluster");
const resourceArnSchema = arnSchema("tagged resource");
const vpcConnectionArnSchema = arnSchema("MSK VPC connection");
const operationArnSchema = arnSchema("cluster operation");
const configurationArnSchema = arnSchema("MSK configuration");

const currentVersionSchema = z
  .string()
  .min(1)
  .describe("Current version of the cluster, as returned by a describe call.");

const pageShape = {
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum number of results to return in the response."),
  nextToken: z
    .string()
    .optional()
    .describe("Pagination token returned by a truncated previous call."),
  MaxResults: z.string().optional().describe("Pagination limit."),
  NextToken: z.string().optional().describe("Pagination token."),
};

/** Paging fields of a list operation, ready to be sent as query parameters. */
interface PageInput {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

function page(input: PageInput): PageInput {
  return {
    maxResults: input.maxResults,
    nextToken: input.nextToken,
    MaxResults: input.MaxResults,
    NextToken: input.NextToken,
  };
}

const stringListSchema = (what: string): z.ZodArray<z.ZodString> =>
  z.array(z.string()).describe(what);

const tagsSchema = z
  .record(z.string(), z.string())
  .describe("Map of tag keys to tag values attached to the resource.");

const looseObjectSchema = z
  .record(z.string(), z.unknown())
  .describe("Free-form nested payload forwarded to the API unchanged.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: KafkaClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: KafkaClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: KafkaClient) => Promise<unknown>;
}

let sharedClient: KafkaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KafkaClient {
  if (sharedClient === null) {
    sharedClient = new KafkaClient();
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
    handler: (input: unknown, client?: KafkaClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchAssociateScramSecret",
    description: "Associates one or more Scram Secrets with an Amazon MSK cluster.",
    method: "POST",
    path: "/v1/clusters/{clusterArn}/scram-secrets",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      secretArnList: stringListSchema("List of AWS Secrets Manager secret ARNs.").min(1),
    }),
    handler: (input, client) =>
      client.batchAssociateScramSecret(
        input.clusterArn,
        input as unknown as BatchAssociateScramSecretInput
      ),
  }),
  defineTool({
    name: "BatchDisassociateScramSecret",
    description: "Disassociates one or more Scram Secrets from an Amazon MSK cluster.",
    method: "PATCH",
    path: "/v1/clusters/{clusterArn}/scram-secrets",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      secretArnList: stringListSchema("List of AWS Secrets Manager secret ARNs.").min(1),
    }),
    handler: (input, client) =>
      client.batchDisassociateScramSecret(
        input.clusterArn,
        input as unknown as BatchDisassociateScramSecretInput
      ),
  }),
  defineTool({
    name: "ListScramSecrets",
    description: "Returns a list of the Scram Secrets associated with an Amazon MSK cluster.",
    method: "GET",
    path: "/v1/clusters/{clusterArn}/scram-secrets",
    inputSchema: z.object({ clusterArn: clusterArnSchema, ...pageShape }),
    handler: (input, client) => client.listScramSecrets(input.clusterArn, page(input)),
  }),
  defineTool({
    name: "CreateCluster",
    description: "Creates a new MSK cluster.",
    method: "POST",
    path: "/v1/clusters",
    inputSchema: z.object({
      clusterName: z.string().min(1).max(64).describe("The name of the cluster."),
      kafkaVersion: z.string().min(1).max(128).describe("The version of Apache Kafka."),
      numberOfBrokerNodes: z
        .number()
        .int()
        .min(1)
        .max(15)
        .describe("The number of broker nodes in the cluster."),
      brokerNodeGroupInfo: z
        .object({
          ClientSubnets: stringListSchema("Subnets to connect to in the client VPC.").min(1),
          InstanceType: z
            .string()
            .min(5)
            .max(32)
            .describe("EC2 instance type used for the Apache Kafka brokers."),
          BrokerAZDistribution: z.enum(["DEFAULT"]).optional(),
          SecurityGroups: stringListSchema("Security groups of the broker ENIs.").optional(),
          ZoneIds: stringListSchema("Zone ids for the cluster in the VPC.").optional(),
          StorageInfo: looseObjectSchema.optional(),
          ConnectivityInfo: looseObjectSchema.optional(),
        })
        .describe("Configuration of the broker node group."),
      clientAuthentication: looseObjectSchema.optional(),
      configurationInfo: z
        .object({ Arn: configurationArnSchema, Revision: z.number().int() })
        .optional(),
      encryptionInfo: looseObjectSchema.optional(),
      enhancedMonitoring: z
        .enum(["DEFAULT", "PER_BROKER", "PER_TOPIC_PER_BROKER", "PER_TOPIC_PER_PARTITION"])
        .optional()
        .describe("Level of CloudWatch monitoring for the cluster."),
      openMonitoring: looseObjectSchema.optional(),
      loggingInfo: looseObjectSchema.optional(),
      storageMode: z.enum(["LOCAL", "TIERED"]).optional().describe("Storage tier mode."),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createCluster(input as unknown as CreateClusterInput),
  }),
  defineTool({
    name: "ListClusters",
    description: "Returns a list of all the MSK clusters in the current Region.",
    method: "GET",
    path: "/v1/clusters",
    inputSchema: z.object({
      clusterNameFilter: z
        .string()
        .optional()
        .describe("Prefix of the cluster names to list."),
      ...pageShape,
    }),
    handler: (input, client) => client.listClusters({ ...page(input), clusterNameFilter: input.clusterNameFilter }),
  }),
  defineTool({
    name: "CreateClusterV2",
    description: "Creates a new MSK cluster using the v2 API.",
    method: "POST",
    path: "/api/v2/clusters",
    inputSchema: z.object({
      clusterName: z.string().min(1).max(64).describe("The name of the cluster."),
      tags: tagsSchema.optional(),
      provisioned: looseObjectSchema.optional(),
      serverless: looseObjectSchema.optional(),
    }),
    handler: (input, client) => client.createClusterV2(input as unknown as CreateClusterV2Input),
  }),
  defineTool({
    name: "ListClustersV2",
    description: "Returns a list of all the MSK clusters in the current Region using the v2 API.",
    method: "GET",
    path: "/api/v2/clusters",
    inputSchema: z.object({
      clusterNameFilter: z
        .string()
        .optional()
        .describe("Prefix of the cluster names to list."),
      clusterTypeFilter: z
        .enum(["PROVISIONED", "SERVERLESS"])
        .optional()
        .describe("Only list clusters of this type."),
      ...pageShape,
    }),
    handler: (input, client) =>
      client.listClustersV2({
        ...page(input),
        clusterNameFilter: input.clusterNameFilter,
        clusterTypeFilter: input.clusterTypeFilter,
      }),
  }),
  defineTool({
    name: "CreateConfiguration",
    description: "Creates a new MSK configuration.",
    method: "POST",
    path: "/v1/configurations",
    inputSchema: z.object({
      name: z.string().min(1).describe("The name of the configuration."),
      serverProperties: z
        .string()
        .min(1)
        .describe("Base64-encoded contents of the server.properties file."),
      description: z.string().optional().describe("The description of the configuration."),
      kafkaVersions: stringListSchema(
        "Apache Kafka versions usable with this configuration."
      ).optional(),
    }),
    handler: (input, client) =>
      client.createConfiguration(input as unknown as CreateConfigurationInput),
  }),
  defineTool({
    name: "ListConfigurations",
    description: "Returns a list of all the MSK configurations in this Region.",
    method: "GET",
    path: "/v1/configurations",
    inputSchema: z.object({ ...pageShape }),
    handler: (input, client) => client.listConfigurations(page(input)),
  }),
  defineTool({
    name: "CreateVpcConnection",
    description: "Creates a new MSK VPC connection.",
    method: "POST",
    path: "/v1/vpc-connection",
    inputSchema: z.object({
      targetClusterArn: clusterArnSchema,
      authentication: z.string().min(1).describe("The authentication type of the VPC connection."),
      vpcId: z.string().min(1).describe("The VPC ID of the VPC connection."),
      clientSubnets: stringListSchema("The list of client subnets.").min(1),
      securityGroups: stringListSchema("The list of security groups.").min(1),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) =>
      client.createVpcConnection(input as unknown as CreateVpcConnectionInput),
  }),
  defineTool({
    name: "DeleteCluster",
    description: "Deletes the MSK cluster specified by the Amazon Resource Name in the request.",
    method: "DELETE",
    path: "/v1/clusters/{clusterArn}",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      currentVersion: currentVersionSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteCluster(input.clusterArn, { currentVersion: input.currentVersion }),
  }),
  defineTool({
    name: "DescribeCluster",
    description: "Returns a description of the MSK cluster whose ARN is specified in the request.",
    method: "GET",
    path: "/v1/clusters/{clusterArn}",
    inputSchema: z.object({ clusterArn: clusterArnSchema }),
    handler: (input, client) => client.describeCluster(input.clusterArn),
  }),
  defineTool({
    name: "DeleteClusterPolicy",
    description: "Deletes the MSK cluster policy specified by the ARN in the request.",
    method: "DELETE",
    path: "/v1/clusters/{clusterArn}/policy",
    inputSchema: z.object({ clusterArn: clusterArnSchema }),
    handler: (input, client) => client.deleteClusterPolicy(input.clusterArn),
  }),
  defineTool({
    name: "GetClusterPolicy",
    description: "Gets the MSK cluster policy specified by the ARN in the request.",
    method: "GET",
    path: "/v1/clusters/{clusterArn}/policy",
    inputSchema: z.object({ clusterArn: clusterArnSchema }),
    handler: (input, client) => client.getClusterPolicy(input.clusterArn),
  }),
  defineTool({
    name: "PutClusterPolicy",
    description: "Creates or updates the MSK cluster policy specified by the ARN.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/policy",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      policy: z.string().min(1).describe("The policy document to apply."),
      currentVersion: z.string().optional().describe("The policy version."),
    }),
    handler: (input, client) =>
      client.putClusterPolicy(input.clusterArn, input as unknown as PutClusterPolicyInput),
  }),
  defineTool({
    name: "DeleteConfiguration",
    description: "Deletes an MSK configuration.",
    method: "DELETE",
    path: "/v1/configurations/{arn}",
    inputSchema: z.object({ arn: configurationArnSchema }),
    handler: (input, client) => client.deleteConfiguration(input.arn),
  }),
  defineTool({
    name: "DescribeConfiguration",
    description: "Returns a description of this MSK configuration.",
    method: "GET",
    path: "/v1/configurations/{arn}",
    inputSchema: z.object({ arn: configurationArnSchema }),
    handler: (input, client) => client.describeConfiguration(input.arn),
  }),
  defineTool({
    name: "UpdateConfiguration",
    description: "Updates an MSK configuration.",
    method: "PUT",
    path: "/v1/configurations/{arn}",
    inputSchema: z.object({
      arn: configurationArnSchema,
      serverProperties: z
        .string()
        .min(1)
        .describe("Base64-encoded contents of the server.properties file."),
      description: z.string().optional().describe("The description of the revision."),
    }),
    handler: (input, client) =>
      client.updateConfiguration(input.arn, input as unknown as UpdateConfigurationInput),
  }),
  defineTool({
    name: "DeleteVpcConnection",
    description: "Deletes an MSK VPC connection.",
    method: "DELETE",
    path: "/v1/vpc-connection/{arn}",
    inputSchema: z.object({ arn: vpcConnectionArnSchema }),
    handler: (input, client) => client.deleteVpcConnection(input.arn),
  }),
  defineTool({
    name: "DescribeVpcConnection",
    description: "Returns a description of this MSK VPC connection.",
    method: "GET",
    path: "/v1/vpc-connection/{arn}",
    inputSchema: z.object({ arn: vpcConnectionArnSchema }),
    handler: (input, client) => client.describeVpcConnection(input.arn),
  }),
  defineTool({
    name: "DescribeClusterV2",
    description: "Returns a description of the MSK cluster using the v2 API.",
    method: "GET",
    path: "/api/v2/clusters/{clusterArn}",
    inputSchema: z.object({ clusterArn: clusterArnSchema }),
    handler: (input, client) => client.describeClusterV2(input.clusterArn),
  }),
  defineTool({
    name: "DescribeClusterOperation",
    description: "Returns a description of the cluster operation specified by the ARN.",
    method: "GET",
    path: "/v1/operations/{clusterOperationArn}",
    inputSchema: z.object({ clusterOperationArn: operationArnSchema }),
    handler: (input, client) => client.describeClusterOperation(input.clusterOperationArn),
  }),
  defineTool({
    name: "DescribeClusterOperationV2",
    description: "Returns a description of the cluster operation using the v2 API.",
    method: "GET",
    path: "/api/v2/operations/{clusterOperationArn}",
    inputSchema: z.object({ clusterOperationArn: operationArnSchema }),
    handler: (input, client) => client.describeClusterOperationV2(input.clusterOperationArn),
  }),
  defineTool({
    name: "DescribeConfigurationRevision",
    description: "Returns a description of this revision of the configuration.",
    method: "GET",
    path: "/v1/configurations/{arn}/revisions/{revision}",
    inputSchema: z.object({
      arn: configurationArnSchema,
      revision: z.number().int().min(0).describe("Revision number of the configuration."),
    }),
    handler: (input, client) => client.describeConfigurationRevision(input.arn, input.revision),
  }),
  defineTool({
    name: "GetBootstrapBrokers",
    description: "A list of brokers that a client application can use to bootstrap.",
    method: "GET",
    path: "/v1/clusters/{clusterArn}/bootstrap-brokers",
    inputSchema: z.object({ clusterArn: clusterArnSchema }),
    handler: (input, client) => client.getBootstrapBrokers(input.clusterArn),
  }),
  defineTool({
    name: "GetCompatibleKafkaVersions",
    description: "Gets the Apache Kafka versions to which you can update the MSK cluster.",
    method: "GET",
    path: "/v1/compatible-kafka-versions",
    inputSchema: z.object({
      clusterArn: clusterArnSchema.optional().describe("The ARN of the cluster to check."),
    }),
    handler: (input, client) =>
      client.getCompatibleKafkaVersions({ clusterArn: input.clusterArn }),
  }),
  defineTool({
    name: "ListClusterOperations",
    description: "Returns all the operations performed on the specified MSK cluster.",
    method: "GET",
    path: "/v1/clusters/{clusterArn}/operations",
    inputSchema: z.object({ clusterArn: clusterArnSchema, ...pageShape }),
    handler: (input, client) => client.listClusterOperations(input.clusterArn, page(input)),
  }),
  defineTool({
    name: "ListClusterOperationsV2",
    description: "Returns all the operations performed on the specified MSK cluster (v2 API).",
    method: "GET",
    path: "/api/v2/clusters/{clusterArn}/operations",
    inputSchema: z.object({ clusterArn: clusterArnSchema, ...pageShape }),
    handler: (input, client) => client.listClusterOperationsV2(input.clusterArn, page(input)),
  }),
  defineTool({
    name: "ListConfigurationRevisions",
    description: "Returns all revisions of the specified MSK configuration.",
    method: "GET",
    path: "/v1/configurations/{arn}/revisions",
    inputSchema: z.object({ arn: configurationArnSchema, ...pageShape }),
    handler: (input, client) => client.listConfigurationRevisions(input.arn, page(input)),
  }),
  defineTool({
    name: "ListKafkaVersions",
    description: "Returns a list of Apache Kafka versions.",
    method: "GET",
    path: "/v1/kafka-versions",
    inputSchema: z.object({ ...pageShape }),
    handler: (input, client) => client.listKafkaVersions(page(input)),
  }),
  defineTool({
    name: "ListNodes",
    description: "Returns a list of the broker nodes in the cluster.",
    method: "GET",
    path: "/v1/clusters/{clusterArn}/nodes",
    inputSchema: z.object({ clusterArn: clusterArnSchema, ...pageShape }),
    handler: (input, client) => client.listNodes(input.clusterArn, page(input)),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of the tags associated with the specified resource.",
    method: "GET",
    path: "/v1/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to the specified MSK resource.",
    method: "POST",
    path: "/v1/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagsSchema }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, input as unknown as TagResourceInput),
  }),
  defineTool({
    name: "ListClientVpcConnections",
    description: "Returns a list of all the client VPC connections in this Region.",
    method: "GET",
    path: "/v1/clusters/{clusterArn}/client-vpc-connections",
    inputSchema: z.object({ clusterArn: clusterArnSchema, ...pageShape }),
    handler: (input, client) => client.listClientVpcConnections(input.clusterArn, page(input)),
  }),
  defineTool({
    name: "ListVpcConnections",
    description: "Returns a list of all the VPC connections in this Region.",
    method: "GET",
    path: "/v1/vpc-connections",
    inputSchema: z.object({ ...pageShape }),
    handler: (input, client) => client.listVpcConnections(page(input)),
  }),
  defineTool({
    name: "RejectClientVpcConnection",
    description: "Rejects a client VPC connection and returns an empty response.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/client-vpc-connection",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      vpcConnectionArn: vpcConnectionArnSchema,
    }),
    handler: (input, client) =>
      client.rejectClientVpcConnection(
        input.clusterArn,
        input as unknown as RejectClientVpcConnectionInput
      ),
  }),
  defineTool({
    name: "RebootBroker",
    description: "Reboots one broker at a time.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/reboot-broker",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      brokerIds: stringListSchema("The list of broker IDs to be rebooted.").min(1),
    }),
    handler: (input, client) =>
      client.rebootBroker(input.clusterArn, input as unknown as RebootBrokerInput),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the tags associated with the keys that are provided in the query.",
    method: "DELETE",
    path: "/v1/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .union([stringListSchema("Tag keys to remove.").min(1), z.string().min(1)])
        .describe("Tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
  }),
  defineTool({
    name: "UpdateBrokerCount",
    description: "Updates the number of broker nodes in the cluster.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/nodes/count",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      currentVersion: currentVersionSchema,
      targetNumberOfBrokerNodes: z
        .number()
        .int()
        .min(1)
        .max(15)
        .describe("Number of broker nodes the cluster should have afterwards."),
    }),
    handler: (input, client) =>
      client.updateBrokerCount(input.clusterArn, input as unknown as UpdateBrokerCountInput),
  }),
  defineTool({
    name: "UpdateBrokerType",
    description: "Updates the EC2 instance type of the brokers.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/nodes/type",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      currentVersion: currentVersionSchema,
      targetInstanceType: z
        .string()
        .min(1)
        .describe("The Amazon MSK broker type to apply to all brokers."),
    }),
    handler: (input, client) =>
      client.updateBrokerType(input.clusterArn, input as unknown as UpdateBrokerTypeInput),
  }),
  defineTool({
    name: "UpdateBrokerStorage",
    description: "Updates the EBS storage associated with MSK brokers.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/nodes/storage",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      currentVersion: currentVersionSchema,
      targetBrokerEBSVolumeInfo: z
        .array(
          z.object({
            KafkaBrokerNodeId: z.string().min(1).describe("The ID of the broker to update."),
            VolumeSizeGB: z.number().int().min(1).optional(),
            ProvisionedThroughput: looseObjectSchema.optional(),
          })
        )
        .min(1)
        .describe("Target volume size and broker id for the update."),
    }),
    handler: (input, client) =>
      client.updateBrokerStorage(input.clusterArn, input as unknown as UpdateBrokerStorageInput),
  }),
  defineTool({
    name: "UpdateConnectivity",
    description: "Updates the cluster's connectivity configuration.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/connectivity",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      currentVersion: currentVersionSchema,
      connectivityInfo: z
        .object({
          PublicAccess: z
            .object({
              Type: z
                .enum(["DISABLED", "SERVICE_PROVIDED_EIPS"])
                .describe("Public access mode for the brokers."),
            })
            .optional(),
          VpcConnectivity: looseObjectSchema.optional(),
        })
        .describe("Information about the broker access configuration."),
    }),
    handler: (input, client) =>
      client.updateConnectivity(input.clusterArn, input as unknown as UpdateConnectivityInput),
  }),
  defineTool({
    name: "UpdateClusterConfiguration",
    description: "Updates the cluster with the configuration specified in the request body.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/configuration",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      currentVersion: currentVersionSchema,
      configurationInfo: z.object({
        Arn: configurationArnSchema,
        Revision: z.number().int().describe("The revision of the configuration to use."),
      }),
    }),
    handler: (input, client) =>
      client.updateClusterConfiguration(
        input.clusterArn,
        input as unknown as UpdateClusterConfigurationInput
      ),
  }),
  defineTool({
    name: "UpdateClusterKafkaVersion",
    description: "Updates the Apache Kafka version for the cluster.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/version",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      currentVersion: currentVersionSchema,
      targetKafkaVersion: z.string().min(1).describe("Target Apache Kafka version."),
      configurationInfo: z
        .object({ Arn: configurationArnSchema, Revision: z.number().int() })
        .optional(),
    }),
    handler: (input, client) =>
      client.updateClusterKafkaVersion(
        input.clusterArn,
        input as unknown as UpdateClusterKafkaVersionInput
      ),
  }),
  defineTool({
    name: "UpdateMonitoring",
    description: "Updates the monitoring settings for the cluster.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/monitoring",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      currentVersion: currentVersionSchema,
      enhancedMonitoring: z
        .enum(["DEFAULT", "PER_BROKER", "PER_TOPIC_PER_BROKER", "PER_TOPIC_PER_PARTITION"])
        .optional()
        .describe("Level of CloudWatch monitoring for the cluster."),
      openMonitoring: looseObjectSchema.optional(),
      loggingInfo: looseObjectSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateMonitoring(input.clusterArn, input as unknown as UpdateMonitoringInput),
  }),
  defineTool({
    name: "UpdateSecurity",
    description: "Updates the security settings for the cluster.",
    method: "PATCH",
    path: "/v1/clusters/{clusterArn}/security",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      currentVersion: currentVersionSchema,
      clientAuthentication: looseObjectSchema.optional(),
      encryptionInfo: looseObjectSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateSecurity(input.clusterArn, input as unknown as UpdateSecurityInput),
  }),
  defineTool({
    name: "UpdateStorage",
    description: "Updates cluster broker volume size or sets the cluster storage mode.",
    method: "PUT",
    path: "/v1/clusters/{clusterArn}/storage",
    inputSchema: z.object({
      clusterArn: clusterArnSchema,
      currentVersion: currentVersionSchema,
      volumeSizeGB: z.number().int().min(1).optional().describe("Size of the EBS volume."),
      storageMode: z.enum(["LOCAL", "TIERED"]).optional(),
      provisionedThroughput: looseObjectSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateStorage(input.clusterArn, input as unknown as UpdateStorageInput),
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
  client?: KafkaClient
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
