import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

interface RecordedCall {
  readonly url: URL;
  readonly method: string;
}

type Responder = (call: number, url: URL) => Response | Promise<Response>;

function statefulFetch(responder: Responder): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET" });
    return responder(calls.length, url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hangUntilAborted(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    const fail = (): void => reject(new Error("aborted by timeout"));
    if (!signal) {
      reject(new Error("missing abort signal"));
      return;
    }
    if (signal.aborted) {
      fail();
      return;
    }
    signal.addEventListener("abort", fail, { once: true });
  });
}

const scope = { subscriptionId: "subid", resourceGroupName: "rg1", virtualNetworkName: "vnet1" };
const subnetScope = { ...scope, subnetName: "subnet1" };

describe("chaos: rate limits and transient outages", () => {
  test("429 honours Retry-After seconds before the retry", async () => {
    const { fetch, calls } = statefulFetch((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const started = performance.now();
    await expect(client.virtualNetworksList(scope)).resolves.toEqual({ value: [] });
    expect(performance.now() - started).toBeGreaterThanOrEqual(900);
    expect(calls).toHaveLength(2);
  });

  test("429 with an HTTP-date Retry-After falls back to exponential backoff", async () => {
    const { fetch, calls } = statefulFetch((call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 5 });
    const started = performance.now();
    await expect(client.virtualNetworksList(scope)).resolves.toEqual({ value: [] });
    expect(performance.now() - started).toBeLessThan(900);
    expect(calls).toHaveLength(2);
  });

  test("502, 503 and 504 outages are retried until the API recovers", async () => {
    const statuses = [502, 503, 504];
    const { fetch, calls } = statefulFetch((call) => {
      const status = statuses[call - 1];
      return status === undefined ? json({ name: "vnet1" }) : json({ message: "outage" }, status);
    });
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const vnet = await client.virtualNetworksGet(scope);
    expect(vnet.name).toBe("vnet1");
    expect(calls).toHaveLength(4);
  });

  test("504 exhaustion surfaces an ApiError carrying the body", async () => {
    const { fetch, calls } = statefulFetch(() => json({ message: "gateway timeout" }, 504));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.subnetsList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ message: "gateway timeout" });
    }
    expect(calls).toHaveLength(3);
  });

  test("429 exhaustion keeps the rate-limit status", async () => {
    const { fetch, calls } = statefulFetch(() => json({ message: "throttled" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.virtualNetworksListAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError && error.status === 429).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("500 server errors are not retried", async () => {
    const { fetch, calls } = statefulFetch(() => json({ message: "boom" }, 500));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.virtualNetworksList(scope)).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("network failures are retried and then succeed", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new TypeError("fetch failed: ECONNRESET");
      }
      return json({ value: [{ name: "vnet1" }] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.virtualNetworksList(scope);
    expect(result.value?.[0]?.name).toBe("vnet1");
    expect(attempt).toBe(2);
  });

  test("network failure exhaustion rethrows the transport error", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("fetch failed: ENOTFOUND");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.virtualNetworksList(scope)).rejects.toThrow("ENOTFOUND");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const client = new OrchidClient({
      fetch: (_input, init) => hangUntilAborted(init),
      timeoutMs: 10,
      maxRetries: 0,
    });
    const started = performance.now();
    await expect(client.virtualNetworksList(scope)).rejects.toThrow("aborted by timeout");
    expect(performance.now() - started).toBeGreaterThanOrEqual(5);
  });

  test("a timeout on the first attempt is retried on a fresh controller", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempt += 1;
      if (attempt === 1) {
        return hangUntilAborted(init);
      }
      return Promise.resolve(json({ value: [{ name: "recovered" }] }));
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 10, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.virtualNetworksList(scope);
    expect(result.value?.[0]?.name).toBe("recovered");
    expect(attempt).toBe(2);
  });

  test("the caller abort signal rejects the pending request", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({
      fetch: (_input, init) => {
        controller.abort();
        return hangUntilAborted(init);
      },
      timeoutMs: 1_000,
      maxRetries: 0,
    });
    await expect(
      client.virtualNetworksList(scope, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted by timeout");
  });

  test("a slow success below the timeout still resolves", async () => {
    const { fetch } = statefulFetch(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(() => resolve(json({ value: [] })), 5);
        })
    );
    const client = new OrchidClient({ fetch, timeoutMs: 500, maxRetries: 0 });
    await expect(client.virtualNetworksList(scope)).resolves.toEqual({ value: [] });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response raises ApiError 200", async () => {
    const { fetch } = statefulFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.virtualNetworksList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const { fetch } = statefulFetch(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.virtualNetworksList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("truncated JSON stream body is rejected", async () => {
    const { fetch } = statefulFetch(() => new Response('{"value": [', { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subnetsList(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("empty 204 resolve to undefined for DELETE", async () => {
    const { fetch, calls } = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.subnetsDelete(subnetScope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("empty 200 body resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.subnetsPrepareNetworkPolicies(subnetScope, { serviceName: "svc" })
    ).resolves.toBeUndefined();
  });

  test("202 accepted with no body resolves for create operations", async () => {
    const { fetch } = statefulFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.virtualNetworkPeeringsCreateOrUpdate(
        { ...scope, virtualNetworkPeeringName: "peer" },
        { properties: { allowForwardedTraffic: true } }
      )
    ).resolves.toBeUndefined();
  });

  test("JSON null body is preserved as null", async () => {
    const { fetch } = statefulFetch(() => json(null));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworksGet(scope)).resolves.toBeNull();
  });
});
