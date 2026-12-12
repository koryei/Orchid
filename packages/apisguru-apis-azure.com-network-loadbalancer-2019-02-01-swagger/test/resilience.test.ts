import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
  type LoadBalancerListResult,
} from "../src/client";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Handler = (
  call: number,
  url: URL,
  init: RequestInit | undefined
) => Response | Promise<Response>;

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
    return handler(calls.length, url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hang(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener(
      "abort",
      () => reject(new Error("aborted by client")),
      { once: true }
    );
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const BASE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  loadBalancerName: "lb",
};

const LIST: LoadBalancerListResult = { value: [{ name: "lb", location: "westus" }] };

describe("timeouts and cancellation", () => {
  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const { fetch } = mockFetch((_call, _url, init) => hang(init));
    const client = new OrchidClient({ fetch, timeoutMs: 20, maxRetries: 0 });
    await expect(client.loadBalancers.list(BASE)).rejects.toThrow("Request timed out after 20ms");
  });

  test("a timeout is retried and can then succeed", async () => {
    const { fetch, calls } = mockFetch((call, _url, init) =>
      call === 1 ? hang(init) : json(LIST)
    );
    const client = new OrchidClient({ fetch, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    expect(calls).toHaveLength(2);
  });

  test("the caller signal aborts an in-flight request and is not retried", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch((_call, _url, init) => {
      setTimeout(() => controller.abort(), 5);
      return hang(init);
    });
    const client = new OrchidClient({ fetch, timeoutMs: 5_000, maxRetries: 3 });
    await expect(
      client.loadBalancers.list({ ...BASE, signal: controller.signal })
    ).rejects.toThrow("The operation was aborted");
    expect(calls).toHaveLength(1);
  });

  test("the caller signal aborts the retry backoff", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => json({}, 429, { "Retry-After": "1" }));
    setTimeout(() => controller.abort(), 10);
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const started = Date.now();
    await expect(
      client.loadBalancers.list({ ...BASE, signal: controller.signal })
    ).rejects.toThrow("The operation was aborted");
    expect(Date.now() - started).toBeLessThan(900);
    expect(calls).toHaveLength(1);
  });

  test("an already aborted signal makes no HTTP call", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    await expect(
      client.loadBalancers.list({ ...BASE, signal: controller.signal })
    ).rejects.toThrow("The operation was aborted");
    expect(calls).toHaveLength(0);
  });

  test("a slow but in-budget response is not aborted", async () => {
    const { fetch } = mockFetch(async () => {
      await delay(5);
      return json(LIST);
    });
    const client = new OrchidClient({ fetch, timeoutMs: 500 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
  });

  test("the timeout timer does not leak into a later retry", async () => {
    const { fetch, calls } = mockFetch((call, _url, init) =>
      call === 1 ? hang(init) : json(LIST)
    );
    const client = new OrchidClient({ fetch, timeoutMs: 20, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancers.list(BASE)).resolves.toEqual(LIST);
    await delay(40);
    expect(calls).toHaveLength(2);
  });
});

describe("malformed and empty payloads", () => {
  test("malformed JSON on 200 is rejected", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.loadBalancers.list(BASE)).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps the raw text as the body", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.loadBalancers.list(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 DELETE returns a status envelope without a body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancers.delete(BASE);
    expect(result.status).toBe(204);
    expect(result.body).toBeUndefined();
    expect(result.headers["content-type"]).toBeUndefined();
  });

  test("a 202 DELETE with a JSON body returns the parsed body", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(JSON.stringify({ status: "Accepted" }), {
          status: 202,
          headers: { "Content-Type": "application/json", Location: "https://poll.example" },
        })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.inboundNatRules.delete({ ...BASE, inboundNatRuleName: "nat" });
    expect(result.status).toBe(202);
    expect(result.body).toEqual({ status: "Accepted" });
    expect(result.headers.location).toBe("https://poll.example");
  });

  test("a DELETE retried after 503 still returns the empty envelope", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({}, 503) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.loadBalancers.delete(BASE);
    expect(result.status).toBe(204);
    expect(calls).toHaveLength(2);
  });

  test("an empty 200 body decodes to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.loadBalancers.get(BASE)).resolves.toBeUndefined();
  });

  test("an empty 204 on a GET is treated as a missing body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.probes.get({ ...BASE, probeName: "probe" })).resolves.toBeUndefined();
  });

  test("a JSON null body decodes to null", async () => {
    const { fetch } = mockFetch(() => new Response("null", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.probes.get({ ...BASE, probeName: "probe" })).resolves.toBeNull();
  });
});
