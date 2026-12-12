/**
 * Zod input schemas of the Security Center resources accepted in request
 * bodies, plus the per-parameter vocabulary of the MCP tool surface.
 */
import { z } from "zod";

/** Azure subscription identifier. */
export const subscriptionIdSchema = z.string().min(1).describe("Azure subscription ID.");

/** Resource group name. */
export const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group within the user's subscription.");

/** Pricing configuration name. */
export const pricingNameSchema = z.string().min(1).describe("Name of the pricing configuration.");

/** Auto provisioning setting key. */
export const autoProvisioningSettingNameSchema = z
  .string()
  .min(1)
  .describe("Auto provisioning setting key.");

/** Security contact object name. */
export const securityContactNameSchema = z
  .string()
  .min(1)
  .describe("Name of the security contact object.");

/** Workspace setting name. */
export const workspaceSettingNameSchema = z.string().min(1).describe("Name of the workspace setting.");

/** Identifier of the resource Advanced Threat Protection applies to. */
export const resourceIdSchema = z
  .string()
  .min(1)
  .describe("The identifier of the resource the Advanced Threat Protection settings apply to.");

/** Advanced Threat Protection setting name. */
export const advancedThreatProtectionSettingNameSchema = z
  .string()
  .min(1)
  .describe("Advanced Threat Protection setting name (currently 'current').");

/** Query scope: subscription or management group. */
export const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "Scope of the query: a subscription (/subscriptions/<id>) or a management group (/providers/Microsoft.Management/managementGroups/<name>)."
  );

/** Compliance record name. */
export const complianceNameSchema = z.string().min(1).describe("Name of the compliance record.");

/** Information protection policy name. */
export const informationProtectionPolicyNameSchema = z
  .enum(["effective", "custom"])
  .describe("Name of the information protection policy.");

/** Subscription-level security setting name. */
export const settingNameSchema = z.enum(["MCAS", "WDATP"]).describe("Name of the subscription setting.");

/** Auto provisioning setting body. */
export const autoProvisioningSettingSchema = z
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

/** Pricing configuration body. */
export const pricingSchema = z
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

/** Security contact body. */
export const securityContactSchema = z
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

/** Security setting body. */
export const settingSchema = z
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

/** Workspace setting body. */
export const workspaceSettingSchema = z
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

/** Advanced Threat Protection body. */
export const advancedThreatProtectionSchema = z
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

/** Sensitivity label of an information protection policy. */
const sensitivityLabelSchema = z.object({
  displayName: z.string().optional().describe("The name of the sensitivity label."),
  enabled: z.boolean().optional().describe("Indicates whether the label is enabled."),
  order: z.number().optional().describe("The order of the sensitivity label."),
});

/** One information type of an information protection policy. */
const informationTypeSchema = z.object({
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
});

/** Information protection policy body. */
export const informationProtectionPolicySchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        lastModifiedUtc: z.string().optional().describe("The last UTC time the policy was modified."),
        labels: z
          .record(sensitivityLabelSchema)
          .optional()
          .describe("Dictionary of sensitivity labels."),
        informationTypes: z
          .record(informationTypeSchema)
          .optional()
          .describe("The sensitivity information types."),
      })
      .optional()
      .describe("Describes properties of an information protection policy."),
  })
  .describe("Information protection policy.");
