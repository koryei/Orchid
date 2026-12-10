import { z } from "zod";
import {
  CgbseClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    examtype: z.string().min(1).describe("Examination Type, for example Main or Supplementary."),
    rollno: z.string().min(1).describe("Roll No as printed on the marksheet."),
    year: z.string().min(1).describe("Year of the examination between 2001 and 2017."),
    FullName: z.string().min(1).describe("Full name of the student."),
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
      "Student parameters identifying the marksheet (exam type, roll number, year, full name)."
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

function toRequest(input: CertificateInput): {
  params: {
    txnId: string;
    format: "pdf";
    certificateParameters?: CertificateInput["certificateParameters"];
    consentArtifact?: CertificateInput["consentArtifact"];
  };
  auth: { apiKey: string; clientId: string };
} {
  return {
    params: {
      txnId: input.txnId,
      format: input.format,
      certificateParameters: input.certificateParameters,
      consentArtifact: input.consentArtifact,
    },
    auth: { apiKey: input.apiKey, clientId: input.clientId },
  };
}

export function createHscerTool(options: ClientOptions = {}): McpTool<CertificateInput> {
  return {
    name: "get_class_xii_marksheet",
    description:
      "Fetch the Chhattisgarh State Board Class XII marksheet certificate (PDF) for a student using the examination type, roll number, year and full name.",
    method: "POST",
    path: "/hscer/certificate",
    operationId: "hscer",
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const parsed = CertificateInput.parse(input);
      const { params, auth } = toRequest(parsed);
      return new CgbseClient(options).fetchHscerCertificate(params, auth);
    },
  };
}

export function createSscerTool(options: ClientOptions = {}): McpTool<CertificateInput> {
  return {
    name: "get_class_x_marksheet",
    description:
      "Fetch the Chhattisgarh State Board Class X marksheet certificate (PDF) for a student using the examination type, roll number, year and full name.",
    method: "POST",
    path: "/sscer/certificate",
    operationId: "sscer",
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const parsed = CertificateInput.parse(input);
      const { params, auth } = toRequest(parsed);
      return new CgbseClient(options).fetchSscerCertificate(params, auth);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<CertificateInput>[] = [
  createHscerTool(),
  createSscerTool(),
];

export function findTool(name: string): McpTool<CertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
