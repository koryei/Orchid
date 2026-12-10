import { z } from "zod";
import {
  CscSdkClient,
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

const SkillCertificateInputShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
  username: z.string().min(1).describe("PMGDISHA username, for example ASUD000123456."),
  certificateType: z.string().min(1).describe("CERTIFICATE-TYPE, for example PMGDISHA."),
  FullName: z.string().min(1).describe("Full name of the certificate holder."),
  consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
};

export const SkillCertificateInput = z.object(SkillCertificateInputShape).strict();
export type SkillCertificateInput = z.infer<typeof SkillCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: SkillCertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      username: input.username,
      certificateType: input.certificateType,
      FullName: input.FullName,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createSkillCertificateTool(options: ClientOptions = {}): McpTool<SkillCertificateInput> {
  return {
    name: "get_skill_certificate",
    description:
      "Verify and fetch a PMGDISHA Skill Certificate issued by a Common Service Centre training centre through DigiLocker.",
    method: "POST",
    path: "/skcer/certificate",
    operationId: "skcer",
    inputSchema: SkillCertificateInput,
    handler: async (input: SkillCertificateInput): Promise<CertificateResult> => {
      const parsed = SkillCertificateInput.parse(input);
      const client = new CscSdkClient(options);
      return client.getSkillCertificate(toRequest(parsed));
    },
  };
}

export type CscMcpTool = McpTool<SkillCertificateInput>;

export const MCP_TOOLS: readonly CscMcpTool[] = [createSkillCertificateTool()];

export function findTool(name: string): CscMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
