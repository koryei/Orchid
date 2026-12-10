import { z } from "zod";
import { NetworkSecurityGroupClient, type ClientOptions } from "./client.js";

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).optional().describe("Whether network traffic is allowed or denied."),
    description: z.string().optional().describe("A description for this rule, restricted to 140 chars."),
    destinationAddressPrefix: z.string().optional().describe("The destination address prefix or IP range."),
    destinationAddressPrefixes: z.array(z.string()).optional().describe("The destination address prefixes."),
    destinationPortRange: z.string().optional().describe("The destination port or range."),
    destinationPortRanges: z.array(z.string()).optional().describe("The destination port ranges."),
    direction: z.enum(["Inbound", "Outbound"]).optional().describe("The direction of the rule."),
    priority: z.number().int().optional().describe("The priority of the rule (100-4096)."),
    protocol: z.enum(["Tcp", "Udp", "*"]).optional().describe("Network protocol this rule applies to."),
    provisioningState: z.string().optional().describe("The provisioning state of the rule."),
    sourceAddressPrefix: z.string().optional().describe("The CIDR or source IP range."),
    sourceAddressPrefixes: z.array(z.string()).optional().describe("The CIDR or source IP ranges."),
    sourcePortRange: z.string().optional().describe("The source port or range."),
    sourcePortRanges: z.array(z.string()).optional().describe("The source port ranges."),
  })
  .strict();

const securityRuleSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: securityRulePropertiesSchema.optional().describe("Security rule resource properties."),
  })
  .strict();

const networkSecurityGroupPropertiesSchema = z
  .object({
    defaultSecurityRules: z.array(securityRuleSchema).optional().describe("The default security rules."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    resourceGuid: z.string().optional().describe("The resource GUID property of the network security group."),
    securityRules: z.array(securityRuleSchema).optional().describe("A collection of security rules."),
  })
  .strict();

const networkSecurityGroupSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: networkSecurityGroupPropertiesSchema
      .optional()
      .describe("Network security group resource properties."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const networkSecurityGroupName = z.string().min(1).describe("The name of the network security group.");
const securityRuleName = z.string().min(1).describe("The name of the security rule.");
const defaultSecurityRuleName = z.string().min(1).describe("The name of the default security rule.");

const nsgScope = { subscriptionId, resourceGroupName, networkSecurityGroupName };

export const NetworkSecurityGroupsListAllInput = z.object({ subscriptionId }).strict();
export const NetworkSecurityGroupsListInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const NetworkSecurityGroupsDeleteInput = z.object(nsgScope).strict();
export const NetworkSecurityGroupsGetInput = z
  .object({
    ...nsgScope,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();
export const NetworkSecurityGroupsCreateOrUpdateInput = z
  .object({
    ...nsgScope,
    body: networkSecurityGroupSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();
export const DefaultSecurityRulesListInput = z.object(nsgScope).strict();
export const DefaultSecurityRulesGetInput = z.object({ ...nsgScope, defaultSecurityRuleName }).strict();
export const SecurityRulesListInput = z.object(nsgScope).strict();
export const SecurityRulesDeleteInput = z.object({ ...nsgScope, securityRuleName }).strict();
export const SecurityRulesGetInput = z.object({ ...nsgScope, securityRuleName }).strict();
export const SecurityRulesCreateOrUpdateInput = z
  .object({
    ...nsgScope,
    securityRuleName,
    body: securityRuleSchema.describe("Parameters supplied to the create or update security rule operation."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const NSG_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new NetworkSecurityGroupClient(options);
  return [
    {
      name: "network_security_groups_list_all",
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: NetworkSecurityGroupsListAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkSecurityGroupsListAllInput.parse(input);
        return client.listAll(parsed);
      },
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: NSG_BASE,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: NetworkSecurityGroupsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkSecurityGroupsListInput.parse(input);
        return client.list(parsed);
      },
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: `${NSG_BASE}/{networkSecurityGroupName}`,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: NetworkSecurityGroupsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkSecurityGroupsDeleteInput.parse(input);
        await client.delete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: `${NSG_BASE}/{networkSecurityGroupName}`,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: NetworkSecurityGroupsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkSecurityGroupsGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: `${NSG_BASE}/{networkSecurityGroupName}`,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: NetworkSecurityGroupsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkSecurityGroupsCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: `${NSG_BASE}/{networkSecurityGroupName}/defaultSecurityRules`,
      operationId: "DefaultSecurityRules_List",
      inputSchema: DefaultSecurityRulesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DefaultSecurityRulesListInput.parse(input);
        return client.listDefaultSecurityRules(parsed);
      },
    },
    {
      name: "default_security_rules_get",
      description: "Get the specified default network security rule.",
      method: "GET",
      path: `${NSG_BASE}/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}`,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: DefaultSecurityRulesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DefaultSecurityRulesGetInput.parse(input);
        return client.getDefaultSecurityRule(parsed);
      },
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: `${NSG_BASE}/{networkSecurityGroupName}/securityRules`,
      operationId: "SecurityRules_List",
      inputSchema: SecurityRulesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SecurityRulesListInput.parse(input);
        return client.listSecurityRules(parsed);
      },
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: `${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Delete",
      inputSchema: SecurityRulesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SecurityRulesDeleteInput.parse(input);
        await client.deleteSecurityRule(parsed);
        return { deleted: true };
      },
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: `${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Get",
      inputSchema: SecurityRulesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SecurityRulesGetInput.parse(input);
        return client.getSecurityRule(parsed);
      },
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group.",
      method: "PUT",
      path: `${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: SecurityRulesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SecurityRulesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateSecurityRule(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
