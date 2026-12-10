/** A JSON value as accepted or returned by the search service. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** A JSON object describing a service resource. */
export type Resource = { [key: string]: Json };

/** Request payload for `POST /indexes('{indexName}')/search.analyze`. */
export interface AnalyzeRequest {
  text: string;
  analyzer?: string;
  tokenizer?: string;
  tokenFilters?: string[];
  charFilters?: string[];
}

/** Any value this SDK is able to send as a JSON request body. */
export type RequestBody = Json | AnalyzeRequest;

/** Serializes a request body to its JSON wire representation. */
export function serializeBody(body: RequestBody): string {
  return JSON.stringify(body);
}
