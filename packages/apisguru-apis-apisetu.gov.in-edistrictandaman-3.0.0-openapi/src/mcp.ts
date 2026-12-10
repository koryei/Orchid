import { z } from "zod";
import {
  EdistrictandamanSdkClient,
  type CertificateOperation,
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

/** Input schema shared by every eDistrict Andaman certificate tool. */
export const CertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z
      .literal("pdf")
      .describe("Response format of the certificate; the publisher only supports pdf."),
    CertificateNumber: z.string().min(1).describe("Certificate number issued by the department."),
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

interface OperationDefinition {
  readonly operationId: CertificateOperation;
  readonly path: string;
  readonly toolName: string;
  readonly description: string;
}

/** Every documented operation, in OpenAPI order. */
export const OPERATION_DEFINITIONS: readonly OperationDefinition[] = [
  {
    operationId: "brlcs",
    path: "/brlcs/certificate",
    toolName: "get_bar_license_certificate",
    description: "Verify and fetch a Bar License certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "dpcer",
    path: "/dpcer/certificate",
    toolName: "get_dependency_certificate",
    description: "Verify and fetch a Dependency certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "fmcer",
    path: "/fmcer/certificate",
    toolName: "get_family_membership_certificate",
    description:
      "Verify and fetch a Family Membership certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "incer",
    path: "/incer/certificate",
    toolName: "get_income_certificate",
    description: "Verify and fetch an Income certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "lccep",
    path: "/lccep/certificate",
    toolName: "get_local_candidate_certificate",
    description:
      "Verify and fetch a Local Candidate / Status certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "ndcer",
    path: "/ndcer/certificate",
    toolName: "get_no_dues_certificate",
    description:
      "Verify and fetch a No Dues / Objection certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "obcer",
    path: "/obcer/certificate",
    toolName: "get_obc_certificate",
    description: "Verify and fetch an OBC certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "rmcer",
    path: "/rmcer/certificate",
    toolName: "get_marriage_certificate",
    description: "Verify and fetch a Marriage certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "rscer",
    path: "/rscer/certificate",
    toolName: "get_residence_certificate",
    description: "Verify and fetch a Residence certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "rucer",
    path: "/rucer/certificate",
    toolName: "get_regional_language_certificate",
    description:
      "Verify and fetch a Regional Language(s) certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "sicrd",
    path: "/sicrd/certificate",
    toolName: "get_senior_citizen_certificate",
    description:
      "Verify and fetch a Senior Citizen Identity Card / Certificate from eDistrict Andaman & Nicobar Islands.",
  },
  {
    operationId: "vlcer",
    path: "/vlcer/certificate",
    toolName: "get_valuation_certificate",
    description: "Verify and fetch a Valuation certificate from eDistrict Andaman & Nicobar Islands.",
  },
];

export function createCertificateTool(
  definition: OperationDefinition,
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return {
    name: definition.toolName,
    description: definition.description,
    method: "POST",
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      const client = new EdistrictandamanSdkClient(options);
      return client.fetchCertificate(definition.operationId, {
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: { CertificateNumber: parsed.CertificateNumber },
        ...(parsed.consentArtifact === undefined
          ? {}
          : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export type EdistrictandamanMcpTool = McpTool<CertificateInput>;

export const MCP_TOOLS: readonly EdistrictandamanMcpTool[] = OPERATION_DEFINITIONS.map(
  (definition) => createCertificateTool(definition)
);

export function findTool(name: string): EdistrictandamanMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
