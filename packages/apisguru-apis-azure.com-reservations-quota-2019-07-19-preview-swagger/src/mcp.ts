import { z } from "zod";
import { QuotaClient, type ClientOptions } from "./client.js";

const aqiStateSchema = z.enum(["enabled", "disabled"]);
const contactMethodSchema = z.enum(["Email", "Phone"]);
const severitySchema = z.enum(["Critical", "Moderate", "Minimal"]);
const resourceTypeSchema = z.enum(["standard", "dedicated", "shared", "serviceSpecific"]);

const quotaNameSchema = z
  .object({
    localizedValue: z.string().optional().describe("Resource display name."),
    value: z.string().optional().describe("Resource name."),
  })
  .strict();

const currentQuotaLimitBaseSchema = z
  .object({
    currentValue: z.number().int().optional().describe("The current resource usages information."),
    limit: z.number().int().optional().describe("The quota limit."),
    name: quotaNameSchema.optional().describe("Name of the resource provided by the resource provider."),
    properties: z.record(z.unknown()).optional().describe("Additional provider specific properties."),
    quotaPeriod: z.string().optional().describe("The quota period over which the usage values are summarized."),
    resourceType: resourceTypeSchema.optional().describe("The resource type."),
    unit: z.string().optional().describe("The units of the limit, such as Count or Bytes."),
  })
  .strict();

const emailActionSchema = z
  .object({ emailAddress: z.string().optional().describe("The email address for the action.") })
  .strict();

const phoneActionSchema = z
  .object({
    phoneNumber: z.string().optional().describe("The phone number for the action."),
    preferredChannel: contactMethodSchema.optional().describe("The preferred contact channel."),
  })
  .strict();

const actionsSchema = z
  .object({
    emailActions: z
      .object({ value: z.array(emailActionSchema).optional() })
      .strict()
      .optional()
      .describe("The email actions for auto quota increase."),
    phoneActions: z
      .object({ value: z.array(phoneActionSchema).optional() })
      .strict()
      .optional()
      .describe("The phone actions for auto quota increase."),
  })
  .strict();

const supportRequestActionSchema = z
  .object({
    alternateEmailAddresses: z.array(z.string()).optional().describe("The alternate email recipients."),
    autoQuotaIncreaseState: aqiStateSchema.optional(),
    country: z.string().optional().describe("The country of the recipient."),
    firstName: z.string().optional().describe("The first name of the recipient."),
    lastName: z.string().optional().describe("The last name of the recipient."),
    phoneNumber: z.string().optional().describe("The phone number of the recipient."),
    preferredContactMethod: contactMethodSchema.optional(),
    primaryEmailAddress: z.string().optional().describe("The primary email address of the recipient."),
    severity: severitySchema.optional(),
    supportLanguage: z.string().optional().describe("The support language."),
  })
  .strict();

