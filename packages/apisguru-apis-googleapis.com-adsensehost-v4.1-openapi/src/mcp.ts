/**
 * Semantic MCP server for the Google AdSense Host API (v4.1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link AdsenseHostClient}.
 */
import { z } from "zod";
import {
  AdsenseHostClient,
  type AdCode,
  type AdClient,
  type AdClients,
  type Account,
  type Accounts,
  type AdUnit,
  type AdUnits,
  type AssociationSession,
  type ClientConfig,
  type CustomChannel,
  type CustomChannels,
  type Report,
  type UrlChannel,
  type UrlChannels,
} from "./client.js";

const productCodeSchema = z.enum(["AFC", "AFG", "AFMC", "AFS", "AFV"]);

const accountId = z.string().min(1).describe("Account to get information about.");
const adClientId = z.string().min(1).describe("Ad client identifier.");
const adUnitId = z.string().min(1).describe("Ad unit identifier.");
const maxResults = z.number().int().min(0).max(10000).optional().describe("Maximum items per page.");
const pageToken = z.string().optional().describe("Continuation token from a previous response.");

const commonShape = {
  alt: z.enum(["csv", "json"]).optional().describe("Data format for the response."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Opaque string representing a user for quota purposes."),
  userIp: z.string().optional().describe("Deprecated. Please use quotaUser instead."),
};

const adStyleSchema = z.object({
  colors: z
    .object({
      background: z.string().optional(),
      border: z.string().optional(),
      text: z.string().optional(),
      title: z.string().optional(),
      url: z.string().optional(),
    })
    .optional(),
  corners: z.string().optional(),
  font: z.object({ family: z.string().optional(), size: z.string().optional() }).optional(),
  kind: z.string().optional(),
});

const adUnitSchema = z.object({
  code: z.string().optional(),
  contentAdsSettings: z
    .object({
      backupOption: z
        .object({ color: z.string().optional(), type: z.string().optional(), url: z.string().optional() })
        .optional(),
      size: z.string().optional(),
      type: z.string().optional(),
    })
    .optional(),
  customStyle: adStyleSchema.optional(),
  id: z.string().optional(),
  kind: z.string().optional(),
  mobileContentAdsSettings: z
    .object({
      markupLanguage: z.string().optional(),
      scriptingLanguage: z.string().optional(),
      size: z.string().optional(),
      type: z.string().optional(),
    })
    .optional(),
  name: z.string().optional(),
  status: z.string().optional(),
});

const customChannelSchema = z.object({
  code: z.string().optional(),
  id: z.string().optional(),
  kind: z.string().optional(),
  name: z.string().optional(),
});

const urlChannelSchema = z.object({
  id: z.string().optional(),
  kind: z.string().optional(),
  urlPattern: z.string().optional(),
});

const reportShape = {
  ...commonShape,
  startDate: z.string().min(1).describe('Start of the date range in "YYYY-MM-DD" format, inclusive.'),
  endDate: z.string().min(1).describe('End of the date range in "YYYY-MM-DD" format, inclusive.'),
  dimension: z.array(z.string()).optional().describe("Dimensions to base the report on."),
  filter: z.array(z.string()).optional().describe("Filters to be run on the report."),
  locale: z.string().optional().describe("Locale used to translate report output."),
  maxResults: z.number().int().min(0).max(50000).optional().describe("Maximum rows of report data."),
  metric: z.array(z.string()).optional().describe("Numeric columns to include in the report."),
  sort: z.array(z.string()).optional().describe("Dimension or metric to sort the report on."),
  startIndex: z.number().int().min(0).max(5000).optional().describe("Index of the first row to return."),
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AdsenseHostClient;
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

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

const accountParam = z.object({ accountId }).strict();
const adClientParam = z.object({ adClientId }).strict();
const accountAdClientParams = z.object({ accountId, adClientId }).strict();
const accountAdClientAdUnitParams = z.object({ accountId, adClientId, adUnitId }).strict();

const accountsListSchema = z
  .object({ ...commonShape, filterAdClientId: z.array(z.string()).min(1).describe("Ad clients to list accounts for.") })
  .strict();
const accountsGetSchema = z.object({ ...commonShape, accountId }).strict();
const accountsAdclientsListSchema = z.object({ ...commonShape, accountId, maxResults, pageToken }).strict();
const accountsAdclientsGetSchema = z.object({ ...commonShape, accountId, adClientId }).strict();
const accountsAdunitsListSchema = z
  .object({
    ...commonShape,
    accountId,
    adClientId,
    includeInactive: z.boolean().optional().describe("Whether to include inactive ad units."),
    maxResults,
    pageToken,
  })
  .strict();
const accountsAdunitsPatchSchema = z
  .object({ ...commonShape, accountId, adClientId, adUnitId, adUnit: adUnitSchema.optional() })
  .strict();
const accountsAdunitsInsertSchema = z
  .object({ ...commonShape, accountId, adClientId, adUnit: adUnitSchema.optional() })
  .strict();
const accountsAdunitsUpdateSchema = z
  .object({ ...commonShape, accountId, adClientId, adUnit: adUnitSchema.optional() })
  .strict();
const accountsAdunitsDeleteSchema = z.object({ ...commonShape, accountId, adClientId, adUnitId }).strict();
const accountsAdunitsGetSchema = z.object({ ...commonShape, accountId, adClientId, adUnitId }).strict();
const accountsAdunitsGetAdCodeSchema = z
  .object({
    ...commonShape,
    accountId,
    adClientId,
    adUnitId,
    hostCustomChannelId: z.array(z.string()).optional().describe("Host custom channel to attach to the ad code."),
  })
  .strict();
const accountsReportsGenerateSchema = z.object({ ...reportShape, accountId }).strict();
const adclientsListSchema = z.object({ ...commonShape, maxResults, pageToken }).strict();
const adclientsGetSchema = z.object({ ...commonShape, adClientId }).strict();
const customchannelsListSchema = z.object({ ...commonShape, adClientId, maxResults, pageToken }).strict();
const customchannelsPatchSchema = z
  .object({
    ...commonShape,
    adClientId,
    customChannelId: z.string().min(1).describe("Custom channel to update."),
    customChannel: customChannelSchema.optional(),
  })
  .strict();
const customchannelsInsertSchema = z
  .object({ ...commonShape, adClientId, customChannel: customChannelSchema.optional() })
  .strict();
const customchannelsUpdateSchema = z
  .object({ ...commonShape, adClientId, customChannel: customChannelSchema.optional() })
  .strict();
const customchannelsDeleteSchema = z
  .object({
    ...commonShape,
    adClientId,
    customChannelId: z.string().min(1).describe("Custom channel to delete."),
  })
  .strict();
const customchannelsGetSchema = z
  .object({ ...commonShape, adClientId, customChannelId: z.string().min(1).describe("Custom channel to get.") })
  .strict();
const urlchannelsListSchema = z.object({ ...commonShape, adClientId, maxResults, pageToken }).strict();
const urlchannelsInsertSchema = z
  .object({ ...commonShape, adClientId, urlChannel: urlChannelSchema.optional() })
  .strict();
const urlchannelsDeleteSchema = z
  .object({ ...commonShape, adClientId, urlChannelId: z.string().min(1).describe("URL channel to delete.") })
  .strict();
const associationsessionsStartSchema = z
  .object({
    ...commonShape,
    productCode: z.array(productCodeSchema).min(1).describe("Products to associate with the user."),
    websiteUrl: z.string().min(1).describe("The URL of the user's hosted website."),
    callbackUrl: z.string().optional().describe("URL to redirect the user to once association is completed."),
    userLocale: z.string().optional().describe("The preferred locale of the user."),
    websiteLocale: z.string().optional().describe("The locale of the user's hosted website."),
  })
  .strict();
const associationsessionsVerifySchema = z
  .object({ ...commonShape, token: z.string().min(1).describe("The token returned to the association callback URL.") })
  .strict();
const reportsGenerateSchema = z.object(reportShape).strict();

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "adsensehost_accounts_list",
    description: "List hosted accounts associated with this AdSense account by ad client id.",
    method: "GET",
    path: "/accounts",
    operationId: "adsensehost.accounts.list",
    inputSchema: accountsListSchema,
    handler: (input: z.infer<typeof accountsListSchema>, { client }): Promise<Accounts> =>
      client.accountsList(input),
  }),
  defineTool({
    name: "adsensehost_accounts_get",
    description: "Get information about the selected associated AdSense account.",
    method: "GET",
    path: "/accounts/{accountId}",
    operationId: "adsensehost.accounts.get",
    inputSchema: accountsGetSchema,
    handler: (input: z.infer<typeof accountsGetSchema>, { client }): Promise<Account> => client.accountsGet(input),
  }),
  defineTool({
    name: "adsensehost_accounts_adclients_list",
    description: "List all hosted ad clients in the specified hosted account.",
    method: "GET",
    path: "/accounts/{accountId}/adclients",
    operationId: "adsensehost.accounts.adclients.list",
    inputSchema: accountsAdclientsListSchema,
    handler: (input: z.infer<typeof accountsAdclientsListSchema>, { client }): Promise<AdClients> =>
      client.accountsAdclientsList(input),
  }),
  defineTool({
    name: "adsensehost_accounts_adclients_get",
    description: "Get information about one of the ad clients in the specified publisher's AdSense account.",
    method: "GET",
    path: "/accounts/{accountId}/adclients/{adClientId}",
    operationId: "adsensehost.accounts.adclients.get",
    inputSchema: accountsAdclientsGetSchema,
    handler: (input: z.infer<typeof accountsAdclientsGetSchema>, { client }): Promise<AdClient> =>
      client.accountsAdclientsGet(input),
  }),
  defineTool({
    name: "adsensehost_accounts_adunits_list",
    description: "List all ad units in the specified publisher's AdSense account.",
    method: "GET",
    path: "/accounts/{accountId}/adclients/{adClientId}/adunits",
    operationId: "adsensehost.accounts.adunits.list",
    inputSchema: accountsAdunitsListSchema,
    handler: (input: z.infer<typeof accountsAdunitsListSchema>, { client }): Promise<AdUnits> =>
      client.accountsAdunitsList(input),
  }),
  defineTool({
    name: "adsensehost_accounts_adunits_patch",
    description: "Update the supplied ad unit in the specified publisher AdSense account with patch semantics.",
    method: "PATCH",
    path: "/accounts/{accountId}/adclients/{adClientId}/adunits",
    operationId: "adsensehost.accounts.adunits.patch",
    inputSchema: accountsAdunitsPatchSchema,
    handler: (input: z.infer<typeof accountsAdunitsPatchSchema>, { client }): Promise<AdUnit> =>
      client.accountsAdunitsPatch(
        { accountId: input.accountId, adClientId: input.adClientId, adUnitId: input.adUnitId },
        input.adUnit
      ),
  }),
  defineTool({
    name: "adsensehost_accounts_adunits_insert",
    description: "Insert the supplied ad unit into the specified publisher AdSense account.",
    method: "POST",
    path: "/accounts/{accountId}/adclients/{adClientId}/adunits",
    operationId: "adsensehost.accounts.adunits.insert",
    inputSchema: accountsAdunitsInsertSchema,
    handler: (input: z.infer<typeof accountsAdunitsInsertSchema>, { client }): Promise<AdUnit> =>
      client.accountsAdunitsInsert(
        { accountId: input.accountId, adClientId: input.adClientId },
        input.adUnit
      ),
  }),
  defineTool({
    name: "adsensehost_accounts_adunits_update",
    description: "Update the supplied ad unit in the specified publisher AdSense account.",
    method: "PUT",
    path: "/accounts/{accountId}/adclients/{adClientId}/adunits",
    operationId: "adsensehost.accounts.adunits.update",
    inputSchema: accountsAdunitsUpdateSchema,
    handler: (input: z.infer<typeof accountsAdunitsUpdateSchema>, { client }): Promise<AdUnit> =>
      client.accountsAdunitsUpdate(
        { accountId: input.accountId, adClientId: input.adClientId },
        input.adUnit
      ),
  }),
  defineTool({
    name: "adsensehost_accounts_adunits_delete",
    description: "Delete the specified ad unit from the specified publisher AdSense account.",
    method: "DELETE",
    path: "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}",
    operationId: "adsensehost.accounts.adunits.delete",
    inputSchema: accountsAdunitsDeleteSchema,
    handler: (input: z.infer<typeof accountsAdunitsDeleteSchema>, { client }): Promise<AdUnit> =>
      client.accountsAdunitsDelete(input),
  }),
  defineTool({
    name: "adsensehost_accounts_adunits_get",
    description: "Get the specified host ad unit in this AdSense account.",
    method: "GET",
    path: "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}",
    operationId: "adsensehost.accounts.adunits.get",
    inputSchema: accountsAdunitsGetSchema,
    handler: (input: z.infer<typeof accountsAdunitsGetSchema>, { client }): Promise<AdUnit> =>
      client.accountsAdunitsGet(input),
  }),
  defineTool({
    name: "adsensehost_accounts_adunits_getAdCode",
    description: "Get ad code for the specified ad unit, attaching the specified host custom channels.",
    method: "GET",
    path: "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}/adcode",
    operationId: "adsensehost.accounts.adunits.getAdCode",
    inputSchema: accountsAdunitsGetAdCodeSchema,
    handler: (input: z.infer<typeof accountsAdunitsGetAdCodeSchema>, { client }): Promise<AdCode> =>
      client.accountsAdunitsGetAdCode(input),
  }),
  defineTool({
    name: "adsensehost_accounts_reports_generate",
    description: "Generate an AdSense report for a hosted account based on the query parameters.",
    method: "GET",
    path: "/accounts/{accountId}/reports",
    operationId: "adsensehost.accounts.reports.generate",
    inputSchema: accountsReportsGenerateSchema,
    handler: (input: z.infer<typeof accountsReportsGenerateSchema>, { client }): Promise<Report> =>
      client.accountsReportsGenerate(input),
  }),
  defineTool({
    name: "adsensehost_adclients_list",
    description: "List all host ad clients in this AdSense account.",
    method: "GET",
    path: "/adclients",
    operationId: "adsensehost.adclients.list",
    inputSchema: adclientsListSchema,
    handler: (input: z.infer<typeof adclientsListSchema>, { client }): Promise<AdClients> =>
      client.adclientsList(input),
  }),
  defineTool({
    name: "adsensehost_adclients_get",
    description: "Get information about one of the ad clients in the Host AdSense account.",
    method: "GET",
    path: "/adclients/{adClientId}",
    operationId: "adsensehost.adclients.get",
    inputSchema: adclientsGetSchema,
    handler: (input: z.infer<typeof adclientsGetSchema>, { client }): Promise<AdClient> =>
      client.adclientsGet(input),
  }),
  defineTool({
    name: "adsensehost_customchannels_list",
    description: "List all host custom channels in this AdSense account.",
    method: "GET",
    path: "/adclients/{adClientId}/customchannels",
    operationId: "adsensehost.customchannels.list",
    inputSchema: customchannelsListSchema,
    handler: (input: z.infer<typeof customchannelsListSchema>, { client }): Promise<CustomChannels> =>
      client.customchannelsList(input),
  }),
  defineTool({
    name: "adsensehost_customchannels_patch",
    description: "Update a custom channel in the host AdSense account with patch semantics.",
    method: "PATCH",
    path: "/adclients/{adClientId}/customchannels",
    operationId: "adsensehost.customchannels.patch",
    inputSchema: customchannelsPatchSchema,
    handler: (input: z.infer<typeof customchannelsPatchSchema>, { client }): Promise<CustomChannel> =>
      client.customchannelsPatch(
        { adClientId: input.adClientId, customChannelId: input.customChannelId },
        input.customChannel
      ),
  }),
  defineTool({
    name: "adsensehost_customchannels_insert",
    description: "Add a new custom channel to the host AdSense account.",
    method: "POST",
    path: "/adclients/{adClientId}/customchannels",
    operationId: "adsensehost.customchannels.insert",
    inputSchema: customchannelsInsertSchema,
    handler: (input: z.infer<typeof customchannelsInsertSchema>, { client }): Promise<CustomChannel> =>
      client.customchannelsInsert({ adClientId: input.adClientId }, input.customChannel),
  }),
  defineTool({
    name: "adsensehost_customchannels_update",
    description: "Update a custom channel in the host AdSense account.",
    method: "PUT",
    path: "/adclients/{adClientId}/customchannels",
    operationId: "adsensehost.customchannels.update",
    inputSchema: customchannelsUpdateSchema,
    handler: (input: z.infer<typeof customchannelsUpdateSchema>, { client }): Promise<CustomChannel> =>
      client.customchannelsUpdate({ adClientId: input.adClientId }, input.customChannel),
  }),
  defineTool({
    name: "adsensehost_customchannels_delete",
    description: "Delete a specific custom channel from the host AdSense account.",
    method: "DELETE",
    path: "/adclients/{adClientId}/customchannels/{customChannelId}",
    operationId: "adsensehost.customchannels.delete",
    inputSchema: customchannelsDeleteSchema,
    handler: (input: z.infer<typeof customchannelsDeleteSchema>, { client }): Promise<CustomChannel> =>
      client.customchannelsDelete(input),
  }),
  defineTool({
    name: "adsensehost_customchannels_get",
    description: "Get a specific custom channel from the host AdSense account.",
    method: "GET",
    path: "/adclients/{adClientId}/customchannels/{customChannelId}",
    operationId: "adsensehost.customchannels.get",
    inputSchema: customchannelsGetSchema,
    handler: (input: z.infer<typeof customchannelsGetSchema>, { client }): Promise<CustomChannel> =>
      client.customchannelsGet(input),
  }),
  defineTool({
    name: "adsensehost_urlchannels_list",
    description: "List all host URL channels in the host AdSense account.",
    method: "GET",
    path: "/adclients/{adClientId}/urlchannels",
    operationId: "adsensehost.urlchannels.list",
    inputSchema: urlchannelsListSchema,
    handler: (input: z.infer<typeof urlchannelsListSchema>, { client }): Promise<UrlChannels> =>
      client.urlchannelsList(input),
  }),
  defineTool({
    name: "adsensehost_urlchannels_insert",
    description: "Add a new URL channel to the host AdSense account.",
    method: "POST",
    path: "/adclients/{adClientId}/urlchannels",
    operationId: "adsensehost.urlchannels.insert",
    inputSchema: urlchannelsInsertSchema,
    handler: (input: z.infer<typeof urlchannelsInsertSchema>, { client }): Promise<UrlChannel> =>
      client.urlchannelsInsert({ adClientId: input.adClientId }, input.urlChannel),
  }),
  defineTool({
    name: "adsensehost_urlchannels_delete",
    description: "Delete a URL channel from the host AdSense account.",
    method: "DELETE",
    path: "/adclients/{adClientId}/urlchannels/{urlChannelId}",
    operationId: "adsensehost.urlchannels.delete",
    inputSchema: urlchannelsDeleteSchema,
    handler: (input: z.infer<typeof urlchannelsDeleteSchema>, { client }): Promise<UrlChannel> =>
      client.urlchannelsDelete(input),
  }),
  defineTool({
    name: "adsensehost_associationsessions_start",
    description: "Create an association session for initiating an association with an AdSense user.",
    method: "GET",
    path: "/associationsessions/start",
    operationId: "adsensehost.associationsessions.start",
    inputSchema: associationsessionsStartSchema,
    handler: (
      input: z.infer<typeof associationsessionsStartSchema>,
      { client }
    ): Promise<AssociationSession> => client.associationsessionsStart(input),
  }),
  defineTool({
    name: "adsensehost_associationsessions_verify",
    description: "Verify an association session after the association callback returns from AdSense signup.",
    method: "GET",
    path: "/associationsessions/verify",
    operationId: "adsensehost.associationsessions.verify",
    inputSchema: associationsessionsVerifySchema,
    handler: (
      input: z.infer<typeof associationsessionsVerifySchema>,
      { client }
    ): Promise<AssociationSession> => client.associationsessionsVerify(input),
  }),
  defineTool({
    name: "adsensehost_reports_generate",
    description: "Generate an AdSense report based on the report request sent in the query parameters.",
    method: "GET",
    path: "/reports",
    operationId: "adsensehost.reports.generate",
    inputSchema: reportsGenerateSchema,
    handler: (input: z.infer<typeof reportsGenerateSchema>, { client }): Promise<Report> =>
      client.reportsGenerate(input),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new AdsenseHostClient(config) };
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
