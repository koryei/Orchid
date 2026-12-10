import { z } from "zod";
import {
  NitapSdkClient,
  type CertificateResult,
  type ClientOptions,
} from "./client.js";

const uuidMessage = "must be a UUID";

export const CertificateParametersInput = z
  .object({
    RROLL: z.string().min(1).describe("ROLL NO of the candidate, for example 130001."),
    REGNO: z.string().min(1).describe("Registration number of the candidate, for example 8/300001."),
    CNAME: z.string().min(1).describe("Candidate name as printed on the certificate."),
    YEAR: z.string().min(1).describe("Year of passing, for example 2020."),
  })
  .strict();
export type CertificateParametersInput = z.infer<typeof CertificateParametersInput>;

export const ConsentArtifactInput = z
  .object({
    consent: z
      .object({
        consentId: z.string().uuid(uuidMessage).describe("Unique consent id in UUID format."),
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
            dateRange: z
              .object({ from: z.string().min(1), to: z.string().min(1) })
              .strict(),
            frequency: z
              .object({ unit: z.string().min(1), value: z.number(), repeats: z.number() })
              .strict(),
          })
          .strict(),
      })
      .strict(),
    signature: z.object({ signature: z.string().min(1) }).strict(),
  })
  .strict();
export type ConsentArtifactInput = z.infer<typeof ConsentArtifactInput>;

export const DegreeCertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid(uuidMessage).describe("Unique transaction id in UUID format."),
    format: z.literal("pdf").default("pdf").describe("Response format of the certificate."),
    certificateParameters: CertificateParametersInput.optional().describe(
      "Degree / diploma lookup parameters."
    ),
    consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact."),
  })
  .strict();
export type DegreeCertificateInput = z.infer<typeof DegreeCertificateInput>;
export type DegreeCertificateToolInput = z.input<typeof DegreeCertificateInput>;

export interface McpTool<TSchema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: TSchema;
  readonly handler: (input: z.output<TSchema>) => Promise<CertificateResult>;
}

export function createDegreeCertificateTool(
  options: ClientOptions = {}
): McpTool<typeof DegreeCertificateInput> {
  return {
    name: "get_degree_certificate",
    description:
      "Pull a Degree/Diploma certificate issued by National Institute Of Technology Arunachal Pradesh into DigiLocker. Requires API Setu credentials, a UUID transaction id and the candidate roll number, registration number, name and year. Returns the certificate PDF bytes (or a JSON document when the publisher answers with one).",
    method: "POST",
    path: "/dgcer/certificate",
    operationId: "dgcer",
    inputSchema: DegreeCertificateInput,
    handler: async (input: DegreeCertificateInput): Promise<CertificateResult> => {
      const parsed = DegreeCertificateInput.parse(input);
      const client = new NitapSdkClient(options);
      return client.getDegreeCertificate(parsed);
    },
  };
}

export type NitapMcpTool = McpTool<typeof DegreeCertificateInput>;

export const MCP_TOOLS: readonly NitapMcpTool[] = [createDegreeCertificateTool()];

export function findTool(name: string): NitapMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