const autoQuotaIncreaseDetailSchema = z
  .object({
    id: z.string().optional().describe("The subscription Id."),
    name: z.string().optional().describe("The name of the auto quota increase."),
    properties: z
      .object({
        onFailure: actionsSchema.optional(),
        onSuccess: actionsSchema.optional(),
        settings: z
          .object({ autoQuotaIncreaseState: aqiStateSchema.optional() })
          .strict()
          .optional()
          .describe("Settings for auto quota increase."),
        supportTicketAction: supportRequestActionSchema.optional(),
      })
      .strict()
      .optional()
      .describe("The auto quota increase settings."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("Azure subscription id.");
const providerId = z.string().min(1).describe("Azure resource provider id, for example Microsoft.Compute.");
const location = z.string().min(1).describe("Azure region, for example eastus.");
const resourceName = z
  .string()
  .min(1)
  .describe("The resource name for the provider, such as the SKU name for Microsoft.Compute.");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * for an unconditional update.");

export const AutoQuotaIncreaseGetPropertiesInput = z.object({ subscriptionId }).strict();
export const AutoQuotaIncreaseCreateInput = z.object({ subscriptionId, body: autoQuotaIncreaseDetailSchema }).strict();
export const QuotasListStatusInput = z.object({ subscriptionId, providerId, location }).strict();
export const QuotaListStatusInput = z.object({ subscriptionId, providerId, location, resourceName }).strict();
export const QuotaRequestUpdateInput = z
  .object({ subscriptionId, providerId, location, resourceName, ifMatch, body: currentQuotaLimitBaseSchema })
  .strict();
export const QuotaRequestCreateInput = z
  .object({ subscriptionId, providerId, location, resourceName, ifMatch, body: currentQuotaLimitBaseSchema })
  .strict();
export const QuotaRequestsListStatusInput = z
  .object({
    subscriptionId,
    providerId,
    location,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("oData filter over requestSubmitTime, supporting ge, le, eq, gt and lt."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skipToken: z.string().min(1).optional().describe("Continuation token from a previous nextLink."),
  })
  .strict();
export const QuotaRequestsGetStatusInput = z
  .object({ subscriptionId, providerId, location, id: z.string().min(1).describe("Quota request id.") })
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

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new QuotaClient(options);
  return [
    {
      name: "quota_auto_quota_increase_get_properties",
      description: "For the specified subscription, gets the Auto Quota Increase enrollment status.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/autoQuotaIncrease",
      operationId: "AutoQuotaIncrease_GetProperties",
      inputSchema: AutoQuotaIncreaseGetPropertiesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AutoQuotaIncreaseGetPropertiesInput.parse(input);
        return client.getAutoQuotaIncrease(parsed);
      },
    },
    {
      name: "quota_auto_quota_increase_create",
      description: "For the specified subscription, sets the Auto Quota Increase enrollment properties.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/autoQuotaIncrease",
      operationId: "AutoQuotaIncrease_Create",
      inputSchema: AutoQuotaIncreaseCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AutoQuotaIncreaseCreateInput.parse(input);
        return client.setAutoQuotaIncrease(parsed);
      },
    },
    {
      name: "quota_service_limits_list",
      description:
        "Gets the current quota limit and usages for all the resources by the resource provider at the specified location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits",
      operationId: "Quotas_listStatus",
      inputSchema: QuotasListStatusInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotasListStatusInput.parse(input);
        return client.listServiceLimits(parsed);
      },
    },
    {
      name: "quota_service_limit_get",
      description:
        "Gets the current quota limit and usages for the specific resource of a resource provider at the specified location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}",
      operationId: "Quota_listStatus",
      inputSchema: QuotaListStatusInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotaListStatusInput.parse(input);
        return client.getServiceLimit(parsed);
      },
    },
    {
      name: "quota_service_limit_update",
      description: "Submits a Quota change request for a resource provider at a location for a specific resource.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}",
      operationId: "QuotaRequest_Update",
      inputSchema: QuotaRequestUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotaRequestUpdateInput.parse(input);
        return client.updateServiceLimit(parsed);
      },
    },
    {
      name: "quota_service_limit_create",
      description: "Creates the Quota request for a resource provider at a location for a specific resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}",
      operationId: "QuotaRequest_Create",
      inputSchema: QuotaRequestCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotaRequestCreateInput.parse(input);
        return client.createServiceLimit(parsed);
      },
    },
    {
      name: "quota_requests_list_status",
      description:
        "For the specified location and resource provider, gets the quota requests under the subscription over the past year.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimitsRequests",
      operationId: "QuotaRequests_ListStatus",
      inputSchema: QuotaRequestsListStatusInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotaRequestsListStatusInput.parse(input);
        return client.listQuotaRequests(parsed);
      },
    },
    {
      name: "quota_requests_get_status",
      description: "Gets the QuotaRequest details and status by requestId for a resource provider at a location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimitsRequests/{id}",
      operationId: "QuotaRequests_GetStatus",
      inputSchema: QuotaRequestsGetStatusInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotaRequestsGetStatusInput.parse(input);
        return client.getQuotaRequest(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
