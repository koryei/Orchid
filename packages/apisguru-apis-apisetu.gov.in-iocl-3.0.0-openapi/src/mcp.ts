import { z } from "zod";
import { IoclClient, type CertificateResponse, type ClientOptions } from "./client.js";

const CertificateParametersSchema = z
  .object({
    UID: z.string().min(1).describe("Aadhaar number of the voucher holder."),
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

export const CertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Certificate parameters identifying the voucher holder."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type CertificateInput = z.infer<typeof CertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

function runCertificate(
  fetcher: (client: IoclClient, input: CertificateInput) => Promise<CertificateResponse>,
  options: ClientOptions,
  input: CertificateInput
): Promise<CertificateResponse> {
  const parsed = CertificateInput.parse(input);
  return fetcher(new IoclClient(options), parsed);
}

export function createLpgSubscriptionVoucherTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return {
    name: "get_lpg_subscription_voucher",
    description:
      "Verify and fetch the IOCL LPG subscription voucher (PDF) for a citizen from their DigiLocker-linked Aadhaar record.",
    method: "POST",
    path: "/lpgsv/certificate",
    operationId: "lpgsv",
    inputSchema: CertificateInput,
    handler: (input: CertificateInput): Promise<CertificateResponse> =>
      runCertificate(
        (client, parsed) =>
          client.fetchLpgSubscriptionVoucher(
            {
              txnId: parsed.txnId,
              format: parsed.format,
              certificateParameters: parsed.certificateParameters,
              consentArtifact: parsed.consentArtifact,
            },
            { apiKey: parsed.apiKey, clientId: parsed.clientId }
          ),
        options,
        input
      ),
  };
}

export function createTerminationVoucherTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return {
    name: "get_termination_voucher",
    description:
      "Verify and fetch the IOCL LPG termination voucher (PDF) for a citizen from their DigiLocker-linked Aadhaar record.",
    method: "POST",
    path: "/lpgtv/certificate",
    operationId: "lpgtv",
    inputSchema: CertificateInput,
    handler: (input: CertificateInput): Promise<CertificateResponse> =>
      runCertificate(
        (client, parsed) =>
          client.fetchTerminationVoucher(
            {
              txnId: parsed.txnId,
              format: parsed.format,
              certificateParameters: parsed.certificateParameters,
              consentArtifact: parsed.consentArtifact,
            },
            { apiKey: parsed.apiKey, clientId: parsed.clientId }
          ),
        options,
        input
      ),
  };
}

export const MCP_TOOLS: readonly McpTool<CertificateInput>[] = [
  createLpgSubscriptionVoucherTool(),
  createTerminationVoucherTool(),
];

export function findTool(name: string): McpTool<CertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
