/**
 * Semantic MCP server for the AWS Managed Streaming for Kafka Connect API
 * (2021-09-14).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import {
  KafkaConnectClient,
  type Capacity,
  type CreateConnectorRequest,
  type CreateCustomPluginRequest,
  type CreateWorkerConfigurationRequest,
  type DeleteConnectorParams,
  type DeleteCustomPluginParams,
  type DescribeConnectorParams,
  type DescribeCustomPluginParams,
  type DescribeWorkerConfigurationParams,
  type JsonObject,
  type ListConnectorsQuery,
  type ListCustomPluginsQuery,
  type ListWorkerConfigurationsQuery,
  type UpdateConnectorParams,
  type UpdateConnectorRequest,
} from "./client";

const arnSchema = z
  .string()
  .regex(/^arn:[\w-]+:[\w-]+:[\w-]*:[\w-]*:.+$/)
  .describe("Amazon Resource Name (ARN) of the Kafka Connect resource.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in one response, between 1 and 100.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1000)
  .describe("Opaque pagination token from a previous truncated response.");

const connectorNamePrefixSchema = z
  .string()
  .max(128)
  .describe("Only list connectors whose name starts with this prefix.");

const cpuUtilizationSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("CPU utilization percentage threshold that triggers the scaling policy.");

const provisionedCapacitySchema = z
  .object({
    mcuCount: z
      .number()
      .int()
      .min(1)
      .max(8)
      .describe("Number of MCUs allocated to each connector worker (1, 2, 4 or 8)."),
    workerCount: z.number().int().min(1).max(10).describe("Number of workers allocated."),
  })
  .strict();

const autoScalingSchema = z
  .object({
    maxWorkerCount: z.number().int().min(1).max(10).describe("Maximum number of workers."),
    mcuCount: z.number().int().min(1).max(8).describe("MCUs allocated to each worker."),
    minWorkerCount: z.number().int().min(1).max(10).describe("Minimum number of workers."),
    scaleInPolicy: z.object({ cpuUtilizationPercentage: cpuUtilizationSchema }).strict(),
    scaleOutPolicy: z.object({ cpuUtilizationPercentage: cpuUtilizationSchema }).strict(),
  })
  .strict();

const capacitySchema = z
  .object({
    autoScaling: autoScalingSchema
      .optional()
      .describe("Auto scaling parameters for the connector."),
    provisionedCapacity: provisionedCapacitySchema
      .optional()
      .describe("Fixed capacity allocated to the connector."),
  })
  .strict()
  .refine(
    (value) => (value.autoScaling === undefined) !== (value.provisionedCapacity === undefined),
    "Exactly one of autoScaling or provisionedCapacity must be provided."
  );

const vpcSchema = z
  .object({
    securityGroups: z.array(z.string().min(1)).optional().describe("Security groups for the connector."),
    subnets: z.array(z.string().min(1)).min(1).describe("Subnets for the connector."),
  })
  .strict();

const kafkaClusterSchema = z
  .object({
    apacheKafkaCluster: z
      .object({
        bootstrapServers: z.string().min(1).describe("Bootstrap servers of the cluster."),
        vpc: vpcSchema,
      })
      .strict(),
  })
  .strict();

const clientAuthenticationSchema = z
  .object({
    authenticationType: z
      .enum(["NONE", "IAM"])
      .describe("Client authentication type used against the Apache Kafka cluster."),
  })
  .strict();

const encryptionInTransitSchema = z
  .object({
    encryptionType: z
      .enum(["PLAINTEXT", "TLS"])
      .describe("Encryption in transit type used against the Apache Kafka cluster."),
  })
  .strict();

const logDeliverySchema = z
  .object({
    workerLogDelivery: z
      .object({
        cloudWatchLogs: z
          .object({ enabled: z.boolean(), logGroup: z.string().optional() })
          .strict()
          .optional(),
        firehose: z
          .object({ enabled: z.boolean(), deliveryStream: z.string().optional() })
          .strict()
          .optional(),
        s3: z
          .object({
            bucket: z.string().optional(),
            enabled: z.boolean(),
            prefix: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const pluginSchema = z
  .object({
    customPlugin: z
      .object({
        customPluginArn: arnSchema,
        revision: z.number().int().min(1).describe("Revision of the custom plugin."),
      })
      .strict(),
  })
  .strict();

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: KafkaConnectClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: KafkaConnectClient) => Promise<unknown>;
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: Schema;
  readonly handler: (input: z.infer<Schema>, client: KafkaConnectClient) => Promise<unknown>;
}

let sharedClient: KafkaConnectClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KafkaConnectClient {
  if (sharedClient === null) {
    sharedClient = new KafkaConnectClient();
  }
  return sharedClient;
}

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: KafkaConnectClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<Schema>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "CreateConnector",
    description: "Creates a Kafka Connect connector using the specified properties.",
    method: "POST",
    path: "/v1/connectors",
    inputSchema: z
      .object({
        capacity: capacitySchema,
        connectorConfiguration: z
          .record(z.string())
          .describe("Map of connector configuration keys to values."),
        connectorDescription: z.string().max(1024).optional(),
        connectorName: z.string().min(1).max(128).describe("Name of the connector."),
        kafkaCluster: kafkaClusterSchema,
        kafkaClusterClientAuthentication: clientAuthenticationSchema,
        kafkaClusterEncryptionInTransit: encryptionInTransitSchema,
        kafkaConnectVersion: z.string().min(1).describe("Kafka Connect version to run."),
        logDelivery: logDeliverySchema.optional(),
        plugins: z.array(pluginSchema).min(1).describe("Plugins used by the connector."),
        serviceExecutionRoleArn: arnSchema,
        workerConfiguration: z
          .object({ revision: z.number().int().min(1), workerConfigurationArn: arnSchema })
          .strict()
          .optional(),
      })
      .strict(),
    handler: (input, client) => client.createConnector(input as CreateConnectorRequest),
  }),
  defineTool({
    name: "ListConnectors",
    description: "Returns a list of all the connectors in this account and Region.",
    method: "GET",
    path: "/v1/connectors",
    inputSchema: z
      .object({
        connectorNamePrefix: connectorNamePrefixSchema.optional(),
        maxResults: maxResultsSchema.optional(),
        nextToken: nextTokenSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.listConnectors(input as ListConnectorsQuery),
  }),
  defineTool({
    name: "CreateCustomPlugin",
    description: "Creates a custom plugin using the specified properties.",
    method: "POST",
    path: "/v1/custom-plugins",
    inputSchema: z
      .object({
        contentType: z.enum(["JAR", "ZIP"]).describe("Type of the plugin file."),
        description: z.string().max(1024).optional(),
        location: z
          .object({
            s3Location: z
              .object({
                bucketArn: arnSchema,
                fileKey: z.string().min(1).describe("File key of the object in the S3 bucket."),
                objectVersion: z.string().optional(),
              })
              .strict(),
          })
          .strict(),
        name: z.string().min(1).max(128).describe("Name of the custom plugin."),
      })
      .strict(),
    handler: (input, client) => client.createCustomPlugin(input as CreateCustomPluginRequest),
  }),
  defineTool({
    name: "ListCustomPlugins",
    description: "Returns a list of all of the custom plugins in this account and Region.",
    method: "GET",
    path: "/v1/custom-plugins",
    inputSchema: z
      .object({
        maxResults: maxResultsSchema.optional(),
        nextToken: nextTokenSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.listCustomPlugins(input as ListCustomPluginsQuery),
  }),
  defineTool({
    name: "CreateWorkerConfiguration",
    description: "Creates a worker configuration using the specified properties.",
    method: "POST",
    path: "/v1/worker-configurations",
    inputSchema: z
      .object({
        description: z.string().max(1024).optional(),
        name: z.string().min(1).max(128).describe("Name of the worker configuration."),
        propertiesFileContent: z
          .string()
          .min(1)
          .describe("Base64 encoded contents of the connect-distributed.properties file."),
      })
      .strict(),
    handler: (input, client) =>
      client.createWorkerConfiguration(input as CreateWorkerConfigurationRequest),
  }),
  defineTool({
    name: "ListWorkerConfigurations",
    description: "Returns a list of all of the worker configurations in this account and Region.",
    method: "GET",
    path: "/v1/worker-configurations",
    inputSchema: z
      .object({
        maxResults: maxResultsSchema.optional(),
        nextToken: nextTokenSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listWorkerConfigurations(input as ListWorkerConfigurationsQuery),
  }),
  defineTool({
    name: "DeleteConnector",
    description: "Deletes the specified connector.",
    method: "DELETE",
    path: "/v1/connectors/{connectorArn}",
    inputSchema: z
      .object({
        connectorArn: arnSchema,
        currentVersion: z.string().min(1).optional().describe("Current version of the connector."),
      })
      .strict(),
    handler: (input, client) => client.deleteConnector(input as DeleteConnectorParams),
  }),
  defineTool({
    name: "DescribeConnector",
    description: "Returns summary information about the connector.",
    method: "GET",
    path: "/v1/connectors/{connectorArn}",
    inputSchema: z.object({ connectorArn: arnSchema }).strict(),
    handler: (input, client) => client.describeConnector(input as DescribeConnectorParams),
  }),
  defineTool({
    name: "DeleteCustomPlugin",
    description: "Deletes a custom plugin.",
    method: "DELETE",
    path: "/v1/custom-plugins/{customPluginArn}",
    inputSchema: z.object({ customPluginArn: arnSchema }).strict(),
    handler: (input, client) => client.deleteCustomPlugin(input as DeleteCustomPluginParams),
  }),
  defineTool({
    name: "DescribeCustomPlugin",
    description: "Returns a summary description of the custom plugin.",
    method: "GET",
    path: "/v1/custom-plugins/{customPluginArn}",
    inputSchema: z.object({ customPluginArn: arnSchema }).strict(),
    handler: (input, client) => client.describeCustomPlugin(input as DescribeCustomPluginParams),
  }),
  defineTool({
    name: "DescribeWorkerConfiguration",
    description: "Returns information about a worker configuration.",
    method: "GET",
    path: "/v1/worker-configurations/{workerConfigurationArn}",
    inputSchema: z.object({ workerConfigurationArn: arnSchema }).strict(),
    handler: (input, client) =>
      client.describeWorkerConfiguration(input as DescribeWorkerConfigurationParams),
  }),
  defineTool({
    name: "UpdateConnector",
    description: "Updates the capacity of the specified connector.",
    method: "PUT",
    path: "/v1/connectors/{connectorArn}#currentVersion",
    inputSchema: z
      .object({
        connectorArn: arnSchema,
        currentVersion: z.string().min(1).describe("Current version of the connector."),
        capacity: capacitySchema,
      })
      .strict(),
    handler: (input, client) =>
      client.updateConnector(
        { connectorArn: input.connectorArn, currentVersion: input.currentVersion } as UpdateConnectorParams,
        { capacity: input.capacity as Capacity } as UpdateConnectorRequest
      ),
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
  client?: KafkaConnectClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
