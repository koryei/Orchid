import { z } from "zod";
import { FirewallPolicyClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const firewallPolicyName = z.string().min(1).describe("The name of the Firewall Policy.");
const ruleGroupName = z.string().min(1).describe("The name of the FirewallPolicyRuleGroup.");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .strict();

const firewallPolicyPropertiesSchema = z
  .object({
    basePolicy: subResourceSchema.optional().describe("Reference to another subresource."),
    childPolicies: z.array(subResourceSchema).optional().describe("List of references to Child Firewall Policies."),
    firewalls: z.array(subResourceSchema).optional().describe("List of references to Azure Firewalls."),
    provisioningState: z
      .enum(["Succeeded", "Updating", "Deleting", "Failed"])
      .optional()
      .describe("The current provisioning state."),
    ruleGroups: z.array(subResourceSchema).optional().describe("List of references to FirewallPolicyRuleGroups."),
    threatIntelMode: z.enum(["Alert", "Deny", "Off"]).optional().describe("The operation mode for Threat Intel."),
  })
  .strict();

const firewallPolicySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: firewallPolicyPropertiesSchema.optional().describe("Firewall Policy definition."),
  })
  .strict();

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict()
  .describe("Tags object for patch operations.");

const ruleSchema = z
  .object({
    name: z.string().optional().describe("The name of the rule."),
    priority: z
      .number()
      .int()
      .min(100)
      .max(65000)
      .optional()
      .describe("Priority of the Firewall Policy Rule resource."),
    ruleType: z
      .enum(["FirewallPolicyNatRule", "FirewallPolicyFilterRule"])
      .describe("The type of the rule."),
    action: z.record(z.unknown()).optional().describe("The action of the rule."),
    ruleConditions: z.array(z.record(z.unknown())).optional().describe("Collection of rule conditions."),
    ruleCondition: z.record(z.unknown()).optional().describe("The rule condition of a NAT rule."),
    translatedAddress: z.string().optional().describe("The translated address for this NAT rule."),
    translatedPort: z.string().optional().describe("The translated port for this NAT rule."),
  })
  .strict();

const ruleGroupSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    type: z.string().optional().describe("Rule Group type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .object({
        priority: z.number().int().min(100).max(65000).optional().describe("Priority of the rule group."),
        provisioningState: z
          .enum(["Succeeded", "Updating", "Deleting", "Failed"])
          .optional()
          .describe("The current provisioning state."),
        rules: z.array(ruleSchema).optional().describe("Group of Firewall Policy rules."),
      })
      .strict()
      .optional()
      .describe("Properties of the rule group."),
  })
  .strict();

export const FirewallPoliciesListAllInput = z.object({ subscriptionId }).strict();
export const FirewallPoliciesListInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const FirewallPoliciesGetInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    firewallPolicyName,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();
export const FirewallPoliciesCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    firewallPolicyName,
    body: firewallPolicySchema.describe("Parameters supplied to the create or update Firewall Policy operation."),
  })
  .strict();
export const FirewallPoliciesUpdateTagsInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    firewallPolicyName,
    body: tagsObjectSchema,
  })
  .strict();
export const FirewallPoliciesDeleteInput = z
  .object({ subscriptionId, resourceGroupName, firewallPolicyName })
  .strict();
export const FirewallPolicyRuleGroupsListInput = z
  .object({ subscriptionId, resourceGroupName, firewallPolicyName })
  .strict();
export const FirewallPolicyRuleGroupsGetInput = z
  .object({ subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName })
  .strict();
export const FirewallPolicyRuleGroupsCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    firewallPolicyName,
    ruleGroupName,
    body: ruleGroupSchema.describe("Parameters supplied to the create or update FirewallPolicyRuleGroup operation."),
  })
  .strict();
export const FirewallPolicyRuleGroupsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName })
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

