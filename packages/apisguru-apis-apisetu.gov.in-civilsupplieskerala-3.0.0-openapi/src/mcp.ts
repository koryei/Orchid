import { z } from "zod";
import { CivilSuppliesKeralaClient, type CertificateResponse, type ClientOptions } from "./client.js";

const CertificateParametersSchema = z
  .object({
    UID: z.string().min(1).describe("Aadhaar number"),
    FullName: z.string().min(1).describe("Full name"),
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

const BaseCertificateInput = {
  apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
  clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
  txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
  format: z.literal("pdf").describe("The format of the certificate in the response."),
  certificateParameters: CertificateParametersSchema.optional().describe(
    "Ration card holder parameters identifying the certificate."
  ),
  consentArtifact: ConsentArtifactSchema.optional().describe(
    "Consent artifact authorising the data fetch."
  ),
};

export const RationCardInput = z.object(BaseCertificateInput).strict();

export type RationCardInput = z.infer<typeof RationCardInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

function toRequest(parsed: RationCardInput) {
  return {
    txnId: parsed.txnId,
    format: parsed.format,
    certificateParameters: parsed.certificateParameters,
    consentArtifact: parsed.consentArtifact,
  };
}

export function createRationCardTool(options: ClientOptions = {}): McpTool<RationCardInput> {
  return {
    name: "get_ration_card",
    description:
      "Verify and fetch the Civil Supplies Department, Kerala ration card certificate as a PDF using the Aadhaar number and full name of the card holder.",
    method: "POST",
    path: "/ratcr/certificate",
    operationId: "ratcr",
    inputSchema: RationCardInput,
    handler: async (input: RationCardInput): Promise<CertificateResponse> => {
      const parsed = RationCardInput.parse(input);
      const client = new CivilSuppliesKeralaClient(options);
      return client.fetchRationCardCertificate(toRequest(parsed), {
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<RationCardInput>[] = [createRationCardTool()];

export function findTool(name: string): McpTool<RationCardInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
