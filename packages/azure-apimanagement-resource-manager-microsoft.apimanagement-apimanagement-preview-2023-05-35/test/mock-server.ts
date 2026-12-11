export interface CapturedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: URLSearchParams;
  readonly authorization: string | null;
  readonly contentType: string | null;
}

export interface MockPlan {
  status: number;
  body: string;
  headers: Record<string, string>;
}

export interface MockHandle {
  readonly baseUrl: string;
  readonly captured: CapturedRequest[];
  plan(response: Partial<MockPlan>): void;
  reset(): void;
  stop(): void;
}

export function startMockServer(): MockHandle {
  const captured: CapturedRequest[] = [];
  const plans: MockPlan[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      captured.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
      });
      const next = plans.shift() ?? { status: 200, body: "{}", headers: {} };
      return new Response(next.body, { status: next.status, headers: next.headers });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    captured,
    plan(response) {
      plans.push({
        status: response.status ?? 200,
        body: response.body ?? "",
        headers: response.headers ?? { "content-type": "application/json" },
      });
    },
    reset() {
      captured.length = 0;
      plans.length = 0;
    },
    stop() {
      server.stop(true);
    },
  };
}

export const COLLECTION = JSON.stringify({
  value: [
    { id: "/apis/pet", name: "pet", type: "api", api: { displayName: "Pet Store", path: "/pet" } },
  ],
  count: 1,
});
