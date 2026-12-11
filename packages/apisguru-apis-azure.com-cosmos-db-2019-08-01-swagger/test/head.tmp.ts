/**
 * Stateful mock HTTP server for the Cosmos DB SDK test suite.
 *
 * Records every request so tests can assert on method, path, query and auth,
 * and answers a few routes with non-200 or empty-body responses.
 */

export interface RecordedRequest {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
}

export interface MockServer {
  baseUrl: string;
  recorded: RecordedRequest[];
  stop(): void;
}

/** Start the mock server on an ephemeral port (0). */
export function startMockServer(): MockServer {
  const recorded: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
      });
      if (url.pathname.endsWith("/operations")) {
        return Response.json({ value: [{ name: "Microsoft.DocumentDB/databaseAccounts/read" }] });
      }
      if (url.pathname.endsWith("/usages")) {
        return Response.json({ value: [{ currentValue: 0, limit: 1024, unit: "Bytes" }] });
      }
      if (url.pathname.endsWith("/listKeys")) {
        return Response.json({ primaryMasterKey: "primary" });
      }
      if (url.pathname.endsWith("/failoverPriorityChange")) {
        return new Response("", { status: 429, headers: { "Retry-After": "0" } });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200 });
      }
      return Response.json({ id: url.pathname, kind: "GlobalDocumentDB" });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    recorded,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Most recent recorded request, if any. */
export function last(recorded: readonly RecordedRequest[]): RecordedRequest | undefined {
  return recorded[recorded.length - 1];
}
