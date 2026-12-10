import { z } from "zod";
import {
  DgeCertTnClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    RROLL: z.string().min(1).describe("Roll No"),
    month: z.string().min(1).describe("MONTH"),
    year: z.string().min(1).describe("YEAR"),
    CertificateType: z.string().min(1).describe("CERTIFICATE TYPE"),
    FullName: z.string().min(1).describe("Full name"),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format"),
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

/**
 * Strict Zod schema for the certificate request body shared by every DGE
 * certificate endpoint: `txnId` and `format` are required, the certificate
 * parameters and the consent artifact are optional, and unknown keys are rejected.
 */
export const CertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Candidate parameters identifying the marksheet."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type CertificateInput = z.infer<typeof CertificateInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<CertificateInput>;
  readonly handler: (input: CertificateInput) => Promise<CertificateResponse>;
}

function toRequest(parsed: CertificateInput) {
  return {
    txnId: parsed.txnId,
    format: parsed.format,
    certificateParameters: parsed.certificateParameters,
    consentArtifact: parsed.consentArtifact,
  };
}

export function createClassXIIMarksheetTool(options: ClientOptions = {}): McpTool {
  return {
    name: "get_class_xii_marksheet",
    description:
      "Verify and fetch the Tamil Nadu DGE Class XII marksheet as a PDF using the roll number, month, year, certificate type, full name and date of birth.",
    method: "POST",
    path: "/hscer/certificate",
    operationId: "hscer",
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const parsed = CertificateInput.parse(input);
      const client = new DgeCertTnClient(options);
      return client.fetchHscerCertificate(toRequest(parsed), {
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
      });
    },
  };
}

export function createClassXMarksheetTool(options: ClientOptions = {}): McpTool {
  return {
    name: "get_class_x_marksheet",
    description:
      "Verify and fetch the Tamil Nadu DGE Class X marksheet as a PDF using the roll number, month, year, certificate type, full name and date of birth.",
    method: "POST",
    path: "/sscer/certificate",
    operationId: "sscer",
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const parsed = CertificateInput.parse(input);
      const client = new DgeCertTnClient(options);
      return client.fetchSscerCertificate(toRequest(parsed), {
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  createClassXIIMarksheetTool(),
  createClassXMarksheetTool(),
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
