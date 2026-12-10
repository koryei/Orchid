/**
 * Semantic MCP server for the Amazon Route 53 API (2013-04-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  Route53Client,
  type ChangeBatch,
  type HealthCheckConfig,
  type HostedZoneConfig,
  type JsonObject,
  type RRType,
  type ResourceRecordSet,
  type Tag,
  type TagResourceType,
  type VPC,
  type VPCRegion,
} from "./client";

const hostedZoneIdSchema = z
  .string()
  .min(1)
  .max(32)
  .describe("ID of the hosted zone, e.g. Z1D633PJN98FT9.");

const healthCheckIdSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("ID of the health check, e.g. 12345678-abcd-1234-ef01-1234567890ab.");

const kskNameSchema = z
  .string()
  .min(3)
  .max(128)
  .regex(/^[A-Za-z0-9_]+$/)
  .describe("Name of the key-signing key; letters, numbers and underscores only.");

const dnsNameSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Fully qualified domain name, e.g. example.com. (trailing dot optional).");

const paginationTokenSchema = z
  .string()
  .max(1024)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxItemsSchema = z
  .string()
  .regex(/^\d+$/)
  .describe("Maximum number of items to return, as a decimal string.");

const rrtypeSchema = z
  .enum(["SOA", "A", "TXT", "NS", "CNAME", "MX", "NAPTR", "PTR", "SRV", "SPF", "AAAA", "CAA", "DS"])
  .describe("DNS record type.");

const tagResourceTypeSchema = z
  .enum(["healthcheck", "hostedzone"])
  .describe("Resource kind: healthcheck for health checks, hostedzone for hosted zones.");

const vpcRegionSchema = z.enum([
  "us-east-1",
  "us-east-2",
  "us-west-1",
  "us-west-2",
  "eu-west-1",
  "eu-west-2",
  "eu-west-3",
  "eu-central-1",
  "eu-central-2",
  "ap-east-1",
  "me-south-1",
  "us-gov-west-1",
  "us-gov-east-1",
  "us-iso-east-1",
  "us-iso-west-1",
  "us-isob-east-1",
  "me-central-1",
  "ap-southeast-1",
  "ap-southeast-2",
  "ap-southeast-3",
  "ap-south-1",
  "ap-south-2",
  "ap-northeast-1",
  "ap-northeast-2",
  "ap-northeast-3",
  "eu-north-1",
  "sa-east-1",
  "ca-central-1",
  "cn-north-1",
  "af-south-1",
  "eu-south-1",
  "eu-south-2",
  "ap-southeast-4",
  "il-central-1",
]) as z.ZodType<VPCRegion>;

const vpcSchema: z.ZodType<VPC> = z
  .object({
    VPCRegion: vpcRegionSchema.optional().describe("Region the VPC was created in."),
    VPCId: z.string().max(1024).optional().describe("ID of the Amazon VPC, e.g. vpc-1a2b3c4d."),
  })
  .describe("Amazon VPC to associate with, or disassociate from, a private hosted zone.");

const tagSchema: z.ZodType<Tag> = z
  .object({
    Key: z.string().max(128).optional().describe("Tag key."),
    Value: z.string().max(256).optional().describe("Tag value."),
  })
  .describe("One tag key/value pair.");

const hostedZoneConfigSchema: z.ZodType<HostedZoneConfig> = z
  .object({
    Comment: z.string().max(256).optional().describe("Comment about the hosted zone."),
    PrivateZone: z.boolean().optional().describe("Whether the hosted zone is private."),
  })
  .describe("Optional configuration of a hosted zone.");

const geoLocationSchema = z
  .object({
    ContinentCode: z.string().min(2).max(2).optional().describe("Two-letter continent code."),
    CountryCode: z.string().min(1).max(2).optional().describe("Two-letter ISO 3166-1 country code."),
    SubdivisionCode: z.string().min(1).max(3).optional().describe("Subdivision code, e.g. a US state."),
  })
  .describe("Geolocation routing properties of a record set.");

const aliasTargetSchema = z
  .object({
    HostedZoneId: z.string().min(1).describe("Hosted zone ID of the alias target."),
    DNSName: z.string().min(1).describe("DNS name of the alias target."),
    EvaluateTargetHealth: z.boolean().describe("Whether to evaluate the health of the alias target."),
  })
  .describe("Alias target of a record set.");

const resourceRecordSetSchema: z.ZodType<ResourceRecordSet> = z
  .object({
    Name: z.string().min(1).describe("DNS name of the record set."),
    Type: rrtypeSchema,
    SetIdentifier: z.string().min(1).max(128).optional().describe("Identifier for non-simple routing."),
    Weight: z.number().int().min(0).max(255).optional().describe("Weight for weighted routing."),
    Region: z.string().min(1).max(64).optional().describe("Region for latency routing."),
    GeoLocation: geoLocationSchema.optional(),
    Failover: z.enum(["PRIMARY", "SECONDARY"]).optional().describe("Failover role."),
    MultiValueAnswer: z.boolean().optional().describe("Whether this is a multivalue answer record."),
    TTL: z.number().int().min(0).optional().describe("Time to live, in seconds."),
    ResourceRecords: z
      .array(z.object({ Value: z.string().max(4000).describe("DNS record value.") }))
      .min(1)
      .optional()
      .describe("Values of a non-alias record set."),
    AliasTarget: aliasTargetSchema.optional(),
    HealthCheckId: healthCheckIdSchema.optional(),
    TrafficPolicyInstanceId: z.string().optional().describe("Traffic policy instance that created this record."),
    CidrRoutingConfig: z
      .record(z.string(), z.unknown())
      .optional()
      .describe("CIDR collection and location used for CIDR routing."),
  })
  .describe("One DNS resource record set.");

const changeSchema = z
  .object({
    Action: z.enum(["CREATE", "DELETE", "UPSERT"]).describe("Action to perform on the record set."),
    ResourceRecordSet: resourceRecordSetSchema,
  })
  .describe("One change to apply to a resource record set.");

const changeBatchSchema: z.ZodType<ChangeBatch> = z
  .object({
    Comment: z.string().max(256).optional().describe("Comment about the change batch."),
    Changes: z.array(changeSchema).min(1).describe("Changes in this batch; applied transactionally."),
  })
  .describe("A batch of transactional resource record set changes.");

const healthCheckConfigSchema: z.ZodType<HealthCheckConfig> = z
  .object({
    IPAddress: z.string().max(45).optional().describe("IPv4 or IPv6 address of the endpoint."),
    Port: z.number().int().min(1).max(65535).optional().describe("Port to check."),
    Type: z
      .enum([
        "HTTP",
        "HTTPS",
        "HTTP_STR_MATCH",
        "HTTPS_STR_MATCH",
        "TCP",
        "CALCULATED",
        "CLOUDWATCH_METRIC",
        "RECOVERY_CONTROL",
      ])
      .optional()
      .describe("Kind of health check."),
    ResourcePath: z.string().max(255).optional().describe("Path requested when performing the check."),
    FullyQualifiedDomainName: z.string().max(255).optional().describe("Domain name of the endpoint."),
    SearchString: z.string().max(255).optional().describe("String searched for in the response body."),
    RequestInterval: z.number().int().min(10).max(30).optional().describe("Seconds between checks."),
    FailureThreshold: z.number().int().min(1).max(10).optional().describe("Consecutive failures before unhealthy."),
    MeasureLatency: z.boolean().optional().describe("Whether to measure latency from each region."),
    Inverted: z.boolean().optional().describe("Whether to invert the health status."),
    Disabled: z.boolean().optional().describe("Whether the health check is disabled."),
    HealthThreshold: z.number().int().min(0).max(256).optional().describe("Healthy children needed for CALCULATED."),
    ChildHealthChecks: z.array(z.string()).max(256).optional().describe("Child health checks of a CALCULATED check."),
    EnableSNI: z.boolean().optional().describe("Whether to send SNI during TLS negotiation."),
    Regions: z.array(z.string()).min(3).max(64).optional().describe("Regions that check the endpoint."),
    AlarmIdentifier: z
      .object({
        Region: z.string().optional().describe("Region the CloudWatch alarm lives in."),
        Name: z.string().optional().describe("Name of the CloudWatch alarm."),
      })
      .optional()
      .describe("CloudWatch alarm backing a CLOUDWATCH_METRIC health check."),
    InsufficientDataHealthStatus: z
      .enum(["Healthy", "Unhealthy", "LastKnownStatus"])
      .optional()
      .describe("Status to assume when CloudWatch has insufficient data."),
    RoutingControlArn: z.string().max(255).optional().describe("Routing control ARN for RECOVERY_CONTROL checks."),
  })
  .describe("Configuration of a health check.");

const cidrCollectionChangeSchema = z
  .object({
    LocationName: z.string().min(1).max(16).describe("Location that owns the blocks."),
    Action: z.enum(["PUT", "DELETE_IF_EXISTS"]).describe("Action applied to the CIDR blocks."),
    CidrList: z.array(z.string()).min(1).describe("CIDR blocks affected by the change."),
  })
  .describe("One CIDR block change within a collection.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Route53Client) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: Route53Client) => Promise<unknown>;
}

let sharedClient: Route53Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Route53Client {
  if (sharedClient === null) {
    sharedClient = new Route53Client();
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
    handler: (input: unknown, client?: Route53Client): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

const emptySchema = z.object({});

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "ActivateKeySigningKey",
    description: "Activates a key-signing key so DNSSEC can use it for signing.",
    method: "POST",
    path: "/2013-04-01/keysigningkey/{HostedZoneId}/{Name}/activate",
    inputSchema: z.object({ HostedZoneId: hostedZoneIdSchema, Name: kskNameSchema }),
    handler: (input, client) => client.activateKeySigningKey(input),
  }),
  defineTool({
    name: "AssociateVPCWithHostedZone",
    description: "Associates an Amazon VPC with a private hosted zone.",
    method: "POST",
    path: "/2013-04-01/hostedzone/{Id}/associatevpc",
    inputSchema: z.object({
      Id: hostedZoneIdSchema,
      VPC: vpcSchema,
      Comment: z.string().optional().describe("Optional comment about the association request."),
    }),
    handler: (input, client) => client.associateVpcWithHostedZone(input),
  }),
  defineTool({
    name: "ChangeCidrCollection",
    description: "Creates, changes or deletes CIDR blocks within a collection.",
    method: "POST",
    path: "/2013-04-01/cidrcollection/{CidrCollectionId}",
    inputSchema: z.object({
      CidrCollectionId: z
        .string()
        .regex(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/)
        .describe("UUID of the CIDR collection to update."),
      Changes: z.array(cidrCollectionChangeSchema).min(1).max(1000).describe("Changes to apply to the collection."),
      CollectionVersion: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Current version of the collection, to prevent overwriting concurrent updates."),
    }),
    handler: (input, client) => client.changeCidrCollection(input),
  }),
  defineTool({
    name: "DeleteCidrCollection",
    description: "Deletes an empty CIDR collection from the current account.",
    method: "DELETE",
    path: "/2013-04-01/cidrcollection/{CidrCollectionId}",
    inputSchema: z.object({
      CidrCollectionId: z
        .string()
        .regex(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/)
        .describe("UUID of the collection to delete."),
    }),
    handler: (input, client) => client.deleteCidrCollection(input),
  }),
  defineTool({
    name: "ListCidrLocations",
    description: "Returns a paginated list of CIDR locations for one collection.",
    method: "GET",
    path: "/2013-04-01/cidrcollection/{CidrCollectionId}",
    inputSchema: z.object({
      CidrCollectionId: z
        .string()
        .regex(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/)
        .describe("UUID of the CIDR collection."),
      nexttoken: paginationTokenSchema.optional(),
      maxresults: maxItemsSchema.optional(),
      MaxResults: maxItemsSchema.optional(),
      NextToken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listCidrLocations(input),
  }),
  defineTool({
    name: "ChangeResourceRecordSets",
    description: "Creates, changes or deletes DNS resource record sets in a hosted zone.",
    method: "POST",
    path: "/2013-04-01/hostedzone/{Id}/rrset/",
    inputSchema: z.object({ Id: hostedZoneIdSchema, ChangeBatch: changeBatchSchema }),
    handler: (input, client) => client.changeResourceRecordSets(input),
  }),
  defineTool({
    name: "ChangeTagsForResource",
    description: "Adds, edits or deletes tags for a health check or hosted zone.",
    method: "POST",
    path: "/2013-04-01/tags/{ResourceType}/{ResourceId}",
    inputSchema: z.object({
      ResourceType: tagResourceTypeSchema,
      ResourceId: z.string().min(1).max(64).describe("ID of the resource whose tags change."),
      AddTags: z.array(tagSchema).min(1).max(10).optional().describe("Tags to add or edit."),
      RemoveTagKeys: z.array(z.string().max(128)).min(1).max(10).optional().describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.changeTagsForResource(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists tags for one health check or hosted zone.",
    method: "GET",
    path: "/2013-04-01/tags/{ResourceType}/{ResourceId}",
    inputSchema: z.object({
      ResourceType: tagResourceTypeSchema,
      ResourceId: z.string().min(1).max(64).describe("ID of the resource whose tags are listed."),
    }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "CreateCidrCollection",
    description: "Creates a CIDR collection in the current account.",
    method: "POST",
    path: "/2013-04-01/cidrcollection",
    inputSchema: z.object({
      Name: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[0-9A-Za-z_-]+$/)
        .describe("Unique identifier for the collection."),
      CallerReference: z
        .string()
        .min(1)
        .max(64)
        .describe("Client token that makes the request safely retryable."),
    }),
    handler: (input, client) => client.createCidrCollection(input),
  }),
  defineTool({
    name: "ListCidrCollections",
    description: "Returns a paginated list of CIDR collections in the account.",
    method: "GET",
    path: "/2013-04-01/cidrcollection",
    inputSchema: z.object({
      nexttoken: paginationTokenSchema.optional(),
      maxresults: maxItemsSchema.optional(),
      MaxResults: maxItemsSchema.optional(),
      NextToken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listCidrCollections(input),
  }),
  defineTool({
    name: "CreateHealthCheck",
    description: "Creates a health check that monitors an endpoint or a set of child checks.",
    method: "POST",
    path: "/2013-04-01/healthcheck",
    inputSchema: z.object({
      CallerReference: z
        .string()
        .min(1)
        .max(64)
        .describe("Unique string that makes the request idempotent."),
      HealthCheckConfig: healthCheckConfigSchema,
    }),
    handler: (input, client) => client.createHealthCheck(input),
  }),
  defineTool({
    name: "ListHealthChecks",
    description: "Lists the health checks associated with the current account.",
    method: "GET",
    path: "/2013-04-01/healthcheck",
    inputSchema: z.object({
      marker: z.string().max(64).optional().describe("Marker of the first health check to return."),
      maxitems: maxItemsSchema.optional(),
      MaxItems: maxItemsSchema.optional(),
      Marker: z.string().optional().describe("Pagination marker."),
    }),
    handler: (input, client) => client.listHealthChecks(input),
  }),
  defineTool({
    name: "CreateHostedZone",
    description: "Creates a public or private hosted zone.",
    method: "POST",
    path: "/2013-04-01/hostedzone",
    inputSchema: z.object({
      Name: dnsNameSchema,
      CallerReference: z
        .string()
        .min(1)
        .max(128)
        .describe("Unique string that makes the request idempotent."),
      VPC: vpcSchema.optional(),
      HostedZoneConfig: hostedZoneConfigSchema.optional(),
      DelegationSetId: z.string().max(32).optional().describe("Reusable delegation set to associate."),
    }),
    handler: (input, client) => client.createHostedZone(input),
  }),
  defineTool({
    name: "ListHostedZones",
    description: "Lists the public and private hosted zones of the current account.",
    method: "GET",
    path: "/2013-04-01/hostedzone",
    inputSchema: z.object({
      marker: z.string().max(64).optional().describe("Marker of the first hosted zone to return."),
      maxitems: maxItemsSchema.optional(),
      delegationsetid: z.string().max(32).optional().describe("Reusable delegation set to filter by."),
      MaxItems: maxItemsSchema.optional(),
      Marker: z.string().optional().describe("Pagination marker."),
    }),
    handler: (input, client) => client.listHostedZones(input),
  }),
  defineTool({
    name: "CreateKeySigningKey",
    description: "Creates a key-signing key associated with a hosted zone.",
    method: "POST",
    path: "/2013-04-01/keysigningkey",
    inputSchema: z.object({
      CallerReference: z.string().min(1).max(128).describe("Unique string identifying the request."),
      HostedZoneId: hostedZoneIdSchema,
      KeyManagementServiceArn: z.string().min(1).describe("ARN of the customer managed KMS key."),
      Name: kskNameSchema,
      Status: z.enum(["ACTIVE", "INACTIVE"]).describe("Initial status of the key-signing key."),
    }),
    handler: (input, client) => client.createKeySigningKey(input),
  }),
  defineTool({
    name: "CreateQueryLoggingConfig",
    description: "Creates a DNS query logging configuration for a public hosted zone.",
    method: "POST",
    path: "/2013-04-01/queryloggingconfig",
    inputSchema: z.object({
      HostedZoneId: hostedZoneIdSchema,
      CloudWatchLogsLogGroupArn: z
        .string()
        .min(1)
        .describe("ARN of the CloudWatch Logs log group that receives query logs."),
    }),
    handler: (input, client) => client.createQueryLoggingConfig(input),
  }),
  defineTool({
    name: "ListQueryLoggingConfigs",
    description: "Lists DNS query logging configurations for the account or one hosted zone.",
    method: "GET",
    path: "/2013-04-01/queryloggingconfig",
    inputSchema: z.object({
      hostedzoneid: hostedZoneIdSchema.optional(),
      nexttoken: paginationTokenSchema.optional(),
      maxresults: maxItemsSchema.optional(),
      MaxResults: maxItemsSchema.optional(),
      NextToken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listQueryLoggingConfigs(input),
  }),
  defineTool({
    name: "CreateReusableDelegationSet",
    description: "Creates a reusable delegation set of four name servers.",
    method: "POST",
    path: "/2013-04-01/delegationset",
    inputSchema: z.object({
      CallerReference: z.string().min(1).max(128).describe("Unique string identifying the request."),
      HostedZoneId: hostedZoneIdSchema.optional(),
    }),
    handler: (input, client) => client.createReusableDelegationSet(input),
  }),
  defineTool({
    name: "ListReusableDelegationSets",
    description: "Lists the reusable delegation sets of the current account.",
    method: "GET",
    path: "/2013-04-01/delegationset",
    inputSchema: z.object({
      marker: z.string().max(64).optional().describe("Marker of the first delegation set to return."),
      maxitems: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listReusableDelegationSets(input),
  }),
  defineTool({
    name: "CreateTrafficPolicy",
    description: "Creates a traffic policy for one domain or subdomain name.",
    method: "POST",
    path: "/2013-04-01/trafficpolicy",
    inputSchema: z.object({
      Name: z.string().min(1).max(512).describe("Name of the traffic policy."),
      Document: z.string().min(1).max(102400).describe("Traffic policy document, in JSON."),
      Comment: z.string().max(1024).optional().describe("Optional comment about the traffic policy."),
    }),
    handler: (input, client) => client.createTrafficPolicy(input),
  }),
  defineTool({
    name: "CreateTrafficPolicyInstance",
    description: "Creates record sets in a hosted zone from a traffic policy version.",
    method: "POST",
    path: "/2013-04-01/trafficpolicyinstance",
    inputSchema: z.object({
      HostedZoneId: hostedZoneIdSchema,
      Name: dnsNameSchema,
      TTL: z.number().int().min(0).max(2147483647).describe("TTL assigned to created record sets."),
      TrafficPolicyId: z.string().min(1).max(36).describe("ID of the traffic policy to use."),
      TrafficPolicyVersion: z.number().int().min(1).max(1000).describe("Version of the traffic policy to use."),
    }),
    handler: (input, client) => client.createTrafficPolicyInstance(input),
  }),
  defineTool({
    name: "CreateTrafficPolicyVersion",
    description: "Creates a new version of an existing traffic policy.",
    method: "POST",
    path: "/2013-04-01/trafficpolicy/{Id}",
    inputSchema: z.object({
      Id: z.string().min(1).max(36).describe("ID of the traffic policy to version."),
      Document: z.string().min(1).max(102400).describe("Definition of the new version, in JSON."),
      Comment: z.string().max(1024).optional().describe("Optional comment about the new version."),
    }),
    handler: (input, client) => client.createTrafficPolicyVersion(input),
  }),
  defineTool({
    name: "CreateVPCAssociationAuthorization",
    description: "Authorizes another account's VPC to associate with a hosted zone.",
    method: "POST",
    path: "/2013-04-01/hostedzone/{Id}/authorizevpcassociation",
    inputSchema: z.object({ Id: hostedZoneIdSchema, VPC: vpcSchema }),
    handler: (input, client) => client.createVpcAssociationAuthorization(input),
  }),
  defineTool({
    name: "ListVPCAssociationAuthorizations",
    description: "Lists the VPCs authorized to associate with a hosted zone.",
    method: "GET",
    path: "/2013-04-01/hostedzone/{Id}/authorizevpcassociation",
    inputSchema: z.object({
      Id: hostedZoneIdSchema,
      nexttoken: paginationTokenSchema.optional(),
      maxresults: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listVpcAssociationAuthorizations(input),
  }),
  defineTool({
    name: "DeactivateKeySigningKey",
    description: "Deactivates a key-signing key so DNSSEC stops using it for signing.",
    method: "POST",
    path: "/2013-04-01/keysigningkey/{HostedZoneId}/{Name}/deactivate",
    inputSchema: z.object({ HostedZoneId: hostedZoneIdSchema, Name: kskNameSchema }),
    handler: (input, client) => client.deactivateKeySigningKey(input),
  }),
  defineTool({
    name: "DeleteHealthCheck",
    description: "Deletes a health check.",
    method: "DELETE",
    path: "/2013-04-01/healthcheck/{HealthCheckId}",
    inputSchema: z.object({ HealthCheckId: healthCheckIdSchema }),
    handler: (input, client) => client.deleteHealthCheck(input),
  }),
  defineTool({
    name: "GetHealthCheck",
    description: "Gets information about a specified health check.",
    method: "GET",
    path: "/2013-04-01/healthcheck/{HealthCheckId}",
    inputSchema: z.object({ HealthCheckId: healthCheckIdSchema }),
    handler: (input, client) => client.getHealthCheck(input),
  }),
  defineTool({
    name: "UpdateHealthCheck",
    description: "Updates the settings of an existing health check.",
    method: "POST",
    path: "/2013-04-01/healthcheck/{HealthCheckId}",
    inputSchema: z.object({
      HealthCheckId: healthCheckIdSchema,
      HealthCheckVersion: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Current version of the health check, to avoid overwriting an intervening update."),
      IPAddress: z.string().max(45).optional().describe("New IPv4 or IPv6 address of the endpoint."),
      Port: z.number().int().min(1).max(65535).optional().describe("Port to check."),
      ResourcePath: z.string().max(255).optional().describe("Path requested when performing the check."),
      FullyQualifiedDomainName: z.string().max(255).optional().describe("Domain name of the endpoint."),
      SearchString: z.string().max(255).optional().describe("String searched for in the response body."),
      FailureThreshold: z.number().int().min(1).max(10).optional().describe("Consecutive failures before unhealthy."),
      Inverted: z.boolean().optional().describe("Whether to invert the health status."),
      Disabled: z.boolean().optional().describe("Whether the health check is disabled."),
      HealthThreshold: z.number().int().min(0).max(256).optional().describe("Healthy children needed for CALCULATED."),
      ChildHealthChecks: z.array(z.string()).max(256).optional().describe("Child health checks of a CALCULATED check."),
      EnableSNI: z.boolean().optional().describe("Whether to send SNI during TLS negotiation."),
      Regions: z.array(z.string()).min(3).max(64).optional().describe("Regions that check the endpoint."),
      AlarmIdentifier: z
        .object({
          Region: z.string().optional().describe("Region the CloudWatch alarm lives in."),
          Name: z.string().optional().describe("Name of the CloudWatch alarm."),
        })
        .optional()
        .describe("CloudWatch alarm backing a CLOUDWATCH_METRIC health check."),
      InsufficientDataHealthStatus: z
        .enum(["Healthy", "Unhealthy", "LastKnownStatus"])
        .optional()
        .describe("Status to assume when CloudWatch has insufficient data."),
      ResetElements: z
        .array(z.enum(["ChildHealthChecks", "FullyQualifiedDomainName", "Regions", "ResourcePath"]))
        .max(64)
        .optional()
        .describe("Elements to reset to their default values."),
    }),
    handler: (input, client) => client.updateHealthCheck(input),
  }),
  defineTool({
    name: "DeleteHostedZone",
    description: "Deletes a hosted zone that contains only its default records.",
    method: "DELETE",
    path: "/2013-04-01/hostedzone/{Id}",
    inputSchema: z.object({ Id: hostedZoneIdSchema }),
    handler: (input, client) => client.deleteHostedZone(input),
  }),
  defineTool({
    name: "GetHostedZone",
    description: "Gets information about a hosted zone, including its name servers.",
    method: "GET",
    path: "/2013-04-01/hostedzone/{Id}",
    inputSchema: z.object({ Id: hostedZoneIdSchema }),
    handler: (input, client) => client.getHostedZone(input),
  }),
  defineTool({
    name: "UpdateHostedZoneComment",
    description: "Updates the comment for a hosted zone.",
    method: "POST",
    path: "/2013-04-01/hostedzone/{Id}",
    inputSchema: z.object({
      Id: hostedZoneIdSchema,
      Comment: z.string().max(256).optional().describe("New comment; omit to clear the existing comment."),
    }),
    handler: (input, client) => client.updateHostedZoneComment(input),
  }),
  defineTool({
    name: "DeleteKeySigningKey",
    description: "Deletes a deactivated key-signing key.",
    method: "DELETE",
    path: "/2013-04-01/keysigningkey/{HostedZoneId}/{Name}",
    inputSchema: z.object({ HostedZoneId: hostedZoneIdSchema, Name: kskNameSchema }),
    handler: (input, client) => client.deleteKeySigningKey(input),
  }),
  defineTool({
    name: "DeleteQueryLoggingConfig",
    description: "Deletes a DNS query logging configuration.",
    method: "DELETE",
    path: "/2013-04-01/queryloggingconfig/{Id}",
    inputSchema: z.object({
      Id: z.string().min(1).max(36).describe("ID of the query logging configuration to delete."),
    }),
    handler: (input, client) => client.deleteQueryLoggingConfig(input),
  }),
  defineTool({
    name: "GetQueryLoggingConfig",
    description: "Gets one DNS query logging configuration.",
    method: "GET",
    path: "/2013-04-01/queryloggingconfig/{Id}",
    inputSchema: z.object({
      Id: z.string().min(1).max(36).describe("ID of the query logging configuration."),
    }),
    handler: (input, client) => client.getQueryLoggingConfig(input),
  }),
  defineTool({
    name: "DeleteReusableDelegationSet",
    description: "Deletes a reusable delegation set that no hosted zone uses.",
    method: "DELETE",
    path: "/2013-04-01/delegationset/{Id}",
    inputSchema: z.object({ Id: z.string().min(1).max(32).describe("ID of the reusable delegation set.") }),
    handler: (input, client) => client.deleteReusableDelegationSet(input),
  }),
  defineTool({
    name: "GetReusableDelegationSet",
    description: "Gets a reusable delegation set and its name servers.",
    method: "GET",
    path: "/2013-04-01/delegationset/{Id}",
    inputSchema: z.object({ Id: z.string().min(1).max(32).describe("ID of the reusable delegation set.") }),
    handler: (input, client) => client.getReusableDelegationSet(input),
  }),
  defineTool({
    name: "DeleteTrafficPolicy",
    description: "Deletes one version of a traffic policy.",
    method: "DELETE",
    path: "/2013-04-01/trafficpolicy/{Id}/{Version}",
    inputSchema: z.object({
      Id: z.string().min(1).max(36).describe("ID of the traffic policy."),
      Version: z.number().int().min(1).max(1000).describe("Version of the traffic policy to delete."),
    }),
    handler: (input, client) => client.deleteTrafficPolicy(input),
  }),
  defineTool({
    name: "GetTrafficPolicy",
    description: "Gets one version of a traffic policy.",
    method: "GET",
    path: "/2013-04-01/trafficpolicy/{Id}/{Version}",
    inputSchema: z.object({
      Id: z.string().min(1).max(36).describe("ID of the traffic policy."),
      Version: z.number().int().min(1).max(1000).describe("Version of the traffic policy."),
    }),
    handler: (input, client) => client.getTrafficPolicy(input),
  }),
  defineTool({
    name: "UpdateTrafficPolicyComment",
    description: "Updates the comment of one traffic policy version.",
    method: "POST",
    path: "/2013-04-01/trafficpolicy/{Id}/{Version}",
    inputSchema: z.object({
      Id: z.string().min(1).max(36).describe("ID of the traffic policy."),
      Version: z.number().int().min(1).max(1000).describe("Version of the traffic policy."),
      Comment: z.string().max(1024).describe("New comment for the traffic policy version."),
    }),
    handler: (input, client) => client.updateTrafficPolicyComment(input),
  }),
  defineTool({
    name: "DeleteTrafficPolicyInstance",
    description: "Deletes a traffic policy instance and every record set it created.",
    method: "DELETE",
    path: "/2013-04-01/trafficpolicyinstance/{Id}",
    inputSchema: z.object({
      Id: z.string().min(1).max(36).describe("ID of the traffic policy instance."),
    }),
    handler: (input, client) => client.deleteTrafficPolicyInstance(input),
  }),
  defineTool({
    name: "GetTrafficPolicyInstance",
    description: "Gets information about one traffic policy instance.",
    method: "GET",
    path: "/2013-04-01/trafficpolicyinstance/{Id}",
    inputSchema: z.object({
      Id: z.string().min(1).max(36).describe("ID of the traffic policy instance."),
    }),
    handler: (input, client) => client.getTrafficPolicyInstance(input),
  }),
  defineTool({
    name: "UpdateTrafficPolicyInstance",
    description: "Updates the record sets of a traffic policy instance.",
    method: "POST",
    path: "/2013-04-01/trafficpolicyinstance/{Id}",
    inputSchema: z.object({
      Id: z.string().min(1).max(36).describe("ID of the traffic policy instance to update."),
      TTL: z.number().int().min(0).max(2147483647).describe("TTL assigned to the updated record sets."),
      TrafficPolicyId: z.string().min(1).max(36).describe("ID of the traffic policy to apply."),
      TrafficPolicyVersion: z.number().int().min(1).max(1000).describe("Version of the traffic policy to apply."),
    }),
    handler: (input, client) => client.updateTrafficPolicyInstance(input),
  }),
  defineTool({
    name: "DeleteVPCAssociationAuthorization",
    description: "Removes authorization for a VPC to associate with a hosted zone.",
    method: "POST",
    path: "/2013-04-01/hostedzone/{Id}/deauthorizevpcassociation",
    inputSchema: z.object({ Id: hostedZoneIdSchema, VPC: vpcSchema }),
    handler: (input, client) => client.deleteVpcAssociationAuthorization(input),
  }),
  defineTool({
    name: "DisableHostedZoneDNSSEC",
    description: "Disables DNSSEC signing in a hosted zone.",
    method: "POST",
    path: "/2013-04-01/hostedzone/{Id}/disable-dnssec",
    inputSchema: z.object({ Id: hostedZoneIdSchema }),
    handler: (input, client) => client.disableHostedZoneDnssec(input),
  }),
  defineTool({
    name: "DisassociateVPCFromHostedZone",
    description: "Disassociates an Amazon VPC from a private hosted zone.",
    method: "POST",
    path: "/2013-04-01/hostedzone/{Id}/disassociatevpc",
    inputSchema: z.object({
      Id: hostedZoneIdSchema,
      VPC: vpcSchema,
      Comment: z.string().optional().describe("Optional comment about the disassociation request."),
    }),
    handler: (input, client) => client.disassociateVpcFromHostedZone(input),
  }),
  defineTool({
    name: "EnableHostedZoneDNSSEC",
    description: "Enables DNSSEC signing in a hosted zone.",
    method: "POST",
    path: "/2013-04-01/hostedzone/{Id}/enable-dnssec",
    inputSchema: z.object({ Id: hostedZoneIdSchema }),
    handler: (input, client) => client.enableHostedZoneDnssec(input),
  }),
  defineTool({
    name: "GetAccountLimit",
    description: "Gets one limit that applies to the current account.",
    method: "GET",
    path: "/2013-04-01/accountlimit/{Type}",
    inputSchema: z.object({
      Type: z
        .enum([
          "MAX_HEALTH_CHECKS_BY_OWNER",
          "MAX_HOSTED_ZONES_BY_OWNER",
          "MAX_TRAFFIC_POLICY_INSTANCES_BY_OWNER",
          "MAX_REUSABLE_DELEGATION_SETS_BY_OWNER",
          "MAX_TRAFFIC_POLICIES_BY_OWNER",
        ])
        .describe("Limit to retrieve."),
    }),
    handler: (input, client) => client.getAccountLimit(input),
  }),
  defineTool({
    name: "GetChange",
    description: "Gets the status of a change batch request.",
    method: "GET",
    path: "/2013-04-01/change/{Id}",
    inputSchema: z.object({
      Id: z.string().min(1).max(6500).describe("ID of the change batch, as returned by ChangeResourceRecordSets."),
    }),
    handler: (input, client) => client.getChange(input),
  }),
  defineTool({
    name: "GetCheckerIpRanges",
    description: "Gets the IP ranges of the Route 53 health checkers.",
    method: "GET",
    path: "/2013-04-01/checkeripranges",
    inputSchema: emptySchema,
    handler: (_input, client) => client.getCheckerIpRanges(),
  }),
  defineTool({
    name: "GetDNSSEC",
    description: "Gets DNSSEC information, including the key-signing keys, for a hosted zone.",
    method: "GET",
    path: "/2013-04-01/hostedzone/{Id}/dnssec",
    inputSchema: z.object({ Id: hostedZoneIdSchema }),
    handler: (input, client) => client.getDnssec(input),
  }),
  defineTool({
    name: "GetGeoLocation",
    description: "Gets information about whether a geolocation is supported.",
    method: "GET",
    path: "/2013-04-01/geolocation",
    inputSchema: z.object({
      continentcode: z.string().min(2).max(2).optional().describe("Two-letter continent code."),
      countrycode: z.string().min(1).max(2).optional().describe("Two-letter country code."),
      subdivisioncode: z.string().min(1).max(3).optional().describe("Subdivision code, e.g. a US state."),
    }),
    handler: (input, client) => client.getGeoLocation(input),
  }),
  defineTool({
    name: "GetHealthCheckCount",
    description: "Counts the health checks associated with the current account.",
    method: "GET",
    path: "/2013-04-01/healthcheckcount",
    inputSchema: emptySchema,
    handler: (_input, client) => client.getHealthCheckCount(),
  }),
  defineTool({
    name: "GetHealthCheckLastFailureReason",
    description: "Gets the reason a health check failed most recently.",
    method: "GET",
    path: "/2013-04-01/healthcheck/{HealthCheckId}/lastfailurereason",
    inputSchema: z.object({ HealthCheckId: healthCheckIdSchema }),
    handler: (input, client) => client.getHealthCheckLastFailureReason(input),
  }),
  defineTool({
    name: "GetHealthCheckStatus",
    description: "Gets the current status of a health check.",
    method: "GET",
    path: "/2013-04-01/healthcheck/{HealthCheckId}/status",
    inputSchema: z.object({ HealthCheckId: healthCheckIdSchema }),
    handler: (input, client) => client.getHealthCheckStatus(input),
  }),
  defineTool({
    name: "GetHostedZoneCount",
    description: "Counts the hosted zones associated with the current account.",
    method: "GET",
    path: "/2013-04-01/hostedzonecount",
    inputSchema: emptySchema,
    handler: (_input, client) => client.getHostedZoneCount(),
  }),
  defineTool({
    name: "GetHostedZoneLimit",
    description: "Gets one limit that applies to a hosted zone.",
    method: "GET",
    path: "/2013-04-01/hostedzonelimit/{Id}/{Type}",
    inputSchema: z.object({
      Id: hostedZoneIdSchema,
      Type: z
        .enum(["MAX_RRSETS_BY_ZONE", "MAX_VPCS_ASSOCIATED_BY_ZONE"])
        .describe("Limit to retrieve for the hosted zone."),
    }),
    handler: (input, client) => client.getHostedZoneLimit(input),
  }),
  defineTool({
    name: "GetReusableDelegationSetLimit",
    description: "Gets the maximum number of hosted zones a delegation set can serve.",
    method: "GET",
    path: "/2013-04-01/reusabledelegationsetlimit/{Id}/{Type}",
    inputSchema: z.object({
      Id: z.string().min(1).max(32).describe("ID of the reusable delegation set."),
      Type: z
        .enum(["MAX_ZONES_BY_REUSABLE_DELEGATION_SET"])
        .describe("Limit to retrieve for the delegation set."),
    }),
    handler: (input, client) => client.getReusableDelegationSetLimit(input),
  }),
  defineTool({
    name: "GetTrafficPolicyInstanceCount",
    description: "Counts the traffic policy instances of the current account.",
    method: "GET",
    path: "/2013-04-01/trafficpolicyinstancecount",
    inputSchema: emptySchema,
    handler: (_input, client) => client.getTrafficPolicyInstanceCount(),
  }),
  defineTool({
    name: "ListCidrBlocks",
    description: "Returns a paginated list of location objects and their CIDR blocks.",
    method: "GET",
    path: "/2013-04-01/cidrcollection/{CidrCollectionId}/cidrblocks",
    inputSchema: z.object({
      CidrCollectionId: z
        .string()
        .regex(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/)
        .describe("UUID of the CIDR collection."),
      location: z
        .string()
        .min(1)
        .max(16)
        .regex(/^[0-9A-Za-z_-]+$/)
        .optional()
        .describe("Name of the CIDR collection location."),
      nexttoken: paginationTokenSchema.optional(),
      maxresults: maxItemsSchema.optional(),
      MaxResults: maxItemsSchema.optional(),
      NextToken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listCidrBlocks(input),
  }),
  defineTool({
    name: "ListGeoLocations",
    description: "Lists the geographic locations supported for geolocation routing.",
    method: "GET",
    path: "/2013-04-01/geolocations",
    inputSchema: z.object({
      startcontinentcode: z.string().min(2).max(2).optional().describe("Continent code to start listing from."),
      startcountrycode: z.string().min(1).max(2).optional().describe("Country code to start listing from."),
      startsubdivisioncode: z.string().min(1).max(3).optional().describe("Subdivision code to start listing from."),
      maxitems: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listGeoLocations(input),
  }),
  defineTool({
    name: "ListHostedZonesByName",
    description: "Lists hosted zones in lexicographic order by domain name.",
    method: "GET",
    path: "/2013-04-01/hostedzonesbyname",
    inputSchema: z.object({
      dnsname: dnsNameSchema.optional(),
      hostedzoneid: hostedZoneIdSchema.optional(),
      maxitems: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listHostedZonesByName(input),
  }),
  defineTool({
    name: "ListHostedZonesByVPC",
    description: "Lists the private hosted zones associated with one VPC.",
    method: "GET",
    path: "/2013-04-01/hostedzonesbyvpc#vpcid&vpcregion",
    inputSchema: z.object({
      vpcid: z.string().min(1).max(1024).describe("ID of the Amazon VPC."),
      vpcregion: vpcRegionSchema.describe("Region the VPC was created in."),
      maxitems: maxItemsSchema.optional(),
      nexttoken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listHostedZonesByVpc(input),
  }),
  defineTool({
    name: "ListResourceRecordSets",
    description: "Lists the resource record sets of a hosted zone in ASCII order.",
    method: "GET",
    path: "/2013-04-01/hostedzone/{Id}/rrset",
    inputSchema: z.object({
      Id: hostedZoneIdSchema,
      name: dnsNameSchema.optional(),
      type: rrtypeSchema.optional(),
      identifier: z.string().min(1).max(128).optional().describe("Record set identifier to start from."),
      maxitems: maxItemsSchema.optional(),
      MaxItems: maxItemsSchema.optional(),
      StartRecordName: dnsNameSchema.optional(),
      StartRecordType: z.string().optional().describe("Record type to start from."),
      StartRecordIdentifier: z.string().optional().describe("Record identifier to start from."),
    }),
    handler: (input, client) => client.listResourceRecordSets(input),
  }),
  defineTool({
    name: "ListTagsForResources",
    description: "Lists tags for up to ten health checks or hosted zones.",
    method: "POST",
    path: "/2013-04-01/tags/{ResourceType}",
    inputSchema: z.object({
      ResourceType: tagResourceTypeSchema,
      ResourceIds: z
        .array(z.string().min(1).max(64))
        .min(1)
        .max(10)
        .describe("IDs of the resources whose tags are listed."),
    }),
    handler: (input, client) => client.listTagsForResources(input),
  }),
  defineTool({
    name: "ListTrafficPolicies",
    description: "Lists the latest version of every traffic policy in the account.",
    method: "GET",
    path: "/2013-04-01/trafficpolicies",
    inputSchema: z.object({
      trafficpolicyid: z.string().min(1).max(36).optional().describe("Traffic policy ID to start from."),
      maxitems: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listTrafficPolicies(input),
  }),
  defineTool({
    name: "ListTrafficPolicyInstances",
    description: "Lists the traffic policy instances of the current account.",
    method: "GET",
    path: "/2013-04-01/trafficpolicyinstances",
    inputSchema: z.object({
      hostedzoneid: hostedZoneIdSchema.optional(),
      trafficpolicyinstancename: dnsNameSchema.optional(),
      trafficpolicyinstancetype: rrtypeSchema.optional(),
      maxitems: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listTrafficPolicyInstances(input),
  }),
  defineTool({
    name: "ListTrafficPolicyInstancesByHostedZone",
    description: "Lists the traffic policy instances created in one hosted zone.",
    method: "GET",
    path: "/2013-04-01/trafficpolicyinstances/hostedzone#id",
    inputSchema: z.object({
      id: hostedZoneIdSchema,
      trafficpolicyinstancename: dnsNameSchema.optional(),
      trafficpolicyinstancetype: rrtypeSchema.optional(),
      maxitems: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listTrafficPolicyInstancesByHostedZone(input),
  }),
  defineTool({
    name: "ListTrafficPolicyInstancesByPolicy",
    description: "Lists the traffic policy instances created from one traffic policy version.",
    method: "GET",
    path: "/2013-04-01/trafficpolicyinstances/trafficpolicy#id&version",
    inputSchema: z.object({
      id: z.string().min(1).max(36).describe("ID of the traffic policy."),
      version: z.number().int().min(1).max(1000).describe("Version of the traffic policy."),
      hostedzoneid: hostedZoneIdSchema.optional(),
      trafficpolicyinstancename: dnsNameSchema.optional(),
      trafficpolicyinstancetype: rrtypeSchema.optional(),
      maxitems: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listTrafficPolicyInstancesByPolicy(input),
  }),
  defineTool({
    name: "ListTrafficPolicyVersions",
    description: "Lists all versions of one traffic policy.",
    method: "GET",
    path: "/2013-04-01/trafficpolicies/{Id}/versions",
    inputSchema: z.object({
      Id: z.string().min(1).max(36).describe("ID of the traffic policy."),
      trafficpolicyversion: z.string().max(4).optional().describe("Version marker to start from."),
      maxitems: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listTrafficPolicyVersions(input),
  }),
  defineTool({
    name: "TestDNSAnswer",
    description: "Simulates a DNS query and returns the answer Route 53 would give.",
    method: "GET",
    path: "/2013-04-01/testdnsanswer#hostedzoneid&recordname&recordtype",
    inputSchema: z.object({
      hostedzoneid: hostedZoneIdSchema,
      recordname: dnsNameSchema,
      recordtype: rrtypeSchema,
      resolverip: z.string().max(45).optional().describe("IP address of the DNS resolver to simulate."),
      edns0clientsubnetip: z
        .string()
        .max(45)
        .optional()
        .describe("EDNS0 client subnet IPv4 or IPv6 address."),
      edns0clientsubnetmask: z
        .string()
        .max(3)
        .optional()
        .describe("Number of subnet bits to include in the query (0-32 for IPv4, 0-128 for IPv6)."),
    }),
    handler: (input, client) => client.testDnsAnswer(input),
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
  client?: Route53Client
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

/** DNS record type, re-exported for tool consumers. */
export type Route53RecordType = RRType;
/** Tagging resource kind, re-exported for tool consumers. */
export type Route53TagResourceType = TagResourceType;
