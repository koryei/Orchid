import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type AppServiceCertificateOrder,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Handler = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

function mockFetch(handler: Handler): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const ORDER: AppServiceCertificateOrder = {
  name: "order",
  location: "westus",
  properties: { provisioningState: "Succeeded" },
};

const POS = { subscriptionId: "sub", resourceGroupName: "rg", certificateOrderName: "order" };

/** Fetch that never settles until the caller or the client timeout aborts it. */
function hang(reason: string): Handler {
  return (_url, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        return;
      }
      if (signal.aborted) {
        reject(new Error(reason));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error(reason)), { once: true });
    });
}

function truncatedStream(): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"value":['));
      controller.error(new Error("truncated stream"));
    },
  });
  return new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });
}

describe("chaos: 429 rate limiting", () => {
  test("honours a numeric Retry-After before retrying", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "1" }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = Date.now();
    await expect(client.getOrder(POS)).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("caps an absurd Retry-After at two seconds", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "3600" }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await expect(client.getOrder(POS)).resolves.toEqual(ORDER);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
    expect(elapsed).toBeLessThan(6_000);
  });

  test("falls back to exponential base delay without Retry-After", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "TooManyRequests" } }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 20, maxRetries: 2 });
    const started = Date.now();
    const error = await client.getOrder(POS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(calls).toHaveLength(3);
    expect(Date.now() - started).toBeGreaterThanOrEqual(50);
  });

  test("exhausted rate limits keep the server error body", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "TooManyRequests", message: "quota" } }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 });
    const error = await client.listOrders({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toEqual({ error: { code: "TooManyRequests", message: "quota" } });
    }
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json({}, 502) : json(ORDER)));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOrder(POS)).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 storm until retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOrder(POS)).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? new Response(null, { status: 504 }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getOrder(POS)).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 500 server error", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Internal" } }, 500));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getOrder(POS)).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("mixed 502 then 429 then success applies each backoff", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json({}, 502);
      }
      if (call === 2) {
        return json({}, 429, { "Retry-After": "0" });
      }
      return json(ORDER);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 2, maxRetries: 3 });
    await expect(client.getOrder(POS)).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("per-request timeout aborts a hanging request", async () => {
    const { fetch } = mockFetch(hang("timed out"));
    const client = new OrchidClient({ fetch, timeoutMs: 15, maxRetries: 0 });
    await expect(client.getOrder(POS)).rejects.toThrow("timed out");
  });

  test("timeout retries and then gives up", async () => {
    const { fetch, calls } = mockFetch(hang("timed out"));
    const client = new OrchidClient({ fetch, timeoutMs: 10, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getOrder(POS)).rejects.toThrow("timed out");
    expect(calls).toHaveLength(2);
  });

  test("caller abort stops the request and every further retry", async () => {
    const { fetch, calls } = mockFetch(hang("aborted by caller"));
    const controller = new AbortController();
    const client = new OrchidClient({ fetch, timeoutMs: 5_000, baseDelayMs: 1, maxRetries: 3 });
    const pending = client.getOrder(POS, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow("aborted by caller");
    expect(calls).toHaveLength(1);
  });

  test("an already aborted caller signal performs no request", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOrder(POS, { signal: controller.signal })).rejects.toThrow("aborted before dispatch");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is rejected without retrying", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOrder(POS)).rejects.toThrow("Malformed JSON response");
    expect(calls).toHaveLength(1);
  });

  test("truncated stream body is retried and then surfaced", async () => {
    const { fetch, calls } = mockFetch(() => truncatedStream());
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getOrder(POS)).rejects.toThrow("truncated stream");
    expect(calls).toHaveLength(2);
  });

  test("retryable failure with a non-JSON body keeps the raw text", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad gateway</html>", { status: 503 }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 });
    const error = await client.getOrder(POS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 body resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteCertificate({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        certificateOrderName: "order",
        name: "cert",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("empty 200 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.resendEmail(POS)).resolves.toBeUndefined();
  });
});

describe("chaos: transport failures", () => {
  test("network error is retried and then succeeds", async () => {
    let attempts = 0;
    const fetch: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("ECONNRESET");
      }
      return json(ORDER);
    };
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOrder(POS)).resolves.toEqual(ORDER);
    expect(attempts).toBe(2);
  });

  test("network errors stop after maxRetries", async () => {
    let attempts = 0;
    const fetch: FetchLike = async () => {
      attempts += 1;
      throw new Error("ECONNREFUSED");
    };
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOrder(POS)).rejects.toThrow("ECONNREFUSED");
    expect(attempts).toBe(3);
  });

  test("pagination nextLink is preserved verbatim", async () => {
    const collection = { value: [ORDER], nextLink: "https://management.azure.com/next?page=2" };
    const { fetch } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    await expect(
      client.listOrdersByResourceGroup({ subscriptionId: "s", resourceGroupName: "rg" })
    ).resolves.toEqual(collection);
  });
});

describe("chaos: MCP dispatch", () => {
  test("MCP tool reports an exhausted 503 as an error result", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("certificate_orders_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tool reports a timeout without hanging", async () => {
    const { fetch } = mockFetch(hang("timed out"));
    const server = createMcpServer(new OrchidClient({ fetch, timeoutMs: 15, maxRetries: 0 }));
    const result = await server.callTool("certificate_orders_list", { subscriptionId: "s" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("MCP server isolates concurrent tool failures", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/certificateOrders") ? json({ value: [] }) : json({}, 502)
    );
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const results = await Promise.all([
      server.callTool("certificate_orders_list", { subscriptionId: "s" }),
      server.callTool("certificate_orders_get", {
        subscriptionId: "s",
        resourceGroupName: "rg",
        certificateOrderName: "o",
      }),
      server.callTool("certificate_orders_list", { subscriptionId: "s" }),
    ]);
    expect(results[0]?.isError).toBeUndefined();
    expect(results[1]?.isError).toBe(true);
    expect(results[2]?.isError).toBeUndefined();
  });
});
