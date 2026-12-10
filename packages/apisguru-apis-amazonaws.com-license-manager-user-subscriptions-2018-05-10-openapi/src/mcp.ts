/**
 * Semantic MCP server for the AWS License Manager User Subscriptions API
 * (2018-05-10).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  LicenseManagerUserSubscriptionsClient,
  type AssociateUserInput,
  type DeregisterIdentityProviderInput,
  type DisassociateUserInput,
  type JsonObject,
  type ListIdentityProvidersInput,
  type ListInstancesInput,
  type ListProductSubscriptionsInput,
  type ListUserAssociationsInput,
  type RegisterIdentityProviderInput,
  type StartProductSubscriptionInput,
  type StopProductSubscriptionInput,
  type UpdateIdentityProviderSettingsInput,
} from "./client";

const identityProviderSchema = z
  .object({
    ActiveDirectoryIdentityProvider: z
      .object({
        DirectoryId: z
          .string()
          .min(1)
          .describe("The directory ID for an Active Directory identity provider.")
          .optional(),
      })
      .describe("An object that details an Active Directory identity provider.")
      .optional(),
  })
  .describe("Details about an identity provider.");

const filterSchema = z
  .object({
    Attribute: z.string().describe("The name of an attribute to use as a filter.").optional(),
    Operation: z
      .string()
      .describe("The type of search, for example eq, geq or leq.")
      .optional(),
    Value: z.string().describe("Value of the filter.").optional(),
  })
  .describe("A filter name and value pair used to narrow describe results.");

const filtersSchema = z
  .array(filterSchema)
  .describe("Structures matching one or more sets of key-value pairs to filter on.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .describe("Maximum number of results to return in a single call.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Token for the next set of results.");

const productSchema = z.string().min(1).describe("The name of the user-based subscription product.");

const instanceIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the EC2 instance, which provides user-based subscriptions.");

const usernameSchema = z
  .string()
  .min(1)
  .describe("The user name from the identity provider for the user.");

const domainSchema = z.string().describe("The domain name of the user.").optional();

const subnetSchema = z
  .string()
  .regex(/^subnet-[a-z0-9]{8,17}$/, "Must be a subnet ID such as subnet-0123456789abcdef0")
  .describe("A subnet ID.");

const securityGroupSchema = z
  .string()
  .regex(/^sg-(([0-9a-z]{8})|([0-9a-z]{17}))$/, "Must be a security group ID such as sg-0123456789abcdef0")
  .describe(
    "A security group ID that allows inbound TCP port 1688 communication between resources in your VPC and the VPC endpoint for activation servers."
  );

const settingsSchema = z
  .object({
    SecurityGroupId: securityGroupSchema,
    Subnets: z.array(subnetSchema).min(1).describe("The subnets defined for the identity provider."),
  })
  .describe(
    "The registered identity provider's product related configuration settings such as the subnets to provision VPC endpoints."
  );

const updateSettingsSchema = z
  .object({
    AddSubnets: z.array(subnetSchema).describe("The ID of one or more subnets to add."),
    RemoveSubnets: z.array(subnetSchema).describe("The ID of one or more subnets to remove."),
    SecurityGroupId: securityGroupSchema.optional(),
  })
  .describe("Updates the registered identity provider's product related configuration settings.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: LicenseManagerUserSubscriptionsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly outputSchema?: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LicenseManagerUserSubscriptionsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly outputSchema?: z.ZodTypeAny;
  readonly handler: (
    input: z.infer<S>,
    client: LicenseManagerUserSubscriptionsClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: LicenseManagerUserSubscriptionsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LicenseManagerUserSubscriptionsClient {
  if (sharedClient === null) {
    sharedClient = new LicenseManagerUserSubscriptionsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  const tool: McpTool = {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: LicenseManagerUserSubscriptionsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
  return spec.outputSchema === undefined ? tool : { ...tool, outputSchema: spec.outputSchema };
}

const identityProviderSummarySchema = z
  .object({
    IdentityProvider: identityProviderSchema,
    Product: z.string(),
    Status: z.string(),
    FailureMessage: z.string().optional(),
  })
  .describe("Describes an identity provider.");

const instanceUserSummarySchema = z
  .object({
    IdentityProvider: identityProviderSchema,
    InstanceId: z.string(),
    Status: z.string(),
    Username: z.string(),
    Domain: z.string().optional(),
    AssociationDate: z.string().optional(),
    DisassociationDate: z.string().optional(),
    StatusMessage: z.string().optional(),
  })
  .describe("Describes users of an EC2 instance providing user-based subscriptions.");

const productUserSummarySchema = z
  .object({
    IdentityProvider: identityProviderSchema,
    Product: z.string(),
    Status: z.string(),
    Username: z.string(),
    Domain: z.string().optional(),
    StatusMessage: z.string().optional(),
    SubscriptionEndDate: z.string().optional(),
    SubscriptionStartDate: z.string().optional(),
  })
  .describe("The summary of the user-based subscription products for a user.");

const instanceSummarySchema = z
  .object({
    InstanceId: z.string(),
    Products: z.array(z.string()),
    Status: z.string(),
    LastStatusCheckDate: z.string().optional(),
    StatusMessage: z.string().optional(),
  })
  .describe("Describes an EC2 instance providing user-based subscriptions.");

const nextTokenOutSchema = z
  .string()
  .optional()
  .describe("Token for the next set of results.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateUser",
    description:
      "Associates the user to an EC2 instance to utilize user-based subscriptions.",
    method: "POST",
    path: "/user/AssociateUser",
    inputSchema: z.object({
      Domain: domainSchema,
      IdentityProvider: identityProviderSchema,
      InstanceId: instanceIdSchema,
      Username: usernameSchema,
    }),
    outputSchema: z.object({ InstanceUserSummary: instanceUserSummarySchema }),
    handler: (input, client) => client.associateUser(input as AssociateUserInput),
  }),
  defineTool({
    name: "DeregisterIdentityProvider",
    description: "Deregisters the identity provider from providing user-based subscriptions.",
    method: "POST",
    path: "/identity-provider/DeregisterIdentityProvider",
    inputSchema: z.object({
      IdentityProvider: identityProviderSchema,
      Product: productSchema,
    }),
    outputSchema: z.object({ IdentityProviderSummary: identityProviderSummarySchema }),
    handler: (input, client) =>
      client.deregisterIdentityProvider(input as DeregisterIdentityProviderInput),
  }),
  defineTool({
    name: "DisassociateUser",
    description: "Disassociates the user from an EC2 instance providing user-based subscriptions.",
    method: "POST",
    path: "/user/DisassociateUser",
    inputSchema: z.object({
      Domain: domainSchema,
      IdentityProvider: identityProviderSchema,
      InstanceId: instanceIdSchema,
      Username: usernameSchema,
    }),
    outputSchema: z.object({ InstanceUserSummary: instanceUserSummarySchema }),
    handler: (input, client) => client.disassociateUser(input as DisassociateUserInput),
  }),
  defineTool({
    name: "ListIdentityProviders",
    description: "Lists the identity providers for user-based subscriptions.",
    method: "POST",
    path: "/identity-provider/ListIdentityProviders",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    outputSchema: z.object({
      IdentityProviderSummaries: z.array(identityProviderSummarySchema),
      NextToken: nextTokenOutSchema,
    }),
    handler: (input, client) =>
      client.listIdentityProviders(input as ListIdentityProvidersInput),
  }),
  defineTool({
    name: "ListInstances",
    description: "Lists the EC2 instances providing user-based subscriptions.",
    method: "POST",
    path: "/instance/ListInstances",
    inputSchema: z.object({
      Filters: filtersSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    outputSchema: z.object({
      InstanceSummaries: z.array(instanceSummarySchema).optional(),
      NextToken: nextTokenOutSchema,
    }),
    handler: (input, client) => client.listInstances(input as ListInstancesInput),
  }),
  defineTool({
    name: "ListProductSubscriptions",
    description:
      "Lists the user-based subscription products available from an identity provider.",
    method: "POST",
    path: "/user/ListProductSubscriptions",
    inputSchema: z.object({
      Filters: filtersSchema.optional(),
      IdentityProvider: identityProviderSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Product: productSchema,
    }),
    outputSchema: z.object({
      NextToken: nextTokenOutSchema,
      ProductUserSummaries: z.array(productUserSummarySchema).optional(),
    }),
    handler: (input, client) =>
      client.listProductSubscriptions(input as ListProductSubscriptionsInput),
  }),
  defineTool({
    name: "ListUserAssociations",
    description: "Lists user associations for an identity provider.",
    method: "POST",
    path: "/user/ListUserAssociations",
    inputSchema: z.object({
      Filters: filtersSchema.optional(),
      IdentityProvider: identityProviderSchema,
      InstanceId: instanceIdSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    outputSchema: z.object({
      InstanceUserSummaries: z.array(instanceUserSummarySchema).optional(),
      NextToken: nextTokenOutSchema,
    }),
    handler: (input, client) => client.listUserAssociations(input as ListUserAssociationsInput),
  }),
  defineTool({
    name: "RegisterIdentityProvider",
    description: "Registers an identity provider for user-based subscriptions.",
    method: "POST",
    path: "/identity-provider/RegisterIdentityProvider",
    inputSchema: z.object({
      IdentityProvider: identityProviderSchema,
      Product: productSchema,
      Settings: settingsSchema.optional(),
    }),
    outputSchema: z.object({ IdentityProviderSummary: identityProviderSummarySchema }),
    handler: (input, client) =>
      client.registerIdentityProvider(input as RegisterIdentityProviderInput),
  }),
  defineTool({
    name: "StartProductSubscription",
    description:
      "Starts a product subscription for a user with the specified identity provider.",
    method: "POST",
    path: "/user/StartProductSubscription",
    inputSchema: z.object({
      Domain: domainSchema,
      IdentityProvider: identityProviderSchema,
      Product: productSchema,
      Username: usernameSchema,
    }),
    outputSchema: z.object({ ProductUserSummary: productUserSummarySchema }),
    handler: (input, client) =>
      client.startProductSubscription(input as StartProductSubscriptionInput),
  }),
  defineTool({
    name: "StopProductSubscription",
    description: "Stops a product subscription for a user with the specified identity provider.",
    method: "POST",
    path: "/user/StopProductSubscription",
    inputSchema: z.object({
      Domain: domainSchema,
      IdentityProvider: identityProviderSchema,
      Product: productSchema,
      Username: usernameSchema,
    }),
    outputSchema: z.object({ ProductUserSummary: productUserSummarySchema }),
    handler: (input, client) =>
      client.stopProductSubscription(input as StopProductSubscriptionInput),
  }),
  defineTool({
    name: "UpdateIdentityProviderSettings",
    description:
      "Updates additional product configuration settings for the registered identity provider.",
    method: "POST",
    path: "/identity-provider/UpdateIdentityProviderSettings",
    inputSchema: z.object({
      IdentityProvider: identityProviderSchema,
      Product: productSchema,
      UpdateSettings: updateSettingsSchema,
    }),
    outputSchema: z.object({ IdentityProviderSummary: identityProviderSummarySchema }),
    handler: (input, client) =>
      client.updateIdentityProviderSettings(input as UpdateIdentityProviderSettingsInput),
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
  client?: LicenseManagerUserSubscriptionsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
