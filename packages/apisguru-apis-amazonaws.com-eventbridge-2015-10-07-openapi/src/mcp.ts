/**
 * Semantic MCP server for Amazon EventBridge (2015-10-07).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  EventBridgeClient,
  SERVICE_TARGET_PREFIX,
  type DescribeRuleRequest,
  type JsonObject,
  type ListRulesRequest,
  type ListTagsForResourceRequest,
  type PutEventsRequest,
  type PutPartnerEventsRequest,
  type PutRuleRequest,
  type PutTargetsRequest,
  type RemoveTargetsRequest,
  type TagResourceRequest,
  type TestEventPatternRequest,
  type UntagResourceRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("Amazon Resource Name of an EventBridge resource.");

const eventBusNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[/.-_A-Za-z0-9]+$/)
  .describe("Name of an event bus, for example `default` or `orders-bus`.");

const eventBusNameOrArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("Name or ARN of an event bus; omit it to address the default event bus.");

const ruleNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[.-_A-Za-z0-9]+$/)
  .describe("Name of a rule, for example `nightly-snapshot`.");

const eventSourceNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Name of a partner event source in the form partner_name/event_namespace/event_name.");

const accountIdSchema = z
  .string()
  .regex(/^\d{12}$/)
  .describe("Twelve digit Amazon Web Services account ID.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque pagination token returned by a previous call.");

const limitMax100Schema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in one page (1-100).");

const namePrefixSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Only resources whose name starts with this prefix are returned.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("A key-value pair associated with an EventBridge resource.");

const tagListSchema = z
  .array(tagSchema)
  .min(1)
  .max(50)
  .describe("One or more tags to apply to the resource.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Keys of the tags to remove.");

const booleanSchema = z.boolean();

const eventPatternSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe('Event pattern as a JSON string, for example {"source":["aws.ec2"]}.');

const scheduleExpressionSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Schedule expression, for example `rate(5 minutes)` or `cron(0 20 * * ? *)`.");

const ruleStateSchema = z
  .enum(["ENABLED", "DISABLED"])
  .describe("Whether the rule is enabled or disabled.");

const ruleDescriptionSchema = z
  .string()
  .max(512)
  .describe("Human readable description of the rule.");

const roleArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("ARN of the IAM role used for target invocation.");

const timestampSchema = z.string().describe("Timestamp in RFC 3339 date-time format.");

const archiveNameSchema = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[.-_A-Za-z0-9]+$/)
  .describe("Name of an archive.");

const apiDestinationNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[.-_A-Za-z0-9]+$/)
  .describe("Name of an API destination.");

const connectionNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[.-_A-Za-z0-9]+$/)
  .describe("Name of a connection.");

const replayNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[.-_A-Za-z0-9]+$/)
  .describe("Name of a replay.");

const endpointNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[.-_A-Za-z0-9]+$/)
  .describe("Name of a global endpoint.");

const httpMethodSchema = z
  .enum(["POST", "GET", "HEAD", "OPTIONS", "PUT", "PATCH", "DELETE"])
  .describe("HTTP method used to invoke the API destination endpoint.");

const invocationEndpointSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("HTTPS URL of the API destination invocation endpoint.");

const connectionStateSchema = z
  .enum([
    "CREATING",
    "UPDATING",
    "DELETING",
    "AUTHORIZED",
    "DEAUTHORIZED",
    "AUTHORIZING",
    "DEAUTHORIZING",
  ])
  .describe("Lifecycle state of a connection.");

const archiveStateSchema = z
  .enum(["ENABLED", "DISABLED", "CREATING", "UPDATING", "CREATE_FAILED", "UPDATE_FAILED"])
  .describe("Lifecycle state of an archive.");

const replayStateSchema = z
  .enum(["STARTING", "RUNNING", "CANCELLING", "COMPLETED", "CANCELLED", "FAILED"])
  .describe("Lifecycle state of a replay.");

const homeRegionSchema = z
  .string()
  .min(9)
  .max(20)
  .regex(/^[-a-z0-9]+$/)
  .describe("Primary Region of the endpoint, for example `us-east-1`.");

const retentionDaysSchema = z
  .number()
  .int()
  .min(0)
  .describe("Number of days to retain events; 0 retains them indefinitely.");

const statementIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-_]+$/)
  .describe("Identifier of the permission statement.");

const principalSchema = z
  .string()
  .min(1)
  .max(12)
  .regex(/^(\d{12}|\*)$/)
  .describe("Twelve digit account ID, or `*` for any account.");

const actionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^events:[a-zA-Z]+$/)
  .describe("Action the other account is allowed to perform, for example `events:PutEvents`.");

const conditionSchema = z
  .object({
    Type: z.string().describe("Type of condition; currently only `StringEquals`."),
    Key: z.string().describe("Key of the condition; currently only `aws:PrincipalOrgID`."),
    Value: z.string().describe("Value of the condition, an organization ID."),
  })
  .describe("Condition limiting a permission to matching accounts.");

const targetSchema = z
  .object({
    Id: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[.-_A-Za-z0-9]+$/)
      .describe("Identifier of the target within the rule."),
    Arn: arnSchema.describe("ARN of the resource to invoke."),
    RoleArn: roleArnSchema.optional(),
    Input: z.string().max(8192).optional().describe("Constant JSON input passed to the target."),
    InputPath: z.string().max(256).optional().describe("JSONPath extracting part of the event."),
  })
  .describe("A resource that is invoked when the rule is triggered.");

const targetListSchema = z
  .array(targetSchema)
  .min(1)
  .max(100)
  .describe("Targets to add to or update on the rule.");

const targetIdListSchema = z
  .array(z.string().min(1).max(64))
  .min(1)
  .max(100)
  .describe("IDs of the targets to remove from the rule.");

const putEventsEntrySchema = z
  .object({
    Time: timestampSchema.optional(),
    Source: z.string().describe("Source of the event, for example `com.example.orders`."),
    Resources: z.array(z.string().max(2048)).optional(),
    DetailType: z.string().describe("Free-form string describing the detail payload."),
    Detail: z.string().describe("JSON object serialized as a string."),
    EventBusName: z.string().optional().describe("Event bus that receives the event."),
    TraceHeader: z.string().min(1).max(500).optional(),
  })
  .describe("Represents an event to be submitted.");

const putPartnerEventsEntrySchema = z
  .object({
    Time: timestampSchema.optional(),
    Source: eventSourceNameSchema.optional(),
    Resources: z.array(z.string().max(2048)).optional(),
    DetailType: z.string().optional(),
    Detail: z.string().optional(),
  })
  .describe("The details about an event generated by an SaaS partner.");

const replayDestinationSchema = z
  .object({
    Arn: arnSchema.describe("ARN of the event bus that receives replayed events."),
    FilterArns: z.array(arnSchema).optional().describe("ARNs of rules to replay events to."),
  })
  .describe("Destination of a replay.");

const routingConfigSchema = z
  .object({
    FailoverConfig: z
      .object({
        Primary: z.object({ HealthCheck: z.string().max(1600) }),
        Secondary: z.object({ Route: z.string().min(9).max(20) }),
      })
      .describe("What triggers failover and where events go when it happens."),
  })
  .describe("Routing configuration of a global endpoint.");

const replicationConfigSchema = z
  .object({ State: z.enum(["ENABLED", "DISABLED"]).optional() })
  .describe("Whether events are replicated to the secondary Region.");

const endpointEventBusListSchema = z
  .array(z.object({ EventBusArn: arnSchema }))
  .min(2)
  .max(2)
  .describe("The two event buses used by the endpoint, one per Region.");

const connectionAuthorizationTypeSchema = z
  .enum(["BASIC", "OAUTH_CLIENT_CREDENTIALS", "API_KEY"])
  .describe("Authorization type used by a connection.");

const httpParametersSchema = z
  .object({
    HeaderParameters: z.array(z.object({ Key: z.string(), Value: z.string() })).optional(),
    QueryStringParameters: z.array(z.object({ Key: z.string(), Value: z.string() })).optional(),
    BodyParameters: z.array(z.object({ Key: z.string(), Value: z.string() })).optional(),
  })
  .describe("Additional HTTP parameters sent with an invocation.");

const authParametersSchema = z
  .object({
    BasicAuthParameters: z
      .object({ Username: z.string(), Password: z.string() })
      .optional()
      .describe("Basic authorization parameters."),
    OAuthParameters: z
      .object({
        ClientParameters: z.object({ ClientID: z.string(), ClientSecret: z.string() }),
        AuthorizationEndpoint: z.string(),
        HttpMethod: z.enum(["GET", "POST", "PUT"]),
        OAuthHttpParameters: httpParametersSchema.optional(),
      })
      .optional()
      .describe("OAuth authorization parameters."),
    ApiKeyAuthParameters: z
      .object({ ApiKeyName: z.string(), ApiKeyValue: z.string() })
      .optional()
      .describe("API key authorization parameters."),
    InvocationHttpParameters: httpParametersSchema
      .optional()
      .describe("Additional parameters sent with every invocation."),
  })
  .describe("Authorization parameters of a connection.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: EventBridgeClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EventBridgeClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly schema: S;
  readonly run: (input: z.infer<S>, client: EventBridgeClient) => Promise<unknown>;
}

let sharedClient: EventBridgeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EventBridgeClient {
  if (sharedClient === null) {
    sharedClient = new EventBridgeClient();
  }
  return sharedClient;
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: targetPath(spec.name),
    inputSchema: spec.schema,
    handler: (input: unknown, client?: EventBridgeClient): Promise<unknown> => {
      const parsed = spec.schema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.run(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "ActivateEventSource",
    description: "Activates a partner event source that has been deactivated.",
    schema: z.object({ Name: eventSourceNameSchema }),
    run: (input, client) => client.activateEventSource(input as JsonObject),
  }),
  defineTool({
    name: "CancelReplay",
    description: "Cancels the specified replay.",
    schema: z.object({ ReplayName: replayNameSchema }),
    run: (input, client) => client.cancelReplay(input as JsonObject),
  }),
  defineTool({
    name: "CreateApiDestination",
    description: "Creates an API destination, an HTTP invocation endpoint used as a target for events.",
    schema: z.object({
      Name: apiDestinationNameSchema,
      Description: z.string().max(512).optional().describe("Description of the API destination."),
      ConnectionArn: arnSchema.describe("ARN of the connection used for the API destination."),
      InvocationEndpoint: invocationEndpointSchema,
      HttpMethod: httpMethodSchema,
      InvocationRateLimitPerSecond: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Maximum number of requests per second sent to the endpoint."),
    }),
    run: (input, client) => client.createApiDestination(input as JsonObject),
  }),
  defineTool({
    name: "CreateArchive",
    description: "Creates an archive of events with the specified settings.",
    schema: z.object({
      ArchiveName: archiveNameSchema,
      EventSourceArn: arnSchema.describe("ARN of the event bus that sends events to the archive."),
      Description: z.string().max(512).optional(),
      EventPattern: eventPatternSchema.optional(),
      RetentionDays: retentionDaysSchema.optional(),
    }),
    run: (input, client) => client.createArchive(input as JsonObject),
  }),
  defineTool({
    name: "CreateConnection",
    description: "Creates a connection defining the authorization used by an API destination.",
    schema: z.object({
      Name: connectionNameSchema,
      Description: z.string().max(512).optional(),
      AuthorizationType: connectionAuthorizationTypeSchema,
      AuthParameters: authParametersSchema,
    }),
    run: (input, client) => client.createConnection(input as JsonObject),
  }),
  defineTool({
    name: "CreateEndpoint",
    description: "Creates a global endpoint that makes an application regional-fault tolerant.",
    schema: z.object({
      Name: endpointNameSchema,
      Description: z.string().max(512).optional(),
      RoutingConfig: routingConfigSchema,
      ReplicationConfig: replicationConfigSchema.optional(),
      EventBuses: endpointEventBusListSchema,
      RoleArn: roleArnSchema.optional(),
    }),
    run: (input, client) => client.createEndpoint(input as JsonObject),
  }),
  defineTool({
    name: "CreateEventBus",
    description: "Creates a new custom or partner event bus within your account.",
    schema: z.object({
      Name: eventBusNameSchema,
      EventSourceName: eventSourceNameSchema
        .optional()
        .describe("Partner event source matched with the new partner event bus."),
      Tags: tagListSchema.optional(),
    }),
    run: (input, client) => client.createEventBus(input as JsonObject),
  }),
  defineTool({
    name: "CreatePartnerEventSource",
    description: "Creates a partner event source; called by SaaS partners.",
    schema: z.object({
      Name: eventSourceNameSchema,
      Account: accountIdSchema.describe("Account allowed to create a matching partner event bus."),
    }),
    run: (input, client) => client.createPartnerEventSource(input as JsonObject),
  }),
  defineTool({
    name: "DeactivateEventSource",
    description: "Temporarily stops receiving events from a partner event source.",
    schema: z.object({ Name: eventSourceNameSchema }),
    run: (input, client) => client.deactivateEventSource(input as JsonObject),
  }),
  defineTool({
    name: "DeauthorizeConnection",
    description: "Removes all authorization parameters from a connection.",
    schema: z.object({ Name: connectionNameSchema }),
    run: (input, client) => client.deauthorizeConnection(input as JsonObject),
  }),
  defineTool({
    name: "DeleteApiDestination",
    description: "Deletes the specified API destination.",
    schema: z.object({ Name: apiDestinationNameSchema }),
    run: (input, client) => client.deleteApiDestination(input as JsonObject),
  }),
  defineTool({
    name: "DeleteArchive",
    description: "Deletes the specified archive.",
    schema: z.object({ ArchiveName: archiveNameSchema }),
    run: (input, client) => client.deleteArchive(input as JsonObject),
  }),
  defineTool({
    name: "DeleteConnection",
    description: "Deletes a connection.",
    schema: z.object({ Name: connectionNameSchema }),
    run: (input, client) => client.deleteConnection(input as JsonObject),
  }),
  defineTool({
    name: "DeleteEndpoint",
    description: "Deletes an existing global endpoint.",
    schema: z.object({ Name: endpointNameSchema }),
    run: (input, client) => client.deleteEndpoint(input as JsonObject),
  }),
  defineTool({
    name: "DeleteEventBus",
    description: "Deletes the specified custom or partner event bus.",
    schema: z.object({ Name: eventBusNameSchema }),
    run: (input, client) => client.deleteEventBus(input as JsonObject),
  }),
  defineTool({
    name: "DeletePartnerEventSource",
    description: "Deletes a partner event source; called by SaaS partners.",
    schema: z.object({ Name: eventSourceNameSchema, Account: accountIdSchema }),
    run: (input, client) => client.deletePartnerEventSource(input as JsonObject),
  }),
  defineTool({
    name: "DeleteRule",
    description: "Deletes the specified rule after its targets have been removed.",
    schema: z.object({
      Name: ruleNameSchema,
      EventBusName: eventBusNameOrArnSchema.optional(),
      Force: booleanSchema.optional().describe("Required to delete a managed rule."),
    }),
    run: (input, client) => client.deleteRule(input as JsonObject),
  }),
  defineTool({
    name: "DescribeApiDestination",
    description: "Retrieves details about an API destination.",
    schema: z.object({ Name: apiDestinationNameSchema }),
    run: (input, client) => client.describeApiDestination(input as JsonObject),
  }),
  defineTool({
    name: "DescribeArchive",
    description: "Retrieves details about an archive.",
    schema: z.object({ ArchiveName: archiveNameSchema }),
    run: (input, client) => client.describeArchive(input as JsonObject),
  }),
  defineTool({
    name: "DescribeConnection",
    description: "Retrieves details about a connection.",
    schema: z.object({ Name: connectionNameSchema }),
    run: (input, client) => client.describeConnection(input as JsonObject),
  }),
  defineTool({
    name: "DescribeEndpoint",
    description: "Gets information about an existing global endpoint.",
    schema: z.object({ Name: endpointNameSchema, HomeRegion: homeRegionSchema.optional() }),
    run: (input, client) => client.describeEndpoint(input as JsonObject),
  }),
  defineTool({
    name: "DescribeEventBus",
    description: "Displays details about an event bus in your account.",
    schema: z.object({ Name: eventBusNameOrArnSchema.optional() }),
    run: (input, client) => client.describeEventBus(input as JsonObject),
  }),
  defineTool({
    name: "DescribeEventSource",
    description: "Lists details about a partner event source shared with your account.",
    schema: z.object({ Name: eventSourceNameSchema }),
    run: (input, client) => client.describeEventSource(input as JsonObject),
  }),
  defineTool({
    name: "DescribePartnerEventSource",
    description: "Lists details about a partner event source created by a partner.",
    schema: z.object({ Name: eventSourceNameSchema }),
    run: (input, client) => client.describePartnerEventSource(input as JsonObject),
  }),
  defineTool({
    name: "DescribeReplay",
    description: "Retrieves details about a replay, including its progress.",
    schema: z.object({ ReplayName: replayNameSchema }),
    run: (input, client) => client.describeReplay(input as JsonObject),
  }),
  defineTool({
    name: "DescribeRule",
    description: "Describes the specified rule.",
    schema: z.object({ Name: ruleNameSchema, EventBusName: eventBusNameOrArnSchema.optional() }),
    run: (input, client) => client.describeRule(input as DescribeRuleRequest),
  }),
  defineTool({
    name: "DisableRule",
    description: "Disables the specified rule.",
    schema: z.object({ Name: ruleNameSchema, EventBusName: eventBusNameOrArnSchema.optional() }),
    run: (input, client) => client.disableRule(input as JsonObject),
  }),
  defineTool({
    name: "EnableRule",
    description: "Enables the specified rule.",
    schema: z.object({ Name: ruleNameSchema, EventBusName: eventBusNameOrArnSchema.optional() }),
    run: (input, client) => client.enableRule(input as JsonObject),
  }),
  defineTool({
    name: "ListApiDestinations",
    description: "Retrieves a list of API destinations in the account in the current Region.",
    schema: z.object({
      NamePrefix: apiDestinationNameSchema.optional(),
      ConnectionArn: arnSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listApiDestinations(input as JsonObject),
  }),
  defineTool({
    name: "ListArchives",
    description: "Lists your archives, optionally filtered by name prefix.",
    schema: z.object({
      NamePrefix: archiveNameSchema.optional(),
      EventSourceArn: arnSchema.optional(),
      State: archiveStateSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listArchives(input as JsonObject),
  }),
  defineTool({
    name: "ListConnections",
    description: "Retrieves a list of connections from the account.",
    schema: z.object({
      NamePrefix: connectionNameSchema.optional(),
      ConnectionState: connectionStateSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listConnections(input as JsonObject),
  }),
  defineTool({
    name: "ListEndpoints",
    description: "Lists the global endpoints associated with this account.",
    schema: z.object({
      NamePrefix: endpointNameSchema.optional(),
      HomeRegion: homeRegionSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listEndpoints(input as JsonObject),
  }),
  defineTool({
    name: "ListEventBuses",
    description: "Lists all event buses in your account, including the default one.",
    schema: z.object({
      NamePrefix: eventBusNameSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listEventBuses(input as JsonObject),
  }),
  defineTool({
    name: "ListEventSources",
    description: "Lists the partner event sources that have been shared with your account.",
    schema: z.object({
      NamePrefix: namePrefixSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listEventSources(input as JsonObject),
  }),
  defineTool({
    name: "ListPartnerEventSourceAccounts",
    description: "Displays the account ID associated with a partner event source name.",
    schema: z.object({
      EventSourceName: eventSourceNameSchema,
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listPartnerEventSourceAccounts(input as JsonObject),
  }),
  defineTool({
    name: "ListPartnerEventSources",
    description: "Lists all partner event source names created by a partner.",
    schema: z.object({
      NamePrefix: namePrefixSchema,
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listPartnerEventSources(input as JsonObject),
  }),
  defineTool({
    name: "ListReplays",
    description: "Lists your replays, optionally filtered by name prefix.",
    schema: z.object({
      NamePrefix: replayNameSchema.optional(),
      State: replayStateSchema.optional(),
      EventSourceArn: arnSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listReplays(input as JsonObject),
  }),
  defineTool({
    name: "ListRuleNamesByTarget",
    description: "Lists the rules in the account that can invoke a specific target.",
    schema: z.object({
      TargetArn: arnSchema,
      EventBusName: eventBusNameOrArnSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listRuleNamesByTarget(input as JsonObject),
  }),
  defineTool({
    name: "ListRules",
    description: "Lists your EventBridge rules, optionally filtered by name prefix.",
    schema: z.object({
      NamePrefix: ruleNameSchema.optional(),
      EventBusName: eventBusNameOrArnSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listRules(input as ListRulesRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Displays the tags associated with an EventBridge resource.",
    schema: z.object({ ResourceARN: arnSchema }),
    run: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ListTargetsByRule",
    description: "Lists the targets assigned to the specified rule.",
    schema: z.object({
      Rule: ruleNameSchema,
      EventBusName: eventBusNameOrArnSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitMax100Schema.optional(),
    }),
    run: (input, client) => client.listTargetsByRule(input as JsonObject),
  }),
  defineTool({
    name: "PutEvents",
    description: "Sends custom events to EventBridge so that they can be matched to rules.",
    schema: z.object({
      Entries: z.array(putEventsEntrySchema).min(1).max(10),
      EndpointId: z.string().max(50).optional().describe("URL subdomain of a global endpoint."),
    }),
    run: (input, client) => client.putEvents(input as PutEventsRequest),
  }),
  defineTool({
    name: "PutPartnerEvents",
    description: "Writes events to a customer partner event bus; used by SaaS partners.",
    schema: z.object({ Entries: z.array(putPartnerEventsEntrySchema).min(1).max(20) }),
    run: (input, client) => client.putPartnerEvents(input as PutPartnerEventsRequest),
  }),
  defineTool({
    name: "PutPermission",
    description: "Permits an account or organization to put events to an event bus.",
    schema: z.object({
      EventBusName: eventBusNameSchema.optional(),
      Action: actionSchema.optional(),
      Principal: principalSchema.optional(),
      StatementId: statementIdSchema.optional(),
      Condition: conditionSchema.optional(),
      Policy: z
        .string()
        .optional()
        .describe("Full permission policy JSON, used instead of the individual fields."),
    }),
    run: (input, client) => client.putPermission(input as JsonObject),
  }),
  defineTool({
    name: "PutRule",
    description: "Creates or updates the specified rule.",
    schema: z.object({
      Name: ruleNameSchema,
      ScheduleExpression: scheduleExpressionSchema.optional(),
      EventPattern: eventPatternSchema.optional(),
      State: ruleStateSchema.optional(),
      Description: ruleDescriptionSchema.optional(),
      RoleArn: roleArnSchema.optional(),
      Tags: tagListSchema.optional(),
      EventBusName: eventBusNameOrArnSchema.optional(),
    }),
    run: (input, client) => client.putRule(input as PutRuleRequest),
  }),
  defineTool({
    name: "PutTargets",
    description: "Adds the specified targets to the specified rule, or updates them.",
    schema: z.object({
      Rule: ruleNameSchema,
      EventBusName: eventBusNameOrArnSchema.optional(),
      Targets: targetListSchema,
    }),
    run: (input, client) => client.putTargets(input as PutTargetsRequest),
  }),
  defineTool({
    name: "RemovePermission",
    description: "Revokes the permission of another account to put events to an event bus.",
    schema: z.object({
      StatementId: statementIdSchema.optional(),
      RemoveAllPermissions: booleanSchema.optional(),
      EventBusName: eventBusNameSchema.optional(),
    }),
    run: (input, client) => client.removePermission(input as JsonObject),
  }),
  defineTool({
    name: "RemoveTargets",
    description: "Removes the specified targets from the specified rule.",
    schema: z.object({
      Rule: ruleNameSchema,
      EventBusName: eventBusNameOrArnSchema.optional(),
      Ids: targetIdListSchema,
      Force: booleanSchema.optional().describe("Required to remove targets from a managed rule."),
    }),
    run: (input, client) => client.removeTargets(input as RemoveTargetsRequest),
  }),
  defineTool({
    name: "StartReplay",
    description: "Starts the specified replay from an archive to a destination event bus.",
    schema: z.object({
      ReplayName: replayNameSchema,
      Description: z.string().max(512).optional(),
      EventSourceArn: arnSchema.describe("ARN of the archive to replay events from."),
      EventStartTime: timestampSchema,
      EventEndTime: timestampSchema,
      Destination: replayDestinationSchema,
    }),
    run: (input, client) => client.startReplay(input as JsonObject),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns one or more tags to the specified EventBridge resource.",
    schema: z.object({ ResourceARN: arnSchema, Tags: tagListSchema }),
    run: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "TestEventPattern",
    description: "Tests whether the specified event pattern matches the provided event.",
    schema: z.object({
      EventPattern: eventPatternSchema,
      Event: z.string().describe("Event in JSON format to test against the pattern."),
    }),
    run: (input, client) => client.testEventPattern(input as TestEventPatternRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified EventBridge resource.",
    schema: z.object({ ResourceARN: arnSchema, TagKeys: tagKeyListSchema }),
    run: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateApiDestination",
    description: "Updates an API destination.",
    schema: z.object({
      Name: apiDestinationNameSchema,
      Description: z.string().max(512).optional(),
      ConnectionArn: arnSchema.optional(),
      InvocationEndpoint: invocationEndpointSchema.optional(),
      HttpMethod: httpMethodSchema.optional(),
      InvocationRateLimitPerSecond: z.number().int().min(1).optional(),
    }),
    run: (input, client) => client.updateApiDestination(input as JsonObject),
  }),
  defineTool({
    name: "UpdateArchive",
    description: "Updates the specified archive.",
    schema: z.object({
      ArchiveName: archiveNameSchema,
      Description: z.string().max(512).optional(),
      EventPattern: eventPatternSchema.optional(),
      RetentionDays: retentionDaysSchema.optional(),
    }),
    run: (input, client) => client.updateArchive(input as JsonObject),
  }),
  defineTool({
    name: "UpdateConnection",
    description: "Updates settings for a connection.",
    schema: z.object({
      Name: connectionNameSchema,
      Description: z.string().max(512).optional(),
      AuthorizationType: connectionAuthorizationTypeSchema.optional(),
      AuthParameters: authParametersSchema.optional(),
    }),
    run: (input, client) => client.updateConnection(input as JsonObject),
  }),
  defineTool({
    name: "UpdateEndpoint",
    description: "Updates an existing global endpoint.",
    schema: z.object({
      Name: endpointNameSchema,
      Description: z.string().max(512).optional(),
      RoutingConfig: routingConfigSchema.optional(),
      ReplicationConfig: replicationConfigSchema.optional(),
      EventBuses: endpointEventBusListSchema.optional(),
      RoleArn: roleArnSchema.optional(),
    }),
    run: (input, client) => client.updateEndpoint(input as JsonObject),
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
  client?: EventBridgeClient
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
