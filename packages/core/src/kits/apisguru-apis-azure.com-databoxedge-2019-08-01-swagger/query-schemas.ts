/**
 * Query-parameter schema helpers of the MCP tool catalogue.
 *
 * The catalogue in `./mcp` generates each tool's strict input schema from the
 * path template of its route, adding the OData `$filter` / `$expand` query
 * parameters only for the operations that declare them. This module is the
 * stable import point for those helpers.
 */
export { describeOperation, toolNameOf, toolSchemaFor } from "./mcp";
