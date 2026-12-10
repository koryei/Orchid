import { z } from "zod";
import {
  AdsenseClient,
  type ClientOptions,
  type JsonObject,
  type QueryInput,
  type QueryValue,
} from "./client.js";

const commonQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z
    .string()
    .min(1)
    .optional()
    .describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key identifying the calling project."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Opaque string used for quota accounting."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol for media requests."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media requests."),
};

const pageQueryShape = {
  ...commonQueryShape,
  pageSize: z.number().int().min(0).optional().describe("Maximum number of resources to return."),
  pageToken: z.string().min(1).optional().describe("Continuation token from a previous list call."),
};

const reportQueryShape = {
  ...commonQueryShape,
  currencyCode: z.string().min(1).optional().describe("ISO-4217 currency code for monetary metrics."),
  dateRange: z
    .enum([
      "REPORTING_DATE_RANGE_UNSPECIFIED",
      "CUSTOM",
      "TODAY",
      "YESTERDAY",
      "MONTH_TO_DATE",
      "YEAR_TO_DATE",
      "LAST_7_DAYS",
      "LAST_30_DAYS",
    ])
    .optional()
    .describe("Predefined date range of the report."),
  dimensions: z.array(z.string().min(1)).optional().describe("Dimensions to base the report on."),
  "endDate.day": z.number().int().optional().describe("Day of the report end date."),
  "endDate.month": z.number().int().optional().describe("Month of the report end date."),
  "endDate.year": z.number().int().optional().describe("Year of the report end date."),
  filters: z.array(z.string().min(1)).optional().describe("Filters applied to the report."),
  languageCode: z.string().min(1).optional().describe("IETF BCP-47 language code for report output."),
  limit: z.number().int().min(0).optional().describe("Maximum number of report rows to return."),
  metrics: z.array(z.string().min(1)).optional().describe("Reporting metrics to include."),
  orderBy: z.array(z.string().min(1)).optional().describe("Dimension or metric to sort the report on."),
  reportingTimeZone: z
    .enum(["REPORTING_TIME_ZONE_UNSPECIFIED", "ACCOUNT_TIME_ZONE", "GOOGLE_TIME_ZONE"])
    .optional()
    .describe("Timezone in which to generate the report."),
  "startDate.day": z.number().int().optional().describe("Day of the report start date."),
  "startDate.month": z.number().int().optional().describe("Month of the report start date."),
  "startDate.year": z.number().int().optional().describe("Year of the report start date."),
};

const customChannelShape = {
  active: z.boolean().optional().describe("Whether the custom channel is active and collecting data."),
  displayName: z.string().min(1).optional().describe("Display name of the custom channel."),
  name: z.string().min(1).optional().describe("Resource name of the custom channel."),
  reportingDimensionId: z.string().min(1).optional().describe("Reporting dimension identifier of the channel."),
};

const adUnitShape = {
  contentAdsSettings: z
    .object({
      size: z.string().min(1).optional().describe("Size of the ad unit, e.g. 728x90."),
      type: z
        .enum(["TYPE_UNSPECIFIED", "DISPLAY", "FEED", "ARTICLE", "MATCHED_CONTENT", "LINK"])
        .optional()
        .describe("Type of the ad unit."),
    })
    .strict()
    .optional()
    .describe("Settings specific to content ads (AFC)."),
  displayName: z.string().min(1).optional().describe("Display name of the ad unit."),
  name: z.string().min(1).optional().describe("Resource name of the ad unit."),
  reportingDimensionId: z.string().min(1).optional().describe("Reporting dimension identifier of the ad unit."),
  state: z.enum(["STATE_UNSPECIFIED", "ACTIVE", "ARCHIVED"]).optional().describe("State of the ad unit."),
};

const googleQuery = z.object(commonQueryShape).strict();
const pageQuery = z.object(pageQueryShape).strict();
const reportQuery = z.object(reportQueryShape).strict();

const nameSchema = z
  .object({ name: z.string().min(1).describe("Resource name of the target resource."), ...commonQueryShape })
  .strict();

const nameReportSchema = z
  .object({ name: z.string().min(1).describe("Resource name of the target resource."), ...reportQueryShape })
  .strict();

const parentSchema = z
  .object({ parent: z.string().min(1).describe("Resource name of the parent collection."), ...commonQueryShape })
  .strict();

const parentPageSchema = z
  .object({ parent: z.string().min(1).describe("Resource name of the parent collection."), ...pageQueryShape })
  .strict();

const accountSchema = z
  .object({ account: z.string().min(1).describe("Account owning the report, e.g. accounts/pub-123."), ...reportQueryShape })
  .strict();

