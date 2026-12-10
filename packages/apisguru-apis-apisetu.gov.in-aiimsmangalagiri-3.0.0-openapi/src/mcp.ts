import { z } from "zod";
import {
  AiimsMangalagiriClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    MobileNoRQ: z.string().min(1).describe("Mobile No./Requisition No. of the laboratory report."),
    FullName: z.string().min(1).describe("Full name of the patient."),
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

export const LabReportInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Patient parameters identifying the laboratory report."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type LabReportInput = z.infer<typeof LabReportInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

export function createLabReportTool(options: ClientOptions = {}): McpTool<LabReportInput> {
  return {
    name: "get_clinical_laboratory_report",
    description:
      "Fetch the AIIMS Mangalagiri clinical laboratory report certificate (PDF) for a patient using their requisition number, full name, date of birth and gender.",
    method: "POST",
    path: "/labrp/certificate",
    operationId: "labrp",
    inputSchema: LabReportInput,
    handler: async (input: LabReportInput): Promise<CertificateResponse> => {
      const parsed = LabReportInput.parse(input);
      const client = new AiimsMangalagiriClient(options);
      return client.fetchLabReport(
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

export const MCP_TOOLS: readonly McpTool<LabReportInput>[] = [createLabReportTool()];

export function findTool(name: string): McpTool<LabReportInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
