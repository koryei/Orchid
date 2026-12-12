/**
 * Semantic MCP server for the Amazon Route 53 API (2013-04-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client. The tool table is generated from the route table, and each input
 * schema is generated from the operation's path template plus a small table of
 * structured body fields, so no tool is typed out by hand.
 */
import { z } from "zod";
import { methodName } from "@factory/core/kits/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi/transport";
import { Route53Client, SDK_ENDPOINTS, type JsonObject, type RRType } from "./client";

const recordTypes = [
  "SOA",
  "A",
  "TXT",
  "NS",
  "CNAME",
  "MX",
  "NAPTR",
  "PTR",
  "SRV",
  "SPF",
  "AAAA",
  "CAA",
  "DS",
] as const satisfies readonly RRType[];

const dnsName = z.string().min(1).max(1024);
const recordType = z.enum(recordTypes);
const region = z.enum([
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
]);

/** Schema of every `{placeholder}` and fragment parameter name. */
const PARAM_SCHEMAS: Record<string, z.ZodTypeAny> = {
  Id: z.string().min(1).max(2048),
  HostedZoneId: z.string().min(1).max(2048),
  HealthCheckId: z.string().min(1).max(2048),
  CidrCollectionId: z.string().min(1).max(2048),
  Name: z.string().min(3).max(128),
  Version: z.union([z.string().min(1), z.number().int().min(1)]),
  Type: z.string().min(1).max(64),
  ResourceType: z.enum(["healthcheck", "hostedzone"]),
  ResourceId: z.string().min(1).max(2048),
  vpcid: z.string().min(1).max(1024),
  vpcregion: region,
  id: z.string().min(1).max(2048),
  version: z.union([z.string().min(1), z.number().int().min(1)]),
  hostedzoneid: z.string().min(1).max(2048),
  recordname: dnsName,
  recordtype: recordType,
};

const vpc = z.object({
  VPCRegion: region.optional(),
  VPCId: z.string().max(1024).optional(),
});

const tag = z.object({
  Key: z.string().max(128).optional(),
  Value: z.string().max(256).optional(),
});

const hostedZoneConfig = z.object({
  Comment: z.string().max(256).optional(),
  PrivateZone: z.boolean().optional(),
});

const resourceRecordSet = z.object({
  Name: dnsName,
  Type: recordType,
  SetIdentifier: z.string().max(128).optional(),
  Weight: z.number().int().min(0).max(255).optional(),
  Region: z.string().max(64).optional(),
  GeoLocation: z
    .object({
      ContinentCode: z.string().max(2).optional(),
      CountryCode: z.string().max(2).optional(),
      SubdivisionCode: z.string().max(3).optional(),
    })
    .optional(),
  Failover: z.enum(["PRIMARY", "SECONDARY"]).optional(),
  MultiValueAnswer: z.boolean().optional(),
  TTL: z.number().int().min(0).optional(),
  ResourceRecords: z.array(z.object({ Value: z.string().max(4000) })).optional(),
  AliasTarget: z
    .object({
      HostedZoneId: z.string().min(1),
      DNSName: z.string().min(1),
      EvaluateTargetHealth: z.boolean(),
    })
    .optional(),
  HealthCheckId: z.string().max(2048).optional(),
  TrafficPolicyInstanceId: z.string().max(2048).optional(),
  CidrRoutingConfig: z.record(z.string(), z.unknown()).optional(),
});

const changeBatch = z.object({
  Comment: z.string().max(256).optional(),
  Changes: z
    .array(
      z.object({
        Action: z.enum(["CREATE", "DELETE", "UPSERT"]),
        ResourceRecordSet: resourceRecordSet,
      })
    )
    .min(1),
});

const healthCheckConfig = z.object({
  IPAddress: z.string().max(45).optional(),
  Port: z.number().int().min(1).max(65535).optional(),
  Type: z.string().max(32).optional(),
  ResourcePath: z.string().max(255).optional(),
  FullyQualifiedDomainName: z.string().max(255).optional(),
  SearchString: z.string().max(255).optional(),
  RequestInterval: z.number().int().min(10).max(30).optional(),
  FailureThreshold: z.number().int().min(1).max(10).optional(),
  MeasureLatency: z.boolean().optional(),
  Inverted: z.boolean().optional(),
  Disabled: z.boolean().optional(),
  HealthThreshold: z.number().int().min(0).max(256).optional(),
  ChildHealthChecks: z.array(z.string()).max(256).optional(),
  EnableSNI: z.boolean().optional(),
  Regions: z.array(z.string()).max(64).optional(),
  AlarmIdentifier: z
    .object({ Region: z.string().optional(), Name: z.string().optional() })
    .optional(),
  InsufficientDataHealthStatus: z.string().max(32).optional(),
  RoutingControlArn: z.string().max(255).optional(),
});

const cidrCollectionChange = z.object({
  LocationName: z.string().min(1).max(16),
  Action: z.enum(["PUT", "DELETE_IF_EXISTS"]),
  CidrList: z.array(z.string()).min(1),
});

const opt = (schema: z.ZodTypeAny): z.ZodTypeAny => schema.optional();

