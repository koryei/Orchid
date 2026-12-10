/**
 * Semantic MCP server for Amazon AppStream 2.0 (2016-12-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import {
  AppStreamClient,
  OPERATION_IDS,
  operationPath,
  type JsonObject,
  type OperationId,
} from "./client";
import type { QueryValue } from "./url";

/** A JSON value accepted in free-form AppStream payloads. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(z.string(), jsonValue),
  ])
);

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.string(), jsonValue);

const stringSchema = z.string().min(1);
const nameSchema = z.string().min(1).max(101);
const arnSchema = z.string().min(1);
const stringListSchema = z.array(z.string().min(1));
const objectListSchema = z.array(jsonObjectSchema);
const stringMapSchema = z.record(z.string(), z.string());

const querySchema = z
  .object({
    MaxResults: z.union([z.string(), z.number()]).optional(),
    NextToken: z.string().optional(),
  })
  .optional();

/** Field kinds used to describe the required members of an operation payload. */
type FieldKind = "string" | "name" | "arn" | "object" | "objectList" | "stringList" | "stringMap";

const FIELD_SCHEMAS: Record<FieldKind, z.ZodTypeAny> = {
  string: stringSchema,
  name: nameSchema,
  arn: arnSchema,
  object: jsonObjectSchema,
  objectList: objectListSchema,
  stringList: stringListSchema,
  stringMap: stringMapSchema,
};

const REQUIRED_FIELDS: Partial<Record<OperationId, Record<string, FieldKind>>> = {
  AssociateAppBlockBuilderAppBlock: { AppBlockArn: "arn", AppBlockBuilderName: "name" },
  AssociateApplicationFleet: { FleetName: "name", ApplicationArn: "arn" },
  AssociateApplicationToEntitlement: {
    StackName: "name",
    EntitlementName: "name",
    ApplicationIdentifier: "string",
  },
  AssociateFleet: { FleetName: "string", StackName: "string" },
  BatchAssociateUserStack: { UserStackAssociations: "objectList" },
  BatchDisassociateUserStack: { UserStackAssociations: "objectList" },
  CopyImage: { SourceImageName: "name", DestinationImageName: "name", DestinationRegion: "string" },
  CreateAppBlock: { Name: "name", SourceS3Location: "object" },
  CreateAppBlockBuilder: {
    Name: "name",
    Platform: "string",
    InstanceType: "string",
    VpcConfig: "object",
  },
  CreateAppBlockBuilderStreamingURL: { AppBlockBuilderName: "name" },
  CreateApplication: {
    Name: "name",
    IconS3Location: "object",
    LaunchPath: "string",
    Platforms: "stringList",
    InstanceFamilies: "stringList",
    AppBlockArn: "arn",
  },
  CreateDirectoryConfig: { DirectoryName: "string", OrganizationalUnitDistinguishedNames: "stringList" },
  CreateEntitlement: { Name: "name", StackName: "name", AppVisibility: "string", Attributes: "objectList" },
  CreateFleet: { Name: "name", InstanceType: "string" },
  CreateImageBuilder: { Name: "name", InstanceType: "string" },
  CreateImageBuilderStreamingURL: { Name: "string" },
  CreateStack: { Name: "name" },
  CreateStreamingURL: { StackName: "string", FleetName: "string", UserId: "string" },
  CreateUpdatedImage: { existingImageName: "name", newImageName: "name" },
  CreateUser: { UserName: "string", AuthenticationType: "string" },
  DeleteAppBlock: { Name: "name" },
  DeleteAppBlockBuilder: { Name: "name" },
  DeleteApplication: { Name: "name" },
  DeleteDirectoryConfig: { DirectoryName: "string" },
  DeleteEntitlement: { Name: "name", StackName: "name" },
  DeleteFleet: { Name: "string" },
  DeleteImage: { Name: "name" },
  DeleteImageBuilder: { Name: "name" },
  DeleteImagePermissions: { Name: "name", SharedAccountId: "string" },
  DeleteStack: { Name: "string" },
  DeleteUser: { UserName: "string", AuthenticationType: "string" },
  DescribeEntitlements: { StackName: "name" },
  DescribeImagePermissions: { Name: "name" },
  DescribeSessions: { StackName: "string", FleetName: "string" },
  DescribeUsers: { AuthenticationType: "string" },
  DisableUser: { UserName: "string", AuthenticationType: "string" },
  DisassociateAppBlockBuilderAppBlock: { AppBlockArn: "arn", AppBlockBuilderName: "name" },
  DisassociateApplicationFleet: { FleetName: "name", ApplicationArn: "arn" },
  DisassociateApplicationFromEntitlement: {
    StackName: "name",
    EntitlementName: "name",
    ApplicationIdentifier: "string",
  },
  DisassociateFleet: { FleetName: "string", StackName: "string" },
  EnableUser: { UserName: "string", AuthenticationType: "string" },
  ExpireSession: { SessionId: "string" },
  ListAssociatedFleets: { StackName: "string" },
  ListAssociatedStacks: { FleetName: "string" },
  ListEntitledApplications: { StackName: "name", EntitlementName: "name" },
  ListTagsForResource: { ResourceArn: "arn" },
  StartAppBlockBuilder: { Name: "name" },
  StartFleet: { Name: "string" },
  StartImageBuilder: { Name: "string" },
  StopAppBlockBuilder: { Name: "name" },
  StopFleet: { Name: "string" },
  StopImageBuilder: { Name: "string" },
  TagResource: { ResourceArn: "arn", Tags: "stringMap" },
  UntagResource: { ResourceArn: "arn", TagKeys: "stringList" },
  UpdateAppBlockBuilder: { Name: "name" },
  UpdateApplication: { Name: "name" },
  UpdateDirectoryConfig: { DirectoryName: "string" },
  UpdateEntitlement: { Name: "name", StackName: "name" },
  UpdateImagePermissions: { Name: "name", SharedAccountId: "string", ImagePermissions: "object" },
  UpdateStack: { Name: "string" },
};

