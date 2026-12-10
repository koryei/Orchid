import { z } from "zod";
import { PunjabTechedClient, type CertificateResult, type ClientOptions } from "./client.js";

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

export const CertificateParamsInput = z
  .object({
    RegistrationNo: z.string().min(1).describe("Registration number of the student"),
    FullName: z.string().min(1).describe("Full name of the student"),
  })
  .strict();

export type CertificateParamsInput = z.infer<typeof CertificateParamsInput>;

export const CertificateInput = z
  .object({
    txnId: z
      .string()
      .min(1)
      .describe("A unique transaction id for this request in UUID format, used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParamsInput.describe(
      "Parameters of the Degree/ Diploma Certificate to verify."
    ),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "Consent artifact issued for the data pull."
    ),
    apiKey: z.string().min(1).optional().describe("apisetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).optional().describe("apisetu client id sent as X-APISETU-CLIENTID."),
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
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function clientFor(
  options: ClientOptions,
  input: { apiKey?: string; clientId?: string }
): PunjabTechedClient {
  return new PunjabTechedClient({
    ...options,
    apiKey: input.apiKey ?? options.apiKey,
    clientId: input.clientId ?? options.clientId,
  });
}

export function createCertificateTool(options: ClientOptions = {}): McpTool<CertificateInput> {
  return {
    name: "punjabteched_degree_diploma_certificate",
    description:
      "Verify a Punjab State Board of Technical Education & Industrial Training Degree/ Diploma Certificate through apisetu DigiLocker using the student registration number and full name, returning the certificate PDF or JSON payload.",
    method: "POST",
    path: "/dgcer/certificate",
    operationId: "dgcer",
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      const client = clientFor(options, parsed);
      const { certificateParameters, txnId, format, consentArtifact } = parsed;
      return client.degreeDiplomaCertificate({ certificateParameters, txnId, format, consentArtifact });
    },
  };
}

export const MCP_TOOLS: ReadonlyArray<McpTool<CertificateInput>> = [createCertificateTool()];

export function findTool(name: string): McpTool<CertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
