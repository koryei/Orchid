import { z } from "zod";
import {
  DittripuraSdkClient,
  OPERATION_PATHS,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
  type OperationId,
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
    format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
    RefNo: z.string().min(1).describe("Reference number, for example PRTC/2017/84891."),
    TokenNo: z.string().min(1).describe("Token number, for example B2881A75."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the pull."
    ),
  })
  .strict();

export type CertificateInput = z.infer<typeof CertificateInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: OperationId;
  readonly inputSchema: z.ZodType<CertificateInput>;
  readonly handler: (input: CertificateInput) => Promise<CertificateResult>;
}

interface ToolDefinition {
  readonly operationId: OperationId;
  readonly name: string;
  readonly summary: string;
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  { operationId: "chcer", name: "get_character_certificate", summary: "Character Certificate" },
  { operationId: "dncer", name: "get_distance_certificate", summary: "Distance Certificate" },
  { operationId: "dpcer", name: "get_dependency_certificate", summary: "Dependency Certificate" },
  { operationId: "fslcs", name: "get_food_stuff_license", summary: "Food Stuff License" },
  { operationId: "grred", name: "get_grievance_redressal", summary: "Grievance Redressal/ Registration" },
  { operationId: "incer", name: "get_income_certificate", summary: "Income Certificate" },
  { operationId: "isoal", name: "get_arm_licence", summary: "Issue of Arm Licence" },
  {
    operationId: "lvcer",
    name: "get_land_valuation_certificate",
    summary: "Land Valuation/ Holding/ Record Certificate",
  },
  { operationId: "malcs", name: "get_manufacturer_license", summary: "Manufacturer License" },
  { operationId: "mpkby", name: "get_small_savings_agent_license", summary: "Small Savings Agent License" },
  { operationId: "obcer", name: "get_obc_certificate", summary: "OBC Certificate" },
  { operationId: "ritin", name: "get_right_to_information", summary: "Right to Information" },
  { operationId: "rmcer", name: "get_marriage_certificate", summary: "Marriage Certificate" },
  { operationId: "rscer", name: "get_residence_certificate", summary: "Residence Certificate" },
  { operationId: "shcer", name: "get_scst_certificate", summary: "SC/ST Certificate" },
  { operationId: "smcer", name: "get_surviving_member_certificate", summary: "Surviving Member Certificate" },
  {
    operationId: "sslcs",
    name: "get_sas_agent_license",
    summary: "Standardized Agency Systems (SAS) Agent License",
  },
  {
    operationId: "vrwmi",
    name: "get_weights_measures_license",
    summary: "License/ Verification of Weights, Measures and Instruments",
  },
];

export function createCertificateTool(
  definition: ToolDefinition,
  options: ClientOptions = {}
): McpTool {
  const path = OPERATION_PATHS[definition.operationId];
  return {
    name: definition.name,
    description: `Verify and fetch the ${definition.summary} issued in Tripura through DigiLocker (eDistrict Tripura).`,
    method: "POST",
    path,
    operationId: definition.operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      const client = new DittripuraSdkClient(options);
      return client.call(definition.operationId, {
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: { RefNo: parsed.RefNo, TokenNo: parsed.TokenNo },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = TOOL_DEFINITIONS.map((definition) =>
  createCertificateTool(definition)
);

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export function findToolByOperationId(operationId: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.operationId === operationId);
}