const DESCRIPTIONS: Record<OperationId, string> = {
  AssociateAppBlockBuilderAppBlock: "Associates the specified app block builder with the specified app block.",
  AssociateApplicationFleet: "Associates the specified application with the specified fleet.",
  AssociateApplicationToEntitlement: "Associates an application with an entitlement.",
  AssociateFleet: "Associates the specified fleet with the specified stack.",
  BatchAssociateUserStack: "Associates the specified users with the specified stacks.",
  BatchDisassociateUserStack: "Disassociates the specified users from the specified stacks.",
  CopyImage: "Copies an image within the same region or to a new region in the same account.",
  CreateAppBlock: "Creates an app block that stores the virtual hard disk and setup script.",
  CreateAppBlockBuilder: "Creates an app block builder.",
  CreateAppBlockBuilderStreamingURL: "Creates a URL to start an app block builder streaming session.",
  CreateApplication: "Creates an application that is assignable to Elastic fleet instances.",
  CreateDirectoryConfig: "Creates a Directory Config object for joining Active Directory domains.",
  CreateEntitlement: "Creates a new entitlement that controls access to applications in a stack.",
  CreateFleet: "Creates a fleet of streaming instances for applications and desktops.",
  CreateImageBuilder: "Creates an image builder virtual machine used to create an image.",
  CreateImageBuilderStreamingURL: "Creates a URL to start an image builder streaming session.",
  CreateStack: "Creates a stack to start streaming applications to users.",
  CreateStreamingURL: "Creates a temporary URL to start an AppStream 2.0 streaming session.",
  CreateUpdatedImage: "Creates a new image with the latest OS, driver and agent updates.",
  CreateUsageReportSubscription: "Creates a usage report subscription; reports are generated daily.",
  CreateUser: "Creates a new user in the user pool.",
  DeleteAppBlock: "Deletes an app block.",
  DeleteAppBlockBuilder: "Deletes an app block builder that has no app block association.",
  DeleteApplication: "Deletes an application.",
  DeleteDirectoryConfig: "Deletes the specified Directory Config object.",
  DeleteEntitlement: "Deletes the specified entitlement.",
  DeleteFleet: "Deletes the specified fleet.",
  DeleteImage: "Deletes the specified image when it is no longer in use.",
  DeleteImageBuilder: "Deletes the specified image builder and releases the capacity.",
  DeleteImagePermissions: "Deletes permissions for the specified private image.",
  DeleteStack: "Deletes the specified stack and releases its reservations.",
  DeleteUsageReportSubscription: "Disables usage report generation.",
  DeleteUser: "Deletes a user from the user pool.",
  DescribeAppBlockBuilderAppBlockAssociations: "Retrieves app block builder associations for app blocks.",
  DescribeAppBlockBuilders: "Retrieves one or more app block builders.",
  DescribeAppBlocks: "Retrieves one or more app blocks.",
  DescribeApplicationFleetAssociations: "Retrieves application fleet associations for a fleet or application.",
  DescribeApplications: "Retrieves one or more applications.",
  DescribeDirectoryConfigs: "Retrieves Directory Config objects for Active Directory domain joins.",
  DescribeEntitlements: "Retrieves one or more entitlements.",
  DescribeFleets: "Retrieves one or more fleets, or all fleets in the account.",
  DescribeImageBuilders: "Retrieves one or more image builders, or all image builders in the account.",
  DescribeImagePermissions: "Retrieves the sharing permissions of a private image you own.",
  DescribeImages: "Retrieves one or more images, or all images in the account.",
  DescribeSessions: "Retrieves streaming sessions for a specified stack and fleet.",
  DescribeStacks: "Retrieves one or more stacks, or all stacks in the account.",
  DescribeUsageReportSubscriptions: "Retrieves one or more usage report subscriptions.",
  DescribeUserStackAssociations: "Retrieves UserStackAssociation objects for a stack or user.",
  DescribeUsers: "Retrieves one or more users in the user pool.",
  DisableUser: "Disables a user in the user pool until they are re-enabled.",
  DisassociateAppBlockBuilderAppBlock: "Disassociates an app block builder from an app block.",
  DisassociateApplicationFleet: "Disassociates the specified application from the fleet.",
  DisassociateApplicationFromEntitlement: "Deletes an application from an entitlement.",
  DisassociateFleet: "Disassociates the specified fleet from the specified stack.",
  EnableUser: "Enables a user in the user pool so they can sign in again.",
  ExpireSession: "Immediately stops the specified streaming session.",
  ListAssociatedFleets: "Retrieves the fleet names associated with the specified stack.",
  ListAssociatedStacks: "Retrieves the stack names associated with the specified fleet.",
  ListEntitledApplications: "Retrieves the applications entitled to a given entitlement.",
  ListTagsForResource: "Retrieves all tags for the specified AppStream 2.0 resource.",
  StartAppBlockBuilder: "Starts an app block builder associated with an app block.",
  StartFleet: "Starts the specified fleet.",
  StartImageBuilder: "Starts the specified image builder.",
  StopAppBlockBuilder: "Stops an app block builder and terminates its instance.",
  StopFleet: "Stops the specified fleet.",
  StopImageBuilder: "Stops the specified image builder.",
  TagResource: "Adds or overwrites one or more tags for an AppStream 2.0 resource.",
  UntagResource: "Disassociates one or more tags from an AppStream 2.0 resource.",
  UpdateAppBlockBuilder: "Updates an app block builder.",
  UpdateApplication: "Updates the specified application.",
  UpdateDirectoryConfig: "Updates the specified Directory Config object.",
  UpdateEntitlement: "Updates the specified entitlement.",
  UpdateFleet: "Updates the specified fleet.",
  UpdateImagePermissions: "Adds or updates permissions for the specified private image.",
  UpdateStack: "Updates the specified fields for the specified stack.",
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AppStreamClient) => Promise<JsonObject>;
}

let sharedClient: AppStreamClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AppStreamClient {
  if (sharedClient === null) {
    sharedClient = new AppStreamClient();
  }
  return sharedClient;
}

function buildInputSchema(operationId: OperationId) {
  const shape: Record<string, z.ZodTypeAny> = { query: querySchema };
  for (const [field, kind] of Object.entries(REQUIRED_FIELDS[operationId] ?? {})) {
    shape[field] = FIELD_SCHEMAS[kind];
  }
  return z.object(shape).passthrough();
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_IDS.map((operationId) => {
  const inputSchema = buildInputSchema(operationId);
  return {
    name: operationId,
    description: DESCRIPTIONS[operationId],
    method: "POST",
    path: operationPath(operationId),
    inputSchema,
    handler: async (input: unknown, client?: AppStreamClient): Promise<JsonObject> => {
      const parsed = inputSchema.parse(input) as JsonObject & {
        query?: Record<string, QueryValue>;
      };
      const { query, ...body } = parsed;
      const active = client ?? getSharedClient();
      return active.call(operationId, body, query === undefined ? undefined : { query });
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AppStreamClient
): Promise<JsonObject> {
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
