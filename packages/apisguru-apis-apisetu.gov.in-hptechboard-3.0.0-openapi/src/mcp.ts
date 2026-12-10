import { z } from "zod";
import { HptechBoardClient, type CertificateResponse, type ClientOptions } from "./client.js";

const CertificateParametersSchema = z
  .object({
    RollNo: z.string().min(1).describe("Roll Number"),
    FullName: z.string().min(1).describe("Full name"),
  })
  .strict();

const ConsentArtifactSchema = z
  .object({
    consent: z
      .object({
        consentId: z.string().uuid().describe("A unique consent id in UUID format."),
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

export const DiplomaCertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Candidate parameters identifying the Diploma certificate."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type DiplomaCertificateInput = z.infer<typeof DiplomaCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

export function createDiplomaCertificateTool(
  options: ClientOptions = {}
): McpTool<DiplomaCertificateInput> {
  return {
    name: "get_diploma_certificate",
    description:
      "Verify and fetch the Himachal Pradesh Takniki Shiksha Board diploma certificate as a PDF using the candidate roll number and full name.",
    method: "POST",
    path: "/dipcr/certificate",
    operationId: "dipcr",
    inputSchema: DiplomaCertificateInput,
    handler: async (input: DiplomaCertificateInput): Promise<CertificateResponse> => {
      const parsed = DiplomaCertificateInput.parse(input);
      const client = new HptechBoardClient(options);
      return client.fetchDiplomaCertificate(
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

export const MCP_TOOLS: readonly McpTool<DiplomaCertificateInput>[] = [
  createDiplomaCertificateTool(),
];

export function findTool(name: string): McpTool<DiplomaCertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
