/**
 * Semantic MCP server for the Amazon FinSpace API (2021-03-12).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client. Untrusted tool input is sanitized (prototype keys dropped, nesting
 * bounded) before it is ever validated or forwarded to the SDK.
 */
import { z } from "zod";
import {
  FinSpaceClient,
  type ChangeRequest,
  type ClientToken,
  type CustomDNSServer,
  type FederationMode,
  type FederationParameters,
  type JsonObject,
  type KxAzMode,
  type KxClusterType,
  type KxDatabaseConfiguration,
  type TagMap,
} from "./client";
import { sanitizeInput } from "./security";

/** Longest single string accepted from a tool caller. */
const MAX_STRING = 10_000_000;

const idSchema = z
  .string()
  .min(1)
  .max(32)
  .describe("FinSpace environment identifier, 1-32 characters.");

const nameSchema = (label: string): z.ZodString =>
  z
    .string()
    .min(3)
    .max(63)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9-_]*[a-zA-Z0-9]$/)
    .describe(`${label} name, 3-63 characters of letters, digits, '-' or '_'.`);

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Idempotency token; retries with the same token return the original result.");

const paginationTokenSchema = z
  .string()
  .min(1)
  .max(1000)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .describe("Maximum number of results per page (0-100).");

const tagMapSchema: z.ZodType<TagMap> = z
  .record(
    z.string().min(1).max(50),
    z
      .string()
      .min(1)
      .max(256)
      .regex(/^[a-zA-Z0-9+\-=._:@ ]+$/)
  )
  .describe("Map of tag key to tag value.");

const federationParametersSchema: z.ZodType<FederationParameters> = z
  .object({
    samlMetadataDocument: z
      .string()
      .min(1000)
      .max(MAX_STRING)
      .optional()
      .describe("SAML 2.0 metadata document from the identity provider."),
    samlMetadataURL: z
      .string()
      .min(1)
      .max(1000)
      .optional()
      .describe("Metadata URL of the SAML 2.0 identity provider."),
    applicationCallBackURL: z
      .string()
      .min(1)
      .max(1000)
      .optional()
      .describe("Redirect URL configured in the identity provider."),
    federationURN: z
      .string()
      .min(1)
      .max(255)
      .optional()
      .describe("Service provider URN (audience URI)."),
    federationProviderName: z
      .string()
      .min(1)
      .max(32)
      .optional()
      .describe("Name of the identity provider."),
    attributeMap: z
      .record(z.string().min(1).max(32), z.string().min(1).max(1000))
      .optional()
      .describe("SAML attribute name and value, e.g. { Email: <claim uri> }."),
  })
  .describe("Configuration used when the federation mode is FEDERATED.");

const federationModeSchema = z
  .enum(["FEDERATED", "LOCAL"])
  .describe("Authentication mode of the environment.") as z.ZodType<FederationMode>;

const clusterTypeSchema = z
  .enum(["HDB", "RDB", "GATEWAY"])
  .describe("Kind of kdb cluster.") as z.ZodType<KxClusterType>;

const azModeSchema = z
  .enum(["SINGLE", "MULTI"])
  .describe("Availability zone assignment mode of the cluster.") as z.ZodType<KxAzMode>;

const changeRequestSchema: z.ZodType<ChangeRequest> = z
  .object({
    changeType: z.enum(["PUT", "DELETE"]).describe("PUT adds or updates files, DELETE removes them."),
    s3Path: z
      .string()
      .min(9)
      .max(1093)
      .optional()
      .describe("Source S3 path; required for PUT change requests."),
    dbPath: z.string().min(1).max(1025).describe("Path within the database directory."),
  })
  .describe("One change applied to a database by a changeset.");

const databaseConfigurationSchema: z.ZodType<KxDatabaseConfiguration> = z
  .object({
    databaseName: nameSchema("Database"),
    cacheConfigurations: z
      .array(
        z.object({
          cacheType: z.string().min(8).max(10).describe("Disk cache type, e.g. CACHE_1000."),
          dbPaths: z.array(z.string().min(1).max(1025)).describe("Database paths to cache."),
        })
      )
      .optional()
      .describe("Disk cache mapping for database paths."),
    changesetId: z.string().min(1).max(26).optional().describe("Changeset associated with the cluster."),
  })
  .describe("Configuration of a database mounted on a cluster.");