const alertsSchema = z
  .object({
    parent: z.string().min(1).describe("Account owning the alerts."),
    languageCode: z.string().min(1).optional().describe("IETF BCP-47 language code for alert messages."),
    ...commonQueryShape,
  })
  .strict();

const customChannelPatchSchema = z
  .object({
    name: z.string().min(1).describe("Resource name of the custom channel."),
    updateMask: z.string().min(1).optional().describe("Fields to update; empty performs a full update."),
    body: z.object(customChannelShape).strict().describe("Custom channel fields to write."),
    ...commonQueryShape,
  })
  .strict();

const customChannelCreateSchema = z
  .object({
    parent: z.string().min(1).describe("Ad client to create the custom channel under."),
    body: z.object(customChannelShape).strict().describe("Custom channel fields to create."),
    ...commonQueryShape,
  })
  .strict();

const adUnitCreateSchema = z
  .object({
    parent: z.string().min(1).describe("Ad client to create the ad unit under."),
    body: z.object(adUnitShape).strict().describe("Ad unit fields to create."),
    ...commonQueryShape,
  })
  .strict();

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<JsonObject>;
}

/** Type-erased view of a tool, used for the exported registry. */
export interface McpToolEntry {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: never) => Promise<JsonObject>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: S;
  readonly pathKeys: readonly string[];
  readonly bodyKey?: string;
}

function makeTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>, options: ClientOptions = {}): McpTool<z.infer<S>> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: async (input: z.infer<S>): Promise<JsonObject> => {
      const parsed = spec.schema.parse(input) as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const key of spec.pathKeys) {
        pathParams[key] = String(parsed[key]);
      }
      const query: QueryInput = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (spec.pathKeys.includes(key) || key === spec.bodyKey) continue;
        query[key] = value as QueryValue;
      }
      const body = spec.bodyKey === undefined ? undefined : parsed[spec.bodyKey];
      const client = new AdsenseClient(options);
      return client.call<JsonObject>(spec.method, spec.path, { pathParams, query, body });
    },
  };
}

export function createAccountsListTool(options: ClientOptions = {}): McpTool<z.infer<typeof pageQuery>> {
  return makeTool(
    {
      name: "adsense_accounts_list",
      description: "Lists all AdSense accounts available to the authenticated user.",
      method: "GET",
      path: "/v2/accounts",
      operationId: "adsense.accounts.list",
      schema: pageQuery,
      pathKeys: [],
    },
    options,
  );
}

export function createReportsGenerateTool(options: ClientOptions = {}): McpTool<z.infer<typeof accountSchema>> {
  return makeTool(
    {
      name: "adsense_reports_generate",
      description: "Generates an ad hoc JSON report for an account.",
      method: "GET",
      path: "/v2/{account}/reports:generate",
      operationId: "adsense.accounts.reports.generate",
      schema: accountSchema,
      pathKeys: ["account"],
    },
    options,
  );
}

export function createReportsGenerateCsvTool(options: ClientOptions = {}): McpTool<z.infer<typeof accountSchema>> {
  return makeTool(
    {
      name: "adsense_reports_generate_csv",
      description: "Generates an ad hoc CSV formatted report for an account.",
      method: "GET",
      path: "/v2/{account}/reports:generateCsv",
      operationId: "adsense.accounts.reports.generateCsv",
      schema: accountSchema,
      pathKeys: ["account"],
    },
    options,
  );
}

export function createCustomChannelsDeleteTool(options: ClientOptions = {}): McpTool<z.infer<typeof nameSchema>> {
  return makeTool(
    {
      name: "adsense_custom_channels_delete",
      description: "Deletes a custom channel of an ad client.",
      method: "DELETE",
      path: "/v2/{name}",
      operationId: "adsense.accounts.adclients.customchannels.delete",
      schema: nameSchema,
      pathKeys: ["name"],
    },
    options,
  );
}

export function createSitesGetTool(options: ClientOptions = {}): McpTool<z.infer<typeof nameSchema>> {
  return makeTool(
    {
      name: "adsense_sites_get",
      description: "Gets information about the selected site.",
      method: "GET",
      path: "/v2/{name}",
      operationId: "adsense.accounts.sites.get",
      schema: nameSchema,
      pathKeys: ["name"],
    },
    options,
  );
}

export function createCustomChannelsPatchTool(
  options: ClientOptions = {},
): McpTool<z.infer<typeof customChannelPatchSchema>> {
  return makeTool(
    {
      name: "adsense_custom_channels_patch",
      description: "Updates a custom channel of an ad client.",
      method: "PATCH",
      path: "/v2/{name}",
      operationId: "adsense.accounts.adclients.customchannels.patch",
      schema: customChannelPatchSchema,
      pathKeys: ["name"],
      bodyKey: "body",
    },
    options,
  );
}

