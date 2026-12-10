/**
 * Semantic MCP server for the Adyen Hosted Onboarding API (HOP v5).
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  HopClient,
  type GetOnboardingUrlRequest,
  type GetOnboardingUrlResponse,
  type GetPciUrlRequest,
  type GetPciUrlResponse,
  type SDKConfig,
} from "./client.js";

export const CollectInformationSchema = z
  .object({
    bankDetails: z.boolean().optional().describe("Collect bank account details. Defaults to true."),
    businessDetails: z.boolean().optional().describe("Collect business details. Defaults to true."),
    individualDetails: z.boolean().optional().describe("Collect individual details. Defaults to true."),
    legalArrangementDetails: z
      .boolean()
      .optional()
      .describe("Collect legal arrangement details. Defaults to true."),
    pciQuestionnaire: z
      .boolean()
      .optional()
      .describe("Collect PCI questionnaire answers. Partner platforms only. Defaults to true."),
    shareholderDetails: z.boolean().optional().describe("Collect shareholder details. Defaults to true."),
  })
  .strict();

export const ShowPagesSchema = z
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

export const GetOnboardingUrlInputSchema = z
  .object({
    accountHolderCode: z
      .string()
      .min(1)
      .describe("The account holder code you provided when you created the account holder."),
    collectInformation: CollectInformationSchema.optional().describe(
      "Indicators whether the page only collects information for specific KYC checks."
    ),
    editMode: z.boolean().optional().describe("Allow editing checks even when all checks have passed."),
    mobileOAuthCallbackUrl: z
      .string()
      .url()
      .optional()
      .describe("URL redirected to after an OAuth authentication with a bank."),
    platformName: z.string().optional().describe("Platform name shown on the welcome page."),
    returnUrl: z
      .string()
      .max(500)
      .optional()
      .describe("URL the account holder is redirected to after onboarding. Maximum 500 characters."),
    shopperLocale: z.string().optional().describe("Page language as a language-country code, for example pt-BR."),
    showPages: ShowPagesSchema.optional().describe("Indicators whether specific pages must be shown."),
  })
  .strict();

export const GetPciQuestionnaireUrlInputSchema = z
  .object({
    accountHolderCode: z
      .string()
      .min(1)
      .describe("The account holder code you provided when you created the account holder."),
    returnUrl: z
      .string()
      .max(500)
      .optional()
      .describe("URL the account holder is redirected to after the questionnaire. Maximum 500 characters."),
  })
  .strict();

export type GetOnboardingUrlInput = z.infer<typeof GetOnboardingUrlInputSchema>;
export type GetPciQuestionnaireUrlInput = z.infer<typeof GetPciQuestionnaireUrlInputSchema>;

export interface MCPTool<Input> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<Input>;
  readonly handler: (input: Input) => Promise<unknown>;
}

export function createMcpTools(client: HopClient): readonly MCPTool<unknown>[] {
  const getOnboardingUrl: MCPTool<GetOnboardingUrlInput> = {
    name: "getOnboardingUrl",
    description:
      "Returns a link to an Adyen-hosted onboarding page (HOP) that you can send to your account holder.",
    method: "POST",
    path: "/getOnboardingUrl",
    inputSchema: GetOnboardingUrlInputSchema,
    handler: (input) => {
      const request: GetOnboardingUrlRequest = { ...input };
      return client.getOnboardingUrl(request) as Promise<GetOnboardingUrlResponse>;
    },
  };

  const getPciQuestionnaireUrl: MCPTool<GetPciQuestionnaireUrlInput> = {
    name: "getPciQuestionnaireUrl",
    description: "Returns a link to a PCI compliance questionnaire that you can send to your account holder.",
    method: "POST",
    path: "/getPciQuestionnaireUrl",
    inputSchema: GetPciQuestionnaireUrlInputSchema,
    handler: (input) => {
      const request: GetPciUrlRequest = { ...input };
      return client.getPciQuestionnaireUrl(request) as Promise<GetPciUrlResponse>;
    },
  };

  return [getOnboardingUrl, getPciQuestionnaireUrl] as readonly MCPTool<unknown>[];
}

export const MCP_TOOLS: readonly MCPTool<unknown>[] = createMcpTools(new HopClient());

export interface McpCallResult {
  readonly content: readonly { readonly type: "text"; readonly text: string }[];
  readonly isError?: boolean;
}

export async function callTool(
  tools: readonly MCPTool<unknown>[],
  name: string,
  rawInput: unknown
): Promise<McpCallResult> {
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) {
    return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  }
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { content: [{ type: "text", text: parsed.error.message }], isError: true };
  }
  try {
    const result = await tool.handler(parsed.data);
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text", text: message }], isError: true };
  }
}

export function createMcpServer(config: SDKConfig = {}): {
  readonly tools: readonly MCPTool<unknown>[];
  readonly call: (name: string, input: unknown) => Promise<McpCallResult>;
} {
  const tools = createMcpTools(new HopClient(config));
  return {
    tools,
    call: (name: string, input: unknown) => callTool(tools, name, input),
  };
}