const dnsServerSchema: z.ZodType<CustomDNSServer> = z
  .object({
    customDNSServerName: z.string().min(3).max(255).describe("Hostname of the DNS server."),
    customDNSServerIP: z.string().min(7).max(15).describe("IPv4 address of the DNS server."),
  })
  .describe("DNS server name and IP used for Route 53 outbound resolvers.");

const transitGatewayConfigurationSchema = z
  .object({
    transitGatewayID: z.string().min(1).max(32).describe("Customer transit gateway identifier."),
    routableCIDRSpace: z
      .string()
      .regex(/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\/26$/)
      .describe('Routing CIDR for the kdb environment, a "/26 range in 100.64.0.0.'),
  })
  .describe("Transit gateway and network configuration used to reach an internal network.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: FinSpaceClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: FinSpaceClient) => Promise<unknown>;
}

let sharedClient: FinSpaceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FinSpaceClient {
  if (sharedClient === null) {
    sharedClient = new FinSpaceClient();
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
    handler: (input: unknown, client?: FinSpaceClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(sanitizeInput(input)) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateEnvironment",
    description: "Creates a new FinSpace environment for managed kdb or notebook workloads.",
    method: "POST",
    path: "/environment",
    inputSchema: z.object({
      name: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[a-zA-Z0-9][a-zA-Z0-9-]*[a-zA-Z0-9]$/)
        .describe("Name of the FinSpace environment to create."),
      description: z
        .string()
        .min(1)
        .max(1000)
        .regex(/^[a-zA-Z0-9. ]{1,1000}$/)
        .optional()
        .describe("Description of the environment."),
      kmsKeyId: z
        .string()
        .min(1)
        .max(1000)
        .optional()
        .describe("KMS key id used to encrypt environment data."),
      tags: tagMapSchema.optional(),
      federationMode: federationModeSchema.optional(),
      federationParameters: federationParametersSchema.optional(),
      superuserParameters: z
        .object({
          emailAddress: z.string().min(1).max(128).optional().describe("Email of the superuser."),
          firstName: z.string().min(1).max(50).optional().describe("First name of the superuser."),
          lastName: z.string().min(1).max(50).optional().describe("Last name of the superuser."),
        })
        .optional()
        .describe("Configuration for the environment superuser."),
      dataBundles: z
        .array(z.string().min(20).max(2048))
        .optional()
        .describe("ARNs of the data bundles to install."),
    }),
    handler: (input, client) => client.createEnvironment(input),
  }),
  defineTool({
    name: "ListEnvironments",
    description: "Lists all FinSpace environments in the account.",
    method: "GET",
    path: "/environment",
    inputSchema: z.object({
      nextToken: paginationTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listEnvironments(input),
  }),
  defineTool({
    name: "CreateKxChangeset",
    description: "Creates a changeset for a kdb database from an ordered list of change requests.",
    method: "POST",
    path: "/kx/environments/{environmentId}/databases/{databaseName}/changesets",
    inputSchema: z.object({
      environmentId: idSchema,
      databaseName: nameSchema("Database"),
      changeRequests: z
        .array(changeRequestSchema)
        .min(1)
        .max(32)
        .describe("Change requests run in order."),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) => client.createKxChangeset(input),
  }),
  defineTool({
    name: "ListKxChangesets",
    description: "Returns all the changesets for a kdb database.",
    method: "GET",
    path: "/kx/environments/{environmentId}/databases/{databaseName}/changesets",
    inputSchema: z.object({
      environmentId: idSchema,
      databaseName: nameSchema("Database"),
      nextToken: paginationTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listKxChangesets(input),
  }),
  defineTool({
    name: "CreateKxCluster",
    description: "Creates a new kdb cluster inside a kdb environment.",
    method: "POST",
    path: "/kx/environments/{environmentId}/clusters",
    inputSchema: z.object({
      environmentId: idSchema,
      clientToken: clientTokenSchema.optional(),
      clusterName: nameSchema("Cluster"),
      clusterType: clusterTypeSchema,
      databases: z
        .array(databaseConfigurationSchema)
        .optional()
        .describe("Databases available for querying."),
      cacheStorageConfigurations: z
        .array(
          z.object({
            type: z.string().min(8).max(10).describe("Cache storage type, e.g. CACHE_1000."),
            size: z.number().int().min(1200).max(33600).describe("Size of the cache in GB."),
          })
        )
        .optional()
        .describe("Read-only cache storage configurations."),
      autoScalingConfiguration: z
        .object({
          minNodeCount: z.number().int().min(1).max(5).optional().describe("Lowest node count."),
          maxNodeCount: z.number().int().min(1).max(5).optional().describe("Highest node count."),
          autoScalingMetric: z
            .enum(["CPU_UTILIZATION_PERCENTAGE"])
            .optional()
            .describe("Metric tracked for scaling."),
          metricTarget: z.number().min(1).max(100).optional().describe("Target metric value."),
          scaleInCooldownSeconds: z.number().min(0).optional().describe("Scale-in cooldown."),
          scaleOutCooldownSeconds: z.number().min(0).optional().describe("Scale-out cooldown."),
        })
        .optional()
        .describe("Autoscaling configuration of the cluster."),
      clusterDescription: z
        .string()
        .min(1)
        .max(1000)
        .optional()
        .describe("Description of the cluster."),
      capacityConfiguration: z
        .object({
          nodeType: z.string().min(1).max(32).optional().describe("Node type, e.g. kx.s.large."),
          nodeCount: z.number().int().min(1).max(5).optional().describe("Number of instances."),
        })
        .optional()
        .describe("Hardware configuration of the cluster."),
      releaseLabel: z
        .string()
        .min(1)
        .max(16)
        .describe("Version of FinSpace managed kdb to run."),
      vpcConfiguration: z
        .object({
          vpcId: z.string().min(1).max(1024).optional().describe("VPC endpoint identifier."),
          securityGroupIds: z.array(z.string()).optional().describe("Security group identifiers."),
          subnetIds: z.array(z.string()).optional().describe("Subnet identifiers."),
          ipAddressType: z.enum(["IP_V4"]).optional().describe("IP address type."),
        })
        .optional()
        .describe("Network configuration of the cluster privatelink endpoint."),
      initializationScript: z
        .string()
        .min(1)
        .max(255)
        .optional()
        .describe("Relative path of the Q initialization script within the code zip."),
      commandLineArguments: z
        .array(
          z.object({
            key: z.string().min(1).max(50).optional().describe("Argument name."),
            value: z.string().min(1).max(50).optional().describe("Argument value."),
          })
        )
        .optional()
        .describe("Key-value pairs available inside the cluster."),
      code: z
        .object({
          s3Bucket: z.string().min(3).max(255).optional().describe("S3 bucket holding the code."),
          s3Key: z.string().min(1).max(1024).optional().describe("S3 key of the code zip."),
          s3ObjectVersion: z.string().min(1).max(1000).optional().describe("S3 object version."),
        })
        .optional()
        .describe("Customer code available within the cluster."),
      executionRole: z
        .string()
        .min(1)
        .max(1024)
        .optional()
        .describe("IAM role assumed by the cluster to access other clusters."),
      savedownStorageConfiguration: z
        .object({
          type: z.enum(["SDS01"]).describe("Writeable storage type for savedown data."),
          size: z.number().int().min(4).max(16000).describe("Temporary storage size in bytes."),
        })
        .optional()
        .describe("Temporary storage used during the savedown process."),
      azMode: azModeSchema,
      availabilityZoneId: z.string().optional().describe("Availability zone identifiers."),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createKxCluster(input),
  }),
  defineTool({
    name: "ListKxClusters",
    description: "Returns the kdb clusters of an environment, optionally filtered by type.",
    method: "GET",
    path: "/kx/environments/{environmentId}/clusters",
    inputSchema: z.object({
      environmentId: idSchema,
      clusterType: clusterTypeSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listKxClusters(input),
  }),
  defineTool({
    name: "CreateKxDatabase",
    description: "Creates a new kdb database in the environment.",
    method: "POST",
    path: "/kx/environments/{environmentId}/databases",
    inputSchema: z.object({
      environmentId: idSchema,
      databaseName: nameSchema("Database"),
      description: z
        .string()
        .min(1)
        .max(1000)
        .optional()
        .describe("Description of the database."),
      tags: tagMapSchema.optional(),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) => client.createKxDatabase(input),
  }),
  defineTool({
    name: "ListKxDatabases",
    description: "Returns all the databases in a kdb environment.",
    method: "GET",
    path: "/kx/environments/{environmentId}/databases",
    inputSchema: z.object({
      environmentId: idSchema,
      nextToken: paginationTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listKxDatabases(input),
  }),
  defineTool({
    name: "CreateKxEnvironment",
    description: "Creates a managed kdb environment for the account.",
    method: "POST",
    path: "/kx/environments",
    inputSchema: z.object({
      name: nameSchema("Environment"),
      description: z
        .string()
        .min(1)
        .max(1000)
        .optional()
        .describe("Description for the kdb environment."),
      kmsKeyId: z
        .string()
        .min(1)
        .max(1000)
        .describe("KMS key id used to encrypt data in the kdb environment."),
      tags: tagMapSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createKxEnvironment(input),
  }),
  defineTool({
    name: "ListKxEnvironments",
    description: "Returns the kdb environments created in an account.",
    method: "GET",
    path: "/kx/environments",
    inputSchema: z.object({
      nextToken: paginationTokenSchema.optional(),
      maxResults: z.number().int().optional().describe("Maximum number of results to return."),
    }),
    handler: (input, client) => client.listKxEnvironments(input),
  }),
  defineTool({
    name: "CreateKxUser",
    description: "Creates a kdb user in an environment with an associated IAM role.",
    method: "POST",
    path: "/kx/environments/{environmentId}/users",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the kdb environment."),
      userName: z
        .string()
        .min(1)
        .max(50)
        .regex(/^[0-9A-Za-z_-]{1,50}$/)
        .describe("Unique identifier for the user."),
      iamRole: z
        .string()
        .min(20)
        .max(2048)
        .regex(/^arn:aws[a-z-]*:iam::\d{12}:role\/?[a-zA-Z_0-9+=,.@\-_/]+$/)
        .describe("IAM role ARN associated with the user."),
      tags: tagMapSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createKxUser(input),
  }),
  defineTool({
    name: "ListKxUsers",
    description: "Lists all the users in a kdb environment.",
    method: "GET",
    path: "/kx/environments/{environmentId}/users",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the kdb environment."),
      nextToken: paginationTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listKxUsers(input),
  }),
  defineTool({
    name: "DeleteEnvironment",
    description: "Deletes a FinSpace environment. This action is irreversible.",
    method: "DELETE",
    path: "/environment/{environmentId}",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the FinSpace environment."),
    }),
    handler: (input, client) => client.deleteEnvironment(input),
  }),
  defineTool({
    name: "GetEnvironment",
    description: "Returns the FinSpace environment object.",
    method: "GET",
    path: "/environment/{environmentId}",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the FinSpace environment."),
    }),
    handler: (input, client) => client.getEnvironment(input),
  }),
  defineTool({
    name: "UpdateEnvironment",
    description: "Updates name, description or federation settings of a FinSpace environment.",
    method: "PUT",
    path: "/environment/{environmentId}",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the FinSpace environment."),
      name: z.string().min(1).max(255).optional().describe("Name of the environment."),
      description: z.string().min(1).max(1000).optional().describe("Description of the environment."),
      federationMode: federationModeSchema.optional(),
      federationParameters: federationParametersSchema.optional(),
    }),
    handler: (input, client) => client.updateEnvironment(input),
  }),
  defineTool({
    name: "DeleteKxCluster",
    description: "Deletes a kdb cluster from an environment.",
    method: "DELETE",
    path: "/kx/environments/{environmentId}/clusters/{clusterName}",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(32)
        .regex(/^[a-z0-9]+$/)
        .describe("Identifier of the kdb environment."),
      clusterName: nameSchema("Cluster"),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteKxCluster(input),
  }),
  defineTool({
    name: "GetKxCluster",
    description: "Retrieves information about a kdb cluster.",
    method: "GET",
    path: "/kx/environments/{environmentId}/clusters/{clusterName}",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(32)
        .regex(/^[a-z0-9]+$/)
        .describe("Identifier of the kdb environment."),
      clusterName: nameSchema("Cluster"),
    }),
    handler: (input, client) => client.getKxCluster(input),
  }),
  defineTool({
    name: "DeleteKxDatabase",
    description: "Deletes a database and all of its data. This action is irreversible.",
    method: "DELETE",
    path: "/kx/environments/{environmentId}/databases/{databaseName}#clientToken",
    inputSchema: z.object({
      environmentId: idSchema,
      databaseName: nameSchema("Database"),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) => client.deleteKxDatabase(input),
  }),
  defineTool({
    name: "DeleteKxEnvironment",
    description: "Deletes a kdb environment and everything running inside it.",
    method: "DELETE",
    path: "/kx/environments/{environmentId}",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the kdb environment."),
    }),
    handler: (input, client) => client.deleteKxEnvironment(input),
  }),
  defineTool({
    name: "GetKxEnvironment",
    description: "Retrieves all information for a kdb environment.",
    method: "GET",
    path: "/kx/environments/{environmentId}",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the kdb environment."),
    }),
    handler: (input, client) => client.getKxEnvironment(input),
  }),
  defineTool({
    name: "UpdateKxEnvironment",
    description: "Updates the name or description of a kdb environment.",
    method: "PUT",
    path: "/kx/environments/{environmentId}",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the kdb environment."),
      name: nameSchema("Environment").optional(),
      description: z.string().min(1).max(1000).optional().describe("Description of the environment."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateKxEnvironment(input),
  }),
  defineTool({
    name: "DeleteKxUser",
    description: "Deletes a user from the specified kdb environment.",
    method: "DELETE",
    path: "/kx/environments/{environmentId}/users/{userName}",
    inputSchema: z.object({
      userName: z
        .string()
        .min(1)
        .max(50)
        .regex(/^[0-9A-Za-z_-]{1,50}$/)
        .describe("Unique identifier of the user."),
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the kdb environment."),
    }),
    handler: (input, client) => client.deleteKxUser(input),
  }),
  defineTool({
    name: "GetKxUser",
    description: "Retrieves information about a kdb user.",
    method: "GET",
    path: "/kx/environments/{environmentId}/users/{userName}",
    inputSchema: z.object({
      userName: z
        .string()
        .min(1)
        .max(50)
        .regex(/^[0-9A-Za-z_-]{1,50}$/)
        .describe("Unique identifier of the user."),
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the kdb environment."),
    }),
    handler: (input, client) => client.getKxUser(input),
  }),
  defineTool({
    name: "UpdateKxUser",
    description: "Updates the IAM role associated with a kdb user.",
    method: "PUT",
    path: "/kx/environments/{environmentId}/users/{userName}",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the kdb environment."),
      userName: z
        .string()
        .min(1)
        .max(50)
        .regex(/^[0-9A-Za-z_-]{1,50}$/)
        .describe("Unique identifier of the user."),
      iamRole: z
        .string()
        .min(20)
        .max(2048)
        .regex(/^arn:aws[a-z-]*:iam::\d{12}:role\/?[a-zA-Z_0-9+=,.@\-_/]+$/)
        .describe("IAM role ARN associated with the user."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateKxUser(input),
  }),
  defineTool({
    name: "GetKxChangeset",
    description: "Returns information about a kdb changeset.",
    method: "GET",
    path: "/kx/environments/{environmentId}/databases/{databaseName}/changesets/{changesetId}",
    inputSchema: z.object({
      environmentId: idSchema,
      databaseName: nameSchema("Database"),
      changesetId: z.string().min(1).max(26).describe("Identifier of the changeset."),
    }),
    handler: (input, client) => client.getKxChangeset(input),
  }),
  defineTool({
    name: "GetKxConnectionString",
    description: "Retrieves a connection string for a user to connect to a kdb cluster.",
    method: "GET",
    path: "/kx/environments/{environmentId}/connectionString#userArn&clusterName",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the kdb environment."),
      userArn: z
        .string()
        .min(20)
        .max(2048)
        .describe("ARN identifying the user requesting the connection string."),
      clusterName: nameSchema("Cluster"),
    }),
    handler: (input, client) => client.getKxConnectionString(input),
  }),
  defineTool({
    name: "GetKxDatabase",
    description: "Returns database information for the specified environment ID.",
    method: "GET",
    path: "/kx/environments/{environmentId}/databases/{databaseName}",
    inputSchema: z.object({
      environmentId: idSchema,
      databaseName: nameSchema("Database"),
    }),
    handler: (input, client) => client.getKxDatabase(input),
  }),
  defineTool({
    name: "UpdateKxDatabase",
    description: "Updates the description of a kdb database.",
    method: "PUT",
    path: "/kx/environments/{environmentId}/databases/{databaseName}",
    inputSchema: z.object({
      environmentId: idSchema,
      databaseName: nameSchema("Database"),
      description: z
        .string()
        .min(1)
        .max(1000)
        .optional()
        .describe("Description of the database."),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) => client.updateKxDatabase(input),
  }),
  defineTool({
    name: "ListKxClusterNodes",
    description: "Lists all the nodes in a kdb cluster.",
    method: "GET",
    path: "/kx/environments/{environmentId}/clusters/{clusterName}/nodes",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(32)
        .regex(/^[a-z0-9]+$/)
        .describe("Identifier of the kdb environment."),
      clusterName: nameSchema("Cluster"),
      nextToken: paginationTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listKxClusterNodes(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags attached to a FinSpace resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: z
        .string()
        .min(20)
        .max(2048)
        .describe("Amazon Resource Name of the resource whose tags are listed."),
    }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds metadata tags to a FinSpace resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: z
        .string()
        .min(20)
        .max(2048)
        .describe("Amazon Resource Name of the resource to tag."),
      tags: tagMapSchema,
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes metadata tags from a FinSpace resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: z
        .string()
        .min(20)
        .max(2048)
        .describe("Amazon Resource Name of the resource to untag."),
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(50)
        .describe("Tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateKxClusterDatabases",
    description: "Updates the databases mounted on a kdb cluster, including cached partitions.",
    method: "PUT",
    path: "/kx/environments/{environmentId}/clusters/{clusterName}/configuration/databases",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(32)
        .regex(/^[a-z0-9]+$/)
        .describe("Identifier of the kdb environment."),
      clusterName: nameSchema("Cluster"),
      clientToken: clientTokenSchema.optional(),
      databases: z
        .array(databaseConfigurationSchema)
        .describe("Structure of the databases mounted on the cluster."),
    }),
    handler: (input, client) => client.updateKxClusterDatabases(input),
  }),
  defineTool({
    name: "UpdateKxEnvironmentNetwork",
    description: "Updates the network of a kdb environment with a transit gateway attachment.",
    method: "PUT",
    path: "/kx/environments/{environmentId}/network",
    inputSchema: z.object({
      environmentId: z
        .string()
        .min(1)
        .max(26)
        .regex(/^[a-zA-Z0-9]{1,26}$/)
        .describe("Identifier of the kdb environment."),
      transitGatewayConfiguration: transitGatewayConfigurationSchema.optional(),
      customDNSConfiguration: z
        .array(dnsServerSchema)
        .optional()
        .describe("DNS servers used by Route 53 outbound resolvers."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateKxEnvironmentNetwork(input),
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
  client?: FinSpaceClient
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

/** Tag map type, re-exported for tool consumers. */
export type FinSpaceTagMap = TagMap;
/** Idempotency token type, re-exported for tool consumers. */
export type FinSpaceClientToken = ClientToken;
