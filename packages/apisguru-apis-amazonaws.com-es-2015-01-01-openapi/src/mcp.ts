import { createClient } from "./client";
import type { ElasticsearchServiceClient } from "./client";
import { createTools } from "./mcp-factory";
import type { MCPTool } from "./mcp-factory";

export * from "./mcp-factory";

let activeClient: ElasticsearchServiceClient | undefined;

/** Bind the client used by the exported MCP tool handlers. */
export function setMCPClient(client: ElasticsearchServiceClient): void {
  activeClient = client;
}

function resolveClient(): ElasticsearchServiceClient {
  if (activeClient !== undefined) return activeClient;
  const baseUrl = process.env["ORCHID_MCP_BASE_URL"];
  if (baseUrl === undefined || baseUrl.length === 0) {
    throw new Error("no MCP client configured: call setMCPClient or set ORCHID_MCP_BASE_URL");
  }
  activeClient = createClient({ baseUrl });
  return activeClient;
}

/** Every semantic MCP tool, one per OpenAPI operation. */
export const MCP_TOOLS: MCPTool[] = createTools(resolveClient);
