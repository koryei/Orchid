import { z } from "zod";
import {
  EdistrictOdishaSdkClient,
  type CertificateOperationId,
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

export const CertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z
      .literal("pdf")
      .describe("Response format of the certificate; the publisher only supports pdf."),
    refno: z.string().min(1).describe("ApplicationReferenceNo, for example 2126201712RES001044."),
    UID: z.string().min(1).describe("Aadhaar number of the applicant."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the pull."
    ),
  })
  .strict();

export type CertificateInputData = z.infer<typeof CertificateInput>;

export const CasteCertificateInput = CertificateInput;
export const EconomicallyWeakerSectionCertificateInput = CertificateInput;
export const LegalHeirCertificateInput = CertificateInput;
export const ObcCertificateInput = CertificateInput;
export const RecordsOfRightsInput = CertificateInput;
export const SolvencyCertificateInput = CertificateInput;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: CertificateOperationId;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: CertificateInputData) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: { refno: input.refno, UID: input.UID },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly operationId: CertificateOperationId;
  readonly path: string;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "verify_caste_certificate",
    description:
      "Verify and fetch a Caste Certificate issued by eDistrict Odisha through the applicant's DigiLocker consent.",
    operationId: "ctcer",
    path: "/ctcer/certificate",
  },
  {
    name: "verify_ews_certificate",
    description:
      "Verify and fetch an Economically Weaker Section Certificate issued by eDistrict Odisha.",
    operationId: "ewcer",
    path: "/ewcer/certificate",
  },
  {
    name: "verify_legal_heir_certificate",
    description: "Verify and fetch a Legal Heir Certificate issued by eDistrict Odisha.",
    operationId: "lhcer",
    path: "/lhcer/certificate",
  },
  {
    name: "verify_obc_certificate",
    description: "Verify and fetch an OBC Certificate issued by eDistrict Odisha.",
    operationId: "obcer",
    path: "/obcer/certificate",
  },
  {
    name: "verify_records_of_rights",
    description: "Verify and fetch a Records of Rights document issued by eDistrict Odisha.",
    operationId: "ror1b",
    path: "/ror1b/certificate",
  },
  {
    name: "verify_solvency_certificate",
    description: "Verify and fetch a Solvency Certificate issued by eDistrict Odisha.",
    operationId: "slcer",
    path: "/slcer/certificate",
  },
];

export function createCertificateTool(
  spec: ToolSpec,
  options: ClientOptions = {}
): McpTool<CertificateInputData> {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInputData): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      const client = new EdistrictOdishaSdkClient(options);
      return client.callOperation(spec.operationId, toRequest(parsed));
    },
  };
}

export type EdistrictOdishaMcpTool = McpTool<CertificateInputData>;

export const MCP_TOOLS: readonly EdistrictOdishaMcpTool[] = TOOL_SPECS.map((spec) =>
  createCertificateTool(spec)
);

export function findTool(name: string): EdistrictOdishaMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