/** Structured non-path fields of one operation, keyed by operation id. */
const EXTRAS: Record<string, Record<string, z.ZodTypeAny>> = {
  ChangeResourceRecordSets: { ChangeBatch: changeBatch },
  ChangeTagsForResource: {
    AddTags: opt(z.array(tag).min(1).max(10)),
    RemoveTagKeys: opt(z.array(z.string().max(128)).min(1).max(10)),
  },
  ListTagsForResources: { ResourceIds: z.array(z.string().min(1).max(64)).min(1).max(10) },
  ChangeCidrCollection: {
    Changes: z.array(cidrCollectionChange).min(1),
    CollectionVersion: opt(z.number().int().min(1)),
  },
  CreateHealthCheck: { CallerReference: z.string().min(1).max(64), HealthCheckConfig: healthCheckConfig },
  UpdateHealthCheck: {
    HealthCheckVersion: opt(z.number().int().min(1)),
    IPAddress: opt(z.string().max(45)),
    Port: opt(z.number().int().min(1).max(65535)),
    ResourcePath: opt(z.string().max(255)),
    FullyQualifiedDomainName: opt(z.string().max(255)),
    SearchString: opt(z.string().max(255)),
    FailureThreshold: opt(z.number().int().min(1).max(10)),
    Inverted: opt(z.boolean()),
    Disabled: opt(z.boolean()),
    HealthThreshold: opt(z.number().int().min(0).max(256)),
    ChildHealthChecks: opt(z.array(z.string()).max(256)),
    EnableSNI: opt(z.boolean()),
    Regions: opt(z.array(z.string()).max(64)),
    ResetElements: opt(z.array(z.string().max(64)).max(64)),
  },
  CreateHostedZone: {
    Name: dnsName,
    CallerReference: z.string().min(1).max(128),
    VPC: opt(vpc),
    HostedZoneConfig: opt(hostedZoneConfig),
    DelegationSetId: opt(z.string().max(32)),
  },
  UpdateHostedZoneComment: { Comment: opt(z.string().max(256)) },
  AssociateVPCWithHostedZone: { VPC: vpc, Comment: opt(z.string().max(256)) },
  DisassociateVPCFromHostedZone: { VPC: vpc, Comment: opt(z.string().max(256)) },
  CreateVPCAssociationAuthorization: { VPC: vpc },
  DeleteVPCAssociationAuthorization: { VPC: vpc },
  CreateKeySigningKey: {
    CallerReference: z.string().min(1).max(128),
    KeyManagementServiceArn: z.string().min(1).max(2048),
    Status: z.enum(["ACTIVE", "INACTIVE"]),
  },
  CreateQueryLoggingConfig: {
    CloudWatchLogsLogGroupArn: z.string().min(1).max(2048),
  },
  CreateReusableDelegationSet: {
    CallerReference: z.string().min(1).max(128),
    HostedZoneId: opt(z.string().max(2048)),
  },
  CreateTrafficPolicy: {
    Name: z.string().min(1).max(512),
    Document: z.string().min(1).max(102400),
    Comment: opt(z.string().max(1024)),
  },
  CreateTrafficPolicyVersion: {
    Document: z.string().min(1).max(102400),
    Comment: opt(z.string().max(1024)),
  },
  CreateTrafficPolicyInstance: {
    HostedZoneId: z.string().min(1).max(2048),
    Name: dnsName,
    TTL: z.number().int().min(0),
    TrafficPolicyId: z.string().min(1).max(36),
    TrafficPolicyVersion: z.number().int().min(1),
  },
  UpdateTrafficPolicyInstance: {
    TTL: z.number().int().min(0),
    TrafficPolicyId: z.string().min(1).max(36),
    TrafficPolicyVersion: z.number().int().min(1),
  },
  UpdateTrafficPolicyComment: { Comment: z.string().max(1024) },
  CreateCidrCollection: {
    Name: z.string().min(1).max(64),
    CallerReference: z.string().min(1).max(64),
  },
  ListHostedZonesByVPC: { maxitems: opt(z.string().max(16)), nexttoken: opt(z.string().max(1024)) },
  TestDNSAnswer: {
    resolverip: opt(z.string().max(45)),
    edns0clientsubnetip: opt(z.string().max(45)),
    edns0clientsubnetmask: opt(z.string().max(3)),
  },
};

function templateParts(path: string): { template: string; fragment: string[] } {
  const hashAt = path.indexOf("#");
  if (hashAt < 0) {
    return { template: path, fragment: [] };
  }
  return {
    template: path.slice(0, hashAt),
    fragment: path
      .slice(hashAt + 1)
      .split("&")
      .filter((key) => key.length > 0),
  };
}

/** Generates the strict input schema of one operation from its path template. */
export function inputSchemaFor(operationId: string, path: string): z.ZodTypeAny {
  const { template, fragment } = templateParts(path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = PARAM_SCHEMAS[name] ?? z.string().min(1).max(2048);
  }
  for (const name of fragment) {
    shape[name] = PARAM_SCHEMAS[name] ?? z.string().min(1).max(2048);
  }
  Object.assign(shape, EXTRAS[operationId] ?? {});
  return z.object(shape).passthrough();
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Route53Client) => Promise<unknown>;
}

let sharedClient: Route53Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Route53Client {
  if (sharedClient === null) {
    sharedClient = new Route53Client();
  }
  return sharedClient;
}

/** Invokes the SDK method installed for `operationId`. */
function callOperation(
  operationId: string,
  input: unknown,
  client: Route53Client
): Promise<unknown> {
  const invoke = (
    client as unknown as Record<string, ((payload: JsonObject) => Promise<unknown>) | undefined>
  )[methodName(operationId)];
  if (typeof invoke !== "function") {
    throw new Error(`Missing SDK method for ${operationId}`);
  }
  return invoke.call(client, (input ?? {}) as JsonObject);
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => ({
  name: endpoint.operationId,
  description: `Calls the Amazon Route 53 ${endpoint.operationId} operation.`,
  method: endpoint.method,
  path: endpoint.path,
  inputSchema: inputSchemaFor(endpoint.operationId, endpoint.path),
  handler: (input: unknown, client?: Route53Client): Promise<unknown> => {
    const target = client ?? getSharedClient();
    const parsed = inputSchemaFor(endpoint.operationId, endpoint.path).parse(input);
    return callOperation(endpoint.operationId, parsed, target);
  },
}));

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
