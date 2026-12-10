import { z } from "zod";
import {
  AharakarClient,
  type CertificateDownload,
  type ClientOptions,
} from "./client.js";

const CertificateParametersInput = z
  .object({
    rationCardNo: z.string().min(1).describe("Ration Card No, for example BGxxxxx1257xx."),
    UID: z.string().min(1).describe("Aadhaar number of the card holder."),
    FullName: z.string().min(1).describe("Full name of the card holder."),
  })
  .strict();

const ConsentArtifactInput = z
  .object({
    consent: z
      .object({
        consentId: z.string().min(1).describe("A unique consent id in UUID format."),
        timestamp: z.string().min(1).describe("UTC timestamp of the consent in ISO date-time form."),
        dataConsumer: z.object({ id: z.string().min(1) }).strict(),
        dataProvider: z.object({ id: z.string().min(1) }).strict(),
        purpose: z.object({ description: z.string().min(1) }).strict(),
        user: z
          .object({
            idType: z.string().min(1),
            idNumber: z.string().min(1),
            mobile: z.string().min(1),
            email: z.string().min(1),
          })
          .strict(),
        data: z.object({ id: z.string().min(1) }).strict(),
        permission: z
          .object({
            access: z.string().min(1),
            dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }).strict(),
            frequency: z
              .object({
                unit: z.string().min(1),
                value: z.number(),
                repeats: z.number(),
              })
              .strict(),
          })
          .strict(),
      })
      .strict(),
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict();

export const DownloadRationCardCertificateInput = z
  .object({
    txnId: z
      .string()
      .uuid()
      .describe("A unique transaction id for this request in UUID format, used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersInput.optional().describe(
      "Parameters identifying the ration card to verify."
    ),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "Signed consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type DownloadRationCardCertificateInput = z.infer<
  typeof DownloadRationCardCertificateInput
>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createDownloadRationCardCertificateTool(
  options: ClientOptions = {}
): McpTool<DownloadRationCardCertificateInput, CertificateDownload> {
  return {
    name: "download_ration_card_certificate",
    description:
      "Verify a Karnataka Ration Card and download its certificate as a PDF from apisetu.gov.in (Food, Civil Supplies and Consumer Affairs Department).",
    method: "POST",
    path: "/ratcr/certificate",
    operationId: "ratcr",
    inputSchema: DownloadRationCardCertificateInput,
    handler: async (
      input: DownloadRationCardCertificateInput
    ): Promise<CertificateDownload> => {
      const parsed = DownloadRationCardCertificateInput.parse(input);
      const client = new AharakarClient(options);
      return client.downloadRationCardCertificate(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<DownloadRationCardCertificateInput, CertificateDownload>[] = [
  createDownloadRationCardCertificateTool(),
];

export function findTool(
  name: string
): McpTool<DownloadRationCardCertificateInput, CertificateDownload> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
