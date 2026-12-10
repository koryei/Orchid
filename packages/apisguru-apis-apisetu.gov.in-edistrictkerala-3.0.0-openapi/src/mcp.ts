import { z } from "zod";
import {
  EDistrictKeralaSdkClient,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
} from "./client.js";

const ConsentArtifactInput: z.ZodType<ConsentArtifact> = z.object({
  consent: z.object({
    consentId: z.string().uuid(),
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

/** Shared request shape: every eDistrict Kerala operation takes the same body. */
function certificateInputSchema(certificate: string) {
  return z
    .object({
      apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
      clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
      txnId: z
        .string()
        .uuid()
        .describe("Unique transaction id in UUID format used for tracking the request."),
      format: z
        .literal("pdf")
        .describe("Response format of the certificate; the publisher only supports pdf."),
      aplno: z.string().min(1).describe(`Application number for the ${certificate}.`),
      certno: z.string().min(1).describe(`Certificate number for the ${certificate}.`),
      sccd: z.string().min(1).describe("Security code printed on the certificate."),
      consentArtifact: ConsentArtifactInput.optional().describe(
        "DigiLocker consent artifact authorising the pull."
      ),
    })
    .strict();
}

export type CertificateInput = z.infer<ReturnType<typeof certificateInputSchema>>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

interface ToolSpec {
  readonly operationId: string;
  readonly name: string;
  readonly certificate: string;
  readonly summary: string;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    operationId: "cmcer",
    name: "get_community_certificate",
    certificate: "Community Certificate",
    summary: "Fetch a Community Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "cncer",
    name: "get_conversion_certificate",
    certificate: "Conversion Certificate",
    summary: "Fetch a Conversion Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "ctcer",
    name: "get_caste_certificate",
    certificate: "Caste Certificate",
    summary: "Fetch a Caste Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "dmcer",
    name: "get_domicile_certificate",
    certificate: "Domicile Certificate",
    summary: "Fetch a Domicile Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "dpcer",
    name: "get_dependency_certificate",
    certificate: "Dependency Certificate",
    summary: "Fetch a Dependency Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "dscer",
    name: "get_destitute_certificate",
    certificate: "Destitute Certificate",
    summary: "Fetch a Destitute Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "fmcer",
    name: "get_family_membership_certificate",
    certificate: "Family Membership Certificate",
    summary:
      "Fetch a Family Membership Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "idcer",
    name: "get_identification_certificate",
    certificate: "Identification Certificate",
    summary: "Fetch an Identification Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "imcer",
    name: "get_inter_caste_marriage_certificate",
    certificate: "Inter-Caste Marriage Certificate",
    summary:
      "Fetch an Inter-Caste Marriage Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "incer",
    name: "get_income_certificate",
    certificate: "Income Certificate",
    summary: "Fetch an Income Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "lfcer",
    name: "get_life_certificate",
    certificate: "Life Certificate",
    summary: "Fetch a Life Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "lhcer",
    name: "get_legal_heir_certificate",
    certificate: "Legal Heir Certificate",
    summary: "Fetch a Legal Heir Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "locer",
    name: "get_location_certificate",
    certificate: "Location Certificate",
    summary: "Fetch a Location Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "mncer",
    name: "get_minority_certificate",
    certificate: "Minority Certificate",
    summary: "Fetch a Minority Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "nrcer",
    name: "get_non_remarriage_certificate",
    certificate: "Non-Remarriage Certificate",
    summary: "Fetch a Non-Remarriage Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "ntcer",
    name: "get_nativity_certificate",
    certificate: "Nativity Certificate",
    summary: "Fetch a Nativity Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "oscer",
    name: "get_one_and_same_certificate",
    certificate: "One and the Same Certificate",
    summary:
      "Fetch a One and the Same Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "pncer",
    name: "get_possession_non_attachment_certificate",
    certificate: "Possession and Non-Attachment Certificate",
    summary:
      "Fetch a Possession and Non-Attachment Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "pscer",
    name: "get_possession_certificate",
    certificate: "Possession Certificate",
    summary: "Fetch a Possession Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "rlcer",
    name: "get_relationship_certificate",
    certificate: "Relationship Certificate",
    summary: "Fetch a Relationship Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "rscer",
    name: "get_residence_certificate",
    certificate: "Residence Certificate",
    summary: "Fetch a Residence Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "slcer",
    name: "get_solvency_certificate",
    certificate: "Solvency Certificate",
    summary: "Fetch a Solvency Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "vlcer",
    name: "get_valuation_certificate",
    certificate: "Valuation Certificate",
    summary: "Fetch a Valuation Certificate issued by eDistrict Kerala through DigiLocker.",
  },
  {
    operationId: "wwcer",
    name: "get_widow_widower_certificate",
    certificate: "Widow-Widower Certificate",
    summary: "Fetch a Widow-Widower Certificate issued by eDistrict Kerala through DigiLocker.",
  },
];

function toRequest(input: CertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      aplno: input.aplno,
      certno: input.certno,
      sccd: input.sccd,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createCertificateTool(
  spec: ToolSpec,
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  const inputSchema = certificateInputSchema(spec.certificate);
  return {
    name: spec.name,
    description: `${spec.summary} Endpoint: POST /${spec.operationId}/certificate.`,
    method: "POST",
    path: `/${spec.operationId}/certificate`,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = inputSchema.parse(input);
      const client = new EDistrictKeralaSdkClient(options);
      return client.call(spec.operationId, toRequest(parsed));
    },
  };
}

export type EDistrictKeralaMcpTool = McpTool<CertificateInput>;

export function createMcpTools(options: ClientOptions = {}): EDistrictKeralaMcpTool[] {
  return TOOL_SPECS.map((spec) => createCertificateTool(spec, options));
}

export const MCP_TOOLS: readonly EDistrictKeralaMcpTool[] = createMcpTools();

export function findTool(name: string): EDistrictKeralaMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
