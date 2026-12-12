/**
 * MCP catalogue of the Azure Container Registry API: every table row becomes
 * one semantic tool whose strict input schema is generated from the row.
 */
import { assembleServer, type ToolServer } from "../../mcp-kit";
import { buildTool, type ToolSpec } from "./tooling";
import { schemaFor } from "./fields";
import { ROWS, type Row } from "./rows";

/** Name advertised by the Container Registry MCP server. */
export const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-2017-10-01-swagger";
/** Version advertised by the Container Registry MCP server. */
export const SERVER_VERSION = "0.0.1";

/** Builds the tool catalogue of one client instance. */
export function catalogue(client: object): readonly ToolSpec[] {
  return ROWS.map((row: Row) => buildTool(row, schemaFor(row), client));
}

/** Builds the semantic MCP server of one client instance. */
export function server(client: object): ToolServer {
  return assembleServer(SERVER_NAME, SERVER_VERSION, catalogue(client));
}
