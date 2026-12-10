/**
 * Semantic MCP server for the Firebase Dynamic Links API (v1).
 *
 * Each OpenAPI operation becomes one MCP tool with a strict Zod input schema and
 * an executable handler wired to {@link FirebaseDynamicLinksClient}.
 */
import { z } from "zod";
import {
  FirebaseDynamicLinksClient,
  type ClientConfig,
  type CommonParams,
  type CreateManagedShortLinkRequest,
  type CreateShortDynamicLinkRequest,
  type GetIosPostInstallAttributionRequest,
  type GetIosReopenAttributionRequest,
} from "./client.js";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the calling project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Opaque string used for quota accounting."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media uploads."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media uploads."),
};

const commonSchema = z.object(commonShape).strict();

const googlePlayAnalyticsSchema = z
  .object({
    gclid: z.string().optional().describe("Deprecated Google Click Identifier, not processed."),
    utmCampaign: z.string().optional().describe("Campaign name for keyword analysis."),
    utmContent: z.string().optional().describe("Campaign content for A/B testing."),
    utmMedium: z.string().optional().describe("Campaign medium such as email or cost-per-click."),
    utmSource: z.string().optional().describe("Campaign source such as a search engine."),
    utmTerm: z.string().optional().describe("Campaign term for paid search keywords."),
  })
  .strict();

const itunesConnectAnalyticsSchema = z
  .object({
    at: z.string().optional().describe("Affiliate token used to create affiliate-coded links."),
    ct: z.string().optional().describe("Campaign text for tracking sales of a marketing campaign."),
    mt: z.string().optional().describe("iTunes media types such as music or podcasts."),
    pt: z.string().optional().describe("Provider token enabling analytics from iTunes Connect."),
  })
  .strict();

const analyticsInfoSchema = z
  .object({
    googlePlayAnalytics: googlePlayAnalyticsSchema.optional(),
    itunesConnectAnalytics: itunesConnectAnalyticsSchema.optional(),
  })
  .strict();

const androidInfoSchema = z
  .object({
    androidFallbackLink: z.string().optional().describe("Link to open on Android when the app is not installed."),
    androidLink: z.string().optional().describe("Overrides the 'link' parameter on Android."),
    androidMinPackageVersionCode: z.string().optional().describe("Minimum version code accepted on Android."),
    androidPackageName: z.string().optional().describe("Android package name of the app."),
  })
  .strict();

const desktopInfoSchema = z
  .object({
    desktopFallbackLink: z.string().optional().describe("Link to open on desktop."),
  })
  .strict();

const iosInfoSchema = z
  .object({
    iosAppStoreId: z.string().optional().describe("iOS App Store ID."),
    iosBundleId: z.string().optional().describe("iOS bundle ID of the app."),
    iosCustomScheme: z.string().optional().describe("Custom destination scheme used on iOS."),
    iosFallbackLink: z.string().optional().describe("Link to open on iOS when the app is not installed."),
    iosIpadBundleId: z.string().optional().describe("iPad bundle ID of the app."),
    iosIpadFallbackLink: z.string().optional().describe("Overrides the iOS fallback link on iPads."),
    iosMinimumVersion: z.string().optional().describe("Minimum iOS version supported."),
  })
  .strict();

const navigationInfoSchema = z
  .object({
    enableForcedRedirect: z
      .boolean()
      .optional()
      .describe("Force a redirect on click instead of showing an interstitial page."),
  })
  .strict();

const socialMetaTagInfoSchema = z
  .object({
    socialDescription: z.string().optional().describe("Short description of the link."),
    socialImageLink: z.string().optional().describe("Image URL used for previews."),
    socialTitle: z.string().optional().describe("Title displayed in previews."),
  })
  .strict();

const dynamicLinkInfoSchema = z
  .object({
    analyticsInfo: analyticsInfoSchema.optional(),
    androidInfo: androidInfoSchema.optional(),
    desktopInfo: desktopInfoSchema.optional(),
    domainUriPrefix: z.string().optional().describe("Domain URI prefix, e.g. https://maps.app.goo.gl."),
    dynamicLinkDomain: z.string().optional().describe("Deprecated Dynamic Links domain owned by the project."),
    iosInfo: iosInfoSchema.optional(),
    link: z.string().optional().describe("The link the app will open."),
    navigationInfo: navigationInfoSchema.optional(),
    socialMetaTagInfo: socialMetaTagInfoSchema.optional(),
  })
  .strict();

const suffixSchema = z
  .object({
    customSuffix: z.string().optional().describe("Custom suffix, only applied with the CUSTOM option."),
    option: z
      .enum(["OPTION_UNSPECIFIED", "UNGUESSABLE", "SHORT", "CUSTOM"])
      .optional()
      .describe("Suffix generation strategy."),
  })
  .strict();

const createManagedShortLinkRequestSchema = z
  .object({
    dynamicLinkInfo: dynamicLinkInfoSchema.optional(),
    longDynamicLink: z.string().optional().describe("Full long Dynamic Link URL with query parameters."),
    name: z.string().optional().describe("Link name used to identify the link in the Firebase console."),
    sdkVersion: z.string().optional().describe("Google SDK version in $major.$minor.$patch form."),
    suffix: suffixSchema.optional(),
  })
  .strict();

const createShortDynamicLinkRequestSchema = z
  .object({
    dynamicLinkInfo: dynamicLinkInfoSchema.optional(),
    longDynamicLink: z.string().optional().describe("Full long Dynamic Link URL with query parameters."),
    sdkVersion: z.string().optional().describe("Google SDK version in $major.$minor.$patch form."),
    suffix: suffixSchema.optional(),
  })
  .strict();

