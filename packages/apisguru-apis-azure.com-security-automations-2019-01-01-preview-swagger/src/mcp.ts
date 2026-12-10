import { z } from "zod";
import { SecurityAutomationsClient, type ClientOptions } from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Azure subscription ID (GUID) that owns the security automations.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group within the user's subscription (case insensitive).");
const automationName = z.string().min(1).describe("The security automation name.");

const automationActionSchema = z
  .object({
    actionType: z
      .enum(["LogicApp", "EventHub", "Workspace"])
      .describe("The type of the action that will be triggered by the automation."),
    logicAppResourceId: z.string().optional().describe("The triggered Logic App Azure Resource ID."),
    uri: z.string().optional().describe("The Logic App trigger URI endpoint."),
    connectionString: z.string().optional().describe("The target Event Hub connection string."),
    eventHubResourceId: z.string().optional().describe("The target Event Hub Azure Resource ID."),
    sasPolicyName: z.string().optional().describe("The target Event Hub SAS policy name."),
    workspaceResourceId: z.string().optional().describe("The fully qualified Log Analytics Workspace ID."),
  })
  .describe("The action that should be triggered.");

const automationTriggeringRuleSchema = z
  .object({
    expectedValue: z.string().optional().describe("The expected value."),
    operator: z
      .enum([
        "Equals",
        "GreaterThan",
        "GreaterThanOrEqualTo",
        "LesserThan",
        "LesserThanOrEqualTo",
        "NotEquals",
        "Contains",
        "StartsWith",
        "EndsWith",
      ])
      .optional()
      .describe("A valid comparer operator to use."),
    propertyJPath: z.string().optional().describe("The JPath of the entity model property that should be checked."),
    propertyType: z
      .enum(["String", "Integer", "Number", "Boolean"])
      .optional()
      .describe("The data type of the compared operands."),
  })
  .describe("A rule which is evaluated upon event interception.");

const automationRuleSetSchema = z
  .object({
    rules: z.array(automationTriggeringRuleSchema).optional().describe("The rules of the rule set."),
  })
  .describe("A rule set which evaluates all its rules upon an event interception.");

const automationSourceSchema = z
  .object({
    eventSource: z
      .enum(["Assessments", "Alerts"])
      .optional()
      .describe("A valid event source type."),
    ruleSets: z.array(automationRuleSetSchema).optional().describe("A set of rules which evaluate upon events."),
  })
  .describe("The source event types which evaluate the security automation set of rules.");

const automationScopeSchema = z
  .object({
    description: z.string().optional().describe("The resources scope description."),
    scopePath: z.string().optional().describe("The resources scope path (fully qualified Azure resource ID)."),
  })
  .describe("A single automation scope.");

const automationPropertiesSchema = z
  .object({
    actions: z.array(automationActionSchema).optional().describe("The actions triggered by the automation."),
    description: z.string().optional().describe("The security automation description."),
    isEnabled: z.boolean().optional().describe("Indicates whether the security automation is enabled."),
    scopes: z.array(automationScopeSchema).optional().describe("The scopes the automation applies on."),
    sources: z.array(automationSourceSchema).optional().describe("The source event types to evaluate."),
  })
  .describe("A set of properties that defines the behavior of the automation configuration.");

const automationSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().optional().describe("Location where the resource is stored."),
    kind: z.string().optional().describe("Kind of the resource."),
    etag: z.string().optional().describe("Entity tag for the resource."),
    tags: z.record(z.string()).optional().describe("A list of key value pairs that describe the resource."),
    properties: automationPropertiesSchema.optional().describe("The security automation properties."),
  })
  .describe("The security automation resource.");

export const AutomationsListInput = z.object({ subscriptionId }).strict();
export const AutomationsListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const AutomationsGetInput = z.object({ subscriptionId, resourceGroupName, automationName }).strict();
export const AutomationsDeleteInput = z.object({ subscriptionId, resourceGroupName, automationName }).strict();
export const AutomationsCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    automationName,
    body: automationSchema.describe("The security automation resource."),
  })
  .strict();
export const AutomationsValidateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    automationName,
    body: automationSchema.describe("The security automation resource."),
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

const AUTOMATIONS_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations";
const AUTOMATION_ITEM = `${AUTOMATIONS_COLLECTION}/{automationName}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new SecurityAutomationsClient(options);
  return [
    {
      name: "security_automations_list",
      description: "Lists all the security automations in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/automations",
      operationId: "Automations_List",
      inputSchema: AutomationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AutomationsListInput.parse(input);
        return client.list(parsed);
      },
    },
    {
      name: "security_automations_list_by_resource_group",
      description: "Lists all the security automations in the specified resource group.",
      method: "GET",
      path: AUTOMATIONS_COLLECTION,
      operationId: "Automations_ListByResourceGroup",
      inputSchema: AutomationsListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AutomationsListByResourceGroupInput.parse(input);
        return client.listByResourceGroup(parsed);
      },
    },
    {
      name: "security_automations_get",
      description: "Retrieves information about the model of a security automation.",
      method: "GET",
      path: AUTOMATION_ITEM,
      operationId: "Automations_Get",
      inputSchema: AutomationsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AutomationsGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "security_automations_create_or_update",
      description:
        "Creates or updates a security automation. If a security automation already exists for the same id it is updated.",
      method: "PUT",
      path: AUTOMATION_ITEM,
      operationId: "Automations_CreateOrUpdate",
      inputSchema: AutomationsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AutomationsCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "security_automations_delete",
      description: "Deletes a security automation.",
      method: "DELETE",
      path: AUTOMATION_ITEM,
      operationId: "Automations_Delete",
      inputSchema: AutomationsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AutomationsDeleteInput.parse(input);
        await client.delete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "security_automations_validate",
      description: "Validates the security automation model before create or update.",
      method: "POST",
      path: `${AUTOMATION_ITEM}/validate`,
      operationId: "Automations_Validate",
      inputSchema: AutomationsValidateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AutomationsValidateInput.parse(input);
        return client.validate(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
