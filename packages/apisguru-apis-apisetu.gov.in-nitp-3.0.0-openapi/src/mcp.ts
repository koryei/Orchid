import { z } from "zod";
import {
  NitpClient,
  type CertificateResponse,
  type ClientOptions,
  type RequestCertificateParams,
} from "./client.js";

const Uuid = z.string().uuid().describe("A unique identifier in UUID format.");

export const CertificateParametersInput = z
  .object({
    RROLL: z.string().min(1).describe("Roll number of the candidate, for example 130001."),
    REGNO: z.string().min(1).describe("Registration number of the candidate, for example 8/300001."),
    CNAME: z.string().min(1).describe("Candidate name as printed on the certificate."),
    YEAR: z.string().min(1).describe("Year of passing the degree, for example 2019,2020."),
  })
  .strict();

export const ConsentArtifactInput = z
  .object({
    consent: z
      .object({
        consentId: Uuid,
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
            dateRange: z
              .object({
                from: z.string().min(1),
                to: z.string().min(1),
              })
              .strict(),
            frequency: z
              .object({
                unit: z.string().min(1),
                value: z.number(),
                repeats: z.number(),
              })
              .strict(),
          })
          .strict(),
      })
      .strict(),
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict();

export const dgcerInput = z
  .object({
    apiKey: z.string().min(1).describe("apisetu.gov.in API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("apisetu.gov.in client id sent as X-APISETU-CLIENTID."),
    txnId: Uuid.describe("A unique transaction id for this request in UUID format."),
    format: z.enum(["pdf"]).describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersInput,
    consentArtifact: ConsentArtifactInput.optional().describe("Signed consent artifact for consent access."),
  })
  .strict();

export type DgcerInput = z.infer<typeof dgcerInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

function toParams(input: DgcerInput): RequestCertificateParams {
  const params: RequestCertificateParams = {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: input.certificateParameters,
  };
  if (input.consentArtifact !== undefined) {
    params.consentArtifact = input.consentArtifact;
  }
  return params;
}

export function createDgcerTool(options: ClientOptions = {}): McpTool<DgcerInput> {
  return {
    name: "dgcer_certificate",
    description:
      "Verify and download the NIT Patna Degree/Diploma certificate as PDF by transaction id, roll number, registration number, candidate name and passing year.",
    method: "POST",
    path: "/dgcer/certificate",
    operationId: "dgcer",
    inputSchema: dgcerInput,
    handler: async (input: DgcerInput): Promise<CertificateResponse> => {
      const parsed = dgcerInput.parse(input);
      const client = new NitpClient(options);
      return client.getDegreeCertificate(toParams(parsed));
    },
  };
}

export const MCP_TOOLS: readonly McpTool<DgcerInput>[] = [createDgcerTool()];

export function findTool(name: string): McpTool<DgcerInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
