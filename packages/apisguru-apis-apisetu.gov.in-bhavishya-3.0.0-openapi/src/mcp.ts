import { z } from "zod";
import {
  BhavishyaClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    PAN: z.string().min(1).describe("PAN No."),
    PPO: z.string().min(1).describe("PPO No."),
    FullName: z.string().min(1).describe("Full name of the pensioner."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
    GENDER: z.string().min(1).describe("Gender - M for male, F for female and O for other."),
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

export const PensionCertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Pensioner parameters identifying the pension certificate."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type PensionCertificateInput = z.infer<typeof PensionCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

export function createPensionCertificateTool(
  options: ClientOptions = {}
): McpTool<PensionCertificateInput> {
  return {
    name: "get_pension_certificate",
    description:
      "Fetch the Department of Pension and Pensioners Welfare pension certificate (PDF) for a pensioner using their PAN, PPO number, full name, date of birth and gender.",
    method: "POST",
    path: "/pecer/certificate",
    operationId: "pecer",
    inputSchema: PensionCertificateInput,
    handler: async (input: PensionCertificateInput): Promise<CertificateResponse> => {
      const parsed = PensionCertificateInput.parse(input);
      const client = new BhavishyaClient(options);
      return client.fetchPensionCertificate(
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

export const MCP_TOOLS: readonly McpTool<PensionCertificateInput>[] = [
  createPensionCertificateTool(),
];

export function findTool(name: string): McpTool<PensionCertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
