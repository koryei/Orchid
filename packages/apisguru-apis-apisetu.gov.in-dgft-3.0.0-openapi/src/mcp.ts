import { z } from "zod";
import { DgftSdkClient, type ClientOptions, type IecResult } from "./client.js";

export const ImporterExporterDetailsInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    iec: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9]+$/, "IEC must be alphanumeric")
      .describe("Importer-Exporter code, for example CGRPK3746C."),
  })
  .strict();
export type ImporterExporterDetailsInput = z.infer<typeof ImporterExporterDetailsInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<IecResult>;
}

export function createImporterExporterDetailsTool(
  options: ClientOptions = {}
): McpTool<ImporterExporterDetailsInput> {
  return {
    name: "get_importer_exporter_details",
    description:
      "Verify an Importer-Exporter Code (IEC) and fetch the DGFT registration details, branch offices and directors for the holder through DigiLocker.",
    method: "GET",
    path: "/v1/iec/{iec}",
    operationId: "Importer-Exporter Code Verification API",
    inputSchema: ImporterExporterDetailsInput,
    handler: async (input: ImporterExporterDetailsInput): Promise<IecResult> => {
      const parsed = ImporterExporterDetailsInput.parse(input);
      const client = new DgftSdkClient(options);
      return client.getImporterExporterDetails(parsed);
    },
  };
}

export type DgftMcpTool = McpTool<ImporterExporterDetailsInput>;

export const MCP_TOOLS: readonly DgftMcpTool[] = [createImporterExporterDetailsTool()];

export function findTool(name: string): DgftMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
