/**
 * Semantic MCP server for the AWS Backup Gateway API (2021-01-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  BackupGatewayClient,
  SERVICE_TARGET_PREFIX,
  type AssociateGatewayToServerRequest,
  type CreateGatewayRequest,
  type DeleteGatewayRequest,
  type DeleteHypervisorRequest,
  type DisassociateGatewayFromServerRequest,
  type GetBandwidthRateLimitScheduleRequest,
  type GetGatewayRequest,
  type GetHypervisorPropertyMappingsRequest,
  type GetHypervisorRequest,
  type GetVirtualMachineRequest,
  type ImportHypervisorConfigurationRequest,
  type JsonObject,
  type ListGatewaysRequest,
  type ListHypervisorsRequest,
  type ListTagsForResourceRequest,
  type ListVirtualMachinesRequest,
  type PutBandwidthRateLimitScheduleRequest,
  type PutHypervisorPropertyMappingsRequest,
  type PutMaintenanceStartTimeRequest,
  type StartVirtualMachinesMetadataSyncRequest,
  type TagResourceRequest,
  type TestHypervisorConfigurationRequest,
  type UntagResourceRequest,
  type UpdateGatewayInformationRequest,
  type UpdateGatewaySoftwareNowRequest,
  type UpdateHypervisorRequest,
} from "./client";

const ARN_PATTERN = /^arn:(aws|aws-cn|aws-us-gov):backup-gateway(:[a-zA-Z-0-9]+){3}\/[a-zA-Z-0-9]+$/;

const gatewayArnSchema = z
  .string()
  .min(50)
  .max(500)
  .regex(ARN_PATTERN)
  .describe("Amazon Resource Name (ARN) of a gateway, e.g. arn:aws:backup-gateway:us-east-1:000000000000:gateway/gw-0000ABCDEFGIJKL.");

const serverArnSchema = z
  .string()
  .min(50)
  .max(500)
  .regex(ARN_PATTERN)
  .describe("Amazon Resource Name (ARN) of a hypervisor or server.");

const resourceArnSchema = z
  .string()
  .min(50)
  .max(500)
  .regex(ARN_PATTERN)
  .describe("Amazon Resource Name (ARN) of a backup gateway resource.");

const iamRoleArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name (ARN) of an IAM role.");

const kmsKeyArnSchema = z
  .string()
  .min(50)
  .max(500)
  .describe("Amazon Resource Name (ARN) of a KMS key or alias.");

const logGroupArnSchema = z
  .string()
  .max(2048)
  .describe("Amazon Resource Name (ARN) of a CloudWatch log group; empty string clears it.");

const nameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9-]*$/)
  .describe("Display name: letters, digits and hyphens only.");

const hostSchema = z
  .string()
  .min(3)
  .max(128)
  .describe("Server host of the hypervisor: an IP address or a fully-qualified domain name.");

const usernameSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("User name used to log in to the hypervisor.");

const passwordSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("Password used to log in to the hypervisor.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1000)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .describe("Maximum number of items to return in this page.");

const hourOfDaySchema = z.number().int().min(0).max(23).describe("Hour of the day, 0 to 23.");
const minuteOfHourSchema = z
  .number()
  .int()
  .min(0)
  .max(59)
  .describe("Minute of the hour, 0 to 59.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key; cannot start with aws:."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("A key-value pair used to manage, filter and search for resources.");

const tagsSchema = z.array(tagSchema).max(50).describe("Up to 50 tags to assign.");

const bandwidthRateLimitIntervalSchema = z
  .object({
    AverageUploadRateLimitInBitsPerSec: z
      .number()
      .int()
      .min(51200)
      .max(8000000000000)
      .optional()
      .describe("Average upload rate limit for the interval, in bits per second."),
    DaysOfWeek: z
      .array(z.number().int().min(0).max(6))
      .min(1)
      .max(7)
      .describe("Days of the week covered by the interval, 0 (Sunday) to 6 (Saturday)."),
    EndHourOfDay: hourOfDaySchema,
    EndMinuteOfHour: minuteOfHourSchema,
    StartHourOfDay: hourOfDaySchema,
    StartMinuteOfHour: minuteOfHourSchema,
  })
  .describe("A bandwidth rate limit interval for a gateway.");

const vmwareToAwsTagMappingSchema = z
  .object({
    AwsTagKey: z.string().min(1).max(128).describe("Key part of the AWS tag."),
    AwsTagValue: z.string().max(256).describe("Value part of the AWS tag."),
    VmwareCategory: z.string().min(1).max(80).describe("VMware category of the tag."),
    VmwareTagName: z.string().min(1).max(80).describe("User-defined VMware tag name."),
  })
  .describe("Mapping of an on-premises VMware tag to an AWS tag.");

function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: BackupGatewayClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: BackupGatewayClient) => Promise<unknown>;
}

let sharedClient: BackupGatewayClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): BackupGatewayClient {
  if (sharedClient === null) {
    sharedClient = new BackupGatewayClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: targetPath(spec.operationId),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: BackupGatewayClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateGatewayToServer",
    description: "Associates a backup gateway with your server so you can back up and restore VMs.",
    operationId: "AssociateGatewayToServer",
    inputSchema: z.object({ GatewayArn: gatewayArnSchema, ServerArn: serverArnSchema }),
    handler: (input, client) =>
      client.associateGatewayToServer(input as AssociateGatewayToServerRequest),
  }),
  defineTool({
    name: "CreateGateway",
    description: "Creates a backup gateway that can later be associated with a server.",
    operationId: "CreateGateway",
    inputSchema: z.object({
      ActivationKey: z
        .string()
        .min(1)
        .max(50)
        .regex(/^[0-9a-zA-Z-]+$/)
        .describe("Activation key of the gateway being created."),
      GatewayDisplayName: nameSchema,
      GatewayType: z.enum(["BACKUP_VM"]).describe("Type of the gateway to create."),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createGateway(input as CreateGatewayRequest),
  }),
  defineTool({
    name: "DeleteGateway",
    description: "Deletes a backup gateway.",
    operationId: "DeleteGateway",
    inputSchema: z.object({ GatewayArn: gatewayArnSchema }),
    handler: (input, client) => client.deleteGateway(input as DeleteGatewayRequest),
  }),
  defineTool({
    name: "DeleteHypervisor",
    description: "Deletes a hypervisor.",
    operationId: "DeleteHypervisor",
    inputSchema: z.object({ HypervisorArn: serverArnSchema }),
    handler: (input, client) => client.deleteHypervisor(input as DeleteHypervisorRequest),
  }),
  defineTool({
    name: "DisassociateGatewayFromServer",
    description: "Disassociates a backup gateway from its server so it can no longer reach the VMs.",
    operationId: "DisassociateGatewayFromServer",
    inputSchema: z.object({ GatewayArn: gatewayArnSchema }),
    handler: (input, client) =>
      client.disassociateGatewayFromServer(input as DisassociateGatewayFromServerRequest),
  }),
  defineTool({
    name: "GetBandwidthRateLimitSchedule",
    description: "Retrieves the bandwidth rate limit schedule for a specified gateway.",
    operationId: "GetBandwidthRateLimitSchedule",
    inputSchema: z.object({ GatewayArn: gatewayArnSchema }),
    handler: (input, client) =>
      client.getBandwidthRateLimitSchedule(input as GetBandwidthRateLimitScheduleRequest),
  }),
  defineTool({
    name: "GetGateway",
    description: "By providing the ARN, returns the gateway.",
    operationId: "GetGateway",
    inputSchema: z.object({ GatewayArn: gatewayArnSchema }),
    handler: (input, client) => client.getGateway(input as GetGatewayRequest),
  }),
  defineTool({
    name: "GetHypervisor",
    description: "Requests information about the specified hypervisor.",
    operationId: "GetHypervisor",
    inputSchema: z.object({ HypervisorArn: serverArnSchema }),
    handler: (input, client) => client.getHypervisor(input as GetHypervisorRequest),
  }),
  defineTool({
    name: "GetHypervisorPropertyMappings",
    description: "Retrieves the property mappings of on-premises tags to AWS tags for a hypervisor.",
    operationId: "GetHypervisorPropertyMappings",
    inputSchema: z.object({ HypervisorArn: serverArnSchema }),
    handler: (input, client) =>
      client.getHypervisorPropertyMappings(input as GetHypervisorPropertyMappingsRequest),
  }),
  defineTool({
    name: "GetVirtualMachine",
    description: "By providing the ARN, returns the virtual machine.",
    operationId: "GetVirtualMachine",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.getVirtualMachine(input as GetVirtualMachineRequest),
  }),
  defineTool({
    name: "ImportHypervisorConfiguration",
    description: "Connects to a hypervisor by importing its configuration.",
    operationId: "ImportHypervisorConfiguration",
    inputSchema: z.object({
      Host: hostSchema,
      KmsKeyArn: kmsKeyArnSchema.optional(),
      Name: nameSchema,
      Password: passwordSchema.optional(),
      Tags: tagsSchema.optional(),
      Username: usernameSchema.optional(),
    }),
    handler: (input, client) =>
      client.importHypervisorConfiguration(input as ImportHypervisorConfigurationRequest),
  }),
  defineTool({
    name: "ListGateways",
    description: "Lists backup gateways owned by the account in the region, ordered by ARN.",
    operationId: "ListGateways",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listGateways(input as ListGatewaysRequest),
  }),
  defineTool({
    name: "ListHypervisors",
    description: "Lists your hypervisors.",
    operationId: "ListHypervisors",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listHypervisors(input as ListHypervisorsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags applied to the resource identified by its ARN.",
    operationId: "ListTagsForResource",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ListVirtualMachines",
    description: "Lists your virtual machines.",
    operationId: "ListVirtualMachines",
    inputSchema: z.object({
      HypervisorArn: serverArnSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listVirtualMachines(input as ListVirtualMachinesRequest),
  }),
  defineTool({
    name: "PutBandwidthRateLimitSchedule",
    description: "Sets the bandwidth rate limit schedule for a specified gateway.",
    operationId: "PutBandwidthRateLimitSchedule",
    inputSchema: z.object({
      BandwidthRateLimitIntervals: z
        .array(bandwidthRateLimitIntervalSchema)
        .max(20)
        .describe("Intervals composing the bandwidth rate limit schedule; empty clears it."),
      GatewayArn: gatewayArnSchema,
    }),
    handler: (input, client) =>
      client.putBandwidthRateLimitSchedule(input as PutBandwidthRateLimitScheduleRequest),
  }),
  defineTool({
    name: "PutHypervisorPropertyMappings",
    description: "Sets the property mappings of on-premises tags to AWS tags for a hypervisor.",
    operationId: "PutHypervisorPropertyMappings",
    inputSchema: z.object({
      HypervisorArn: serverArnSchema,
      IamRoleArn: iamRoleArnSchema,
      VmwareToAwsTagMappings: z
        .array(vmwareToAwsTagMappingSchema)
        .describe("VMware to AWS tag mappings to apply."),
    }),
    handler: (input, client) =>
      client.putHypervisorPropertyMappings(input as PutHypervisorPropertyMappingsRequest),
  }),
  defineTool({
    name: "PutMaintenanceStartTime",
    description: "Sets the maintenance start time for a gateway.",
    operationId: "PutMaintenanceStartTime",
    inputSchema: z.object({
      DayOfMonth: z.number().int().min(1).max(31).optional().describe("Day of the month, 1 to 31."),
      DayOfWeek: z.number().int().min(0).max(6).optional().describe("Day of the week, 0 to 6."),
      GatewayArn: gatewayArnSchema,
      HourOfDay: hourOfDaySchema,
      MinuteOfHour: minuteOfHourSchema,
    }),
    handler: (input, client) =>
      client.putMaintenanceStartTime(input as PutMaintenanceStartTimeRequest),
  }),
  defineTool({
    name: "StartVirtualMachinesMetadataSync",
    description: "Sends a request to sync metadata across the specified virtual machines.",
    operationId: "StartVirtualMachinesMetadataSync",
    inputSchema: z.object({ HypervisorArn: serverArnSchema }),
    handler: (input, client) =>
      client.startVirtualMachinesMetadataSync(input as StartVirtualMachinesMetadataSyncRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Tags the resource.",
    operationId: "TagResource",
    inputSchema: z.object({ ResourceARN: resourceArnSchema, Tags: tagsSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "TestHypervisorConfiguration",
    description: "Tests a hypervisor configuration to validate that the gateway can connect.",
    operationId: "TestHypervisorConfiguration",
    inputSchema: z.object({
      GatewayArn: gatewayArnSchema,
      Host: hostSchema,
      Password: passwordSchema.optional(),
      Username: usernameSchema.optional(),
    }),
    handler: (input, client) =>
      client.testHypervisorConfiguration(input as TestHypervisorConfigurationRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from the resource.",
    operationId: "UntagResource",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateGatewayInformation",
    description: "Updates a gateway's name; the gateway is selected by its ARN.",
    operationId: "UpdateGatewayInformation",
    inputSchema: z.object({
      GatewayArn: gatewayArnSchema,
      GatewayDisplayName: nameSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateGatewayInformation(input as UpdateGatewayInformationRequest),
  }),
  defineTool({
    name: "UpdateGatewaySoftwareNow",
    description: "Updates the gateway virtual machine software, triggering the update immediately.",
    operationId: "UpdateGatewaySoftwareNow",
    inputSchema: z.object({ GatewayArn: gatewayArnSchema }),
    handler: (input, client) =>
      client.updateGatewaySoftwareNow(input as UpdateGatewaySoftwareNowRequest),
  }),
  defineTool({
    name: "UpdateHypervisor",
    description: "Updates hypervisor metadata including its host, user name and password.",
    operationId: "UpdateHypervisor",
    inputSchema: z.object({
      Host: hostSchema.optional(),
      HypervisorArn: serverArnSchema,
      LogGroupArn: logGroupArnSchema.optional(),
      Name: nameSchema.optional(),
      Password: passwordSchema.optional(),
      Username: usernameSchema.optional(),
    }),
    handler: (input, client) => client.updateHypervisor(input as UpdateHypervisorRequest),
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
  client?: BackupGatewayClient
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
