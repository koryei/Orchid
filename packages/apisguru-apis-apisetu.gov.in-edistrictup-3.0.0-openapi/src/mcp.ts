import { z } from "zod";
import {
  EdistrictUpSdkClient,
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
  format: z
    .enum(["xml", "pdf"])
    .describe("Response format of the certificate; pdf everywhere, xml additionally for birth."),
  ApplicationNo: z.string().min(1).describe("Application number issued by the eDistrict UP portal."),
  CertificateID: z.string().min(1).describe("Certificate id issued by the eDistrict UP portal."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const CertificateInput = z.object(CertificateInputShape).strict();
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

export type CertificateFetcher = (
  client: EdistrictUpSdkClient,
  params: {
    apiKey: string;
    clientId: string;
    txnId: string;
    format: "xml" | "pdf";
    certificateParameters: { ApplicationNo: string; CertificateID: string };
    consentArtifact?: ConsentArtifact;
  }
) => Promise<CertificateResult>;

function toRequest(input: CertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      ApplicationNo: input.ApplicationNo,
      CertificateID: input.CertificateID,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

function makeTool(
  options: ClientOptions,
  meta: { name: string; description: string; path: string; operationId: string },
  fetcher: CertificateFetcher
): McpTool<CertificateInput> {
  return {
    name: meta.name,
    description: meta.description,
    method: "POST",
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      const client = new EdistrictUpSdkClient(options);
      return fetcher(client, toRequest(parsed));
    },
  };
}

export function createBirthCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return makeTool(
    options,
    {
      name: "get_birth_certificate",
      description:
        "Verify and fetch a Birth Certificate issued by the Uttar Pradesh eDistrict portal through DigiLocker.",
      path: "/btcer/certificate",
      operationId: "btcer",
    },
    (client, request) => client.getBirthCertificate(request)
  );
}

export function createCasteCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return makeTool(
    options,
    {
      name: "get_caste_certificate",
      description:
        "Verify and fetch a Caste Certificate issued by the Uttar Pradesh eDistrict portal through DigiLocker.",
      path: "/ctcer/certificate",
      operationId: "ctcer",
    },
    (client, request) => client.getCasteCertificate(request)
  );
}

export function createDomicileCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return makeTool(
    options,
    {
      name: "get_domicile_certificate",
      description:
        "Verify and fetch a Domicile Certificate issued by the Uttar Pradesh eDistrict portal through DigiLocker.",
      path: "/dmcer/certificate",
      operationId: "dmcer",
    },
    (client, request) => client.getDomicileCertificate(request)
  );
}

export function createDisabledPersonCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return makeTool(
    options,
    {
      name: "get_disabled_person_certificate",
      description:
        "Verify and fetch a Disabled Person Identity Card or Certificate issued by the Uttar Pradesh eDistrict portal through DigiLocker.",
      path: "/dpicr/certificate",
      operationId: "dpicr",
    },
    (client, request) => client.getDisabledPersonCertificate(request)
  );
}

export function createDeathCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return makeTool(
    options,
    {
      name: "get_death_certificate",
      description:
        "Verify and fetch a Death Certificate issued by the Uttar Pradesh eDistrict portal through DigiLocker.",
      path: "/dtcer/certificate",
      operationId: "dtcer",
    },
    (client, request) => client.getDeathCertificate(request)
  );
}

export function createIncomeCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return makeTool(
    options,
    {
      name: "get_income_certificate",
      description:
        "Verify and fetch an Income Certificate issued by the Uttar Pradesh eDistrict portal through DigiLocker.",
      path: "/incer/certificate",
      operationId: "incer",
    },
    (client, request) => client.getIncomeCertificate(request)
  );
}

export type EdistrictUpMcpTool = McpTool<CertificateInput>;

export const MCP_TOOLS: readonly EdistrictUpMcpTool[] = [
  createBirthCertificateTool(),
  createCasteCertificateTool(),
  createDomicileCertificateTool(),
  createDisabledPersonCertificateTool(),
  createDeathCertificateTool(),
  createIncomeCertificateTool(),
];

export function findTool(name: string): EdistrictUpMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
