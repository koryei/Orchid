/**
 * Semantic MCP server for the Adyen Hosted Onboarding (HOP) API (v6).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  HopClient,
  type GetOnboardingUrlRequest,
  type GetOnboardingUrlResponse,
  type GetPciUrlRequest,
  type GetPciUrlResponse,
  type SDKConfig,
} from "./client";

const collectInformationSchema = z
  .object({
    bankDetails: z.boolean().optional(),
    businessDetails: z.boolean().optional(),
    individualDetails: z.boolean().optional(),
    legalArrangementDetails: z.boolean().optional(),
    pciQuestionnaire: z.boolean().optional(),
    shareholderDetails: z.boolean().optional(),
  })
  .strict();

const showPagesSchema = z
  .object({
    bankDetailsSummaryPage: z.boolean().optional(),
    bankVerificationPage: z.boolean().optional(),
    businessDetailsSummaryPage: z.boolean().optional(),
    checksOverviewPage: z.boolean().optional(),
    individualDetailsSummaryPage: z.boolean().optional(),
    legalArrangementsDetailsSummaryPage: z.boolean().optional(),
    manualBankAccountPage: z.boolean().optional(),
    shareholderDetailsSummaryPage: z.boolean().optional(),
    welcomePage: z.boolean().optional(),
  })
  .strict();

export const onboardingUrlInput = z
  .object({
    accountHolderCode: z.string().min(1).describe("The account holder code provided when the account holder was created."),
    collectInformation: collectInformationSchema
      .optional()
      .describe("Restrict which KYC checks the page collects information for."),
    editMode: z.boolean().optional().describe("Allow editing checks even if all checks have passed."),
    mobileOAuthCallbackUrl: z.string().optional().describe("Redirect target after a bank OAuth authentication."),
    platformName: z.string().optional().describe("Platform name shown on the welcome page."),
    returnUrl: z.string().max(500).optional().describe("URL the account holder returns to after onboarding."),
    shopperLocale: z.string().optional().describe("Language and country code of the page, for example pt-BR."),
    showPages: showPagesSchema.optional().describe("Select which pages must be shown to the account holder."),
  })
  .strict();

export const pciQuestionnaireUrlInput = z
  .object({
    accountHolderCode: z.string().min(1).describe("The account holder code provided when the account holder was created."),
    returnUrl: z.string().max(500).optional().describe("URL the account holder returns to after the questionnaire."),
  })
  .strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new HopClient(config);
  return [
    {
      name: "getOnboardingUrl",
      description: "Get a link to an Adyen-hosted onboarding page (HOP) for an account holder.",
      method: "POST",
      path: "/getOnboardingUrl",
      inputSchema: onboardingUrlInput,
      handler: async (input: unknown): Promise<GetOnboardingUrlResponse> => {
        const parsed = onboardingUrlInput.parse(input);
        const body: GetOnboardingUrlRequest = {
          accountHolderCode: parsed.accountHolderCode,
          ...(parsed.collectInformation ? { collectInformation: parsed.collectInformation } : {}),
          ...(parsed.editMode === undefined ? {} : { editMode: parsed.editMode }),
          ...(parsed.mobileOAuthCallbackUrl ? { mobileOAuthCallbackUrl: parsed.mobileOAuthCallbackUrl } : {}),
          ...(parsed.platformName ? { platformName: parsed.platformName } : {}),
          ...(parsed.returnUrl ? { returnUrl: parsed.returnUrl } : {}),
          ...(parsed.shopperLocale ? { shopperLocale: parsed.shopperLocale } : {}),
          ...(parsed.showPages ? { showPages: parsed.showPages } : {}),
        };
        return client.getOnboardingUrl(body);
      },
    },
    {
      name: "getPciQuestionnaireUrl",
      description: "Get a link to a PCI compliance questionnaire for an account holder on a partner platform.",
      method: "POST",
      path: "/getPciQuestionnaireUrl",
      inputSchema: pciQuestionnaireUrlInput,
      handler: async (input: unknown): Promise<GetPciUrlResponse> => {
        const parsed = pciQuestionnaireUrlInput.parse(input);
        const body: GetPciUrlRequest = {
          accountHolderCode: parsed.accountHolderCode,
          ...(parsed.returnUrl ? { returnUrl: parsed.returnUrl } : {}),
        };
        return client.getPciQuestionnaireUrl(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
