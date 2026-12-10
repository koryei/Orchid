import { z } from "zod";
import {
  CpctmpSdkClient,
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

export const SkillMarksheetCertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z
      .literal("pdf")
      .describe("Response format of the certificate; the publisher only supports pdf."),
    txt10thRollNo: z.string().min(1).describe("10th roll number, for example 000000001."),
    txtCandidateAppSeq: z
      .string()
      .min(1)
      .describe("Candidate registration number, for example 0000001."),
    txtExamDate: z.string().min(1).describe("Exam date in yyyy-mm-dd format."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the pull."
    ),
  })
  .strict();
export type SkillMarksheetCertificateInput = z.infer<typeof SkillMarksheetCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

export function createSkillMarksheetCertificateTool(
  options: ClientOptions = {}
): McpTool<SkillMarksheetCertificateInput> {
  return {
    name: "get_skill_marksheet_certificate",
    description:
      "Verify and fetch the CPCT Skill Marksheet/ Score Card certificate from CPCT-MAPIT, Madhya Pradesh through DigiLocker.",
    method: "POST",
    path: "/skmst/certificate",
    operationId: "skmst",
    inputSchema: SkillMarksheetCertificateInput,
    handler: async (input: SkillMarksheetCertificateInput): Promise<CertificateResult> => {
      const parsed = SkillMarksheetCertificateInput.parse(input);
      const client = new CpctmpSdkClient(options);
      return client.getSkillMarksheetCertificate({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: {
          txt10thRollNo: parsed.txt10thRollNo,
          txtCandidateAppSeq: parsed.txtCandidateAppSeq,
          txtExamDate: parsed.txtExamDate,
        },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export type CpctmpMcpTool = McpTool<SkillMarksheetCertificateInput>;

export const MCP_TOOLS: readonly CpctmpMcpTool[] = [createSkillMarksheetCertificateTool()];

export function findTool(name: string): CpctmpMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
