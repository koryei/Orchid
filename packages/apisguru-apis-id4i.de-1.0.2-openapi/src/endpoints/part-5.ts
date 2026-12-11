/**
 * Endpoint table, part 5: reserved for spec extensions.
 *
 * The ID4i 1.0.2 specification has no operations beyond those in parts 1-4, so
 * this part is intentionally empty. It exists so that new spec revisions can be
 * appended without touching the client or the MCP server.
 */
import type { EndpointRow } from "../client";

export const PART_5: readonly EndpointRow[] = [];
