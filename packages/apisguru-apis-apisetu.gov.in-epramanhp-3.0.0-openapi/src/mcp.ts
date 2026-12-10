import { z } from "zod";
import {
  EPramanSdkClient,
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

/** Strict input schema shared by every ePraman certificate tool. */
export const CertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z
      .literal("pdf")
      .describe("Response format of the certificate; the publisher only supports pdf."),
    RefNo: z.string().min(1).describe("Certificate id, for example XXXX/XX/2017."),
    Name: z.string().min(1).describe("Applicant name."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the pull."
    ),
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

/** Certificate operations exposed as MCP tools, keyed by operation id. */
const OPERATIONS: ReadonlyArray<{
  operationId: string;
  path: string;
  name: string;
  description: string;
  method: string;
}> = [
  {
    operationId: "agcer",
    path: "/agcer/certificate",
    name: "get_agriculture_certificate",
    description:
      "Verify and fetch the Agriculture/ Agriculturist Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getAgricultureCertificate",
  },
  {
    operationId: "bacer",
    path: "/bacer/certificate",
    name: "get_backward_area_certificate",
    description:
      "Verify and fetch the Backward Area Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getBackwardAreaCertificate",
  },
  {
    operationId: "bhcer",
    path: "/bhcer/certificate",
    name: "get_bonafide_certificate",
    description:
      "Verify and fetch the Bonafide Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getBonafideCertificate",
  },
  {
    operationId: "chcer",
    path: "/chcer/certificate",
    name: "get_character_certificate",
    description:
      "Verify and fetch the Character Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getCharacterCertificate",
  },
  {
    operationId: "dccer",
    path: "/dccer/certificate",
    name: "get_dogra_class_certificate",
    description:
      "Verify and fetch the Dogra Class Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getDograClassCertificate",
  },
  {
    operationId: "ffcer",
    path: "/ffcer/certificate",
    name: "get_freedom_fighter_certificate",
    description:
      "Verify and fetch the Freedom Fighter Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getFreedomFighterCertificate",
  },
  {
    operationId: "incer",
    path: "/incer/certificate",
    name: "get_income_certificate",
    description:
      "Verify and fetch the Income Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getIncomeCertificate",
  },
  {
    operationId: "lhcer",
    path: "/lhcer/certificate",
    name: "get_legal_heir_certificate",
    description:
      "Verify and fetch the Legal Heir Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getLegalHeirCertificate",
  },
  {
    operationId: "mncer",
    path: "/mncer/certificate",
    name: "get_minority_certificate",
    description:
      "Verify and fetch the Minority Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getMinorityCertificate",
  },
  {
    operationId: "obcer",
    path: "/obcer/certificate",
    name: "get_obc_certificate",
    description:
      "Verify and fetch the OBC Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getObcCertificate",
  },
  {
    operationId: "psprt",
    path: "/psprt/certificate",
    name: "get_passport_certificate",
    description:
      "Verify and fetch the Passport/ Passport Verification record from Himachal Pradesh ePraman through DigiLocker.",
    method: "getPassportCertificate",
  },
  {
    operationId: "racer",
    path: "/racer/certificate",
    name: "get_rural_area_certificate",
    description:
      "Verify and fetch the Rural Area Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getRuralAreaCertificate",
  },
  {
    operationId: "rmcer",
    path: "/rmcer/certificate",
    name: "get_marriage_certificate",
    description:
      "Verify and fetch the Marriage Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getMarriageCertificate",
  },
  {
    operationId: "shcer",
    path: "/shcer/certificate",
    name: "get_sc_st_certificate",
    description:
      "Verify and fetch the SC/ST Certificate from Himachal Pradesh ePraman through DigiLocker.",
    method: "getScStCertificate",
  },
];

type CertificateMethod = keyof EPramanSdkClient;

function createTool(
  operation: (typeof OPERATIONS)[number],
  options: ClientOptions
): McpTool<CertificateInput> {
  return {
    name: operation.name,
    description: operation.description,
    method: "POST",
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      const client = new EPramanSdkClient(options);
      const call = client[operation.method as CertificateMethod];
      if (typeof call !== "function") {
        throw new Error(`Unsupported operation: ${operation.operationId}`);
      }
      return (call as (params: unknown) => Promise<CertificateResult>).call(client, {
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: { RefNo: parsed.RefNo, Name: parsed.Name },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export function createEpramanTools(options: ClientOptions = {}): McpTool<CertificateInput>[] {
  return OPERATIONS.map((operation) => createTool(operation, options));
}

export type EPramanMcpTool = McpTool<CertificateInput>;

export const MCP_TOOLS: readonly EPramanMcpTool[] = createEpramanTools();

export function findTool(name: string): EPramanMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
