/**
 * Defensive primitives shared by the zero-dependency SDK transport and the
 * semantic MCP server, re-exported from the shared `@factory/core` kit.
 *
 * Every check is iterative and uses only linear-time regular expressions, so
 * hostile input cannot trigger catastrophic backtracking, unbounded recursion,
 * or stack exhaustion.
 */
export * from "@factory/core/kits/apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger/guards";