export function createAdBlockingRecoveryTagTool(options: ClientOptions = {}): McpTool<z.infer<typeof nameSchema>> {
  return makeTool(
    {
      name: "adsense_ad_blocking_recovery_tag",
      description: "Gets the ad blocking recovery tag of an account.",
      method: "GET",
      path: "/v2/{name}/adBlockingRecoveryTag",
      operationId: "adsense.accounts.getAdBlockingRecoveryTag",
      schema: nameSchema,
      pathKeys: ["name"],
    },
    options,
  );
}

export function createAdUnitsGetAdcodeTool(options: ClientOptions = {}): McpTool<z.infer<typeof nameSchema>> {
  return makeTool(
    {
      name: "adsense_ad_units_get_adcode",
      description: "Gets the ad unit code for a given ad unit.",
      method: "GET",
      path: "/v2/{name}/adcode",
      operationId: "adsense.accounts.adclients.adunits.getAdcode",
      schema: nameSchema,
      pathKeys: ["name"],
    },
    options,
  );
}

export function createReportsGetSavedTool(options: ClientOptions = {}): McpTool<z.infer<typeof nameSchema>> {
  return makeTool(
    {
      name: "adsense_reports_get_saved",
      description: "Gets the saved report from the given resource name.",
      method: "GET",
      path: "/v2/{name}/saved",
      operationId: "adsense.accounts.reports.getSaved",
      schema: nameSchema,
      pathKeys: ["name"],
    },
    options,
  );
}

export function createReportsSavedGenerateTool(options: ClientOptions = {}): McpTool<z.infer<typeof nameReportSchema>> {
  return makeTool(
    {
      name: "adsense_reports_saved_generate",
      description: "Generates a saved report.",
      method: "GET",
      path: "/v2/{name}/saved:generate",
      operationId: "adsense.accounts.reports.saved.generate",
      schema: nameReportSchema,
      pathKeys: ["name"],
    },
    options,
  );
}

export function createReportsSavedGenerateCsvTool(
  options: ClientOptions = {},
): McpTool<z.infer<typeof nameReportSchema>> {
  return makeTool(
    {
      name: "adsense_reports_saved_generate_csv",
      description: "Generates a csv formatted saved report.",
      method: "GET",
      path: "/v2/{name}/saved:generateCsv",
      operationId: "adsense.accounts.reports.saved.generateCsv",
      schema: nameReportSchema,
      pathKeys: ["name"],
    },
    options,
  );
}

