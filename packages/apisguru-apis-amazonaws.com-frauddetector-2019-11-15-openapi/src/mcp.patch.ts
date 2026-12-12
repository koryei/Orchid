/**
 * Pagination helpers shared by the SDK and the MCP tool layer.
 *
 * Amazon Fraud Detector declares `maxResults` and `nextToken` as query-string
 * parameters on its paginated operations, while every other field travels in
 * the AWS JSON 1.1 request body.
 */
import { awsPickQueryParams } from "@factory/core/aws-json-kit";
import { QUERY_PARAM_NAMES, type QueryParams } from "./client";

export { QUERY_PARAM_NAMES };

/** Extracts the declared query parameters from an already validated input. */
export function toQueryParams(input: Readonly<Record<string, unknown>>): QueryParams | undefined {
  return awsPickQueryParams(input, QUERY_PARAM_NAMES);
}
