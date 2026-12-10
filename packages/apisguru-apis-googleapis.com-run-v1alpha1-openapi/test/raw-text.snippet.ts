/**
 * Response factories shared by the Cloud Run Admin API test suites.
 *
 * Kept separate from the suites so both the SDK and MCP tests can build the
 * exact HTTP responses they assert on, including non-JSON payloads that the
 * client must return verbatim.
 */

/** A JSON response with the given body and status code. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** A `200` response whose body is not JSON, to prove the client returns raw text. */
export function rawTextResponse(text: string): Response {
  return new Response(text, { status: 200, headers: { "Content-Type": "text/plain" } });
}

/** A `429` response carrying the given `Retry-After` header value. */
export function throttledResponse(retryAfter: string): Response {
  return new Response("slow down", { status: 429, headers: { "Retry-After": retryAfter } });
}

/** A `404` response in the Google RPC error envelope used by Cloud Run. */
export function notFoundResponse(message: string): Response {
  return jsonResponse({ error: { code: 404, message } }, 404);
}