export function createAdClientsListTool(options: ClientOptions = {}): McpTool<z.infer<typeof parentPageSchema>> {
  return makeTool(
    {
      name: "adsense_ad_clients_list",
      description: "Lists all ad clients available in an account.",
      method: "GET",
      path: "/v2/{parent}/adclients",
      operationId: "adsense.accounts.adclients.list",
      schema: parentPageSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export function createAdUnitsListTool(options: ClientOptions = {}): McpTool<z.infer<typeof parentPageSchema>> {
  return makeTool(
    {
      name: "adsense_ad_units_list",
      description: "Lists all ad units under a specified account and ad client.",
      method: "GET",
      path: "/v2/{parent}/adunits",
      operationId: "adsense.accounts.adclients.adunits.list",
      schema: parentPageSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export function createAdUnitsCreateTool(options: ClientOptions = {}): McpTool<z.infer<typeof adUnitCreateSchema>> {
  return makeTool(
    {
      name: "adsense_ad_units_create",
      description: "Creates an ad unit under an ad client.",
      method: "POST",
      path: "/v2/{parent}/adunits",
      operationId: "adsense.accounts.adclients.adunits.create",
      schema: adUnitCreateSchema,
      pathKeys: ["parent"],
      bodyKey: "body",
    },
    options,
  );
}

export function createAlertsListTool(options: ClientOptions = {}): McpTool<z.infer<typeof alertsSchema>> {
  return makeTool(
    {
      name: "adsense_alerts_list",
      description: "Lists all the alerts available in an account.",
      method: "GET",
      path: "/v2/{parent}/alerts",
      operationId: "adsense.accounts.alerts.list",
      schema: alertsSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export function createCustomChannelsListTool(options: ClientOptions = {}): McpTool<z.infer<typeof parentPageSchema>> {
  return makeTool(
    {
      name: "adsense_custom_channels_list",
      description: "Lists all the custom channels available in an ad client.",
      method: "GET",
      path: "/v2/{parent}/customchannels",
      operationId: "adsense.accounts.adclients.customchannels.list",
      schema: parentPageSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export function createCustomChannelsCreateTool(
  options: ClientOptions = {},
): McpTool<z.infer<typeof customChannelCreateSchema>> {
  return makeTool(
    {
      name: "adsense_custom_channels_create",
      description: "Creates a custom channel under an ad client.",
      method: "POST",
      path: "/v2/{parent}/customchannels",
      operationId: "adsense.accounts.adclients.customchannels.create",
      schema: customChannelCreateSchema,
      pathKeys: ["parent"],
      bodyKey: "body",
    },
    options,
  );
}

export function createPaymentsListTool(options: ClientOptions = {}): McpTool<z.infer<typeof parentSchema>> {
  return makeTool(
    {
      name: "adsense_payments_list",
      description: "Lists all the payments available for an account.",
      method: "GET",
      path: "/v2/{parent}/payments",
      operationId: "adsense.accounts.payments.list",
      schema: parentSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export function createReportsSavedListTool(options: ClientOptions = {}): McpTool<z.infer<typeof parentPageSchema>> {
  return makeTool(
    {
      name: "adsense_reports_saved_list",
      description: "Lists saved reports of an account.",
      method: "GET",
      path: "/v2/{parent}/reports/saved",
      operationId: "adsense.accounts.reports.saved.list",
      schema: parentPageSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export function createSitesListTool(options: ClientOptions = {}): McpTool<z.infer<typeof parentPageSchema>> {
  return makeTool(
    {
      name: "adsense_sites_list",
      description: "Lists all the sites available in an account.",
      method: "GET",
      path: "/v2/{parent}/sites",
      operationId: "adsense.accounts.sites.list",
      schema: parentPageSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export function createUrlChannelsListTool(options: ClientOptions = {}): McpTool<z.infer<typeof parentPageSchema>> {
  return makeTool(
    {
      name: "adsense_url_channels_list",
      description: "Lists active url channels of an ad client.",
      method: "GET",
      path: "/v2/{parent}/urlchannels",
      operationId: "adsense.accounts.adclients.urlchannels.list",
      schema: parentPageSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export function createListChildAccountsTool(options: ClientOptions = {}): McpTool<z.infer<typeof parentPageSchema>> {
  return makeTool(
    {
      name: "adsense_list_child_accounts",
      description: "Lists all accounts directly managed by the given AdSense account.",
      method: "GET",
      path: "/v2/{parent}:listChildAccounts",
      operationId: "adsense.accounts.listChildAccounts",
      schema: parentPageSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export function createListLinkedAdUnitsTool(options: ClientOptions = {}): McpTool<z.infer<typeof parentPageSchema>> {
  return makeTool(
    {
      name: "adsense_list_linked_ad_units",
      description: "Lists all the ad units available for a custom channel.",
      method: "GET",
      path: "/v2/{parent}:listLinkedAdUnits",
      operationId: "adsense.accounts.adclients.customchannels.listLinkedAdUnits",
      schema: parentPageSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export function createListLinkedCustomChannelsTool(
  options: ClientOptions = {},
): McpTool<z.infer<typeof parentPageSchema>> {
  return makeTool(
    {
      name: "adsense_list_linked_custom_channels",
      description: "Lists all the custom channels available for an ad unit.",
      method: "GET",
      path: "/v2/{parent}:listLinkedCustomChannels",
      operationId: "adsense.accounts.adclients.adunits.listLinkedCustomChannels",
      schema: parentPageSchema,
      pathKeys: ["parent"],
    },
    options,
  );
}

export const MCP_TOOLS: readonly McpToolEntry[] = [
  createAccountsListTool(),
  createReportsGenerateTool(),
  createReportsGenerateCsvTool(),
  createCustomChannelsDeleteTool(),
  createSitesGetTool(),
  createCustomChannelsPatchTool(),
  createAdBlockingRecoveryTagTool(),
  createAdUnitsGetAdcodeTool(),
  createReportsGetSavedTool(),
  createReportsSavedGenerateTool(),
  createReportsSavedGenerateCsvTool(),
  createAdClientsListTool(),
  createAdUnitsListTool(),
  createAdUnitsCreateTool(),
  createAlertsListTool(),
  createCustomChannelsListTool(),
  createCustomChannelsCreateTool(),
  createPaymentsListTool(),
  createReportsSavedListTool(),
  createSitesListTool(),
  createUrlChannelsListTool(),
  createListChildAccountsTool(),
  createListLinkedAdUnitsTool(),
  createListLinkedCustomChannelsTool(),
];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
