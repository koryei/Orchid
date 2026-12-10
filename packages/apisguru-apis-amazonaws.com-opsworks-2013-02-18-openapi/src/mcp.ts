import { z } from "zod";
import {
  ApiError,
  OpsWorksClient,
  endpointPath,
  type CallOptions,
  type ClientOptions,
  type JsonValue,
  type OperationId,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of AWS OpsWorks Stacks. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** One OpenAPI operation, described declaratively. */
interface OpDef {
  readonly operationId: OperationId;
  readonly req?: readonly string[];
  readonly opt?: readonly string[];
  readonly query?: readonly string[];
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-opsworks-2013-02-18-openapi";
const SERVER_VERSION = "2013-02-18";

const STRING_ARRAY = new Set<string>([
  "LayerIds",
  "AppIds",
  "CommandIds",
  "DeploymentIds",
  "EcsClusterArns",
  "Ips",
  "InstanceIds",
  "RaidArrayIds",
  "RdsDbInstanceArns",
  "ServiceErrorIds",
  "StackIds",
  "IamUserArns",
  "VolumeIds",
  "TagKeys",
  "Domains",
  "Packages",
  "CustomSecurityGroupIds",
  "CloneAppIds",
]);

const JSON_ARRAY = new Set<string>([
  "DataSources",
  "Environment",
  "BlockDeviceMappings",
  "VolumeConfigurations",
]);

const NUMBER_FIELDS = new Set<string>(["MaxResults", "ValidForInMinutes"]);

const BOOLEAN_FIELDS = new Set<string>([
  "UseCustomCookbooks",
  "UseOpsworksSecurityGroups",
  "ClonePermissions",
  "EnableSsl",
  "InstallUpdatesOnBoot",
  "EbsOptimized",
  "EnableAutoHealing",
  "AutoAssignElasticIps",
  "AutoAssignPublicIps",
  "UseEbsOptimizedInstances",
  "DeleteElasticIp",
  "DeleteVolumes",
  "Enable",
  "AllowSsh",
  "AllowSudo",
  "Force",
]);

const STRING_MAP = new Set<string>(["Attributes", "Tags"]);

const JSON_OBJECT = new Set<string>([
  "ConfigurationManager",
  "ChefConfiguration",
  "CustomCookbooksSource",
  "AppSource",
  "SslConfiguration",
  "Command",
  "UpScaling",
  "DownScaling",
  "AutoScalingSchedule",
  "InstanceIdentity",
  "LifecycleEventConfiguration",
  "CloudWatchLogsConfiguration",
  "CustomRecipes",
]);

const ACRONYMS: Readonly<Record<string, string>> = {
  Ecs: "ECS",
  Ip: "IP",
  Ips: "IPs",
  Rds: "RDS",
  Db: "DB",
  Ssl: "SSL",
  Json: "JSON",
  Raid: "RAID",
  Ebs: "EBS",
  Ec2: "EC2",
  Arn: "ARN",
  Aws: "AWS",
  Vpc: "VPC",
  Os: "OS",
  Ssh: "SSH",
  Cpu: "CPU",
  Ami: "AMI",
  Id: "ID",
  Ids: "IDs",
};

/** Every `(METHOD, path)` pair of the AWS OpsWorks Stacks OpenAPI document. */
const OPS: readonly OpDef[] = [
  { operationId: "AssignInstance", req: ["InstanceId", "LayerIds"] },
  { operationId: "AssignVolume", req: ["VolumeId"], opt: ["InstanceId"] },
  { operationId: "AssociateElasticIp", req: ["ElasticIp"], opt: ["InstanceId"] },
  { operationId: "AttachElasticLoadBalancer", req: ["ElasticLoadBalancerName", "LayerId"] },
  {
    operationId: "CloneStack",
    req: ["SourceStackId", "ServiceRoleArn"],
    opt: [
      "Name",
      "Region",
      "VpcId",
      "Attributes",
      "DefaultInstanceProfileArn",
      "DefaultOs",
      "HostnameTheme",
      "DefaultAvailabilityZone",
      "DefaultSubnetId",
      "CustomJson",
      "ConfigurationManager",
      "ChefConfiguration",
      "UseCustomCookbooks",
      "UseOpsworksSecurityGroups",
      "CustomCookbooksSource",
      "DefaultSshKeyName",
      "ClonePermissions",
      "CloneAppIds",
      "DefaultRootDeviceType",
      "AgentVersion",
    ],
  },
  {
    operationId: "CreateApp",
    req: ["StackId", "Name", "Type"],
    opt: [
      "Shortname",
      "Description",
      "DataSources",
      "AppSource",
      "Domains",
      "EnableSsl",
      "SslConfiguration",
      "Attributes",
      "Environment",
    ],
  },
  {
    operationId: "CreateDeployment",
    req: ["StackId", "Command"],
    opt: ["AppId", "InstanceIds", "LayerIds", "Comment", "CustomJson"],
  },
  {
    operationId: "CreateInstance",
    req: ["StackId", "LayerIds", "InstanceType"],
    opt: [
      "AutoScalingType",
      "Hostname",
      "Os",
      "AmiId",
      "SshKeyName",
      "AvailabilityZone",
      "VirtualizationType",
      "SubnetId",
      "Architecture",
      "RootDeviceType",
      "BlockDeviceMappings",
      "InstallUpdatesOnBoot",
      "EbsOptimized",
      "AgentVersion",
      "Tenancy",
    ],
  },
  {
    operationId: "CreateLayer",
    req: ["StackId", "Type", "Name", "Shortname"],
    opt: [
      "Attributes",
      "CloudWatchLogsConfiguration",
      "CustomInstanceProfileArn",
      "CustomJson",
      "CustomSecurityGroupIds",
      "Packages",
      "VolumeConfigurations",
      "EnableAutoHealing",
      "AutoAssignElasticIps",
      "AutoAssignPublicIps",
      "CustomRecipes",
      "InstallUpdatesOnBoot",
      "UseEbsOptimizedInstances",
      "LifecycleEventConfiguration",
    ],
  },
  {
    operationId: "CreateStack",
    req: ["Name", "Region", "ServiceRoleArn", "DefaultInstanceProfileArn"],
    opt: [
      "VpcId",
      "Attributes",
      "DefaultOs",
      "HostnameTheme",
      "DefaultAvailabilityZone",
      "DefaultSubnetId",
      "CustomJson",
      "ConfigurationManager",
      "ChefConfiguration",
      "UseCustomCookbooks",
      "UseOpsworksSecurityGroups",
      "CustomCookbooksSource",
      "DefaultSshKeyName",
      "DefaultRootDeviceType",
      "AgentVersion",
    ],
  },
  {
    operationId: "CreateUserProfile",
    req: ["IamUserArn"],
    opt: ["SshUsername", "SshPublicKey", "AllowSelfManagement"],
  },
  { operationId: "DeleteApp", req: ["AppId"] },
  { operationId: "DeleteInstance", req: ["InstanceId"], opt: ["DeleteElasticIp", "DeleteVolumes"] },
  { operationId: "DeleteLayer", req: ["LayerId"] },
  { operationId: "DeleteStack", req: ["StackId"] },
  { operationId: "DeleteUserProfile", req: ["IamUserArn"] },
  { operationId: "DeregisterEcsCluster", req: ["EcsClusterArn"] },
  { operationId: "DeregisterElasticIp", req: ["ElasticIp"] },
  { operationId: "DeregisterInstance", req: ["InstanceId"] },
  { operationId: "DeregisterRdsDbInstance", req: ["RdsDbInstanceArn"] },
  { operationId: "DeregisterVolume", req: ["VolumeId"] },
  { operationId: "DescribeAgentVersions", opt: ["StackId", "ConfigurationManager"] },
  { operationId: "DescribeApps", opt: ["StackId", "AppIds"] },
  { operationId: "DescribeCommands", opt: ["DeploymentId", "InstanceId", "CommandIds"] },
  { operationId: "DescribeDeployments", opt: ["StackId", "AppId", "DeploymentIds"] },
  {
    operationId: "DescribeEcsClusters",
    opt: ["EcsClusterArns", "StackId", "NextToken", "MaxResults"],
    query: ["MaxResults", "NextToken"],
  },
  { operationId: "DescribeElasticIps", opt: ["InstanceId", "StackId", "Ips"] },
  { operationId: "DescribeElasticLoadBalancers", opt: ["StackId", "LayerIds"] },
  { operationId: "DescribeInstances", opt: ["StackId", "LayerId", "InstanceIds"] },
  { operationId: "DescribeLayers", opt: ["StackId", "LayerIds"] },
  { operationId: "DescribeLoadBasedAutoScaling", req: ["LayerIds"] },
  { operationId: "DescribeMyUserProfile" },
  { operationId: "DescribeOperatingSystems" },
  { operationId: "DescribePermissions", opt: ["IamUserArn", "StackId"] },
  { operationId: "DescribeRaidArrays", opt: ["InstanceId", "StackId", "RaidArrayIds"] },
  { operationId: "DescribeRdsDbInstances", req: ["StackId"], opt: ["RdsDbInstanceArns"] },
  { operationId: "DescribeServiceErrors", opt: ["StackId", "InstanceId", "ServiceErrorIds"] },
  { operationId: "DescribeStackProvisioningParameters", req: ["StackId"] },
  { operationId: "DescribeStackSummary", req: ["StackId"] },
  { operationId: "DescribeStacks", opt: ["StackIds"] },
  { operationId: "DescribeTimeBasedAutoScaling", req: ["InstanceIds"] },
  { operationId: "DescribeUserProfiles", opt: ["IamUserArns"] },
  { operationId: "DescribeVolumes", opt: ["InstanceId", "StackId", "RaidArrayId", "VolumeIds"] },
  { operationId: "DetachElasticLoadBalancer", req: ["ElasticLoadBalancerName", "LayerId"] },
  { operationId: "DisassociateElasticIp", req: ["ElasticIp"] },
  { operationId: "GetHostnameSuggestion", req: ["LayerId"] },
  { operationId: "GrantAccess", req: ["InstanceId"], opt: ["ValidForInMinutes"] },
  { operationId: "ListTags", req: ["ResourceArn"], opt: ["MaxResults", "NextToken"] },
  { operationId: "RebootInstance", req: ["InstanceId"] },
  { operationId: "RegisterEcsCluster", req: ["EcsClusterArn", "StackId"] },
  { operationId: "RegisterElasticIp", req: ["ElasticIp", "StackId"] },
  {
    operationId: "RegisterInstance",
    req: ["StackId"],
    opt: [
      "Hostname",
      "PublicIp",
      "PrivateIp",
      "RsaPublicKey",
      "RsaPublicKeyFingerprint",
      "InstanceIdentity",
    ],
  },
  {
    operationId: "RegisterRdsDbInstance",
    req: ["StackId", "RdsDbInstanceArn", "DbUser", "DbPassword"],
  },
  { operationId: "RegisterVolume", req: ["StackId"], opt: ["Ec2VolumeId"] },
  {
    operationId: "SetLoadBasedAutoScaling",
    req: ["LayerId"],
    opt: ["Enable", "UpScaling", "DownScaling"],
  },
  {
    operationId: "SetPermission",
    req: ["StackId", "IamUserArn"],
    opt: ["AllowSsh", "AllowSudo", "Level"],
  },
  {
    operationId: "SetTimeBasedAutoScaling",
    req: ["InstanceId"],
    opt: ["AutoScalingSchedule"],
  },
  { operationId: "StartInstance", req: ["InstanceId"] },
  { operationId: "StartStack", req: ["StackId"] },
  { operationId: "StopInstance", req: ["InstanceId"], opt: ["Force"] },
  { operationId: "StopStack", req: ["StackId"] },
  { operationId: "TagResource", req: ["ResourceArn", "Tags"] },
  { operationId: "UnassignInstance", req: ["InstanceId"] },
  { operationId: "UnassignVolume", req: ["VolumeId"] },
  { operationId: "UntagResource", req: ["ResourceArn", "TagKeys"] },
  {
    operationId: "UpdateApp",
    req: ["AppId"],
    opt: [
      "Name",
      "Description",
      "DataSources",
      "Type",
      "AppSource",
      "Domains",
      "EnableSsl",
      "SslConfiguration",
      "Attributes",
      "Environment",
    ],
  },
  { operationId: "UpdateElasticIp", req: ["ElasticIp"], opt: ["Name"] },
  {
    operationId: "UpdateInstance",
    req: ["InstanceId"],
    opt: [
      "LayerIds",
      "InstanceType",
      "AutoScalingType",
      "Hostname",
      "Os",
      "AmiId",
      "SshKeyName",
      "Architecture",
      "InstallUpdatesOnBoot",
      "EbsOptimized",
      "AgentVersion",
    ],
  },
  {
    operationId: "UpdateLayer",
    req: ["LayerId"],
    opt: [
      "Name",
      "Shortname",
      "Attributes",
      "CloudWatchLogsConfiguration",
      "CustomInstanceProfileArn",
      "CustomJson",
      "CustomSecurityGroupIds",
      "Packages",
      "VolumeConfigurations",
      "EnableAutoHealing",
      "AutoAssignElasticIps",
      "AutoAssignPublicIps",
      "CustomRecipes",
      "InstallUpdatesOnBoot",
      "UseEbsOptimizedInstances",
      "LifecycleEventConfiguration",
    ],
  },
  { operationId: "UpdateMyUserProfile", opt: ["SshPublicKey"] },
  { operationId: "UpdateRdsDbInstance", req: ["RdsDbInstanceArn"], opt: ["DbUser", "DbPassword"] },
  {
    operationId: "UpdateStack",
    req: ["StackId"],
    opt: [
      "Name",
      "Attributes",
      "ServiceRoleArn",
      "DefaultInstanceProfileArn",
      "DefaultOs",
      "HostnameTheme",
      "DefaultAvailabilityZone",
      "DefaultSubnetId",
      "CustomJson",
      "ConfigurationManager",
      "ChefConfiguration",
      "UseCustomCookbooks",
      "CustomCookbooksSource",
      "DefaultSshKeyName",
      "DefaultRootDeviceType",
      "UseOpsworksSecurityGroups",
      "AgentVersion",
    ],
  },
  {
    operationId: "UpdateUserProfile",
    req: ["IamUserArn"],
    opt: ["SshUsername", "SshPublicKey", "AllowSelfManagement"],
  },
  { operationId: "UpdateVolume", req: ["VolumeId"], opt: ["Name", "MountPoint"] },
];

/** Split a PascalCase operation id into spoken words with correct acronyms. */
function describeOperation(operationId: string): string {
  const tokens = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(" ");
  return tokens
    .map((token, index) => {
      const acronym = ACRONYMS[token];
      if (acronym) return acronym;
      const lower = token.toLowerCase();
      return index === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
    })
    .join(" ");
}

/** camelCase / PascalCase to `snake_case` for MCP tool names. */
function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function fieldSchema(name: string): z.ZodTypeAny {
  if (STRING_ARRAY.has(name)) {
    return z.array(z.string().min(1)).describe(`${name} (list of strings)`);
  }
  if (JSON_ARRAY.has(name)) {
    return z.array(z.record(z.unknown())).describe(`${name} (list of objects)`);
  }
  if (NUMBER_FIELDS.has(name)) {
    return z.number().int().describe(`${name} (integer)`);
  }
  if (BOOLEAN_FIELDS.has(name)) {
    return z.boolean().describe(`${name} (boolean)`);
  }
  if (STRING_MAP.has(name)) {
    return z.record(z.string()).describe(`${name} (string map)`);
  }
  if (JSON_OBJECT.has(name)) {
    return z.record(z.unknown()).describe(`${name} (object)`);
  }
  return z.string().min(1).describe(`${name} (string)`);
}

function buildSchema(op: OpDef): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of op.req ?? []) {
    shape[name] = fieldSchema(name);
  }
  for (const name of op.opt ?? []) {
    shape[name] = fieldSchema(name).optional();
  }
  if (op.query) {
    shape.query = z
      .record(z.union([z.string(), z.number(), z.boolean()]))
      .optional()
      .describe("Extra query-string parameters");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "null" : typeof data === "string" ? data : (JSON.stringify(data) ?? "null");
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input - ${issues.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function buildBody(op: OpDef, data: Record<string, unknown>): JsonValue | undefined {
  const body: Record<string, JsonValue> = {};
  let hasField = false;
  for (const name of [...(op.req ?? []), ...(op.opt ?? [])]) {
    const value = data[name];
    if (value !== undefined) {
      body[name] = value as JsonValue;
      hasField = true;
    }
  }
  return hasField ? body : undefined;
}

function buildQuery(op: OpDef, data: Record<string, unknown>): CallOptions["query"] {
  const query: Record<string, string | number | boolean> = {};
  const extra = data.query;
  if (extra && typeof extra === "object") {
    for (const [key, value] of Object.entries(extra as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
  }
  for (const name of op.query ?? []) {
    const value = data[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[name] = value;
    }
  }
  return Object.keys(query).length > 0 ? query : undefined;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OpsWorksClient): readonly McpTool[] {
  return OPS.map((op) => {
    const schema = buildSchema(op);
    const path = endpointPath(op.operationId);
    return {
      name: snakeCase(op.operationId),
      description: `${describeOperation(op.operationId)} via AWS OpsWorks Stacks (POST ${path}).`,
      method: "POST",
      path,
      operationId: op.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as Record<string, unknown>;
        const body = buildBody(op, data);
        const query = buildQuery(op, data);
        try {
          const result = await client.invoke(op.operationId, {
            ...(query === undefined ? {} : { query }),
            ...(body === undefined ? {} : { body }),
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OpsWorksClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OpsWorksClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OpsWorksClient());

export type { ClientOptions };
