/**
 * Input-hardening helpers shared by the semantic MCP layer (re-exported from
 * `@factory/core`).
 */
export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_INPUT_STRING,
  assertSafeInput,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/guards";
