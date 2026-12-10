import { z } from "zod";
import {
  GeetanjaliUnivClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    CNAME: z.string().min(1).describe("Candidate name."),
    REGNO: z.string().min(1).describe("Registration number."),
    RROLL: z.string().min(1).describe("Roll number."),
    YEAR: z.string().min(1).describe("Year of the certificate."),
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

export const DegreeCertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Candidate parameters identifying the degree or diploma certificate."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type DegreeCertificateInput = z.infer<typeof DegreeCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

export function createDegreeCertificateTool(
  options: ClientOptions = {}
): McpTool<DegreeCertificateInput> {
  return {
    name: "get_degree_diploma_certificate",
    description:
      "Fetch the Geetanjali University degree or diploma certificate (PDF) for a candidate using their roll number, registration number, name and year.",
    method: "POST",
    path: "/dgcer/certificate",
    operationId: "dgcer",
    inputSchema: DegreeCertificateInput,
    handler: async (input: DegreeCertificateInput): Promise<CertificateResponse> => {
      const parsed = DegreeCertificateInput.parse(input);
      const client = new GeetanjaliUnivClient(options);
      return client.fetchDegreeCertificate(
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

export const MCP_TOOLS: readonly McpTool<DegreeCertificateInput>[] = [
  createDegreeCertificateTool(),
];

export function findTool(name: string): McpTool<DegreeCertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
