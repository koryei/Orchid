/**
 * Semantic MCP server for the AdMob API (v1beta).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link AdmobClient}.
 */
import { z } from "zod";
import {
  AdmobClient,
  type ClientConfig,
  type CommonParams,
} from "./client.js";

const commonShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes."),
  upload_protocol: z.string().optional().describe("Upload protocol for media (e.g. 'raw', 'multipart')."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (e.g. 'media', 'multipart')."),
};

const pagingShape = {
  pageSize: z.number().int().positive().optional().describe("Maximum number of resources to return."),
  pageToken: z.string().optional().describe("Continuation token from a previous list call."),
};

const filterShape = {
  filter: z.string().optional().describe("EBNF filter expression accepted by the API."),
};

const accountName = z
  .string()
  .min(1)
  .describe("Resource name of the account, e.g. 'accounts/pub-9876543210987654'.");

const dateSchema = z
  .object({
    day: z.number().int().min(0).max(31).optional().describe("Day of the month, 1 to 31."),
    month: z.number().int().min(0).max(12).optional().describe("Month of the year, 1 to 12."),
    year: z.number().int().min(0).max(9999).optional().describe("Year of the date, 1 to 9999."),
  })
  .strict()
  .describe("A whole or partial calendar date.");

const dateRangeSchema = z
  .object({
    startDate: dateSchema.optional().describe("Start date of the range, inclusive."),
    endDate: dateSchema.optional().describe("End date of the range, inclusive."),
  })
  .strict()
  .describe("A single inclusive date range.");

const localizationSettingsSchema = z
  .object({
    currencyCode: z.string().optional().describe("ISO 4217 currency code of earning metrics."),
    languageCode: z.string().optional().describe("IETF BCP47 language tag."),
  })
  .strict();

const stringListSchema = z
  .object({ values: z.array(z.string()).optional().describe("The string values.") })
  .strict();

const mediationGroupLineSchema = z
  .object({
    id: z.string().optional().describe("16 digit mediation line ID, negative while creating."),
    displayName: z.string().max(255).optional().describe("User-provided label for this line."),
    adSourceId: z.string().optional().describe("ID of the ad source this line is associated with."),
    adUnitMappings: z.record(z.string()).optional().describe("Ad unit ID to ad unit mapping resource name."),
    cpmMicros: z.string().optional().describe("CPM for this line, in micros of USD."),
    cpmMode: z.enum(["CPM_MODE_UNSPECIFIED", "LIVE", "MANUAL", "ANO"]).optional(),
    state: z.enum(["STATE_UNSPECIFIED", "ENABLED", "DISABLED", "REMOVED"]).optional(),
    experimentVariant: z.enum(["VARIANT_UNSPECIFIED", "VARIANT_A", "VARIANT_B", "ORIGINAL"]).optional(),
  })
  .strict();

const mediationGroupTargetingSchema = z
  .object({
    adUnitIds: z.array(z.string()).optional().describe("Ad units targeted by this mediation group."),
    excludedRegionCodes: z.array(z.string()).optional(),
    format: z.string().optional().describe("Ad format targeted, e.g. 'banner'."),
    idfaTargeting: z.enum(["IDFA_TARGETING_UNSPECIFIED", "ALL", "AVAILABLE", "NOT_AVAILABLE"]).optional(),
    platform: z.string().optional().describe("Platform of the app, e.g. 'IOS' or 'Android'."),
    targetedRegionCodes: z.array(z.string()).optional(),
  })
  .strict();

const mediationGroupSchema = z
  .object({
    name: accountName.optional(),
    mediationGroupId: z.string().optional(),
    displayName: z.string().max(120).optional().describe("User provided name for the mediation group."),
    state: z.enum(["STATE_UNSPECIFIED", "ENABLED", "DISABLED"]).optional(),
    mediationAbExperimentState: z.enum(["EXPERIMENT_STATE_UNSPECIFIED", "RUNNING", "NOT_RUNNING"]).optional(),
    mediationGroupLines: z.record(mediationGroupLineSchema).optional(),
    targeting: mediationGroupTargetingSchema.optional(),
  })
  .strict();

const mediationAbExperimentLineSchema = z
  .object({ mediationGroupLine: mediationGroupLineSchema.optional() })
  .strict();

