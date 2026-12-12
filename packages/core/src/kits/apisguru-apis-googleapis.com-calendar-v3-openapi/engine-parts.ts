/**
 * Request-building pieces of the Google Calendar SDK engine that are not part
 * of the public helper surface.
 */
import { ApiError } from "./helpers";
import { BODY_KEYS, queryName } from "./routes";
import type { QueryValue } from "./params";

/**
 * Build the query object of one call: every parameter that is not a request
 * body field, with `oauthToken` mapped to its wire name `oauth_token`.
 */
export function queryOf(params: Record<string, unknown>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (BODY_KEYS.includes(key)) {
      continue;
    }
    query[queryName(key)] = value as QueryValue;
  }
  return query;
}

/** Read a response body, aborting once it exceeds `limit` bytes. */
export async function readLimitedBody(response: Response, limit: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    return "";
  }
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      total += chunk.value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new ApiError("Response body exceeds size limit", response.status, undefined);
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  return text + decoder.decode();
}
