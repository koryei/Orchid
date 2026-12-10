import { z } from "zod";
import {
  DitchSdkClient,
  type CertificateParameters,
  type CertificateRequest,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
} from "./client.js";

const ConsentArtifactInput: z.ZodType<ConsentArtifact> = z.object({
  consent: z.object({
    consentId: z.string().min(1),
    timestamp: z.string().min(1),
    dataConsumer: z.object({ id: z.string().min(1) }),
    dataProvider: z.object({ id: z.string().min(1) }),
    purpose: z.object({ description: z.string().min(1) }),
    user: z.object({
      idType: z.string().min(1),
      idNumber: z.string().min(1),
      mobile: z.string().min(1),
      email: z.string().min(1),
    }),
    data: z.object({ id: z.string().min(1) }),
    permission: z.object({
      access: z.string().min(1),
      dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }),
      frequency: z.object({ unit: z.string().min(1), value: z.number(), repeats: z.number() }),
    }),
  }),
  signature: z.object({ signature: z.string() }),
});

const CredentialShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

const ApplicationParametersShape = {
  APPNO: z.string().min(1).describe("Application number issued by the department."),
  CERTNO: z.string().min(1).describe("Certificate number issued by the department."),
};

const SeniorCitizenParametersShape = {
  CERTNO: z.string().min(1).describe("Senior citizen card/certificate number."),
  DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
};

export const IncomeCertificateInput = z
  .object({ ...CredentialShape, certificateParameters: z.object(ApplicationParametersShape).strict() })
  .strict();
export type IncomeCertificateInput = z.infer<typeof IncomeCertificateInput>;

export const MarriageCertificateInput = z
  .object({ ...CredentialShape, certificateParameters: z.object(ApplicationParametersShape).strict() })
  .strict();
export type MarriageCertificateInput = z.infer<typeof MarriageCertificateInput>;

export const ResidenceCertificateInput = z
  .object({ ...CredentialShape, certificateParameters: z.object(ApplicationParametersShape).strict() })
  .strict();
export type ResidenceCertificateInput = z.infer<typeof ResidenceCertificateInput>;

export const SeniorCitizenCertificateInput = z
  .object({ ...CredentialShape, certificateParameters: z.object(SeniorCitizenParametersShape).strict() })
  .strict();
export type SeniorCitizenCertificateInput = z.infer<typeof SeniorCitizenCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

/** Input shared by every certificate tool: credentials plus publisher parameters. */
interface ToolInput<P extends CertificateParameters> {
  apiKey: string;
  clientId: string;
  txnId: string;
  format: "pdf";
  certificateParameters: P;
  consentArtifact?: ConsentArtifact;
}

interface ToolDefinition<TInput, P extends CertificateParameters> {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodType<TInput>;
  readonly invoke: (client: DitchSdkClient, request: CertificateRequest<P>) => Promise<CertificateResult>;
}

function toRequest<P extends CertificateParameters>(input: ToolInput<P>): CertificateRequest<P> {
  const request: CertificateRequest<P> = {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: input.certificateParameters,
  };
  if (input.consentArtifact !== undefined) {
    request.consentArtifact = input.consentArtifact;
  }
  return request;
}

function makeTool<P extends CertificateParameters>(
  definition: ToolDefinition<ToolInput<P>, P>,
  options: ClientOptions
): McpTool<ToolInput<P>> {
  return {
    name: definition.name,
    description: definition.description,
    method: "POST",
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.schema,
    handler: async (input: ToolInput<P>): Promise<CertificateResult> => {
      const parsed = definition.schema.parse(input) as ToolInput<P>;
      return definition.invoke(new DitchSdkClient(options), toRequest(parsed));
    },
  };
}

export function createIncomeCertificateTool(
  options: ClientOptions = {}
): McpTool<ToolInput<{ APPNO: string; CERTNO: string }>> {
  return makeTool(
    {
      name: "get_income_certificate",
      description:
        "Verify and fetch an Income Certificate from eDistrict Chandigarh through DigiLocker.",
      path: "/incer/certificate",
      operationId: "incer",
      schema: IncomeCertificateInput,
      invoke: (client, request) => client.getIncomeCertificate(request),
    },
    options
  );
}

export function createMarriageCertificateTool(
  options: ClientOptions = {}
): McpTool<ToolInput<{ APPNO: string; CERTNO: string }>> {
  return makeTool(
    {
      name: "get_marriage_certificate",
      description:
        "Verify and fetch a Marriage Certificate from eDistrict Chandigarh through DigiLocker.",
      path: "/rmcer/certificate",
      operationId: "rmcer",
      schema: MarriageCertificateInput,
      invoke: (client, request) => client.getMarriageCertificate(request),
    },
    options
  );
}

export function createResidenceCertificateTool(
  options: ClientOptions = {}
): McpTool<ToolInput<{ APPNO: string; CERTNO: string }>> {
  return makeTool(
    {
      name: "get_residence_certificate",
      description:
        "Verify and fetch a Residence Certificate from eDistrict Chandigarh through DigiLocker.",
      path: "/rscer/certificate",
      operationId: "rscer",
      schema: ResidenceCertificateInput,
      invoke: (client, request) => client.getResidenceCertificate(request),
    },
    options
  );
}

export function createSeniorCitizenCertificateTool(
  options: ClientOptions = {}
): McpTool<ToolInput<{ CERTNO: string; DOB: string }>> {
  return makeTool(
    {
      name: "get_senior_citizen_certificate",
      description:
        "Verify and fetch a Senior Citizen Identity Card/Certificate from eDistrict Chandigarh through DigiLocker.",
      path: "/sicrd/certificate",
      operationId: "sicrd",
      schema: SeniorCitizenCertificateInput,
      invoke: (client, request) => client.getSeniorCitizenCertificate(request),
    },
    options
  );
}

export type DitchMcpTool =
  | McpTool<ToolInput<{ APPNO: string; CERTNO: string }>>
  | McpTool<ToolInput<{ CERTNO: string; DOB: string }>>;

export const MCP_TOOLS: readonly DitchMcpTool[] = [
  createIncomeCertificateTool(),
  createMarriageCertificateTool(),
  createResidenceCertificateTool(),
  createSeniorCitizenCertificateTool(),
];

export function findTool(name: string): DitchMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
