/**
 * Semantic MCP server for the AWS Comprehend Medical API (2018-10-30).
 *
 * The tool catalogue is generated from the endpoint table in `@factory/core`;
 * this module binds it to the package client.
 */
import { ComprehendMedicalClient } from "./client";
import {
  MCP_TOOLS,
  callTool,
  findTool,
  getSharedClient,
  listTools,
  setClientFactory,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/mcp";

export type { McpTool } from "@factory/core/kits/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/mcp";

setClientFactory(() => new ComprehendMedicalClient());

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools };
