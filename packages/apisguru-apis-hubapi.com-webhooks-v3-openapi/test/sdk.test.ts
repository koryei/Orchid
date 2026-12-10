import { describe, expect, it } from "bun:test";
import { ApiError, SDK_ENDPOINTS, WebhooksClient, createClient } from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const settingsBody = {
  createdAt: "2020-01-24T16:27:59Z",
  targetUrl: "https://www.example.com/hubspot/target",
  throttling: { maxConcurrentRequests: 10, period: "SECONDLY" },
  updatedAt: "2020-01-24T16:32:43Z",
};

const subscriptionBody = {
  active: true,
  createdAt: "2020-01-24T16:27:59Z",
  eventType: "contact.propertyChange",
  id: "42",
  propertyName: "email",
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys.sort()).toEqual(
      [
        "DELETE /webhooks/v3/{appId}/settings",
        "DELETE /webhooks/v3/{appId}/subscriptions/{subscriptionId}",
        "GET /webhooks/v3/{appId}/settings",
        "GET /webhooks/v3/{appId}/subscriptions",
        "GET /webhooks/v3/{appId}/subscriptions/{subscriptionId}",
        "PATCH /webhooks/v3/{appId}/subscriptions/{subscriptionId}",
        "POST /webhooks/v3/{appId}/subscriptions",
        "POST /webhooks/v3/{appId}/subscriptions/batch/update",
        "PUT /webhooks/v3/{appId}/settings",
      ].sort(),
    );
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("WebhooksClient", () => {
  it("gets settings with the appId path param and hapikey query param", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(settingsBody));
    const client = createClient({
      baseUrl: "https://api.example.test",
      apiKey: "secret-key",
      fetch,
    });

    const settings = await client.getSettings(123);

    expect(settings.throttling.period).toBe("SECONDLY");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://api.example.test/webhooks/v3/123/settings?hapikey=secret-key");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  it("awaits an async api key provider for each request", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse(settingsBody));
    const client = new WebhooksClient({
      baseUrl: "https://api.example.test",
      apiKey: async () => {
        issued += 1;
        return `key-${issued}`;
      },
      fetch,
    });

    await client.getSettings(7);

    expect(issued).toBe(1);
    expect(calls[0]?.url).toBe("https://api.example.test/webhooks/v3/7/settings?hapikey=key-1");
  });

  it("configures settings with a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(settingsBody));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    await client.configureSettings(9, {
      targetUrl: "https://www.example.com/hubspot/target",
      throttling: { maxConcurrentRequests: 10, period: "ROLLING_MINUTE" },
    });

    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.example.test/webhooks/v3/9/settings");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      targetUrl: "https://www.example.com/hubspot/target",
      throttling: { maxConcurrentRequests: 10, period: "ROLLING_MINUTE" },
    });
  });

  it("clears settings and resolves on 204 no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const result = await client.clearSettings(9);

    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.example.test/webhooks/v3/9/settings");
  });

  it("creates a subscription and returns the created resource", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(subscriptionBody, { status: 201 }));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const created = await client.createSubscription(3, {
      active: true,
      eventType: "contact.propertyChange",
      propertyName: "email",
    });

    expect(created.id).toBe("42");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      active: true,
      eventType: "contact.propertyChange",
      propertyName: "email",
    });
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ message: "unavailable" }), { status: 503 })
        : jsonResponse({ results: [] }),
    );
    const client = createClient({ baseUrl: "https://api.example.test", fetch, baseDelayMs: 1 });

    const list = await client.getSubscriptions(1);

    expect(list.results).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({
            completedAt: "2020-01-24T16:32:43Z",
            results: [],
            startedAt: "2020-01-24T16:32:43Z",
            status: "COMPLETE",
          }),
    );
    const client = createClient({ baseUrl: "https://api.example.test", fetch, baseDelayMs: 1 });

    const batch = await client.updateSubscriptionsBatch(5, { inputs: [{ active: false, id: 11 }] });

    expect(batch.status).toBe("COMPLETE");
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(
          JSON.stringify({ category: "VALIDATION_ERROR", correlationId: "c-1", message: "bad appId" }),
          { status: 400 },
        ),
    );
    const client = createClient({ baseUrl: "https://api.example.test", fetch, baseDelayMs: 1 });

    const error = await client.getSubscription(1, 2).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).message).toBe("bad appId");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://api.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.getSettings(1).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://api.example.test" });

    const error = await client.getSettings(1).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("requires every path parameter declared by the endpoint", async () => {
    const client = createClient({ baseUrl: "https://api.example.test" });
    const endpoint = SDK_ENDPOINTS.find((e) => e.path.endsWith("/settings"));
    expect(endpoint).toBeDefined();
    const error = await client
      .request(endpoint as (typeof SDK_ENDPOINTS)[number], {})
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Missing required path parameter");
  });
});
