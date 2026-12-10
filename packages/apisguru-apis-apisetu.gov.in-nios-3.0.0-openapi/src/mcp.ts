import { z } from "zod";
import {
  NiosSdkClient,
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
  format: z
    .literal("pdf")
    .describe("Response format of the certificate; the publisher only supports pdf."),
  RROLL: z.string().min(1).describe("Roll number of the candidate, for example 0010003015."),
  YEAR: z.string().min(1).describe("Examination year, for example 2013."),
  FullName: z.string().min(1).describe("Full name of the candidate."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const ClassXIIMarksheetInput = z.object(CertificateInputShape).strict();
export type ClassXIIMarksheetInput = z.infer<typeof ClassXIIMarksheetInput>;

export const ClassXIIMigrationCertificateInput = z.object(CertificateInputShape).strict();
export type ClassXIIMigrationCertificateInput = z.infer<typeof ClassXIIMigrationCertificateInput>;

export const ClassXIIProvisionalCertificateInput = z.object(CertificateInputShape).strict();
export type ClassXIIProvisionalCertificateInput = z.infer<typeof ClassXIIProvisionalCertificateInput>;

export const ClassXMarksheetInput = z.object(CertificateInputShape).strict();
export type ClassXMarksheetInput = z.infer<typeof ClassXMarksheetInput>;

export const ClassXMigrationCertificateInput = z.object(CertificateInputShape).strict();
export type ClassXMigrationCertificateInput = z.infer<typeof ClassXMigrationCertificateInput>;

export const ClassXProvisionalCertificateInput = z.object(CertificateInputShape).strict();
export type ClassXProvisionalCertificateInput = z.infer<typeof ClassXProvisionalCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: ClassXIIMarksheetInput): CertificateRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: { RROLL: input.RROLL, YEAR: input.YEAR, FullName: input.FullName },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createClassXIIMarksheetTool(
  options: ClientOptions = {}
): McpTool<ClassXIIMarksheetInput> {
  return {
    name: "get_class_xii_marksheet",
    description:
      "Verify and fetch the Class XII marksheet of a National Institute of Open Schooling candidate through DigiLocker.",
    method: "POST",
    path: "/hscer/certificate",
    operationId: "hscer",
    inputSchema: ClassXIIMarksheetInput,
    handler: async (input: ClassXIIMarksheetInput): Promise<CertificateResult> => {
      const parsed = ClassXIIMarksheetInput.parse(input);
      const client = new NiosSdkClient(options);
      return client.getClassXIIMarksheet(toRequest(parsed));
    },
  };
}

export function createClassXIIMigrationCertificateTool(
  options: ClientOptions = {}
): McpTool<ClassXIIMigrationCertificateInput> {
  return {
    name: "get_class_xii_migration_certificate",
    description:
      "Verify and fetch the Class XII migration certificate of a National Institute of Open Schooling candidate through DigiLocker.",
    method: "POST",
    path: "/hsmgr/certificate",
    operationId: "hsmgr",
    inputSchema: ClassXIIMigrationCertificateInput,
    handler: async (
      input: ClassXIIMigrationCertificateInput
    ): Promise<CertificateResult> => {
      const parsed = ClassXIIMigrationCertificateInput.parse(input);
      const client = new NiosSdkClient(options);
      return client.getClassXIIMigrationCertificate(toRequest(parsed));
    },
  };
}

export function createClassXIIProvisionalCertificateTool(
  options: ClientOptions = {}
): McpTool<ClassXIIProvisionalCertificateInput> {
  return {
    name: "get_class_xii_provisional_certificate",
    description:
      "Verify and fetch the Class XII provisional certificate of a National Institute of Open Schooling candidate through DigiLocker.",
    method: "POST",
    path: "/hvcer/certificate",
    operationId: "hvcer",
    inputSchema: ClassXIIProvisionalCertificateInput,
    handler: async (
      input: ClassXIIProvisionalCertificateInput
    ): Promise<CertificateResult> => {
      const parsed = ClassXIIProvisionalCertificateInput.parse(input);
      const client = new NiosSdkClient(options);
      return client.getClassXIIProvisionalCertificate(toRequest(parsed));
    },
  };
}

export function createClassXMarksheetTool(options: ClientOptions = {}): McpTool<ClassXMarksheetInput> {
  return {
    name: "get_class_x_marksheet",
    description:
      "Verify and fetch the Class X marksheet of a National Institute of Open Schooling candidate through DigiLocker.",
    method: "POST",
    path: "/sscer/certificate",
    operationId: "sscer",
    inputSchema: ClassXMarksheetInput,
    handler: async (input: ClassXMarksheetInput): Promise<CertificateResult> => {
      const parsed = ClassXMarksheetInput.parse(input);
      const client = new NiosSdkClient(options);
      return client.getClassXMarksheet(toRequest(parsed));
    },
  };
}

export function createClassXMigrationCertificateTool(
  options: ClientOptions = {}
): McpTool<ClassXMigrationCertificateInput> {
  return {
    name: "get_class_x_migration_certificate",
    description:
      "Verify and fetch the Class X migration certificate of a National Institute of Open Schooling candidate through DigiLocker.",
    method: "POST",
    path: "/ssmgr/certificate",
    operationId: "ssmgr",
    inputSchema: ClassXMigrationCertificateInput,
    handler: async (input: ClassXMigrationCertificateInput): Promise<CertificateResult> => {
      const parsed = ClassXMigrationCertificateInput.parse(input);
      const client = new NiosSdkClient(options);
      return client.getClassXMigrationCertificate(toRequest(parsed));
    },
  };
}

export function createClassXProvisionalCertificateTool(
  options: ClientOptions = {}
): McpTool<ClassXProvisionalCertificateInput> {
  return {
    name: "get_class_x_provisional_certificate",
    description:
      "Verify and fetch the Class X provisional certificate of a National Institute of Open Schooling candidate through DigiLocker.",
    method: "POST",
    path: "/svcer/certificate",
    operationId: "svcer",
    inputSchema: ClassXProvisionalCertificateInput,
    handler: async (input: ClassXProvisionalCertificateInput): Promise<CertificateResult> => {
      const parsed = ClassXProvisionalCertificateInput.parse(input);
      const client = new NiosSdkClient(options);
      return client.getClassXProvisionalCertificate(toRequest(parsed));
    },
  };
}

export type NiosMcpTool =
  | McpTool<ClassXIIMarksheetInput>
  | McpTool<ClassXIIMigrationCertificateInput>
  | McpTool<ClassXIIProvisionalCertificateInput>
  | McpTool<ClassXMarksheetInput>
  | McpTool<ClassXMigrationCertificateInput>
  | McpTool<ClassXProvisionalCertificateInput>;

export const MCP_TOOLS: readonly NiosMcpTool[] = [
  createClassXIIMarksheetTool(),
  createClassXIIMigrationCertificateTool(),
  createClassXIIProvisionalCertificateTool(),
  createClassXMarksheetTool(),
  createClassXMigrationCertificateTool(),
  createClassXProvisionalCertificateTool(),
];

export function findTool(name: string): NiosMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
