/**
 * Bounded Zod schemas for the MCP server.
 *
 * Every tool schema is wrapped so that oversized or deeply nested payloads are
 * rejected before a parser walks them.
 */
export { bounded } from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/schema";
