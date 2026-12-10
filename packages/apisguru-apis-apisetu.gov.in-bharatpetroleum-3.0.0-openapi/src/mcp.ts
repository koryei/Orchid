import { z } from "zod";
import {
  BharatPetroleumClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    SVID: z.string().min(1).describe("SV ID of the LPG subscription voucher."),
    LPGID: z.string().min(1).describe("LPG ID of the consumer."),
  })
  .strict();

const ConsentArtifactSchema = z
  .object({
    consent: z
      .object({
        consentId: z.string().min(1).describe("A unique consent id in UUID format."),
        timestamp: z.string().min(1).describe("Consent timestamp in UTC ISO-8601 format."),
        dataConsumer: z.object({ id: z.string().min(1) }).strict(),
        dataProvider: z.object({ id: z.string().min(1) }).strict(),
        purpose: z.object({ description: z.string().min(1) }).strict(),
        user: z
          .object({
            idType: z.string().min(1),
            idNumber: z.string().min(1),
            mobile: z.string().min(1),
            email: z.string().min(1),
          })
          .strict(),
        data: z.object({ id: z.string().min(1) }).strict(),
        permission: z
          .object({
            access: z.string().min(1),
            dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }).strict(),
            frequency: z
              .object({ unit: z.string().min(1), value: z.number(), repeats: z.number() })
              .strict(),
          })
          .strict(),
      })
      .strict(),
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict();

export const LpgSubscriptionVoucherInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "SV ID and LPG ID identifying the subscription voucher."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type LpgSubscriptionVoucherInput = z.infer<typeof LpgSubscriptionVoucherInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

export function createLpgSubscriptionVoucherTool(
  options: ClientOptions = {}
): McpTool<LpgSubscriptionVoucherInput> {
  return {
    name: "get_lpg_subscription_voucher",
    description:
      "Fetch the BPCL LPG Subscription Voucher certificate (PDF) for a consumer using their SV ID and LPG ID, with full consent artifact support.",
    method: "POST",
    path: "/lpgsv/certificate",
    operationId: "lpgsv",
    inputSchema: LpgSubscriptionVoucherInput,
    handler: async (input: LpgSubscriptionVoucherInput): Promise<CertificateResponse> => {
      const parsed = LpgSubscriptionVoucherInput.parse(input);
      const client = new BharatPetroleumClient(options);
      return client.fetchLpgSubscriptionVoucher(
        {
          txnId: parsed.txnId,
          format: parsed.format,
          certificateParameters: parsed.certificateParameters,
          consentArtifact: parsed.consentArtifact,
        },
        { apiKey: parsed.apiKey, clientId: parsed.clientId }
      );
    },
  };
}

export const MCP_TOOLS: readonly McpTool<LpgSubscriptionVoucherInput>[] = [
  createLpgSubscriptionVoucherTool(),
];

export function findTool(
  name: string
): McpTool<LpgSubscriptionVoucherInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
