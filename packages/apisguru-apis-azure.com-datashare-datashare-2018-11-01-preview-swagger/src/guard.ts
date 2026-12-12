/**
 * Bounded-input guard of the DataShare MCP server.
 *
 * The limits and the iterative walker live in the shared `@factory/core` kit;
 * this module re-exports them for the package's MCP server and tests.
 */
export {
  INPUT_LIMITS,
  assertBoundedInput,
  boundedSchema,
  findInputViolation,
} from "@factory/core/kits/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/input-guard";