const deviceInfoSchema = z
  .object({
    deviceModelName: z.string().optional().describe("Device model name."),
    languageCode: z.string().optional().describe("Deprecated device language code."),
    languageCodeFromWebview: z.string().optional().describe("Language code read from the WebView."),
    languageCodeRaw: z.string().optional().describe("Deprecated raw language code returned by iOS."),
    screenResolutionHeight: z.string().optional().describe("Display height in pixels."),
    screenResolutionWidth: z.string().optional().describe("Display width in pixels."),
    timezone: z.string().optional().describe("Device timezone setting."),
  })
  .strict();

const installAttributionRequestSchema = z
  .object({
    appInstallationTime: z.string().optional().describe("App installation epoch time as a string."),
    bundleId: z.string().optional().describe("App bundle ID."),
    device: deviceInfoSchema.optional(),
    iosVersion: z.string().optional().describe("iOS version, e.g. 9.3.5."),
    retrievalMethod: z
      .enum([
        "UNKNOWN_PAYLOAD_RETRIEVAL_METHOD",
        "IMPLICIT_WEAK_MATCH",
        "EXPLICIT_WEAK_MATCH",
        "EXPLICIT_STRONG_AFTER_WEAK_MATCH",
      ])
      .optional()
      .describe("How the attribution payload is retrieved."),
    sdkVersion: z.string().optional().describe("Google SDK version in $major.$minor.$patch form."),
    uniqueMatchLinkToCheck: z.string().optional().describe("Unique matched link to verify before heuristics."),
    visualStyle: z
      .enum(["UNKNOWN_VISUAL_STYLE", "DEFAULT_STYLE", "CUSTOM_STYLE"])
      .optional()
      .describe("Strong match page presentation style."),
  })
  .strict();

const reopenAttributionRequestSchema = z
  .object({
    bundleId: z.string().optional().describe("App bundle ID."),
    requestedLink: z.string().optional().describe("FDL link verified from a universal link open."),
    sdkVersion: z.string().optional().describe("Google SDK version in $major.$minor.$patch form."),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: FirebaseDynamicLinksClient;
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

interface InstallAttributionInput {
  readonly request: GetIosPostInstallAttributionRequest;
  readonly params?: CommonParams;
}

interface ManagedShortLinkInput {
  readonly request: CreateManagedShortLinkRequest;
  readonly params?: CommonParams;
}

interface ReopenAttributionInput {
  readonly request: GetIosReopenAttributionRequest;
  readonly params?: CommonParams;
}

interface ShortLinkInput {
  readonly request: CreateShortDynamicLinkRequest;
  readonly params?: CommonParams;
}

interface LinkStatsInput {
  readonly dynamicLink: string;
  readonly durationDays?: string;
  readonly sdkVersion?: string;
  readonly params?: CommonParams;
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "firebasedynamiclinks_installAttribution",
    description: "Get iOS strong/weak-match info for post-install attribution.",
    method: "POST",
    path: "/v1/installAttribution",
    operationId: "firebasedynamiclinks.installAttribution",
    inputSchema: z.object({ request: installAttributionRequestSchema, params: commonSchema.optional() }).strict(),
    handler: (input: InstallAttributionInput, { client }) => client.installAttribution(input.request, input.params),
  }),
  defineTool({
    name: "firebasedynamiclinks_managedShortLinks_create",
    description:
      "Create a managed short Dynamic Link from a long Dynamic Link or Dynamic Link details, associating a link name.",
    method: "POST",
    path: "/v1/managedShortLinks:create",
    operationId: "firebasedynamiclinks.managedShortLinks.create",
    inputSchema: z
      .object({ request: createManagedShortLinkRequestSchema, params: commonSchema.optional() })
      .strict(),
    handler: (input: ManagedShortLinkInput, { client }) => client.createManagedShortLink(input.request, input.params),
  }),
  defineTool({
    name: "firebasedynamiclinks_reopenAttribution",
    description: "Get iOS reopen attribution for app universal link open deeplinking.",
    method: "POST",
    path: "/v1/reopenAttribution",
    operationId: "firebasedynamiclinks.reopenAttribution",
    inputSchema: z.object({ request: reopenAttributionRequestSchema, params: commonSchema.optional() }).strict(),
    handler: (input: ReopenAttributionInput, { client }) => client.reopenAttribution(input.request, input.params),
  }),
  defineTool({
    name: "firebasedynamiclinks_shortLinks_create",
    description: "Create a short Dynamic Link from a long Dynamic Link or Dynamic Link details.",
    method: "POST",
    path: "/v1/shortLinks",
    operationId: "firebasedynamiclinks.shortLinks.create",
    inputSchema: z.object({ request: createShortDynamicLinkRequestSchema, params: commonSchema.optional() }).strict(),
    handler: (input: ShortLinkInput, { client }) => client.createShortLink(input.request, input.params),
  }),
  defineTool({
    name: "firebasedynamiclinks_getLinkStats",
    description:
      "Fetch analytics stats of a short Dynamic Link for a given duration: clicks, redirects, installs, first opens and reopens.",
    method: "GET",
    path: "/v1/{dynamicLink}/linkStats",
    operationId: "firebasedynamiclinks.getLinkStats",
    inputSchema: z
      .object({
        dynamicLink: z.string().min(1).describe("Dynamic Link URL, e.g. https://abcd.app.goo.gl/wxyz."),
        durationDays: z.string().optional().describe("Span of time requested, in days."),
        sdkVersion: z.string().optional().describe("Google SDK version in $major.$minor.$patch form."),
        params: commonSchema.optional(),
      })
      .strict(),
    handler: (input: LinkStatsInput, { client }) =>
      client.getLinkStats(input.dynamicLink, { durationDays: input.durationDays, sdkVersion: input.sdkVersion }, input.params),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new FirebaseDynamicLinksClient(config) };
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
