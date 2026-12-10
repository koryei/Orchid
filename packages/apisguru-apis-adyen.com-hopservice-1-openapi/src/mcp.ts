/**
 * Semantic MCP server for the Adyen Hosted Onboarding API (Hop v1).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  HopServiceClient,
  type GetOnboardingUrlRequest,
  type GetOnboardingUrlResponse,
  type GetPciUrlRequest,
  type GetPciUrlResponse,
  type SDKConfig,
} from "./client";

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

export const getOnboardingUrlInput = z
  .object({
    accountHolderCode: z.string().min(1).describe("The account holder code provided when the account holder was created."),
    collectInformation: collectInformationSchema
      .optional()
      .describe("Restricts the page to collecting information for specific KYC checks."),
    editMode: z.boolean().optional().describe("Allows editing checks even if all checks have passed."),
    mobileOAuthCallbackUrl: z
      .string()
      .url()
      .optional()
      .describe("URL redirected to after OAuth authentication with a bank."),
    platformName: z.string().optional().describe("Platform name shown on the welcome page."),
    returnUrl: z
      .string()
      .url()
      .max(500)
      .optional()
      .describe("URL the account holder is redirected to after onboarding or session timeout."),
    shopperLocale: z.string().optional().describe("Language and country code combination, for example pt-BR."),
    showPages: showPagesSchema.optional().describe("Which pages must be shown to the account holder."),
  })
  .strict();

export const getPciQuestionnaireUrlInput = z
  .object({
    accountHolderCode: z.string().min(1).describe("The account holder code provided when the account holder was created."),
    returnUrl: z
      .string()
      .url()
      .max(500)
      .optional()
      .describe("URL the account holder is redirected to after the questionnaire or session timeout."),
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
  const client = new HopServiceClient(config);
  return [
    {
      name: "getOnboardingUrl",
      description: "Returns a link to an Adyen-hosted onboarding page (HOP) that you can send to your account holder.",
      method: "POST",
      path: "/getOnboardingUrl",
      inputSchema: getOnboardingUrlInput,
      handler: async (input: unknown): Promise<GetOnboardingUrlResponse> => {
        const parsed = getOnboardingUrlInput.parse(input);
        const body: GetOnboardingUrlRequest = {
          accountHolderCode: parsed.accountHolderCode,
          ...(parsed.collectInformation ? { collectInformation: parsed.collectInformation } : {}),
          ...(parsed.editMode !== undefined ? { editMode: parsed.editMode } : {}),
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
      description: "Returns a link to a PCI compliance questionnaire that you can send to your account holder.",
      method: "POST",
      path: "/getPciQuestionnaireUrl",
      inputSchema: getPciQuestionnaireUrlInput,
      handler: async (input: unknown): Promise<GetPciUrlResponse> => {
        const parsed = getPciQuestionnaireUrlInput.parse(input);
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
