import type { CertificateContract } from "../src/client";

/** A request captured by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: URLSearchParams;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Mutable state of the mock server, shared with the test body. */
export interface MockState {
  readonly requests: RecordedRequest[];
  readonly certificates: Map<string, CertificateContract>;
  /** Number of 429 responses to emit before serving normally. */
  failNext: number;
  /** `Retry-After` header value used for those 429 responses. */
  retryAfter: string;
}

/** A running mock HTTP server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly state: MockState;
  stop(): void;
}

const SERVICE_SEGMENT = "Microsoft.ApiManagement";

function emptyMap(): Map<string, CertificateContract> {
  return new Map<string, CertificateContract>();
}

function notFound(): Response {
  return new Response(JSON.stringify({ error: { code: "ResourceNotFound", message: "missing" } }), {
    status: 404,
    headers: { "Content-Type": "application/json" },
  });
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function isCertificatePath(segments: readonly string[]): boolean {
  return (
    segments[0] === "subscriptions" &&
    segments[2] === "resourceGroups" &&
    segments[4] === "providers" &&
    segments[5] === SERVICE_SEGMENT &&
    segments[6] === "service" &&
    segments[8] === "workspaces" &&
    segments[10] === "certificates"
  );
}

/**
 * Start a stateful mock of the Azure API Management workspace certificates
 * service on an ephemeral port (`port: 0`).
 */
export function startMockServer(): MockServer {
  const state: MockState = {
    requests: [],
    certificates: emptyMap(),
    failNext: 0,
    retryAfter: "0",
  };

  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const method = request.method.toUpperCase();
      const body = method === "GET" || method === "HEAD" ? null : await request.text();
      state.requests.push({
        method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body: body && body.length > 0 ? body : null,
      });

      if (state.failNext > 0) {
        state.failNext -= 1;
        return jsonResponse({ error: { code: "TooManyRequests", message: "slow down" } }, 429, {
          "Retry-After": state.retryAfter,
        });
      }

      const segments = url.pathname.split("/").filter((part) => part.length > 0);
      if (!isCertificatePath(segments)) {
        return notFound();
      }

      const certificateId = segments[11];
      const refresh = segments[12] === "refreshSecret";

      if (certificateId === undefined) {
        if (method !== "GET") {
          return new Response("method not allowed", { status: 405 });
        }
        const values = [...state.certificates.values()];
        return jsonResponse({ count: values.length, value: values });
      }

      const existing = state.certificates.get(certificateId);

      if (refresh) {
        if (method !== "POST") {
          return new Response("method not allowed", { status: 405 });
        }
        if (!existing) {
          return notFound();
        }
        return jsonResponse(existing, 200, { ETag: "\"refresh-1\"" });
      }

      if (method === "HEAD") {
        if (!existing) {
          return notFound();
        }
        return new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } });
      }
      if (method === "GET") {
        return existing ? jsonResponse(existing, 200, { ETag: "\"etag-1\"" }) : notFound();
      }
      if (method === "PUT") {
        const parsed = body ? (JSON.parse(body) as { properties?: CertificateContract["properties"] }) : {};
        const stored: CertificateContract = {
          id: `/subscriptions/x/certificates/${certificateId}`,
          name: certificateId,
          type: "Microsoft.ApiManagement/service/workspaces/certificates",
          properties: parsed.properties ?? {
            subject: "CN=unknown",
            thumbprint: "0",
            expirationDate: "2030-01-01T00:00:00Z",
          },
        };
        state.certificates.set(certificateId, stored);
        return jsonResponse(stored, 201, { ETag: "\"etag-2\"" });
      }
      if (method === "DELETE") {
        if (!request.headers.get("If-Match")) {
          return new Response("If-Match required", { status: 400 });
        }
        state.certificates.delete(certificateId);
        return new Response(null, { status: 204 });
      }
      return new Response("method not allowed", { status: 405 });
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    state,
    stop: () => {
      server.stop(true);
    },
  };
}
