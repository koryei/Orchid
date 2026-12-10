import { z } from "zod";
import { MpmsuClient, type CertificateResult, type ClientOptions } from "./client.js";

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

const CertificateParametersInput = z
  .object({
    APPNO: z.string().min(1).describe("Application No"),
    ENROLNO: z.string().min(1).describe("Enrollment No"),
    Date_Of_Birth: z.string().min(1).describe("Date of birth in DD-MM-YYYY format"),
    ROLLNO: z.string().min(1).describe("Roll No"),
  })
  .strict()
  .describe("Parameters of the certificate to verify.");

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

export const MigrationCertificateInput = z
  .object({
    ...TransportFields,
    certificateParameters: CertificateParametersInput,
  })
  .strict();

export type MigrationCertificateInput = z.infer<typeof MigrationCertificateInput>;

export const ProvisionalCertificateInput = z
  .object({
    ...TransportFields,
    certificateParameters: CertificateParametersInput,
  })
  .strict();

export type ProvisionalCertificateInput = z.infer<typeof ProvisionalCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function clientFor(options: ClientOptions, input: { apiKey?: string; clientId?: string }): MpmsuClient {
  return new MpmsuClient({
    ...options,
    apiKey: input.apiKey ?? options.apiKey,
    clientId: input.clientId ?? options.clientId,
  });
}

export function createMigrationCertificateTool(
  options: ClientOptions = {}
): McpTool<MigrationCertificateInput> {
  return {
    name: "mpmsu_migration_certificate",
    description:
      "Verify a Madhya Pradesh Medical Science University (MPMSU) Migration Certificate via apisetu DigiLocker and return the certificate PDF or JSON payload.",
    method: "POST",
    path: "/micer/certificate",
    operationId: "micer",
    inputSchema: MigrationCertificateInput,
    handler: async (input: MigrationCertificateInput): Promise<CertificateResult> => {
      const parsed = MigrationCertificateInput.parse(input);
      const client = clientFor(options, parsed);
      const { certificateParameters, txnId, format, consentArtifact } = parsed;
      return client.migrationCertificate({ certificateParameters, txnId, format, consentArtifact });
    },
  };
}

export function createProvisionalCertificateTool(
  options: ClientOptions = {}
): McpTool<ProvisionalCertificateInput> {
  return {
    name: "mpmsu_provisional_certificate",
    description:
      "Verify a Madhya Pradesh Medical Science University (MPMSU) Provisional Certificate via apisetu DigiLocker and return the certificate PDF or JSON payload.",
    method: "POST",
    path: "/pvcer/certificate",
    operationId: "pvcer",
    inputSchema: ProvisionalCertificateInput,
    handler: async (input: ProvisionalCertificateInput): Promise<CertificateResult> => {
      const parsed = ProvisionalCertificateInput.parse(input);
      const client = clientFor(options, parsed);
      const { certificateParameters, txnId, format, consentArtifact } = parsed;
      return client.provisionalCertificate({ certificateParameters, txnId, format, consentArtifact });
    },
  };
}

export const MCP_TOOLS: ReadonlyArray<
  McpTool<MigrationCertificateInput> | McpTool<ProvisionalCertificateInput>
> = [createMigrationCertificateTool(), createProvisionalCertificateTool()];

export function findTool(
  name: string
): McpTool<MigrationCertificateInput> | McpTool<ProvisionalCertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
