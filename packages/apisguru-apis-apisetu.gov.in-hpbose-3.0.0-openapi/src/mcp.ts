import { z } from "zod";
import {
  HpboseClient,
  type CertificateRequest,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    DOB: z.string().min(1).describe("Date of Birth, e.g. dd-mm-yyyy."),
    ROLL: z.string().min(1).describe("Roll No."),
    YOP: z.string().min(1).describe("Year of Passing, e.g. 2018."),
    FullName: z.string().min(1).describe("Full name of the candidate."),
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
      "Candidate parameters identifying the certificate."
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

function toRequest(parsed: CertificateInput): {
  params: CertificateRequest;
  auth: { apiKey: string; clientId: string };
} {
  const params: CertificateRequest = { txnId: parsed.txnId, format: parsed.format };
  if (parsed.certificateParameters !== undefined) {
    params.certificateParameters = parsed.certificateParameters;
  }
  if (parsed.consentArtifact !== undefined) {
    params.consentArtifact = parsed.consentArtifact;
  }
  return { params, auth: { apiKey: parsed.apiKey, clientId: parsed.clientId } };
}

export function createClassXiiCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return {
    name: "get_class_xii_provisional_certificate",
    description:
      "Fetch the HPBOSE Class XII provisional certificate (PDF) for a candidate using date of birth, roll number, year of passing and full name.",
    method: "POST",
    path: "/hvcer/certificate",
    operationId: "hvcer",
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const { params, auth } = toRequest(CertificateInput.parse(input));
      return new HpboseClient(options).fetchClassXiiProvisionalCertificate(params, auth);
    },
  };
}

export function createClassXCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return {
    name: "get_class_x_provisional_certificate",
    description:
      "Fetch the HPBOSE Class X provisional certificate (PDF) for a candidate using date of birth, roll number, year of passing and full name.",
    method: "POST",
    path: "/svcer/certificate",
    operationId: "svcer",
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const { params, auth } = toRequest(CertificateInput.parse(input));
      return new HpboseClient(options).fetchClassXProvisionalCertificate(params, auth);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<CertificateInput>[] = [
  createClassXiiCertificateTool(),
  createClassXCertificateTool(),
];

export function findTool(name: string): McpTool<CertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
