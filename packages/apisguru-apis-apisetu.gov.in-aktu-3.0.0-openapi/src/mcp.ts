import { z } from "zod";
import { AktuClient, type CertificateResult, type ClientOptions } from "./client.js";

export const ConsentArtifactInput = z
  .object({
    consent: z
      .object({
        consentId: z.string().min(1).describe("A unique consent id in UUID format."),
        timestamp: z.string().min(1).describe("UTC timestamp YYYY-MM-DDThh:mm:ss.vZ."),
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

export type ConsentArtifactInput = z.infer<typeof ConsentArtifactInput>;

const TransportFields = {
  txnId: z
    .string()
    .min(1)
    .describe("A unique transaction id for this request in UUID format, used for tracking."),
  format: z.literal("pdf").describe("The format of the certificate in the response."),
  consentArtifact: ConsentArtifactInput.optional().describe("Consent artifact issued for the data pull."),
  apiKey: z.string().min(1).optional().describe("apisetu API key sent as X-APISETU-APIKEY."),
  clientId: z.string().min(1).optional().describe("apisetu client id sent as X-APISETU-CLIENTID."),
};

export const DegreeCertificateInput = z
  .object({
    ...TransportFields,
    certificateParameters: z
      .object({
        RollNo: z.string().min(1).describe("Roll No"),
        EnrollmentNo: z.string().min(1).describe("Enrollment No"),
        UID: z.string().min(1).describe("Aadhaar number"),
        FullName: z.string().min(1).describe("Full name"),
        DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format"),
      })
      .strict()
      .describe("Parameters of the Degree/ Diploma Certificate to verify."),
  })
  .strict();

export type DegreeCertificateInput = z.infer<typeof DegreeCertificateInput>;

export const DegreeMarksheetInput = z
  .object({
    ...TransportFields,
    certificateParameters: z
      .object({
        RollNo: z.string().min(1).describe("Roll No"),
        EnrollmentNo: z.string().min(1).describe("Enrollment No"),
        Year: z.string().min(1).describe("Year, for example 1,2,3,4,5"),
        UID: z.string().min(1).describe("Aadhaar number"),
        FullName: z.string().min(1).describe("Full name"),
        DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format"),
      })
      .strict()
      .describe("Parameters of the Degree/ Diploma Marksheet to verify."),
  })
  .strict();

export type DegreeMarksheetInput = z.infer<typeof DegreeMarksheetInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function clientFor(options: ClientOptions, input: { apiKey?: string; clientId?: string }): AktuClient {
  return new AktuClient({
    ...options,
    apiKey: input.apiKey ?? options.apiKey,
    clientId: input.clientId ?? options.clientId,
  });
}

export function createDegreeCertificateTool(
  options: ClientOptions = {}
): McpTool<DegreeCertificateInput> {
  return {
    name: "aktu_degree_certificate",
    description:
      "Verify a Dr. A. P. J. Abdul Kalam Technical University (AKTU) Degree/ Diploma Certificate via apisetu DigiLocker and return the certificate PDF or JSON payload.",
    method: "POST",
    path: "/dgcer/certificate",
    operationId: "dgcer",
    inputSchema: DegreeCertificateInput,
    handler: async (input: DegreeCertificateInput): Promise<CertificateResult> => {
      const parsed = DegreeCertificateInput.parse(input);
      const client = clientFor(options, parsed);
      const { certificateParameters, txnId, format, consentArtifact } = parsed;
      return client.degreeCertificate({ certificateParameters, txnId, format, consentArtifact });
    },
  };
}

export function createDegreeMarksheetTool(options: ClientOptions = {}): McpTool<DegreeMarksheetInput> {
  return {
    name: "aktu_degree_marksheet",
    description:
      "Verify a Dr. A. P. J. Abdul Kalam Technical University (AKTU) Degree/ Diploma Marksheet for a given year via apisetu DigiLocker and return the marksheet PDF or JSON payload.",
    method: "POST",
    path: "/dgmst/certificate",
    operationId: "dgmst",
    inputSchema: DegreeMarksheetInput,
    handler: async (input: DegreeMarksheetInput): Promise<CertificateResult> => {
      const parsed = DegreeMarksheetInput.parse(input);
      const client = clientFor(options, parsed);
      const { certificateParameters, txnId, format, consentArtifact } = parsed;
      return client.degreeMarksheet({ certificateParameters, txnId, format, consentArtifact });
    },
  };
}

export const MCP_TOOLS: ReadonlyArray<McpTool<DegreeCertificateInput> | McpTool<DegreeMarksheetInput>> = [
  createDegreeCertificateTool(),
  createDegreeMarksheetTool(),
];

export function findTool(
  name: string
): McpTool<DegreeCertificateInput> | McpTool<DegreeMarksheetInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
