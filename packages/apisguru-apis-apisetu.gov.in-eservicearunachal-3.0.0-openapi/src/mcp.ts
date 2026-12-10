import { z } from "zod";
import {
  EserviceArunachalSdkClient,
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

const CertificateInputShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
  FullName: z.string().min(1).describe("Full name of the certificate holder."),
  RefNo: z.string().min(1).describe("Certificate reference number, for example ARSTC/2018/005241."),
  TokenNo: z.string().min(1).describe("Token number printed at the bottom of the certificate."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export type CertificateToolInput = z.infer<z.ZodObject<typeof CertificateInputShape>>;

export const CharacterCertificateInput = z.object(CertificateInputShape).strict();
export type CharacterCertificateInput = z.infer<typeof CharacterCertificateInput>;

export const DomicileCertificateInput = z.object(CertificateInputShape).strict();
export type DomicileCertificateInput = z.infer<typeof DomicileCertificateInput>;

export const DependencyCertificateInput = z.object(CertificateInputShape).strict();
export type DependencyCertificateInput = z.infer<typeof DependencyCertificateInput>;

export const IncomeCertificateInput = z.object(CertificateInputShape).strict();
export type IncomeCertificateInput = z.infer<typeof IncomeCertificateInput>;

export const ResidenceCertificateInput = z.object(CertificateInputShape).strict();
export type ResidenceCertificateInput = z.infer<typeof ResidenceCertificateInput>;

export const ScStCertificateInput = z.object(CertificateInputShape).strict();
export type ScStCertificateInput = z.infer<typeof ScStCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: CertificateToolInput): CertificateRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      FullName: input.FullName,
      RefNo: input.RefNo,
      TokenNo: input.TokenNo,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

type CertificateInvoker = (
  client: EserviceArunachalSdkClient,
  request: CertificateRequest
) => Promise<CertificateResult>;

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
}

function createCertificateTool<TInput extends CertificateToolInput>(
  definition: ToolDefinition,
  schema: z.ZodType<TInput>,
  invoke: CertificateInvoker,
  options: ClientOptions = {}
): McpTool<TInput> {
  return {
    name: definition.name,
    description: definition.description,
    method: "POST",
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: schema,
    handler: async (input: TInput): Promise<CertificateResult> => {
      const parsed = schema.parse(input);
      return invoke(new EserviceArunachalSdkClient(options), toRequest(parsed));
    },
  };
}

export function createCharacterCertificateTool(
  options: ClientOptions = {}
): McpTool<CharacterCertificateInput> {
  return createCertificateTool(
    {
      name: "get_character_certificate",
      description:
        "Verify and fetch a Character Certificate issued by eService (eDistrict), Arunachal Pradesh through DigiLocker.",
      path: "/chcer/certificate",
      operationId: "chcer",
    },
    CharacterCertificateInput,
    (client, request) => client.getCharacterCertificate(request),
    options
  );
}

export function createDomicileCertificateTool(
  options: ClientOptions = {}
): McpTool<DomicileCertificateInput> {
  return createCertificateTool(
    {
      name: "get_domicile_certificate",
      description:
        "Verify and fetch a Domicile Certificate issued by eService (eDistrict), Arunachal Pradesh through DigiLocker.",
      path: "/dmcer/certificate",
      operationId: "dmcer",
    },
    DomicileCertificateInput,
    (client, request) => client.getDomicileCertificate(request),
    options
  );
}

export function createDependencyCertificateTool(
  options: ClientOptions = {}
): McpTool<DependencyCertificateInput> {
  return createCertificateTool(
    {
      name: "get_dependency_certificate",
      description:
        "Verify and fetch a Dependency Certificate issued by eService (eDistrict), Arunachal Pradesh through DigiLocker.",
      path: "/dpcer/certificate",
      operationId: "dpcer",
    },
    DependencyCertificateInput,
    (client, request) => client.getDependencyCertificate(request),
    options
  );
}

export function createIncomeCertificateTool(
  options: ClientOptions = {}
): McpTool<IncomeCertificateInput> {
  return createCertificateTool(
    {
      name: "get_income_certificate",
      description:
        "Verify and fetch an Income Certificate issued by eService (eDistrict), Arunachal Pradesh through DigiLocker.",
      path: "/incer/certificate",
      operationId: "incer",
    },
    IncomeCertificateInput,
    (client, request) => client.getIncomeCertificate(request),
    options
  );
}

export function createResidenceCertificateTool(
  options: ClientOptions = {}
): McpTool<ResidenceCertificateInput> {
  return createCertificateTool(
    {
      name: "get_residence_certificate",
      description:
        "Verify and fetch a Residence Certificate issued by eService (eDistrict), Arunachal Pradesh through DigiLocker.",
      path: "/rscer/certificate",
      operationId: "rscer",
    },
    ResidenceCertificateInput,
    (client, request) => client.getResidenceCertificate(request),
    options
  );
}

export function createScStCertificateTool(
  options: ClientOptions = {}
): McpTool<ScStCertificateInput> {
  return createCertificateTool(
    {
      name: "get_sc_st_certificate",
      description:
        "Verify and fetch an SC/ST Certificate issued by eService (eDistrict), Arunachal Pradesh through DigiLocker.",
      path: "/shcer/certificate",
      operationId: "shcer",
    },
    ScStCertificateInput,
    (client, request) => client.getScStCertificate(request),
    options
  );
}

export type EserviceArunachalMcpTool =
  | McpTool<CharacterCertificateInput>
  | McpTool<DomicileCertificateInput>
  | McpTool<DependencyCertificateInput>
  | McpTool<IncomeCertificateInput>
  | McpTool<ResidenceCertificateInput>
  | McpTool<ScStCertificateInput>;

export const MCP_TOOLS: readonly EserviceArunachalMcpTool[] = [
  createCharacterCertificateTool(),
  createDomicileCertificateTool(),
  createDependencyCertificateTool(),
  createIncomeCertificateTool(),
  createResidenceCertificateTool(),
  createScStCertificateTool(),
];

export function findTool(name: string): EserviceArunachalMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
