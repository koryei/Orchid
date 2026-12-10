/**
 * Semantic MCP server for the AWS CloudHSM API (2014-05-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CloudHsmClient,
  type AddTagsToResourceRequest,
  type CreateHapgRequest,
  type CreateHsmRequest,
  type CreateLunaClientRequest,
  type DeleteHapgRequest,
  type DeleteHsmRequest,
  type DeleteLunaClientRequest,
  type DescribeHapgRequest,
  type DescribeHsmRequest,
  type DescribeLunaClientRequest,
  type GetConfigRequest,
  type JsonObject,
  type ListHapgsRequest,
  type ListHsmsRequest,
  type ListLunaClientsRequest,
  type ListTagsForResourceRequest,
  type ModifyHapgRequest,
  type ModifyHsmRequest,
  type ModifyLunaClientRequest,
  type RemoveTagsFromResourceRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:aws/)
  .describe("Amazon Resource Name of a CloudHSM resource.");

const hsmArnSchema = arnSchema.describe(
  "ARN of the HSM, e.g. arn:aws:cloudhsm:us-east-1:123456789012:hsm-1234abcd."
);

const hapgArnSchema = arnSchema.describe("ARN of the high-availability partition group (HAPG).");

const clientArnSchema = arnSchema.describe(
  "ARN of the HSM client, e.g. arn:aws:cloudhsm:us-east-1:123456789012:client-1234abcd."
);

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key, unique per resource."),
    Value: z.string().min(0).max(256).describe("Tag value."),
  })
  .describe("A key-value pair identifying metadata on a CloudHSM resource.");

const tagListSchema = z.array(tagSchema).min(1).describe("One or more tags.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .describe("Tag keys to remove; specify only the key, not the value.");

const nextTokenSchema = z
  .string()
  .max(1024)
  .describe("Opaque pagination token from a previous truncated response.");

const labelSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Human readable label made of letters, digits, underscores, dots and dashes.");

const ipAddressSchema = z
  .string()
  .regex(/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/)
  .describe("IPv4 address.");

const subnetIdSchema = z
  .string()
  .regex(/^subnet-[0-9a-f]{8}$/)
  .describe("Identifier of the VPC subnet, e.g. subnet-1234abcd.");

const iamRoleArnSchema = z
  .string()
  .regex(/^arn:aws(-iso)?:iam::\d{12}:role\/[a-zA-Z0-9_+=,.@-]{1,64}$/)
  .describe("ARN of the IAM role that lets CloudHSM allocate an ENI.");

const sshKeySchema = z.string().min(1).describe("SSH public key to install on the HSM.");

const certificateSchema = z
  .string()
  .min(600)
  .max(2400)
  .describe("Base64 encoded X.509 v3 certificate installed on the HSMs used by the client.");

const certificateFingerprintSchema = z
  .string()
  .regex(/^([0-9a-fA-F]{2}:){15}[0-9a-fA-F]{2}$/)
  .describe("Colon-separated hexadecimal SHA-1 fingerprint of the client certificate.");

const clientVersionSchema = z
  .enum(["5.1", "5.3"])
  .describe("Client software version requesting the configuration.");

const hapgListSchema = z
  .array(hapgArnSchema)
  .min(1)
  .describe("ARNs of the HAPGs associated with the client.");

const partitionSerialListSchema = z
  .array(z.string().regex(/^\d{6,12}$/))
  .describe("Partition serial numbers to make members of the HAPG.");

const subscriptionTypeSchema = z.enum(["PRODUCTION"]).describe("Subscription tier for the HSM.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("Idempotency token; repeat calls with the same token are ignored.");

const hsmSerialNumberSchema = z
  .string()
  .regex(/^\d{1,16}$/)
  .describe("Serial number of the HSM; specify this or HsmArn.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CloudHsmClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudHsmClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: CloudHsmClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: CloudHsmClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudHsmClient {
  if (sharedClient === null) {
    sharedClient = new CloudHsmClient();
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
    handler: (input: unknown, client?: CloudHsmClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddTagsToResource",
    description: "Adds or overwrites one or more tags for the specified AWS CloudHSM resource.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.AddTagsToResource",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      TagList: tagListSchema,
    }),
    handler: (input, client) => client.addTagsToResource(input as AddTagsToResourceRequest),
  }),
  defineTool({
    name: "CreateHapg",
    description: "Creates a high-availability partition group spanning multiple physical HSMs.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.CreateHapg",
    inputSchema: z.object({ Label: labelSchema }),
    handler: (input, client) => client.createHapg(input as CreateHapgRequest),
  }),
  defineTool({
    name: "CreateHsm",
    description: "Creates an uninitialized HSM instance in the given subnet.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.CreateHsm",
    inputSchema: z.object({
      SubnetId: subnetIdSchema,
      SshKey: sshKeySchema,
      EniIp: ipAddressSchema.optional(),
      IamRoleArn: iamRoleArnSchema,
      ExternalId: z
        .string()
        .max(64)
        .optional()
        .describe("External ID from the IAM role, if present."),
      SubscriptionType: subscriptionTypeSchema,
      ClientToken: clientTokenSchema.optional(),
      SyslogIp: ipAddressSchema.optional(),
    }),
    handler: (input, client) => client.createHsm(input as CreateHsmRequest),
  }),
  defineTool({
    name: "CreateLunaClient",
    description: "Creates an HSM client from a Base64 encoded X.509 certificate.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.CreateLunaClient",
    inputSchema: z.object({
      Label: labelSchema.optional(),
      Certificate: certificateSchema,
    }),
    handler: (input, client) => client.createLunaClient(input as CreateLunaClientRequest),
  }),
  defineTool({
    name: "DeleteHapg",
    description: "Deletes a high-availability partition group.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DeleteHapg",
    inputSchema: z.object({ HapgArn: hapgArnSchema }),
    handler: (input, client) => client.deleteHapg(input as DeleteHapgRequest),
  }),
  defineTool({
    name: "DeleteHsm",
    description: "Deletes an HSM; this operation cannot be undone.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DeleteHsm",
    inputSchema: z.object({ HsmArn: hsmArnSchema }),
    handler: (input, client) => client.deleteHsm(input as DeleteHsmRequest),
  }),
  defineTool({
    name: "DeleteLunaClient",
    description: "Deletes a client.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DeleteLunaClient",
    inputSchema: z.object({ ClientArn: clientArnSchema }),
    handler: (input, client) => client.deleteLunaClient(input as DeleteLunaClientRequest),
  }),
  defineTool({
    name: "DescribeHapg",
    description: "Retrieves information about a high-availability partition group.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DescribeHapg",
    inputSchema: z.object({ HapgArn: hapgArnSchema }),
    handler: (input, client) => client.describeHapg(input as DescribeHapgRequest),
  }),
  defineTool({
    name: "DescribeHsm",
    description: "Retrieves information about an HSM identified by ARN or serial number.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DescribeHsm",
    inputSchema: z
      .object({
        HsmArn: hsmArnSchema.optional(),
        HsmSerialNumber: hsmSerialNumberSchema.optional(),
      })
      .refine((value) => value.HsmArn !== undefined || value.HsmSerialNumber !== undefined, {
        message: "Either HsmArn or HsmSerialNumber must be specified.",
      }),
    handler: (input, client) => client.describeHsm(input as DescribeHsmRequest),
  }),
  defineTool({
    name: "DescribeLunaClient",
    description: "Retrieves information about an HSM client.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DescribeLunaClient",
    inputSchema: z
      .object({
        ClientArn: clientArnSchema.optional(),
        CertificateFingerprint: certificateFingerprintSchema.optional(),
      })
      .refine(
        (value) => value.ClientArn !== undefined || value.CertificateFingerprint !== undefined,
        { message: "Either ClientArn or CertificateFingerprint must be specified." }
      ),
    handler: (input, client) => client.describeLunaClient(input as DescribeLunaClientRequest),
  }),
  defineTool({
    name: "GetConfig",
    description:
      "Gets the configuration files necessary to connect to all HAPGs the client is associated with.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.GetConfig",
    inputSchema: z.object({
      ClientArn: clientArnSchema,
      ClientVersion: clientVersionSchema,
      HapgList: hapgListSchema,
    }),
    handler: (input, client) => client.getConfig(input as GetConfigRequest),
  }),
  defineTool({
    name: "ListAvailableZones",
    description: "Lists the Availability Zones that have available AWS CloudHSM capacity.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ListAvailableZones",
    inputSchema: z.object({}),
    handler: (_input, client) => client.listAvailableZones({}),
  }),
  defineTool({
    name: "ListHapgs",
    description: "Lists the high-availability partition groups for the account.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ListHapgs",
    inputSchema: z.object({ NextToken: nextTokenSchema.optional() }),
    handler: (input, client) => client.listHapgs(input as ListHapgsRequest),
  }),
  defineTool({
    name: "ListHsms",
    description: "Retrieves the identifiers of all HSMs provisioned for the current customer.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ListHsms",
    inputSchema: z.object({ NextToken: nextTokenSchema.optional() }),
    handler: (input, client) => client.listHsms(input as ListHsmsRequest),
  }),
  defineTool({
    name: "ListLunaClients",
    description: "Lists all of the clients.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ListLunaClients",
    inputSchema: z.object({ NextToken: nextTokenSchema.optional() }),
    handler: (input, client) => client.listLunaClients(input as ListLunaClientsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of all tags for the specified AWS CloudHSM resource.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ListTagsForResource",
    inputSchema: z.object({ ResourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ModifyHapg",
    description: "Modifies an existing high-availability partition group.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ModifyHapg",
    inputSchema: z.object({
      HapgArn: hapgArnSchema,
      Label: labelSchema.optional(),
      PartitionSerialList: partitionSerialListSchema.optional(),
    }),
    handler: (input, client) => client.modifyHapg(input as ModifyHapgRequest),
  }),
  defineTool({
    name: "ModifyHsm",
    description: "Modifies an HSM; the HSM may be offline for up to 15 minutes.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ModifyHsm",
    inputSchema: z.object({
      HsmArn: hsmArnSchema,
      SubnetId: subnetIdSchema.optional(),
      EniIp: ipAddressSchema.optional(),
      IamRoleArn: iamRoleArnSchema.optional(),
      ExternalId: z.string().max(64).optional().describe("The new external ID."),
      SyslogIp: ipAddressSchema.optional(),
    }),
    handler: (input, client) => client.modifyHsm(input as ModifyHsmRequest),
  }),
  defineTool({
    name: "ModifyLunaClient",
    description: "Modifies the certificate used by the client.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ModifyLunaClient",
    inputSchema: z.object({
      ClientArn: clientArnSchema,
      Certificate: certificateSchema,
    }),
    handler: (input, client) => client.modifyLunaClient(input as ModifyLunaClientRequest),
  }),
  defineTool({
    name: "RemoveTagsFromResource",
    description: "Removes one or more tags from the specified AWS CloudHSM resource.",
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.RemoveTagsFromResource",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      TagKeyList: tagKeyListSchema,
    }),
    handler: (input, client) =>
      client.removeTagsFromResource(input as RemoveTagsFromResourceRequest),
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
  client?: CloudHsmClient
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
