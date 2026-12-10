/**
 * Semantic MCP server for the Amazon Security Lake API (2018-05-10).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  SecurityLakeClient,
  type AccessType,
  type AwsIdentity,
  type AwsLogSourceConfiguration,
  type DataLakeAutoEnableNewAccountConfiguration,
  type DataLakeConfiguration,
  type JsonObject,
  type LogSourceResource,
  type NotificationConfiguration,
  type Tag,
} from "./client";

const regionSchema = z
  .string()
  .regex(/^(af|ap|ca|eu|me|sa|us)-(central|north|(north(?:east|west))|south|south(?:east|west)|east|west)-\d+$/)
  .describe("Amazon Web Services region code, e.g. us-east-1.");

const regionListSchema = z.array(regionSchema).describe("List of Amazon Web Services regions.");

const accountIdSchema = z
  .string()
  .regex(/^[0-9]{12}$/)
  .describe("Twelve digit Amazon Web Services account ID.");

const accountListSchema = z.array(accountIdSchema).max(50).describe("List of Amazon Web Services account IDs.");

const subscriberIdSchema = z
  .string()
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .describe("UUID that identifies a Security Lake subscriber.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:aws:securitylake:/)
  .describe("ARN of a Security Lake resource, e.g. arn:aws:securitylake:us-east-1:123456789012:subscriber/abc.");

const nextTokenSchema = z.string().describe("Opaque pagination token from a previous response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return (1-100).");

const sourceNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Regionally unique name of a log source.");

const sourceVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9\-._]*$/)
  .describe("Version of the source, e.g. 1.0 or latest.");

const awsLogSourceNameSchema = z
  .enum(["ROUTE53", "VPC_FLOW", "SH_FINDINGS", "CLOUD_TRAIL_MGMT", "LAMBDA_EXECUTION", "S3_DATA"])
  .describe("Natively supported Amazon Web Services log source name.");

const awsLogSourceConfigurationSchema: z.ZodType<AwsLogSourceConfiguration> = z
  .object({
    accounts: accountListSchema.optional().describe("Accounts to enable or disable the source for."),
    regions: regionListSchema.describe("Regions where the source is enabled."),
    sourceName: awsLogSourceNameSchema,
    sourceVersion: z
      .string()
      .regex(/^(latest|[0-9]\.[0-9])$/)
      .optional()
      .describe("Version of the source, e.g. 2.0 or latest."),
  })
  .describe("Configuration of one natively supported Amazon Web Services source.");

const tagSchema: z.ZodType<Tag> = z
  .object({
    key: z.string().min(1).max(128).describe("Tag key."),
    value: z.string().max(256).describe("Tag value; may be empty but never null."),
  })
  .describe("One key/value tag.");

const tagListSchema = z.array(tagSchema).max(50).describe("Up to 50 tags.");

const awsIdentitySchema: z.ZodType<AwsIdentity> = z
  .object({
    externalId: z
      .string()
      .min(2)
      .max(1224)
      .regex(/^[\w+=,.@:/-]*$/)
      .describe("External ID used to establish trust with the AWS identity."),
    principal: z
      .string()
      .regex(/^([0-9]{12}|[a-z0-9.\-]*\.(amazonaws|amazon)\.com)$/)
      .describe("AWS identity principal: an account ID or a service principal."),
  })
  .describe("AWS identity used for subscriber or log provider trust.");

const awsLogSourceResourceSchema = z
  .object({
    sourceName: awsLogSourceNameSchema.optional(),
    sourceVersion: z.string().optional().describe("Version of the source."),
  })
  .describe("Natively supported Amazon Web Services log source.");

const customLogSourceResourceSchema = z
  .object({
    attributes: z
      .object({
        crawlerArn: z.string().optional().describe("ARN of the Glue crawler."),
        databaseArn: z.string().optional().describe("ARN of the Glue database."),
        tableArn: z.string().optional().describe("ARN of the Glue table."),
      })
      .optional()
      .describe("Attributes of the custom source."),
    provider: z
      .object({
        location: z.string().optional().describe("S3 location of the custom source partition."),
        roleArn: z.string().optional().describe("IAM role ARN used by the log provider."),
      })
      .optional()
      .describe("Details of the log provider."),
    sourceName: sourceNameSchema.optional(),
    sourceVersion: sourceVersionSchema.optional(),
  })
  .describe("Third-party custom log source.");

const logSourceResourceSchema: z.ZodType<LogSourceResource> = z
  .object({
    awsLogSource: awsLogSourceResourceSchema.optional(),
    customLogSource: customLogSourceResourceSchema.optional(),
  })
  .describe("Log source from which events are collected.");

const logSourceResourceListSchema = z
  .array(logSourceResourceSchema)
  .describe("List of log sources.");

const dataLakeConfigurationSchema: z.ZodType<DataLakeConfiguration> = z
  .object({
    encryptionConfiguration: z
      .object({ kmsKeyId: z.string().optional().describe("KMS key used to encrypt the data lake.") })
      .optional()
      .describe("Encryption settings of the data lake."),
    lifecycleConfiguration: z
      .object({
        expiration: z
          .object({ days: z.number().int().min(1).optional().describe("Days before data expires.") })
          .optional()
          .describe("Expiration settings."),
        transitions: z
          .array(
            z.object({
              days: z.number().int().min(1).optional().describe("Days before transition."),
              storageClass: z.string().optional().describe("Target S3 storage class."),
            })
          )
          .optional()
          .describe("Storage class transition settings."),
      })
      .optional()
      .describe("Lifecycle settings of the data lake."),
    region: regionSchema.describe("Region that contributes data to the rollup region."),
    replicationConfiguration: z
      .object({
        regions: regionListSchema.optional().describe("Regions replicated to the rollup region."),
        roleArn: z.string().optional().describe("IAM role used for replication."),
      })
      .optional()
      .describe("Replication settings of the data lake."),
  })
  .describe("Configuration of the data lake in one region.");

const autoEnableSchema: z.ZodType<DataLakeAutoEnableNewAccountConfiguration> = z
  .object({
    region: regionSchema.describe("Region automatically enabled for new accounts."),
    sources: z.array(awsLogSourceResourceSchema).describe("Sources automatically enabled for new accounts."),
  })
  .describe("Automatic enablement settings for new organization accounts.");

const notificationConfigurationSchema: z.ZodType<NotificationConfiguration> = z
  .object({
    httpsNotificationConfiguration: z
      .object({
        authorizationApiKeyName: z.string().optional().describe("Key name for the notification subscription."),
        authorizationApiKeyValue: z.string().optional().describe("Key value for the notification subscription."),
        endpoint: z.string().regex(/^https?:\/\/.+$/).describe("HTTPS endpoint of the subscriber."),
        httpMethod: z.enum(["POST", "PUT"]).optional().describe("HTTP method used for notification."),
        targetRoleArn: z.string().regex(/^arn:.*$/).describe("ARN of the EventBridge API destination IAM role."),
      })
      .optional()
      .describe("HTTPS subscriber notification settings."),
    sqsNotificationConfiguration: z
      .object({})
      .describe("SQS subscriber notification settings (no fields)."),
  })
  .describe("Notification configuration of a subscriber.");

const accessTypeSchema: z.ZodType<AccessType> = z
  .enum(["LAKEFORMATION", "S3"])
  .describe("Access type granted to the subscriber.");

const subscriberResourceSchema = z
  .object({
    subscriberId: subscriberIdSchema,
    subscriberName: z.string().describe("Name of the subscriber."),
    subscriberArn: z.string().optional().describe("ARN of the subscriber."),
  })
  .passthrough();

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SecurityLakeClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SecurityLakeClient) => Promise<unknown>;
}

let sharedClient: SecurityLakeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SecurityLakeClient {
  if (sharedClient === null) {
    sharedClient = new SecurityLakeClient();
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
    handler: (input: unknown, client?: SecurityLakeClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateAwsLogSource",
    description: "Adds a natively supported Amazon Web Service as an Amazon Security Lake source.",
    method: "POST",
    path: "/v1/datalake/logsources/aws",
    inputSchema: z.object({
      sources: z
        .array(awsLogSourceConfigurationSchema)
        .max(50)
        .describe("Natively supported services to add as sources."),
    }),
    handler: (input, client) => client.createAwsLogSource(input),
  }),
  defineTool({
    name: "CreateCustomLogSource",
    description: "Adds a third-party custom source in Amazon Security Lake.",
    method: "POST",
    path: "/v1/datalake/logsources/custom",
    inputSchema: z.object({
      configuration: z
        .object({
          crawlerConfiguration: z
            .object({ roleArn: z.string().regex(/^arn:.*$/).describe("ARN of the Glue crawler IAM role.") })
            .describe("Glue crawler configuration."),
          providerIdentity: awsIdentitySchema,
        })
        .optional()
        .describe("Configuration of the third-party custom source."),
      eventClasses: z.array(z.string()).optional().describe("OCSF event classes the source sends."),
      sourceName: sourceNameSchema,
      sourceVersion: sourceVersionSchema.optional(),
    }),
    handler: (input, client) => client.createCustomLogSource(input),
  }),
  defineTool({
    name: "CreateDataLake",
    description: "Initializes an Amazon Security Lake instance with the provided configuration.",
    method: "POST",
    path: "/v1/datalake",
    inputSchema: z.object({
      configurations: z.array(dataLakeConfigurationSchema).describe("Regions that contribute data."),
      metaStoreManagerRoleArn: z
        .string()
        .regex(/^arn:.*$/)
        .describe("ARN of the role used to create and update the Glue table."),
      tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createDataLake(input),
  }),
  defineTool({
    name: "UpdateDataLake",
    description: "Updates where security data is stored and for how long.",
    method: "PUT",
    path: "/v1/datalake",
    inputSchema: z.object({
      configurations: z.array(dataLakeConfigurationSchema).describe("Regions that contribute data."),
    }),
    handler: (input, client) => client.updateDataLake(input),
  }),
  defineTool({
    name: "CreateDataLakeExceptionSubscription",
    description: "Creates the notification subscription for data lake exceptions.",
    method: "POST",
    path: "/v1/datalake/exceptions/subscription",
    inputSchema: z.object({
      exceptionTimeToLive: z.number().int().min(1).optional().describe("Expiration period in days."),
      notificationEndpoint: z.string().describe("Account that receives exception notifications."),
      subscriptionProtocol: z.string().regex(/^[a-z\-]*$/).describe("Subscription protocol, e.g. sqs or https."),
    }),
    handler: (input, client) => client.createDataLakeExceptionSubscription(input),
  }),
  defineTool({
    name: "DeleteDataLakeExceptionSubscription",
    description: "Deletes the notification subscription for data lake exceptions.",
    method: "DELETE",
    path: "/v1/datalake/exceptions/subscription",
    inputSchema: z.object({}),
    handler: (_input, client) => client.deleteDataLakeExceptionSubscription(),
  }),
  defineTool({
    name: "GetDataLakeExceptionSubscription",
    description: "Retrieves the details of exception notifications for the account.",
    method: "GET",
    path: "/v1/datalake/exceptions/subscription",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getDataLakeExceptionSubscription(),
  }),
  defineTool({
    name: "UpdateDataLakeExceptionSubscription",
    description: "Updates the notification subscription for data lake exceptions.",
    method: "PUT",
    path: "/v1/datalake/exceptions/subscription",
    inputSchema: z.object({
      exceptionTimeToLive: z.number().int().min(1).optional().describe("Time-to-live of exception messages."),
      notificationEndpoint: z.string().describe("Account subscribed to exception notifications."),
      subscriptionProtocol: z.string().regex(/^[a-z\-]*$/).describe("Subscription protocol."),
    }),
    handler: (input, client) => client.updateDataLakeExceptionSubscription(input),
  }),
  defineTool({
    name: "CreateDataLakeOrganizationConfiguration",
    description: "Automatically enables Security Lake for new member accounts in the organization.",
    method: "POST",
    path: "/v1/datalake/organization/configuration",
    inputSchema: z.object({
      autoEnableNewAccount: z
        .array(autoEnableSchema)
        .describe("Configuration applied to new accounts in the organization."),
    }),
    handler: (input, client) => client.createDataLakeOrganizationConfiguration(input),
  }),
  defineTool({
    name: "GetDataLakeOrganizationConfiguration",
    description: "Retrieves the configuration applied to accounts added to the organization.",
    method: "GET",
    path: "/v1/datalake/organization/configuration",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getDataLakeOrganizationConfiguration(),
  }),
  defineTool({
    name: "CreateSubscriber",
    description: "Creates a subscription permission for accounts already enabled in Security Lake.",
    method: "POST",
    path: "/v1/subscribers",
    inputSchema: z.object({
      accessTypes: z.array(accessTypeSchema).optional(),
      sources: logSourceResourceListSchema,
      subscriberDescription: z
        .string()
        .regex(/^[\\\w\s\-_:/,.@=+]*$/)
        .optional()
        .describe("Description of the subscriber."),
      subscriberIdentity: awsIdentitySchema,
      subscriberName: z.string().max(64).describe("Name of the subscriber account."),
      tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createSubscriber(input),
  }),
  defineTool({
    name: "ListSubscribers",
    description: "Lists all subscribers for the Security Lake account.",
    method: "GET",
    path: "/v1/subscribers",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listSubscribers(input),
  }),
  defineTool({
    name: "CreateSubscriberNotification",
    description: "Notifies the subscriber when new data is written for the sources it consumes.",
    method: "POST",
    path: "/v1/subscribers/{subscriberId}/notification",
    inputSchema: z.object({
      subscriberId: subscriberIdSchema,
      configuration: notificationConfigurationSchema,
    }),
    handler: (input, client) => client.createSubscriberNotification(input),
  }),
  defineTool({
    name: "DeleteSubscriberNotification",
    description: "Deletes the notification configuration of one subscriber.",
    method: "DELETE",
    path: "/v1/subscribers/{subscriberId}/notification",
    inputSchema: z.object({ subscriberId: subscriberIdSchema }),
    handler: (input, client) => client.deleteSubscriberNotification(input),
  }),
  defineTool({
    name: "UpdateSubscriberNotification",
    description: "Updates the notification method for a subscription.",
    method: "PUT",
    path: "/v1/subscribers/{subscriberId}/notification",
    inputSchema: z.object({
      subscriberId: subscriberIdSchema,
      configuration: notificationConfigurationSchema,
    }),
    handler: (input, client) => client.updateSubscriberNotification(input),
  }),
  defineTool({
    name: "DeleteAwsLogSource",
    description: "Removes a natively supported Amazon Web Service as a Security Lake source.",
    method: "POST",
    path: "/v1/datalake/logsources/aws/delete",
    inputSchema: z.object({
      sources: z
        .array(awsLogSourceConfigurationSchema)
        .max(50)
        .describe("Natively supported services to remove as sources."),
    }),
    handler: (input, client) => client.deleteAwsLogSource(input),
  }),
  defineTool({
    name: "DeleteCustomLogSource",
    description: "Removes a custom log source from Amazon Security Lake.",
    method: "DELETE",
    path: "/v1/datalake/logsources/custom/{sourceName}",
    inputSchema: z.object({
      sourceName: sourceNameSchema,
      sourceVersion: sourceVersionSchema.optional(),
    }),
    handler: (input, client) => client.deleteCustomLogSource(input),
  }),
  defineTool({
    name: "DeleteDataLake",
    description: "Disables Security Lake in the specified regions.",
    method: "POST",
    path: "/v1/datalake/delete",
    inputSchema: z.object({ regions: regionListSchema.describe("Regions where Security Lake is enabled.") }),
    handler: (input, client) => client.deleteDataLake(input),
  }),
  defineTool({
    name: "DeleteDataLakeOrganizationConfiguration",
    description: "Turns off automatic enablement of Security Lake for new member accounts.",
    method: "POST",
    path: "/v1/datalake/organization/configuration/delete",
    inputSchema: z.object({
      autoEnableNewAccount: z
        .array(autoEnableSchema)
        .describe("Configuration to turn off for new accounts in the organization."),
    }),
    handler: (input, client) => client.deleteDataLakeOrganizationConfiguration(input),
  }),
  defineTool({
    name: "DeleteSubscriber",
    description: "Deletes a subscriber and all of its notification settings.",
    method: "DELETE",
    path: "/v1/subscribers/{subscriberId}",
    inputSchema: z.object({ subscriberId: subscriberIdSchema }),
    handler: (input, client) => client.deleteSubscriber(input),
  }),
  defineTool({
    name: "GetSubscriber",
    description: "Retrieves the subscription information for one subscriber.",
    method: "GET",
    path: "/v1/subscribers/{subscriberId}",
    inputSchema: z.object({ subscriberId: subscriberIdSchema }),
    handler: (input, client) => client.getSubscriber(input),
  }),
  defineTool({
    name: "UpdateSubscriber",
    description: "Updates an existing subscription for the given account.",
    method: "PUT",
    path: "/v1/subscribers/{subscriberId}",
    inputSchema: z.object({
      subscriberId: subscriberIdSchema,
      sources: logSourceResourceListSchema.optional(),
      subscriberDescription: z.string().optional().describe("Description of the subscriber."),
      subscriberIdentity: awsIdentitySchema.optional(),
      subscriberName: z.string().max(64).optional().describe("Name of the subscriber."),
    }),
    handler: (input, client) => client.updateSubscriber(input),
  }),
  defineTool({
    name: "DeregisterDataLakeDelegatedAdministrator",
    description: "Deletes the delegated administrator account for the organization.",
    method: "DELETE",
    path: "/v1/datalake/delegate",
    inputSchema: z.object({}),
    handler: (_input, client) => client.deregisterDataLakeDelegatedAdministrator(),
  }),
  defineTool({
    name: "RegisterDataLakeDelegatedAdministrator",
    description: "Designates the delegated administrator account for the organization.",
    method: "POST",
    path: "/v1/datalake/delegate",
    inputSchema: z.object({ accountId: z.string().describe("Account ID of the delegated administrator.") }),
    handler: (input, client) => client.registerDataLakeDelegatedAdministrator(input),
  }),
  defineTool({
    name: "GetDataLakeSources",
    description: "Retrieves a snapshot of the region with enabled accounts and sources.",
    method: "POST",
    path: "/v1/datalake/sources",
    inputSchema: z.object({
      accounts: accountListSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.getDataLakeSources(input),
  }),
  defineTool({
    name: "ListDataLakeExceptions",
    description: "Lists the Security Lake exceptions for the account.",
    method: "POST",
    path: "/v1/datalake/exceptions",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      regions: regionListSchema.optional(),
    }),
    handler: (input, client) => client.listDataLakeExceptions(input),
  }),
  defineTool({
    name: "ListDataLakes",
    description: "Retrieves the Security Lake configuration for the specified regions.",
    method: "GET",
    path: "/v1/datalakes",
    inputSchema: z.object({ regions: regionListSchema.optional() }),
    handler: (input, client) => client.listDataLakes(input),
  }),
  defineTool({
    name: "ListLogSources",
    description: "Retrieves the log sources in the current region.",
    method: "POST",
    path: "/v1/datalake/logsources/list",
    inputSchema: z.object({
      accounts: accountListSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      regions: regionListSchema.optional(),
      sources: logSourceResourceListSchema.optional(),
    }),
    handler: (input, client) => client.listLogSources(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Retrieves the tags associated with a Security Lake resource.",
    method: "GET",
    path: "/v1/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or updates tags on a Security Lake resource.",
    method: "POST",
    path: "/v1/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from a Security Lake resource.",
    method: "DELETE",
    path: "/v1/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).min(1).max(50).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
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
  client?: SecurityLakeClient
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

/** Subscriber resource shape, re-exported for tool consumers. */
export type McpSubscriber = z.infer<typeof subscriberResourceSchema>;
