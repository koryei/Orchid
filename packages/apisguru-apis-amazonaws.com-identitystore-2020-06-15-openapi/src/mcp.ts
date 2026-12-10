/**
 * Semantic MCP server for the AWS SSO Identity Store API (2020-06-15).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  IdentityStoreClient,
  endpointPath,
  type Address,
  type AlternateIdentifier,
  type AttributeOperations,
  type Email,
  type ExternalId,
  type Filters,
  type GroupIds,
  type JsonObject,
  type MemberId,
  type Name,
  type PhoneNumber,
  type ResourceId,
  type SensitiveStringType,
  type UniqueAttribute,
} from "./client";

const identityStoreIdSchema = z
  .string()
  .min(1)
  .max(36)
  .regex(/^d-[0-9a-f]{10}$|^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  .describe("Globally unique identifier of the identity store, e.g. d-1234567890.");

const resourceIdSchema = z
  .string()
  .min(1)
  .max(47)
  .describe("Identifier of a user, group or membership inside the identity store.");

const tokenSchema = z
  .string()
  .min(1)
  .max(65535)
  .regex(/^[-a-zA-Z0-9+=/:]*$/)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in one page (1-100).");

const sensitiveStringSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Free-form string attribute value (1-1024 characters).");

const memberIdSchema = z
  .object({ UserId: resourceIdSchema.optional() })
  .describe("Object containing the identifier of a group member; set UserId for a user.");

const externalIdSchema = z
  .object({
    Issuer: z.string().min(1).max(100).describe("Issuer of the external identifier."),
    Id: z.string().min(1).max(256).describe("Identifier issued by the external identity provider."),
  })
  .describe("Identifier issued to a resource by an external identity provider.");

const uniqueAttributeSchema = z
  .object({
    AttributePath: z
      .string()
      .min(1)
      .max(255)
      .describe("Attribute path, e.g. userName, emails.value or displayName."),
    AttributeValue: z.record(z.string(), z.unknown()).describe("Value of the attribute."),
  })
  .describe("An entity attribute that is unique to a specific entity.");

const alternateIdentifierSchema = z
  .object({
    ExternalId: externalIdSchema.optional(),
    UniqueAttribute: uniqueAttributeSchema.optional(),
  })
  .describe("Unique identifier that is not the primary identifier of a user or group.");

const filterSchema = z
  .object({
    AttributePath: z
      .string()
      .min(1)
      .max(255)
      .describe("Attribute path to search, e.g. UserName for ListUsers or DisplayName for ListGroups."),
    AttributeValue: sensitiveStringSchema,
  })
  .describe("Query filter providing the attribute name and value to search.");

const filtersSchema = z
  .array(filterSchema)
  .min(0)
  .max(1)
  .describe("Optional list with at most one filter; deprecated in favour of GetGroupId/GetUserId.");

const nameSchema = z
  .object({
    Formatted: sensitiveStringSchema.optional(),
    FamilyName: sensitiveStringSchema.optional(),
    GivenName: sensitiveStringSchema.optional(),
    MiddleName: sensitiveStringSchema.optional(),
    HonorificPrefix: sensitiveStringSchema.optional(),
    HonorificSuffix: sensitiveStringSchema.optional(),
  })
  .describe("Object containing the name of the user.");

const emailSchema = z
  .object({
    Value: sensitiveStringSchema.optional(),
    Type: sensitiveStringSchema.optional(),
    Primary: z.boolean().optional(),
  })
  .describe("Email address associated with the user.");

const addressSchema = z
  .object({
    StreetAddress: sensitiveStringSchema.optional(),
    Locality: sensitiveStringSchema.optional(),
    Region: sensitiveStringSchema.optional(),
    PostalCode: sensitiveStringSchema.optional(),
    Country: sensitiveStringSchema.optional(),
    Formatted: sensitiveStringSchema.optional(),
    Type: sensitiveStringSchema.optional(),
    Primary: z.boolean().optional(),
  })
  .describe("Address associated with the user.");

const phoneNumberSchema = z
  .object({
    Value: sensitiveStringSchema.optional(),
    Type: sensitiveStringSchema.optional(),
    Primary: z.boolean().optional(),
  })
  .describe("Phone number associated with the user.");

const attributeOperationSchema = z
  .object({
    AttributePath: z.string().min(1).max(255).describe("Path of the attribute to modify."),
    AttributeValue: z
      .record(z.string(), z.unknown())
      .optional()
      .describe("New value of the attribute; omit to remove it."),
  })
  .describe("One operation that adds, replaces or removes an attribute.");

const attributeOperationsSchema = z
  .array(attributeOperationSchema)
  .min(1)
  .max(100)
  .describe("List of attribute operations to apply (1-100).");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IdentityStoreClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: IdentityStoreClient) => Promise<unknown>;
}

let sharedClient: IdentityStoreClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IdentityStoreClient {
  if (sharedClient === null) {
    sharedClient = new IdentityStoreClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: endpointPath(spec.name as Parameters<typeof endpointPath>[0]),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: IdentityStoreClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

function externalIdsSchema(): z.ZodType<ExternalId[]> {
  return z.array(externalIdSchema).min(1).max(10);
}

function emailsSchema(): z.ZodType<Email[]> {
  return z.array(emailSchema).min(1).max(1);
}

function addressesSchema(): z.ZodType<Address[]> {
  return z.array(addressSchema).min(1).max(1);
}

function phoneNumbersSchema(): z.ZodType<PhoneNumber[]> {
  return z.array(phoneNumberSchema).min(1).max(1);
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateGroup",
    description: "Creates a group within the specified identity store.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      DisplayName: sensitiveStringSchema
        .optional()
        .describe("Name of the group; Administrator and AWSAdministrators are reserved."),
      Description: sensitiveStringSchema.optional().describe("Description of the group."),
    }),
    handler: (input, client) => client.createGroup(input),
  }),
  defineTool({
    name: "CreateGroupMembership",
    description: "Creates a relationship between a member and a group.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      GroupId: resourceIdSchema,
      MemberId: memberIdSchema,
    }),
    handler: (input, client) => client.createGroupMembership(input),
  }),
  defineTool({
    name: "CreateUser",
    description: "Creates a user within the specified identity store.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      UserName: z
        .string()
        .min(1)
        .max(128)
        .optional()
        .describe("Unique user name inside the identity store (max 128 characters)."),
      Name: nameSchema.optional(),
      DisplayName: sensitiveStringSchema.optional(),
      NickName: sensitiveStringSchema.optional(),
      ProfileUrl: sensitiveStringSchema.optional(),
      Emails: emailsSchema().optional(),
      Addresses: addressesSchema().optional(),
      PhoneNumbers: phoneNumbersSchema().optional(),
      UserType: sensitiveStringSchema.optional(),
      Title: sensitiveStringSchema.optional(),
      PreferredLanguage: sensitiveStringSchema.optional(),
      Locale: sensitiveStringSchema.optional(),
      Timezone: sensitiveStringSchema.optional(),
    }),
    handler: (input, client) => client.createUser(input),
  }),
  defineTool({
    name: "DeleteGroup",
    description: "Deletes a group within an identity store given its GroupId.",
    inputSchema: z.object({ IdentityStoreId: identityStoreIdSchema, GroupId: resourceIdSchema }),
    handler: (input, client) => client.deleteGroup(input),
  }),
  defineTool({
    name: "DeleteGroupMembership",
    description: "Deletes a membership within a group given its MembershipId.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      MembershipId: resourceIdSchema,
    }),
    handler: (input, client) => client.deleteGroupMembership(input),
  }),
  defineTool({
    name: "DeleteUser",
    description: "Deletes a user within an identity store given its UserId.",
    inputSchema: z.object({ IdentityStoreId: identityStoreIdSchema, UserId: resourceIdSchema }),
    handler: (input, client) => client.deleteUser(input),
  }),
  defineTool({
    name: "DescribeGroup",
    description: "Retrieves group metadata and attributes from a GroupId.",
    inputSchema: z.object({ IdentityStoreId: identityStoreIdSchema, GroupId: resourceIdSchema }),
    handler: (input, client) => client.describeGroup(input),
  }),
  defineTool({
    name: "DescribeGroupMembership",
    description: "Retrieves membership metadata and attributes from a MembershipId.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      MembershipId: resourceIdSchema,
    }),
    handler: (input, client) => client.describeGroupMembership(input),
  }),
  defineTool({
    name: "DescribeUser",
    description: "Retrieves user metadata and attributes from a UserId.",
    inputSchema: z.object({ IdentityStoreId: identityStoreIdSchema, UserId: resourceIdSchema }),
    handler: (input, client) => client.describeUser(input),
  }),
  defineTool({
    name: "GetGroupId",
    description: "Retrieves the GroupId matching an alternate identifier.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      AlternateIdentifier: alternateIdentifierSchema,
    }),
    handler: (input, client) => client.getGroupId(input),
  }),
  defineTool({
    name: "GetGroupMembershipId",
    description: "Retrieves the MembershipId for a group and member pair.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      GroupId: resourceIdSchema,
      MemberId: memberIdSchema,
    }),
    handler: (input, client) => client.getGroupMembershipId(input),
  }),
  defineTool({
    name: "GetUserId",
    description: "Retrieves the UserId matching an alternate identifier.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      AlternateIdentifier: alternateIdentifierSchema,
    }),
    handler: (input, client) => client.getUserId(input),
  }),
  defineTool({
    name: "IsMemberInGroups",
    description: "Checks whether a member belongs to every requested group.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      MemberId: memberIdSchema,
      GroupIds: z.array(resourceIdSchema).min(1).max(100).describe("Group identifiers to check."),
    }),
    handler: (input, client) => client.isMemberInGroups(input),
  }),
  defineTool({
    name: "ListGroupMemberships",
    description: "Lists all GroupMembership objects for the specified group, in pages.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      GroupId: resourceIdSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.listGroupMemberships(input),
  }),
  defineTool({
    name: "ListGroupMembershipsForMember",
    description: "Lists all GroupMembership objects for the specified member, in pages.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      MemberId: memberIdSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.listGroupMembershipsForMember(input),
  }),
  defineTool({
    name: "ListGroups",
    description: "Lists all groups in the identity store as complete Group objects.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: tokenSchema.optional(),
      Filters: filtersSchema.optional(),
    }),
    handler: (input, client) => client.listGroups(input),
  }),
  defineTool({
    name: "ListUsers",
    description: "Lists all users in the identity store as complete User objects.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: tokenSchema.optional(),
      Filters: filtersSchema.optional(),
    }),
    handler: (input, client) => client.listUsers(input),
  }),
  defineTool({
    name: "UpdateGroup",
    description: "Updates the metadata and attributes of a group in an identity store.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      GroupId: resourceIdSchema,
      Operations: attributeOperationsSchema,
    }),
    handler: (input, client) => client.updateGroup(input),
  }),
  defineTool({
    name: "UpdateUser",
    description: "Updates the metadata and attributes of a user in an identity store.",
    inputSchema: z.object({
      IdentityStoreId: identityStoreIdSchema,
      UserId: resourceIdSchema,
      Operations: attributeOperationsSchema,
    }),
    handler: (input, client) => client.updateUser(input),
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
  client?: IdentityStoreClient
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

/** Alternate identifier type, re-exported for tool consumers. */
export type IdentityStoreAlternateIdentifier = AlternateIdentifier;
/** Attribute operations type, re-exported for tool consumers. */
export type IdentityStoreAttributeOperations = AttributeOperations;
/** Filter list type, re-exported for tool consumers. */
export type IdentityStoreFilters = Filters;
/** Group identifier list type, re-exported for tool consumers. */
export type IdentityStoreGroupIds = GroupIds;
/** Member identifier type, re-exported for tool consumers. */
export type IdentityStoreMemberId = MemberId;
/** User name type, re-exported for tool consumers. */
export type IdentityStoreName = Name;
/** Resource identifier type, re-exported for tool consumers. */
export type IdentityStoreResourceId = ResourceId;
/** Sensitive string type, re-exported for tool consumers. */
export type IdentityStoreSensitiveString = SensitiveStringType;
/** Unique attribute type, re-exported for tool consumers. */
export type IdentityStoreUniqueAttribute = UniqueAttribute;
