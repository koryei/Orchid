import { z } from "zod";
import {
  SKCER_PATH,
  SKMST_PATH,
  ScvtupSdkClient,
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
  RollNumber: z.string().min(1).describe("Roll number assigned by the council."),
  FullName: z.string().min(1).describe("Full name of the candidate."),
  Session: z.string().min(1).describe("Academic session, for example Aug 2013."),
  DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
};

export const SkillCertificateInput = z
  .object({ ...CertificateInputShape, Sem: z.string().min(1).optional() })
  .strict();
export type SkillCertificateInput = z.infer<typeof SkillCertificateInput>;

export const SkillMarksheetInput = z
  .object({
    ...CertificateInputShape,
    Sem: z.string().min(1).describe("Semester: 1, 2, 3, 4 or Consolidated."),
  })
  .strict();
export type SkillMarksheetInput = z.infer<typeof SkillMarksheetInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

export function createSkillCertificateTool(
  options: ClientOptions = {}
): McpTool<SkillCertificateInput> {
  return {
    name: "get_skill_certificate",
    description:
      "Verify and fetch an SCVT Uttar Pradesh Skill Certificate through DigiLocker using session, roll number, full name and date of birth.",
    method: "POST",
    path: SKCER_PATH,
    operationId: "skcer",
    inputSchema: SkillCertificateInput,
    handler: async (input: SkillCertificateInput): Promise<CertificateResult> => {
      const parsed = SkillCertificateInput.parse(input);
      const client = new ScvtupSdkClient(options);
      return client.getSkillCertificate({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: {
          Session: parsed.Session,
          RollNumber: parsed.RollNumber,
          FullName: parsed.FullName,
          DOB: parsed.DOB,
        },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export function createSkillMarksheetTool(
  options: ClientOptions = {}
): McpTool<SkillMarksheetInput> {
  return {
    name: "get_skill_marksheet",
    description:
      "Verify and fetch an SCVT Uttar Pradesh Skill Marksheet/Score Card through DigiLocker using semester, roll number, session, full name and date of birth.",
    method: "POST",
    path: SKMST_PATH,
    operationId: "skmst",
    inputSchema: SkillMarksheetInput,
    handler: async (input: SkillMarksheetInput): Promise<CertificateResult> => {
      const parsed = SkillMarksheetInput.parse(input);
      const client = new ScvtupSdkClient(options);
      return client.getSkillMarksheet({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: {
          Sem: parsed.Sem,
          RollNumber: parsed.RollNumber,
          Session: parsed.Session,
          FullName: parsed.FullName,
          DOB: parsed.DOB,
        },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export type ScvtupMcpTool =
  | McpTool<SkillCertificateInput>
  | McpTool<SkillMarksheetInput>;

export const MCP_TOOLS: readonly ScvtupMcpTool[] = [
  createSkillCertificateTool(),
  createSkillMarksheetTool(),
];

export function findTool(name: string): ScvtupMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
