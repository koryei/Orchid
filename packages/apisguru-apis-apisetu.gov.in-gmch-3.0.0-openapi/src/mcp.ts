import { z } from "zod";
import {
  GmchSdkClient,
  type CertificateRequest,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
} from "./client.js";

const ConsentArtifactInput: z.ZodType<ConsentArtifact> = z.object({
  consent: z.object({
    consentId: z.string().min(1),
    timestamp: z.string().min(1),
    dataConsumer: z.object({ id: z.string().min(1) }),
    dataProvider: z.object({ id: z.string().min(1) }),
    purpose: z.object({ description: z.string().min(1) }),
    user: z.object({
      idType: z.string().min(1),
      idNumber: z.string().min(1),
      mobile: z.string().min(1),
      email: z.string().min(1),
    }),
    data: z.object({ id: z.string().min(1) }),
    permission: z.object({
      access: z.string().min(1),
      dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }),
      frequency: z.object({ unit: z.string().min(1), value: z.number(), repeats: z.number() }),
    }),
  }),
  signature: z.object({ signature: z.string() }),
});

export const ClinicalLaboratoryReportInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
    uhid: z.string().min(1).describe("UHID/Health ID of the patient."),
    reportdate: z.string().min(1).describe("Report date in DDMMYYYY format, or NA when unavailable."),
    FullName: z.string().min(1).describe("Full name of the patient."),
    consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
  })
  .strict();
export type ClinicalLaboratoryReportInput = z.infer<typeof ClinicalLaboratoryReportInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: ClinicalLaboratoryReportInput): CertificateRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      uhid: input.uhid,
      reportdate: input.reportdate,
      FullName: input.FullName,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createClinicalLaboratoryReportTool(
  options: ClientOptions = {}
): McpTool<ClinicalLaboratoryReportInput> {
  return {
    name: "get_clinical_laboratory_report",
    description:
      "Fetch a patient's clinical laboratory report certificate from Government Medical College and Hospital (GMCH), Chandigarh through DigiLocker.",
    method: "POST",
    path: "/labrp/certificate",
    operationId: "labrp",
    inputSchema: ClinicalLaboratoryReportInput,
    handler: async (input: ClinicalLaboratoryReportInput): Promise<CertificateResult> => {
      const parsed = ClinicalLaboratoryReportInput.parse(input);
      const client = new GmchSdkClient(options);
      return client.getClinicalLaboratoryReport(toRequest(parsed));
    },
  };
}

export type GmchMcpTool = McpTool<ClinicalLaboratoryReportInput>;

export const MCP_TOOLS: readonly GmchMcpTool[] = [createClinicalLaboratoryReportTool()];

export function findTool(name: string): GmchMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
