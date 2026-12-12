import { z } from "zod";
import type { ClientOptions } from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  MAX_INPUT_DEPTH,
  MAX_INPUT_LENGTH,
  UPLOAD_SCHEMA,
  assemble,
  buildTool,
  buildUploadTool,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-openchannel.io-market-2.0.24-openapi/mcp-kit";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-openchannel.io-market-2.0.24-openapi/mcp-kit";
export { parseParams } from "@factory/core/kits/apisguru-apis-openchannel.io-market-2.0.24-openapi/op-rows";
export type {
  OpRow,
  ParamRow,
} from "@factory/core/kits/apisguru-apis-openchannel.io-market-2.0.24-openapi/op-rows";

/** Zod type re-exported so tool schemas stay typed without a runtime dependency. */
export type ZodSchema = z.ZodTypeAny;

export type { ClientOptions };