const mediationAbExperimentSchema = z
  .object({
    name: z.string().optional(),
    experimentId: z.string().optional(),
    mediationGroupId: z.string().optional(),
    displayName: z.string().optional(),
    state: z.enum(["EXPERIMENT_STATE_UNSPECIFIED", "EXPIRED", "RUNNING", "ENDED"]).optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    treatmentTrafficPercentage: z
      .string()
      .regex(/^\d{1,2}$/)
      .optional()
      .describe("Traffic percentage sent to the treatment variant, 1 to 99."),
    variantLeader: z
      .enum([
        "VARIANT_LEADER_UNSPECIFIED",
        "CONTROL",
        "TREATMENT",
        "INSUFFICIENT_DATA",
        "TOO_EARLY_TO_CALL",
        "NO_VARIANT_LEADER",
      ])
      .optional(),
    controlMediationLines: z.array(mediationAbExperimentLineSchema).optional(),
    treatmentMediationLines: z.array(mediationAbExperimentLineSchema).optional(),
  })
  .strict();

const stopMediationAbExperimentRequestSchema = z
  .object({ variantChoice: z.enum(["VARIANT_CHOICE_UNSPECIFIED", "VARIANT_CHOICE_A", "VARIANT_CHOICE_B"]).optional() })
  .strict();

const adUnitRewardSettingsSchema = z
  .object({
    unitAmount: z.string().optional().describe("Reward amount for this ad unit."),
    unitType: z.string().optional().describe("Reward item for this ad unit."),
  })
  .strict();

const adUnitSchema = z
  .object({
    name: z.string().optional(),
    adUnitId: z.string().optional(),
    appId: z.string().optional(),
    displayName: z.string().max(80).optional(),
    adFormat: z.string().optional().describe("Ad format, e.g. 'BANNER', 'NATIVE' or 'REWARDED'."),
    adTypes: z.array(z.string()).optional().describe("Media types supported, e.g. 'RICH_MEDIA' or 'VIDEO'."),
    rewardSettings: adUnitRewardSettingsSchema.optional(),
  })
  .strict();

const adUnitMappingSchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    adapterId: z.string().optional().describe("ID of the mediation ad source adapter."),
    adUnitConfigurations: z.record(z.string()).optional().describe("Adapter settings as key-value pairs."),
    state: z.enum(["STATE_UNSPECIFIED", "ENABLED"]).optional(),
  })
  .strict();

const createAdUnitMappingRequestSchema = z
  .object({
    parent: z.string().optional().describe("Parent owning the ad unit mapping."),
    adUnitMapping: adUnitMappingSchema.optional(),
  })
  .strict();

const batchCreateAdUnitMappingsRequestSchema = z
  .object({
    requests: z.array(createAdUnitMappingRequestSchema).max(100).optional().describe("Ad unit mappings to create."),
  })
  .strict();

const appLinkedAppInfoSchema = z
  .object({
    appStoreId: z.string().optional().describe("App store application identifier."),
    displayName: z.string().optional(),
    androidAppStores: z
      .array(
        z.enum([
          "ANDROID_APP_STORE_UNSPECIFIED",
          "GOOGLE_PLAY_APP_STORE",
          "AMAZON_APP_STORE",
          "OPPO_APP_STORE",
          "SAMSUNG_APP_STORE",
          "VIVO_APP_STORE",
          "XIAOMI_APP_STORE",
        ])
      )
      .optional(),
  })
  .strict();

const appSchema = z
  .object({
    name: z.string().optional(),
    appId: z.string().optional(),
    platform: z.string().optional().describe("Platform of the app: 'IOS' or 'ANDROID'."),
    appApprovalState: z
      .enum(["APP_APPROVAL_STATE_UNSPECIFIED", "ACTION_REQUIRED", "IN_REVIEW", "APPROVED"])
      .optional(),
    linkedAppInfo: appLinkedAppInfoSchema.optional(),
    manualAppInfo: z.object({ displayName: z.string().max(80).optional() }).strict().optional(),
  })
  .strict();

const networkReportSpecSchema = z
  .object({
    dateRange: dateRangeSchema.optional(),
    dimensions: z.array(z.string()).optional(),
    metrics: z.array(z.string()).optional(),
    dimensionFilters: z
      .array(z.object({ dimension: z.string().optional(), matchesAny: stringListSchema.optional() }).strict())
      .optional(),
    sortConditions: z
      .array(
        z
          .object({
            dimension: z.string().optional(),
            metric: z.string().optional(),
            order: z.enum(["SORT_ORDER_UNSPECIFIED", "ASCENDING", "DESCENDING"]).optional(),
          })
          .strict()
      )
      .optional(),
    localizationSettings: localizationSettingsSchema.optional(),
    maxReportRows: z.number().int().min(1).max(100_000).optional(),
    timeZone: z.string().optional(),
  })
  .strict();

