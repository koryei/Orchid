import { z } from "zod";
import {
  AiimsPatnaClient,
  type CertificateResponse,
  type ClientOptions,
  type RequestCertificateParams,
} from "./client.js";

const Uuid = z.string().uuid().describe("A unique identifier in UUID format.");

export const CertificateParametersInput = z
  .object({
    MobileNoRQ: z
      .string()
      .min(1)
      .describe("Mobile No. DigiLocker fetches the latest report when multiple laboratory reports exist."),
    FullName: z.string().min(1).describe("Full name of the certificate holder."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format, for example 31-12-1980."),
    GENDER: z.string().min(1).describe("Gender - M for male, F for female and O for other."),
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

export const labrpInput = z
  .object({
    apiKey: z.string().min(1).describe("apisetu.gov.in API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("apisetu.gov.in client id sent as X-APISETU-CLIENTID."),
    txnId: Uuid.describe("A unique transaction id for this request in UUID format."),
    format: z.enum(["pdf"]).describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersInput,
    consentArtifact: ConsentArtifactInput.optional().describe("Signed consent artifact for consent access."),
  })
  .strict();

export type LabrpInput = z.infer<typeof labrpInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

function toParams(input: LabrpInput): RequestCertificateParams {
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

export function createLabrpTool(options: ClientOptions = {}): McpTool<LabrpInput> {
  return {
    name: "labrp_certificate",
    description:
      "Verify and download the AIIMS Patna Clinical Laboratory Report certificate as PDF/JSON/XML by transaction id and patient parameters.",
    method: "POST",
    path: "/labrp/certificate",
    operationId: "labrp",
    inputSchema: labrpInput,
    handler: async (input: LabrpInput): Promise<CertificateResponse> => {
      const parsed = labrpInput.parse(input);
      const client = new AiimsPatnaClient(options);
      return client.getClinicalLaboratoryReport(toParams(parsed));
    },
  };
}

export const MCP_TOOLS: readonly McpTool<LabrpInput>[] = [createLabrpTool()];

export function findTool(name: string): McpTool<LabrpInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
