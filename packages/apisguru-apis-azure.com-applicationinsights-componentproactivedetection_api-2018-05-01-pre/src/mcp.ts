import { z } from "zod";
import {
  ApplicationInsightsProactiveDetectionClient,
  type ClientOptions,
  type ProactiveDetectionConfiguration,
  type ProactiveDetectionConfigurationListResult,
} from "./client.js";

const ComponentScopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("The Azure subscription ID that owns the Application Insights component."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group containing the Application Insights component."),
  resourceName: z
    .string()
    .min(1)
    .describe("The name of the Application Insights component resource."),
};

const ConfigurationIdShape = {
  ConfigurationId: z
    .string()
    .min(1)
    .describe(
      "The ProactiveDetection configuration ID, unique within an Application Insights component (for example slowpageloadtime)."
    ),
};

const RuleDefinitionsSchema = z
  .object({
    Description: z.string().optional().describe("The rule description."),
    DisplayName: z.string().optional().describe("The rule name as it is displayed in UI."),
    HelpUrl: z.string().optional().describe("URL which displays additional info about the rule."),
    IsEnabledByDefault: z.boolean().optional().describe("Whether the rule is enabled by default."),
    IsHidden: z.boolean().optional().describe("Whether the rule is hidden from the UI."),
    IsInPreview: z.boolean().optional().describe("Whether the rule is in preview."),
    Name: z.string().optional().describe("The rule name."),
    SupportsEmailNotifications: z
      .boolean()
      .optional()
      .describe("Whether email notifications are supported for detections for this rule."),
  })
  .strict();

const ConfigurationPropertiesSchema = z
  .object({
    CustomEmails: z
      .array(z.string())
      .optional()
      .describe("Custom email addresses for this rule notifications."),
    Enabled: z.boolean().optional().describe("Whether this rule is enabled by the user."),
    RuleDefinitions: RuleDefinitionsSchema.optional().describe(
      "Static definitions of the ProactiveDetection configuration rule (same values for all components)."
    ),
    SendEmailsToSubscriptionOwners: z
      .boolean()
      .optional()
      .describe("Whether notifications on this rule should be sent to subscription owners."),
  })
  .strict();

const ConfigurationBodySchema = z
  .object({
    id: z.string().optional().describe("Azure resource Id."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Azure resource name."),
    properties: ConfigurationPropertiesSchema.optional().describe(
      "Properties that define a ProactiveDetection configuration."
    ),
    type: z.string().optional().describe("Azure resource type."),
  })
  .strict();

export const ListConfigurationsInput = z.object(ComponentScopeShape).strict();
export type ListConfigurationsInput = z.infer<typeof ListConfigurationsInput>;

export const GetConfigurationInput = z.object({ ...ComponentScopeShape, ...ConfigurationIdShape }).strict();
export type GetConfigurationInput = z.infer<typeof GetConfigurationInput>;

export const UpdateConfigurationInput = z
  .object({
    ...ComponentScopeShape,
    ...ConfigurationIdShape,
    body: ConfigurationBodySchema.describe(
      "Properties that need to be specified to update the ProactiveDetection configuration."
    ),
  })
  .strict();
export type UpdateConfigurationInput = z.infer<typeof UpdateConfigurationInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createListConfigurationsTool(
  options: ClientOptions = {}
): McpTool<ListConfigurationsInput, ProactiveDetectionConfigurationListResult> {
  return {
    name: "proactive_detection_configurations_list",
    description:
      "List every ProactiveDetection (smart detection) configuration of an Application Insights component, including enabled flags, custom email recipients and static rule definitions.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs",
    operationId: "ProactiveDetectionConfigurations_List",
    inputSchema: ListConfigurationsInput,
    handler: async (input: ListConfigurationsInput): Promise<ProactiveDetectionConfigurationListResult> => {
      const parsed = ListConfigurationsInput.parse(input);
      return new ApplicationInsightsProactiveDetectionClient(options).proactiveDetectionConfigurationsList(parsed);
    },
  };
}

export function createGetConfigurationTool(
  options: ClientOptions = {}
): McpTool<GetConfigurationInput, ProactiveDetectionConfiguration> {
  return {
    name: "proactive_detection_configurations_get",
    description:
      "Get a single ProactiveDetection configuration of an Application Insights component by configuration ID.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs/{ConfigurationId}",
    operationId: "ProactiveDetectionConfigurations_Get",
    inputSchema: GetConfigurationInput,
    handler: async (input: GetConfigurationInput): Promise<ProactiveDetectionConfiguration> => {
      const parsed = GetConfigurationInput.parse(input);
      return new ApplicationInsightsProactiveDetectionClient(options).proactiveDetectionConfigurationsGet(parsed);
    },
  };
}

export function createUpdateConfigurationTool(
  options: ClientOptions = {}
): McpTool<UpdateConfigurationInput, ProactiveDetectionConfiguration> {
  return {
    name: "proactive_detection_configurations_update",
    description:
      "Create or replace a ProactiveDetection configuration of an Application Insights component, toggling the rule, its email recipients and subscription-owner notifications.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs/{ConfigurationId}",
    operationId: "ProactiveDetectionConfigurations_Update",
    inputSchema: UpdateConfigurationInput,
    handler: async (input: UpdateConfigurationInput): Promise<ProactiveDetectionConfiguration> => {
      const parsed = UpdateConfigurationInput.parse(input);
      const { subscriptionId, resourceGroupName, resourceName, ConfigurationId, body } = parsed;
      return new ApplicationInsightsProactiveDetectionClient(options).proactiveDetectionConfigurationsUpdate(
        { subscriptionId, resourceGroupName, resourceName, ConfigurationId },
        body
      );
    },
  };
}

export type ProactiveDetectionMcpTool =
  | McpTool<ListConfigurationsInput, ProactiveDetectionConfigurationListResult>
  | McpTool<GetConfigurationInput, ProactiveDetectionConfiguration>
  | McpTool<UpdateConfigurationInput, ProactiveDetectionConfiguration>;

export const MCP_TOOLS: readonly ProactiveDetectionMcpTool[] = [
  createListConfigurationsTool(),
  createGetConfigurationTool(),
  createUpdateConfigurationTool(),
];

export function findTool(name: string): ProactiveDetectionMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
