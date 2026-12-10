/**
 * Semantic MCP server for the Patrowl Engines API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PatrowlEnginesClient,
  type ApiResponse,
  type ClientOptions,
  type Finding,
} from "./client.js";

/** Numeric scan identifier used by the path-parameter operations. */
export const scanIdInput = z
  .object({
    scanId: z.number().int().nonnegative().describe("Numeric ID of the scan."),
  })
  .strict();

/** Meta-risk block of a finding. */
export const metaRiskSchema = z
  .object({
    cvss_base_score: z.array(z.string()).optional(),
    cvss_vector: z.array(z.string()).optional(),
    exploit_available: z.array(z.string()).optional(),
    exploitability_ease: z.array(z.string()).optional(),
    patch_publication_date: z.array(z.string()).optional(),
  })
  .strict();

/** Vulnerability reference block of a finding. */
export const metaVulnRefsSchema = z
  .object({
    bid: z.array(z.string()).optional(),
    cpe: z.array(z.string()).optional(),
    cve: z.array(z.string()).optional(),
    cwe: z.array(z.string()).optional(),
  })
  .strict();

/** One asset targeted by a scan. */
export const scanAssetInput = z
  .object({
    criticity: z.enum(["low", "medium", "high"]).optional().describe("Business criticality of the asset."),
    datatype: z
      .enum([
        "ip",
        "ip-range",
        "ip-subnet",
        "fqdn",
        "domain",
        "url",
        "keyword",
        "person",
        "organisation",
        "path",
        "application",
      ])
      .optional()
      .describe("Type of the asset value."),
    id: z.string().min(1).optional().describe("Identifier of the asset."),
    value: z.string().min(1).optional().describe("Asset value, for example 8.8.8.8."),
  })
  .strict();

/** Body for POST /startscan. */
export const startScanInput = z
  .object({
    assets: z.array(scanAssetInput).optional().describe("Assets to scan."),
    options: z.record(z.unknown()).optional().describe("Engine specific scan options."),
    scan_id: z.number().int().optional().describe("Identifier of the scan."),
  })
  .strict();

export type ScanIdInput = z.infer<typeof scanIdInput>;
export type ScanAssetInput = z.infer<typeof scanAssetInput>;
export type StartScanInput = z.infer<typeof startScanInput>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Schema for tools that take no arguments. */
const noArgsInput = z.object({}).strict();

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: PatrowlEnginesClient): readonly McpTool[] {
  return [
    {
      name: "get_index_page",
      description: "Return the index page of the Patrowl engine.",
      method: "GET",
      path: "/",
      operationId: "getDefaultPage",
      inputSchema: noArgsInput,
      handler: async (): Promise<ApiResponse> => client.getDefaultPage(),
    },
    {
      name: "clean_all_scans",
      description: "Clean all current scans.",
      method: "GET",
      path: "/clean",
      operationId: "CleanScansPage",
      inputSchema: noArgsInput,
      handler: async (): Promise<ApiResponse> => client.cleanScans(),
    },
    {
      name: "clean_scan",
      description: "Clean the scan identified by its numeric id.",
      method: "GET",
      path: "/clean/{scanId}",
      operationId: "CleanScanPage",
      inputSchema: scanIdInput,
      handler: async (input: unknown): Promise<ApiResponse> =>
        client.cleanScan(scanIdInput.parse(input).scanId),
    },
    {
      name: "get_findings",
      description: "Get the findings of a finished scan.",
      method: "GET",
      path: "/getfindings/{scanId}",
      operationId: "GetFindingPage",
      inputSchema: scanIdInput,
      handler: async (input: unknown): Promise<Finding[]> =>
        client.getFindings(scanIdInput.parse(input).scanId),
    },
    {
      name: "get_engine_info",
      description: "Return information about the engine.",
      method: "GET",
      path: "/info",
      operationId: "getInfoPage",
      inputSchema: noArgsInput,
      handler: async (): Promise<ApiResponse> => client.getInfo(),
    },
    {
      name: "get_liveness",
      description: "Return the liveness page.",
      method: "GET",
      path: "/liveness",
      operationId: "getLivenessPage",
      inputSchema: noArgsInput,
      handler: async (): Promise<unknown> => client.getLiveness(),
    },
    {
      name: "get_readiness",
      description: "Return the readiness page.",
      method: "GET",
      path: "/readiness",
      operationId: "getReadinessPage",
      inputSchema: noArgsInput,
      handler: async (): Promise<unknown> => client.getReadiness(),
    },
    {
      name: "reload_configuration",
      description: "Reload the engine configuration file.",
      method: "GET",
      path: "/reloadconfig",
      operationId: "reloadConfigurationPage",
      inputSchema: noArgsInput,
      handler: async (): Promise<ApiResponse> => client.reloadConfig(),
    },
    {
      name: "start_scan",
      description: "Start a new scan with assets and engine options.",
      method: "POST",
      path: "/startscan",
      operationId: "StartScanPage",
      inputSchema: startScanInput,
      handler: async (input: unknown): Promise<ApiResponse> => client.startScan(startScanInput.parse(input)),
    },
    {
      name: "get_all_scan_status",
      description: "Return the status of all current scans.",
      method: "GET",
      path: "/status",
      operationId: "StatusScansPage",
      inputSchema: noArgsInput,
      handler: async (): Promise<ApiResponse> => client.getStatus(),
    },
    {
      name: "get_scan_status",
      description: "Return the status of the scan identified by its numeric id.",
      method: "GET",
      path: "/status/{scanId}",
      operationId: "StatusScanPage",
      inputSchema: scanIdInput,
      handler: async (input: unknown): Promise<ApiResponse> =>
        client.getScanStatus(scanIdInput.parse(input).scanId),
    },
    {
      name: "stop_scan",
      description: "Stop the scan identified by its numeric id.",
      method: "GET",
      path: "/stop/{scanId}",
      operationId: "StopScanPage",
      inputSchema: scanIdInput,
      handler: async (input: unknown): Promise<ApiResponse> => client.stopScan(scanIdInput.parse(input).scanId),
    },
    {
      name: "stop_all_scans",
      description: "Stop all current scans.",
      method: "GET",
      path: "/stopscans",
      operationId: "StopScansPage",
      inputSchema: noArgsInput,
      handler: async (): Promise<ApiResponse> => client.stopScans(),
    },
    {
      name: "get_test_page",
      description: "Return the test page.",
      method: "GET",
      path: "/test",
      operationId: "getTestPage",
      inputSchema: noArgsInput,
      handler: async (): Promise<unknown> => client.getTestPage(),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new PatrowlEnginesClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new PatrowlEnginesClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
