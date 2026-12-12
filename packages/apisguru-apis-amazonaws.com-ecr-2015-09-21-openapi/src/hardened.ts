/**
 * Hardened view of the MCP tool table.
 *
 * Every tool is wrapped with a bounded input schema (depth/node budget), a
 * prototype-pollution sanitiser and an error path that redacts credentials.
 */
export {
  HARDENED_MCP_TOOLS,
  callHardenedTool,
  findHardenedTool,
  hardenTool,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/hardened";
