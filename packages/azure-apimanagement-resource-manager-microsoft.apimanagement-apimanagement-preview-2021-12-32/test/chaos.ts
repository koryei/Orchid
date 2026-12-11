import type { FetchLike } from "../src/client";

/** One recorded request observed by the mock server. */
export interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
  readonly at: number;
}

/** Scripted reply produced by a chaos scenario for a single request. */
export type Reply =
  | { readonly kind: "response"; readonly response: Response }
  | { readonly kind: "network-error"; readonly message: string }
  | { readonly kind: "hang" };

/** JSON helper that mirrors Azure's `application/json` payloads. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Azure-style error envelope. */
export function azureError(code: string, message: string, status: number): Response {
  return json({ error: { code, message } }, status);
}

/** Deterministic stateful mock HTTP server: behaviour can change per request. */
export class ChaosServer {
  readonly calls: Recorded[] = [];
  readonly fetch: FetchLike;
  private readonly script: (call: number, request: Recorded) => Reply;

  constructor(script: (call: number, request: Recorded) => Reply) {
    this.script = script;
    this.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const request: Recorded = {
        url,
        method: init?.method ?? "GET",
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : null,
        at: Date.now(),
      };
      this.calls.push(request);
      const reply = this.script(this.calls.length, request);
      if (reply.kind === "network-error") {
        throw new Error(reply.message);
      }
      if (reply.kind === "hang") {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")));
        });
      }
      return reply.response;
    };
  }

  get count(): number {
    return this.calls.length;
  }
}

/** Reply helper: a normal JSON response. */
export function ok(body: unknown, headers: Record<string, string> = {}): Reply {
  return { kind: "response", response: json(body, 200, headers) };
}

/** Reply helper: a response with an explicit status. */
export function status(code: number, body: unknown, headers: Record<string, string> = {}): Reply {
  return { kind: "response", response: json(body, code, headers) };
}

/** Reply helper: a raw text response. */
export function raw(text: string, code = 200): Reply {
  return { kind: "response", response: new Response(text, { status: code }) };
}

/** Reply helper: an empty body response (204 No Content). */
export function noContent(): Reply {
  return { kind: "response", response: new Response(null, { status: 204 }) };
}

/** Reply helper: the transport fails. */
export function networkError(message = "socket hang up"): Reply {
  return { kind: "network-error", message };
}

/** Reply helper: the server never answers (until aborted). */
export function hang(): Reply {
  return { kind: "hang" };
}
