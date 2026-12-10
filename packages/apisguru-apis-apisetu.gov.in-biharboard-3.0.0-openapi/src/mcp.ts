import { z } from "zod";
import { BiharBoardClient, type CertificateResponse, type ClientOptions } from "./client.js";

const CertificateParametersSchema = z
  .object({
    RROLL: z.string().min(1).describe("Roll No."),
    RROLL_CODE: z.string().min(1).describe("Roll Code"),
    year: z.string().min(1).describe("Year, e.g. 2018,2019"),
    FullName: z.string().min(1).describe("Full name"),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format"),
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
    "Candidate parameters identifying the Bihar Board certificate."
  ),
  consentArtifact: ConsentArtifactSchema.optional().describe(
    "Consent artifact authorising the data fetch."
  ),
};

export const ClassXMarksheetInput = z.object(BaseCertificateInput).strict();

export type ClassXMarksheetInput = z.infer<typeof ClassXMarksheetInput>;

export const ClassXProvisionalCertificateInput = z.object(BaseCertificateInput).strict();

export type ClassXProvisionalCertificateInput = z.infer<typeof ClassXProvisionalCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

function toRequest(parsed: z.infer<typeof ClassXMarksheetInput>) {
  return {
    txnId: parsed.txnId,
    format: parsed.format,
    certificateParameters: parsed.certificateParameters,
    consentArtifact: parsed.consentArtifact,
  };
}

export function createClassXMarksheetTool(
  options: ClientOptions = {}
): McpTool<ClassXMarksheetInput> {
  return {
    name: "get_class_x_marksheet",
    description:
      "Verify and fetch the Bihar School Examination Board Class X (2018) marksheet as a PDF using the candidate roll number, roll code, year, full name and date of birth.",
    method: "POST",
    path: "/sscer/certificate",
    operationId: "sscer",
    inputSchema: ClassXMarksheetInput,
    handler: async (input: ClassXMarksheetInput): Promise<CertificateResponse> => {
      const parsed = ClassXMarksheetInput.parse(input);
      const client = new BiharBoardClient(options);
      return client.fetchSscerCertificate(toRequest(parsed), {
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
      });
    },
  };
}

export function createClassXProvisionalCertificateTool(
  options: ClientOptions = {}
): McpTool<ClassXProvisionalCertificateInput> {
  return {
    name: "get_class_x_provisional_certificate",
    description:
      "Verify and fetch the Bihar School Examination Board Class X provisional certificate as a PDF using the candidate roll number, roll code, year, full name and date of birth.",
    method: "POST",
    path: "/svcer/certificate",
    operationId: "svcer",
    inputSchema: ClassXProvisionalCertificateInput,
    handler: async (input: ClassXProvisionalCertificateInput): Promise<CertificateResponse> => {
      const parsed = ClassXProvisionalCertificateInput.parse(input);
      const client = new BiharBoardClient(options);
      return client.fetchSvcerCertificate(toRequest(parsed), {
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ClassXMarksheetInput>[] = [
  createClassXMarksheetTool(),
  createClassXProvisionalCertificateTool() as McpTool<ClassXMarksheetInput>,
];

export function findTool(name: string): McpTool<ClassXMarksheetInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
