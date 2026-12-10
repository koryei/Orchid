import { z } from "zod";
import {
  SecurityCenterClient,
  ApiError,
  type AdvancedThreatProtectionSetting,
  type AutoProvisioningSetting,
  type AutoProvisioningSettingList,
  type Compliance,
  type ComplianceList,
  type InformationProtectionPolicy,
  type InformationProtectionPolicyList,
  type Pricing,
  type PricingList,
  type SecurityContact,
  type SecurityContactList,
  type Setting,
  type SettingsList,
  type WorkspaceSetting,
  type WorkspaceSettingList,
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

/** Semantic MCP server exposing every operation of the Azure Security Center API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-2017-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group within the user's subscription.");
const pricingNameSchema = z.string().min(1).describe("Name of the pricing configuration.");
const autoProvisioningSettingNameSchema = z
  .string()
  .min(1)
  .describe("Auto provisioning setting key.");
const securityContactNameSchema = z.string().min(1).describe("Name of the security contact object.");
const workspaceSettingNameSchema = z.string().min(1).describe("Name of the workspace setting.");
const resourceIdSchema = z
  .string()
  .min(1)
  .describe("The identifier of the resource the Advanced Threat Protection settings apply to.");
const advancedThreatProtectionSettingNameSchema = z
  .string()
  .min(1)
  .describe("Advanced Threat Protection setting name (currently 'current').");
const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "Scope of the query: a subscription (/subscriptions/<id>) or a management group (/providers/Microsoft.Management/managementGroups/<name>)."
  );
const complianceNameSchema = z.string().min(1).describe("Name of the compliance record.");
const informationProtectionPolicyNameSchema = z
  .enum(["effective", "custom"])
  .describe("Name of the information protection policy.");
const settingNameSchema = z
  .enum(["MCAS", "WDATP"])
  .describe("Name of the subscription setting.");

const autoProvisioningSettingSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        autoProvision: z
          .enum(["On", "Off"])
          .describe("Security agent provisioning action; On installs the agent automatically."),
      })
      .optional()
      .describe("Describes properties of an auto provisioning setting."),
  })
  .describe("Auto provisioning setting resource.");

const pricingSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({ pricingTier: z.enum(["Free", "Standard"]).describe("Pricing tier type.") })
      .optional()
      .describe("Pricing data."),
  })
  .describe("Pricing configuration resource.");

const securityContactSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        email: z.string().min(1).describe("The email of this security contact."),
        phone: z.string().optional().describe("The phone number of this security contact."),
        alertNotifications: z
          .enum(["On", "Off"])
          .describe("Whether to send security alerts notifications to the security contact."),
        alertsToAdmins: z
          .enum(["On", "Off"])
          .describe("Whether to send security alerts notifications to subscription admins."),
      })
      .optional()
      .describe("Describes security contact properties."),
  })
  .describe("Contact details for security issues.");

const settingSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    kind: z
      .enum(["DataExportSetting", "AlertSuppressionSetting"])
      .describe("The kind of the security setting."),
    properties: z
      .object({ enabled: z.boolean().optional().describe("Is the setting enabled.") })
      .optional()
      .describe("The setting properties."),
  })
  .describe("Represents a security setting in Azure Security Center.");

const workspaceSettingSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        workspaceId: z.string().min(1).describe("The full Azure ID of the workspace to save the data in."),
        scope: z
          .string()
          .min(1)
          .describe("All the VMs in this scope send their security data to the workspace."),
      })
      .optional()
      .describe("Workspace setting data."),
  })
  .describe("Configures where to store the OMS agent data for workspaces under a scope.");

const advancedThreatProtectionSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        isEnabled: z
          .boolean()
          .optional()
          .describe("Indicates whether Advanced Threat Protection is enabled."),
      })
      .optional()
      .describe("The Advanced Threat Protection settings."),
  })
  .describe("The Advanced Threat Protection resource.");

const informationProtectionPolicySchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        lastModifiedUtc: z.string().optional().describe("The last UTC time the policy was modified."),
        labels: z
          .record(
            z.object({
              displayName: z.string().optional().describe("The name of the sensitivity label."),
              enabled: z.boolean().optional().describe("Indicates whether the label is enabled."),
              order: z.number().optional().describe("The order of the sensitivity label."),
            })
          )
          .optional()
          .describe("Dictionary of sensitivity labels."),
        informationTypes: z
          .record(
            z.object({
              displayName: z.string().optional().describe("The name of the information type."),
              enabled: z.boolean().optional().describe("Indicates whether the information type is enabled."),
              custom: z.boolean().optional().describe("Indicates whether the information type is custom."),
              recommendedLabelId: z.string().optional().describe("The recommended label id."),
              order: z.number().optional().describe("The order of the information type."),
              keywords: z
                .array(
                  z.object({
                    canBeNumeric: z
                      .boolean()
                      .optional()
                      .describe("Indicates whether the keyword applies to numeric types."),
                    custom: z.boolean().optional().describe("Indicates whether the keyword is custom."),
                    excluded: z.boolean().optional().describe("Indicates whether the keyword is excluded."),
                    pattern: z.string().optional().describe("The keyword pattern."),
                  })
                )
                .optional()
                .describe("The information type keywords."),
            })
          )
          .optional()
          .describe("The sensitivity information types."),
      })
      .optional()
      .describe("Describes properties of an information protection policy."),
  })
  .describe("Information protection policy.");

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const autoProvisioningKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, settingName: autoProvisioningSettingNameSchema })
  .strict();

const createAutoProvisioningSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    settingName: autoProvisioningSettingNameSchema,
    body: autoProvisioningSettingSchema,
  })
  .strict();

const subscriptionPricingKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, pricingName: pricingNameSchema })
  .strict();

const updateSubscriptionPricingSchema = z
  .object({ subscriptionId: subscriptionIdSchema, pricingName: pricingNameSchema, body: pricingSchema })
  .strict();

const securityContactKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, securityContactName: securityContactNameSchema })
  .strict();

const securityContactBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    securityContactName: securityContactNameSchema,
    body: securityContactSchema,
  })
  .strict();

const subscriptionSettingKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, settingName: settingNameSchema })
  .strict();

const updateSettingSchema = z
  .object({ subscriptionId: subscriptionIdSchema, settingName: settingNameSchema, body: settingSchema })
  .strict();

const workspaceSettingKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, workspaceSettingName: workspaceSettingNameSchema })
  .strict();

const workspaceSettingBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    workspaceSettingName: workspaceSettingNameSchema,
    body: workspaceSettingSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const resourceGroupPricingSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    pricingName: pricingNameSchema,
  })
  .strict();

const createResourceGroupPricingSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    pricingName: pricingNameSchema,
    body: pricingSchema,
  })
  .strict();

const advancedThreatProtectionKeySchema = z
  .object({
    resourceId: resourceIdSchema,
    settingName: advancedThreatProtectionSettingNameSchema,
  })
  .strict();

const advancedThreatProtectionBodySchema = z
  .object({
    resourceId: resourceIdSchema,
    settingName: advancedThreatProtectionSettingNameSchema,
    body: advancedThreatProtectionSchema,
  })
  .strict();

const scopeOnlySchema = z.object({ scope: scopeSchema }).strict();

const complianceKeySchema = z
  .object({ scope: scopeSchema, complianceName: complianceNameSchema })
  .strict();

const informationProtectionPolicyKeySchema = z
  .object({ scope: scopeSchema, informationProtectionPolicyName: informationProtectionPolicyNameSchema })
  .strict();

const informationProtectionPolicyBodySchema = z
  .object({
    scope: scopeSchema,
    informationProtectionPolicyName: informationProtectionPolicyNameSchema,
    body: informationProtectionPolicySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SecurityCenterClient): readonly McpTool[] {
  return [
    {
      name: "auto_provisioning_settings_list",
      description: "Exposes the auto provisioning settings of the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings",
      operationId: "AutoProvisioningSettings_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<AutoProvisioningSettingList> =>
            client.listAutoProvisioningSettings(parsed.subscriptionId)
        ),
    },
    {
      name: "auto_provisioning_settings_get",
      description: "Details of a specific auto provisioning setting.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
      operationId: "AutoProvisioningSettings_Get",
      inputSchema: autoProvisioningKeySchema,
      handler: (input) =>
        run(
          autoProvisioningKeySchema,
          input,
          async (parsed): Promise<AutoProvisioningSetting> =>
            client.getAutoProvisioningSetting(parsed.subscriptionId, parsed.settingName)
        ),
    },
    {
      name: "auto_provisioning_settings_create",
      description: "Creates or updates an auto provisioning setting for the subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
      operationId: "AutoProvisioningSettings_Create",
      inputSchema: createAutoProvisioningSchema,
      handler: (input) =>
        run(
          createAutoProvisioningSchema,
          input,
          async (parsed): Promise<AutoProvisioningSetting> =>
            client.createAutoProvisioningSetting(parsed.subscriptionId, parsed.settingName, parsed.body)
        ),
    },
    {
      name: "pricings_list",
      description: "Security pricing configurations in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings",
      operationId: "Pricings_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<PricingList> => client.listPricings(parsed.subscriptionId)
        ),
    },
    {
      name: "pricings_get_subscription_pricing",
      description: "Security pricing configuration in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
      operationId: "Pricings_GetSubscriptionPricing",
      inputSchema: subscriptionPricingKeySchema,
      handler: (input) =>
        run(
          subscriptionPricingKeySchema,
          input,
          async (parsed): Promise<Pricing> =>
            client.getSubscriptionPricing(parsed.subscriptionId, parsed.pricingName)
        ),
    },
    {
      name: "pricings_update_subscription_pricing",
      description: "Updates the security pricing configuration in the subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
      operationId: "Pricings_UpdateSubscriptionPricing",
      inputSchema: updateSubscriptionPricingSchema,
      handler: (input) =>
        run(
          updateSubscriptionPricingSchema,
          input,
          async (parsed): Promise<Pricing> =>
            client.updateSubscriptionPricing(parsed.subscriptionId, parsed.pricingName, parsed.body)
        ),
    },
    {
      name: "security_contacts_list",
      description: "Security contact configurations for the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts",
      operationId: "SecurityContacts_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<SecurityContactList> => client.listSecurityContacts(parsed.subscriptionId)
        ),
    },
    {
      name: "security_contacts_delete",
      description: "Deletes a security contact configuration for the subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      operationId: "SecurityContacts_Delete",
      inputSchema: securityContactKeySchema,
      handler: (input) =>
        run(securityContactKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteSecurityContact(parsed.subscriptionId, parsed.securityContactName);
          return null;
        }),
    },
    {
      name: "security_contacts_get",
      description: "Gets a security contact configuration for the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      operationId: "SecurityContacts_Get",
      inputSchema: securityContactKeySchema,
      handler: (input) =>
        run(
          securityContactKeySchema,
          input,
          async (parsed): Promise<SecurityContact> =>
            client.getSecurityContact(parsed.subscriptionId, parsed.securityContactName)
        ),
    },
    {
      name: "security_contacts_update",
      description: "Updates a security contact configuration for the subscription.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      operationId: "SecurityContacts_Update",
      inputSchema: securityContactBodySchema,
      handler: (input) =>
        run(
          securityContactBodySchema,
          input,
          async (parsed): Promise<SecurityContact> =>
            client.updateSecurityContact(parsed.subscriptionId, parsed.securityContactName, parsed.body)
        ),
    },
    {
      name: "security_contacts_create",
      description: "Creates a security contact configuration for the subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      operationId: "SecurityContacts_Create",
      inputSchema: securityContactBodySchema,
      handler: (input) =>
        run(
          securityContactBodySchema,
          input,
          async (parsed): Promise<SecurityContact> =>
            client.createSecurityContact(parsed.subscriptionId, parsed.securityContactName, parsed.body)
        ),
    },
    {
      name: "settings_list",
      description: "Settings about different configurations in Security Center.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings",
      operationId: "Settings_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<SettingsList> => client.listSettings(parsed.subscriptionId)
        ),
    },
    {
      name: "settings_get",
      description: "Gets one configuration setting in Security Center.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}",
      operationId: "Settings_Get",
      inputSchema: subscriptionSettingKeySchema,
      handler: (input) =>
        run(
          subscriptionSettingKeySchema,
          input,
          async (parsed): Promise<Setting> => client.getSetting(parsed.subscriptionId, parsed.settingName)
        ),
    },
    {
      name: "settings_update",
      description: "Updates one configuration setting in Security Center.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}",
      operationId: "Settings_Update",
      inputSchema: updateSettingSchema,
      handler: (input) =>
        run(
          updateSettingSchema,
          input,
          async (parsed): Promise<Setting> =>
            client.updateSetting(parsed.subscriptionId, parsed.settingName, parsed.body)
        ),
    },
    {
      name: "workspace_settings_list",
      description: "Settings about where security data and logs are stored.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings",
      operationId: "WorkspaceSettings_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<WorkspaceSettingList> => client.listWorkspaceSettings(parsed.subscriptionId)
        ),
    },
    {
      name: "workspace_settings_delete",
      description:
        "Deletes the custom workspace settings for this subscription; new VMs report to the default workspace.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      operationId: "WorkspaceSettings_Delete",
      inputSchema: workspaceSettingKeySchema,
      handler: (input) =>
        run(workspaceSettingKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteWorkspaceSetting(parsed.subscriptionId, parsed.workspaceSettingName);
          return null;
        }),
    },
    {
      name: "workspace_settings_get",
      description: "Gets one workspace setting for the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      operationId: "WorkspaceSettings_Get",
      inputSchema: workspaceSettingKeySchema,
      handler: (input) =>
        run(
          workspaceSettingKeySchema,
          input,
          async (parsed): Promise<WorkspaceSetting> =>
            client.getWorkspaceSetting(parsed.subscriptionId, parsed.workspaceSettingName)
        ),
    },
    {
      name: "workspace_settings_update",
      description: "Updates the workspace setting used to store security data and logs.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      operationId: "WorkspaceSettings_Update",
      inputSchema: workspaceSettingBodySchema,
      handler: (input) =>
        run(
          workspaceSettingBodySchema,
          input,
          async (parsed): Promise<WorkspaceSetting> =>
            client.updateWorkspaceSetting(parsed.subscriptionId, parsed.workspaceSettingName, parsed.body)
        ),
    },
    {
      name: "workspace_settings_create",
      description: "Creates the workspace setting used to store security data and logs.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      operationId: "WorkspaceSettings_Create",
      inputSchema: workspaceSettingBodySchema,
      handler: (input) =>
        run(
          workspaceSettingBodySchema,
          input,
          async (parsed): Promise<WorkspaceSetting> =>
            client.createWorkspaceSetting(parsed.subscriptionId, parsed.workspaceSettingName, parsed.body)
        ),
    },
    {
      name: "pricings_list_by_resource_group",
      description: "Security pricing configurations in the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings",
      operationId: "Pricings_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<PricingList> =>
            client.listPricingsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "pricings_get_resource_group_pricing",
      description: "Security pricing configuration in the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
      operationId: "Pricings_GetResourceGroupPricing",
      inputSchema: resourceGroupPricingSchema,
      handler: (input) =>
        run(
          resourceGroupPricingSchema,
          input,
          async (parsed): Promise<Pricing> =>
            client.getResourceGroupPricing(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.pricingName
            )
        ),
    },
    {
      name: "pricings_create_or_update_resource_group_pricing",
      description: "Creates or updates the security pricing configuration in the resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
      operationId: "Pricings_CreateOrUpdateResourceGroupPricing",
      inputSchema: createResourceGroupPricingSchema,
      handler: (input) =>
        run(
          createResourceGroupPricingSchema,
          input,
          async (parsed): Promise<Pricing> =>
            client.createOrUpdateResourceGroupPricing(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.pricingName,
              parsed.body
            )
        ),
    },
    {
      name: "advanced_threat_protection_get",
      description: "Gets the Advanced Threat Protection settings for the specified resource.",
      method: "GET",
      path: "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
      operationId: "AdvancedThreatProtection_Get",
      inputSchema: advancedThreatProtectionKeySchema,
      handler: (input) =>
        run(
          advancedThreatProtectionKeySchema,
          input,
          async (parsed): Promise<AdvancedThreatProtectionSetting> =>
            client.getAdvancedThreatProtection(parsed.resourceId, parsed.settingName)
        ),
    },
    {
      name: "advanced_threat_protection_create",
      description: "Creates or updates the Advanced Threat Protection settings on a specified resource.",
      method: "PUT",
      path: "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
      operationId: "AdvancedThreatProtection_Create",
      inputSchema: advancedThreatProtectionBodySchema,
      handler: (input) =>
        run(
          advancedThreatProtectionBodySchema,
          input,
          async (parsed): Promise<AdvancedThreatProtectionSetting> =>
            client.createAdvancedThreatProtection(parsed.resourceId, parsed.settingName, parsed.body)
        ),
    },
    {
      name: "compliances_list",
      description: "The compliance scores of the specific scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/compliances",
      operationId: "Compliances_List",
      inputSchema: scopeOnlySchema,
      handler: (input) =>
        run(
          scopeOnlySchema,
          input,
          async (parsed): Promise<ComplianceList> => client.listCompliances(parsed.scope)
        ),
    },
    {
      name: "compliances_get",
      description: "Details of a specific compliance record.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/compliances/{complianceName}",
      operationId: "Compliances_Get",
      inputSchema: complianceKeySchema,
      handler: (input) =>
        run(
          complianceKeySchema,
          input,
          async (parsed): Promise<Compliance> => client.getCompliance(parsed.scope, parsed.complianceName)
        ),
    },
    {
      name: "information_protection_policies_list",
      description: "Information protection policies of a specific scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/informationProtectionPolicies",
      operationId: "InformationProtectionPolicies_List",
      inputSchema: scopeOnlySchema,
      handler: (input) =>
        run(
          scopeOnlySchema,
          input,
          async (parsed): Promise<InformationProtectionPolicyList> =>
            client.listInformationProtectionPolicies(parsed.scope)
        ),
    },
    {
      name: "information_protection_policies_get",
      description: "Details of one information protection policy.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
      operationId: "InformationProtectionPolicies_Get",
      inputSchema: informationProtectionPolicyKeySchema,
      handler: (input) =>
        run(
          informationProtectionPolicyKeySchema,
          input,
          async (parsed): Promise<InformationProtectionPolicy> =>
            client.getInformationProtectionPolicy(
              parsed.scope,
              parsed.informationProtectionPolicyName
            )
        ),
    },
    {
      name: "information_protection_policies_create_or_update",
      description: "Creates or updates an information protection policy.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
      operationId: "InformationProtectionPolicies_CreateOrUpdate",
      inputSchema: informationProtectionPolicyBodySchema,
      handler: (input) =>
        run(
          informationProtectionPolicyBodySchema,
          input,
          async (parsed): Promise<InformationProtectionPolicy> =>
            client.createOrUpdateInformationProtectionPolicy(
              parsed.scope,
              parsed.informationProtectionPolicyName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SecurityCenterClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SecurityCenterClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SecurityCenterClient());