const POLICY_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new FirewallPolicyClient(options);
  return [
    {
      name: "firewall_policies_list_all",
      description: "Gets all the Firewall Policies in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies",
      operationId: "FirewallPolicies_ListAll",
      inputSchema: FirewallPoliciesListAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallPoliciesListAllInput.parse(input);
        return client.listAllFirewallPolicies(parsed);
      },
    },
    {
      name: "firewall_policies_list",
      description: "Lists all Firewall Policies in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies",
      operationId: "FirewallPolicies_List",
      inputSchema: FirewallPoliciesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallPoliciesListInput.parse(input);
        return client.listFirewallPolicies(parsed);
      },
    },
    {
      name: "firewall_policies_get",
      description: "Gets the specified Firewall Policy.",
      method: "GET",
      path: POLICY_BASE,
      operationId: "FirewallPolicies_Get",
      inputSchema: FirewallPoliciesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallPoliciesGetInput.parse(input);
        return client.getFirewallPolicy(parsed);
      },
    },
    {
      name: "firewall_policies_create_or_update",
      description: "Creates or updates the specified Firewall Policy.",
      method: "PUT",
      path: POLICY_BASE,
      operationId: "FirewallPolicies_CreateOrUpdate",
      inputSchema: FirewallPoliciesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallPoliciesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateFirewallPolicy(parsed);
      },
    },
    {
      name: "firewall_policies_update_tags",
      description: "Updates Firewall Policy tags.",
      method: "PATCH",
      path: POLICY_BASE,
      operationId: "FirewallPolicies_UpdateTags",
      inputSchema: FirewallPoliciesUpdateTagsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallPoliciesUpdateTagsInput.parse(input);
        return client.updateFirewallPolicyTags(parsed);
      },
    },
    {
      name: "firewall_policies_delete",
      description: "Deletes the specified Firewall Policy.",
      method: "DELETE",
      path: POLICY_BASE,
      operationId: "FirewallPolicies_Delete",
      inputSchema: FirewallPoliciesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallPoliciesDeleteInput.parse(input);
        await client.deleteFirewallPolicy(parsed);
        return { deleted: true };
      },
    },
    {
      name: "firewall_policy_rule_groups_list",
      description: "Lists all FirewallPolicyRuleGroups in a FirewallPolicy resource.",
      method: "GET",
      path: `${POLICY_BASE}/ruleGroups`,
      operationId: "FirewallPolicyRuleGroups_List",
      inputSchema: FirewallPolicyRuleGroupsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallPolicyRuleGroupsListInput.parse(input);
        return client.listRuleGroups(parsed);
      },
    },
    {
      name: "firewall_policy_rule_groups_get",
      description: "Gets the specified FirewallPolicyRuleGroup.",
      method: "GET",
      path: `${POLICY_BASE}/ruleGroups/{ruleGroupName}`,
      operationId: "FirewallPolicyRuleGroups_Get",
      inputSchema: FirewallPolicyRuleGroupsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallPolicyRuleGroupsGetInput.parse(input);
        return client.getRuleGroup(parsed);
      },
    },
    {
      name: "firewall_policy_rule_groups_create_or_update",
      description: "Creates or updates the specified FirewallPolicyRuleGroup.",
      method: "PUT",
      path: `${POLICY_BASE}/ruleGroups/{ruleGroupName}`,
      operationId: "FirewallPolicyRuleGroups_CreateOrUpdate",
      inputSchema: FirewallPolicyRuleGroupsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallPolicyRuleGroupsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateRuleGroup(parsed);
      },
    },
    {
      name: "firewall_policy_rule_groups_delete",
      description: "Deletes the specified FirewallPolicyRuleGroup.",
      method: "DELETE",
      path: `${POLICY_BASE}/ruleGroups/{ruleGroupName}`,
      operationId: "FirewallPolicyRuleGroups_Delete",
      inputSchema: FirewallPolicyRuleGroupsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallPolicyRuleGroupsDeleteInput.parse(input);
        await client.deleteRuleGroup(parsed);
        return { deleted: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