const mediationReportSpecSchema = z
  .object({
    dateRange: dateRangeSchema.optional(),
    dimensions: z.array(z.string()).optional(),
    metrics: z.array(z.string()).optional(),
    dimensionFilters: z
      .array(z.object({ dimension: z.string().optional(), matchesAny: stringListSchema.optional() }).strict())
      .optional(),
    sortConditions: z
      .array(
        z
          .object({
            dimension: z.string().optional(),
            metric: z.string().optional(),
            order: z.enum(["SORT_ORDER_UNSPECIFIED", "ASCENDING", "DESCENDING"]).optional(),
          })
          .strict()
      )
      .optional(),
    localizationSettings: localizationSettingsSchema.optional(),
    maxReportRows: z.number().int().min(1).max(100_000).optional(),
    timeZone: z.string().optional(),
  })
  .strict();

const campaignReportSpecSchema = z
  .object({
    dateRange: dateRangeSchema.optional(),
    dimensions: z.array(z.string()).optional(),
    metrics: z.array(z.string()).optional(),
    languageCode: z.string().optional(),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AdmobClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TSchema extends z.ZodTypeAny, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: TSchema;
  readonly handler: (input: z.infer<TSchema>, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TSchema extends z.ZodTypeAny, TOutput>(definition: ToolDefinition<TSchema, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => definition.handler(definition.inputSchema.parse(input) as z.infer<TSchema>, context),
  };
}

function queryOf<TInput extends CommonParams>(input: TInput): CommonParams {
  return input;
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "admob_accounts_list",
    description: "Lists the AdMob publisher account that was most recently signed in to from the AdMob UI.",
    method: "GET",
    path: "/v1beta/accounts",
    operationId: "admob.accounts.list",
    inputSchema: z.object({ ...commonShape, ...pagingShape }).strict(),
    handler: async (input, { client }) => {
      const { pageSize, pageToken, ...rest } = input;
      return client.listPublisherAccounts({ pageSize, pageToken, ...queryOf(rest) });
    },
  }),
  defineTool({
    name: "admob_accounts_get",
    description: "Gets information about the specified AdMob publisher account.",
    method: "GET",
    path: "/v1beta/{name}",
    operationId: "admob.accounts.get",
    inputSchema: z.object({ name: accountName, ...commonShape }).strict(),
    handler: async (input, { client }) => {
      const { name, ...rest } = input;
      return client.getPublisherAccount(name, queryOf(rest));
    },
  }),
  defineTool({
    name: "admob_accounts_mediationGroups_patch",
    description:
      "Updates the specified mediation group under the specified AdMob account (limited access method).",
    method: "PATCH",
    path: "/v1beta/{name}",
    operationId: "admob.accounts.mediationGroups.patch",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Resource name of the mediation group."),
        updateMask: z
          .string()
          .optional()
          .describe("Comma separated list of mediation group fields to update."),
        mediationGroup: mediationGroupSchema.describe("Mediation group body to apply."),
        ...commonShape,
      })
      .strict(),
    handler: async (input, { client }) => {
      const { name, updateMask, mediationGroup, ...rest } = input;
      return client.patchMediationGroup(name, mediationGroup, { updateMask, ...queryOf(rest) });
    },
  }),
  defineTool({
    name: "admob_accounts_mediationGroups_mediationAbExperiments_stop",
    description: "Stops the mediation A/B experiment and chooses a variant (limited access method).",
    method: "POST",
    path: "/v1beta/{name}:stop",
    operationId: "admob.accounts.mediationGroups.mediationAbExperiments.stop",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Name of the mediation group whose experiment is stopped."),
        request: stopMediationAbExperimentRequestSchema,
        ...commonShape,
      })
      .strict(),
    handler: async (input, { client }) => {
      const { name, request, ...rest } = input;
      return client.stopMediationAbExperiment(name, request, queryOf(rest));
    },
  }),
  defineTool({
    name: "admob_accounts_adSources_list",
    description: "Lists the ad sources of an AdMob account.",
    method: "GET",
    path: "/v1beta/{parent}/adSources",
    operationId: "admob.accounts.adSources.list",
    inputSchema: z.object({ parent: accountName, ...commonShape, ...pagingShape }).strict(),
    handler: async (input, { client }) => {
      const { parent, pageSize, pageToken, ...rest } = input;
      return client.listAdSources(parent, { pageSize, pageToken, ...queryOf(rest) });
    },
  }),
  defineTool({
    name: "admob_accounts_adUnits_adUnitMappings_list",
    description: "Lists ad unit mappings under the specified AdMob account and ad unit.",
    method: "GET",
    path: "/v1beta/{parent}/adUnitMappings",
    operationId: "admob.accounts.adUnits.adUnitMappings.list",
    inputSchema: z.object({ parent: accountName, ...commonShape, ...pagingShape, ...filterShape }).strict(),
    handler: async (input, { client }) => {
      const { parent, pageSize, pageToken, filter, ...rest } = input;
      return client.listAdUnitMappings(parent, { pageSize, pageToken, filter, ...queryOf(rest) });
    },
  }),
  defineTool({
    name: "admob_accounts_adUnits_adUnitMappings_create",
    description: "Creates an ad unit mapping under the specified AdMob account and ad unit.",
    method: "POST",
    path: "/v1beta/{parent}/adUnitMappings",
    operationId: "admob.accounts.adUnits.adUnitMappings.create",
    inputSchema: z
      .object({ parent: accountName, adUnitMapping: adUnitMappingSchema, ...commonShape })
      .strict(),
    handler: async (input, { client }) => {
      const { parent, adUnitMapping, ...rest } = input;
      return client.createAdUnitMapping(parent, adUnitMapping, queryOf(rest));
    },
  }),
  defineTool({
    name: "admob_accounts_adUnitMappings_batchCreate",
    description: "Batch creates ad unit mappings under the specified AdMob account (maximum batch size 100).",
    method: "POST",
    path: "/v1beta/{parent}/adUnitMappings:batchCreate",
    operationId: "admob.accounts.adUnitMappings.batchCreate",
    inputSchema: z
      .object({ parent: accountName, request: batchCreateAdUnitMappingsRequestSchema, ...commonShape })
      .strict(),
    handler: async (input, { client }) => {
      const { parent, request, ...rest } = input;
      return client.batchCreateAdUnitMappings(parent, request, queryOf(rest));
    },
  }),
  defineTool({
    name: "admob_accounts_adUnits_list",
    description: "Lists the ad units under the specified AdMob account.",
    method: "GET",
    path: "/v1beta/{parent}/adUnits",
    operationId: "admob.accounts.adUnits.list",
    inputSchema: z.object({ parent: accountName, ...commonShape, ...pagingShape }).strict(),
    handler: async (input, { client }) => {
      const { parent, pageSize, pageToken, ...rest } = input;
      return client.listAdUnits(parent, { pageSize, pageToken, ...queryOf(rest) });
    },
  }),
  defineTool({
    name: "admob_accounts_adUnits_create",
    description: "Creates an ad unit under the specified AdMob account.",
    method: "POST",
    path: "/v1beta/{parent}/adUnits",
    operationId: "admob.accounts.adUnits.create",
    inputSchema: z.object({ parent: accountName, adUnit: adUnitSchema, ...commonShape }).strict(),
    handler: async (input, { client }) => {
      const { parent, adUnit, ...rest } = input;
      return client.createAdUnit(parent, adUnit, queryOf(rest));
    },
  }),
  defineTool({
    name: "admob_accounts_adSources_adapters_list",
    description: "Lists the adapters of an ad source.",
    method: "GET",
    path: "/v1beta/{parent}/adapters",
    operationId: "admob.accounts.adSources.adapters.list",
    inputSchema: z.object({ parent: accountName, ...commonShape, ...pagingShape }).strict(),
    handler: async (input, { client }) => {
      const { parent, pageSize, pageToken, ...rest } = input;
      return client.listAdapters(parent, { pageSize, pageToken, ...queryOf(rest) });
    },
  }),
  defineTool({
    name: "admob_accounts_apps_list",
    description: "Lists the apps under the specified AdMob account.",
    method: "GET",
    path: "/v1beta/{parent}/apps",
    operationId: "admob.accounts.apps.list",
    inputSchema: z.object({ parent: accountName, ...commonShape, ...pagingShape }).strict(),
    handler: async (input, { client }) => {
      const { parent, pageSize, pageToken, ...rest } = input;
      return client.listApps(parent, { pageSize, pageToken, ...queryOf(rest) });
    },
  }),
  defineTool({
    name: "admob_accounts_apps_create",
    description: "Creates an app under the specified AdMob account.",
    method: "POST",
    path: "/v1beta/{parent}/apps",
    operationId: "admob.accounts.apps.create",
    inputSchema: z.object({ parent: accountName, app: appSchema, ...commonShape }).strict(),
    handler: async (input, { client }) => {
      const { parent, app, ...rest } = input;
      return client.createApp(parent, app, queryOf(rest));
    },
  }),
  defineTool({
    name: "admob_accounts_campaignReport_generate",
    description: "Generates a Campaign report based on the provided specification.",
    method: "POST",
    path: "/v1beta/{parent}/campaignReport:generate",
    operationId: "admob.accounts.campaignReport.generate",
    inputSchema: z
      .object({
        parent: accountName,
        request: z.object({ reportSpec: campaignReportSpecSchema.optional() }).strict(),
        ...commonShape,
      })
      .strict(),
    handler: async (input, { client }) => {
      const { parent, request, ...rest } = input;
      return client.generateCampaignReport(parent, request, queryOf(rest));
    },
  }),
  defineTool({
    name: "admob_accounts_mediationGroups_mediationAbExperiments_create",
    description: "Creates an A/B testing experiment for a mediation group under an AdMob account.",
    method: "POST",
    path: "/v1beta/{parent}/mediationAbExperiments",
    operationId: "admob.accounts.mediationGroups.mediationAbExperiments.create",
    inputSchema: z
      .object({ parent: accountName, experiment: mediationAbExperimentSchema, ...commonShape })
      .strict(),
    handler: async (input, { client }) => {
      const { parent, experiment, ...rest } = input;
      return client.createMediationAbExperiment(parent, experiment, queryOf(rest));
    },
  }),
  defineTool({
    name: "admob_accounts_mediationGroups_list",
    description: "Lists mediation groups under the specified AdMob account.",
    method: "GET",
    path: "/v1beta/{parent}/mediationGroups",
    operationId: "admob.accounts.mediationGroups.list",
    inputSchema: z.object({ parent: accountName, ...commonShape, ...pagingShape, ...filterShape }).strict(),
    handler: async (input, { client }) => {
      const { parent, pageSize, pageToken, filter, ...rest } = input;
      return client.listMediationGroups(parent, { pageSize, pageToken, filter, ...queryOf(rest) });
    },
  }),
  defineTool({
    name: "admob_accounts_mediationGroups_create",
    description: "Creates a mediation group under the specified AdMob account.",
    method: "POST",
    path: "/v1beta/{parent}/mediationGroups",
    operationId: "admob.accounts.mediationGroups.create",
    inputSchema: z.object({ parent: accountName, mediationGroup: mediationGroupSchema, ...commonShape }).strict(),
    handler: async (input, { client }) => {
      const { parent, mediationGroup, ...rest } = input;
      return client.createMediationGroup(parent, mediationGroup, queryOf(rest));
    },
  }),
  defineTool({
    name: "admob_accounts_mediationReport_generate",
    description: "Generates an AdMob mediation report from the provided report specification.",
    method: "POST",
    path: "/v1beta/{parent}/mediationReport:generate",
    operationId: "admob.accounts.mediationReport.generate",
    inputSchema: z
      .object({
        parent: accountName,
        request: z.object({ reportSpec: mediationReportSpecSchema.optional() }).strict(),
        ...commonShape,
      })
      .strict(),
    handler: async (input, { client }) => {
      const { parent, request, ...rest } = input;
      return client.generateMediationReport(parent, request, queryOf(rest));
    },
  }),
  defineTool({
    name: "admob_accounts_networkReport_generate",
    description: "Generates an AdMob Network report from the provided report specification.",
    method: "POST",
    path: "/v1beta/{parent}/networkReport:generate",
    operationId: "admob.accounts.networkReport.generate",
    inputSchema: z
      .object({
        parent: accountName,
        request: z.object({ reportSpec: networkReportSpecSchema.optional() }).strict(),
        ...commonShape,
      })
      .strict(),
    handler: async (input, { client }) => {
      const { parent, request, ...rest } = input;
      return client.generateNetworkReport(parent, request, queryOf(rest));
    },
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new AdmobClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
