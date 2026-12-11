/**
 * Shared tail of the SDK: the error type used by the client, the MCP server and
 * every caller that inspects a failed request.
 *
 * Keeping it in its own module lets `client.ts` stay focused on the route table
 * and the HTTP transport, and it is re-exported from `client.ts` so the public
 * surface stays a single import.
 */

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}
