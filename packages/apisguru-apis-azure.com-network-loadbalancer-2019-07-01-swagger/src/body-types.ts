/**
 * JSON payload types shared by the SDK client and its MCP server.
 *
 * The concrete definitions live in `./client`; this module is the stable
 * import surface for consumers that only need the JSON payload types.
 */

export type { JsonObject, JsonValue } from "./client";
