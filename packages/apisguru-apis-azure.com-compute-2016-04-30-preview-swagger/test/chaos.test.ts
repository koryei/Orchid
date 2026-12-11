import { describe, expect, test } from "bun:test";
import {
  AbortError,
  ApiError,
  ComputeClient,
  OPERATIONS,
  SDK_ENDPOINTS,
  TimeoutError,
  createClient,
  type FetchLike,
} from "../src/client";
import { OAuthError, OAuthTokenManager } from "../src/oauth";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

interface Harness {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(handler: Responder): Harness {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-chaos";
const VM_PATH = { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, vmName: "vm-1" };

describe("429 rate limiting and Retry-After backoff", () => {
  test("retries 429 with numeric Retry-After then succeeds", async () => {
    const harness = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ name: "vm-1" })
    );
    const client = new ComputeClient({ fetch: harness.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.data("VirtualMachines_Get", { path: VM_PATH });
    expect(result).toEqual({ name: "vm-1" });
    expect(harness.calls).toHaveLength(2);
  });

  test("honours an HTTP-date Retry-After header", async () => {
    const future = new Date(Date.now() + 5).toUTCString();
    const harness = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": future }) : json({ ok: true })
    );
    const client = new ComputeClient({ fetch: harness.fetch, maxRetryAfterMs: 10, maxRetries: 2 });
    const started = Date.now();
    await expect(client.request("Images_List", { path: { subscriptionId: SUBSCRIPTION } })).resolves.toMatchObject({
      status: 200,
    });
    expect(harness.calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("caps Retry-After at maxRetryAfterMs instead of sleeping for hours", async () => {
    const harness = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "3600" }) : json([])
    );
    const client = new ComputeClient({ fetch: harness.fetch, maxRetryAfterMs: 5, maxRetries: 1 });
    const started = Date.now();
    await client.request("VirtualMachines_ListAll", { path: { subscriptionId: SUBSCRIPTION } });
    expect(Date.now() - started).toBeLessThan(2000);
    expect(harness.calls).toHaveLength(2);
  });

  test("exposes ApiError with status and body once 429 retries are exhausted", async () => {
    const harness = mockFetch(() => json({ message: "still throttled" }, 429, { "Retry-After": "0" }));
    const client = new ComputeClient({ fetch: harness.fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client
      .request("Usage_List", { path: { subscriptionId: SUBSCRIPTION, location: "westus" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "still throttled" });
    }
    expect(harness.calls).toHaveLength(3);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    const harness = mockFetch((_url, _init, call) =>
      call < 3 ? json({ message: "throttled" }, 429) : json({ value: [] })
    );
    const client = new ComputeClient({ fetch: harness.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.request("AvailabilitySets_List", {
        path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP },
      })
    ).resolves.toMatchObject({ status: 200 });
    expect(harness.calls).toHaveLength(3);
  });
});

describe("502/503/504 transient outage retries", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} once then recovers`, async () => {
      const harness = mockFetch((_url, _init, call) =>
        call === 1 ? json({ message: `upstream ${status}` }, status) : json({ value: [{ name: "as1" }] })
      );
      const client = new ComputeClient({ fetch: harness.fetch, baseDelayMs: 1, maxRetries: 2 });
      await expect(
        client.request("AvailabilitySets_Get", {
          path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, availabilitySetName: "as1" },
        })
      ).resolves.toMatchObject({ status: 200 });
      expect(harness.calls).toHaveLength(2);
    });
  }

  test("does not retry non-retryable 400 responses", async () => {
    const harness = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new ComputeClient({ fetch: harness.fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client
      .request("Images_Get", {
        path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, imageName: "img" },
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(harness.calls).toHaveLength(1);
  });

  test("retries network rejections and then surfaces the last failure", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new TypeError("fetch failed");
      }
      return json({ ok: true });
    };
    const client = new ComputeClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.request("VirtualMachineSizes_List", {
        path: { subscriptionId: SUBSCRIPTION, location: "westus" },
      })
    ).resolves.toMatchObject({ status: 200 });

    const alwaysFails: FetchLike = async () => {
      throw new TypeError("socket hang up");
    };
    const failing = new ComputeClient({ fetch: alwaysFails, baseDelayMs: 1, maxRetries: 1 });
    await expect(
      failing.request("VirtualMachineSizes_List", {
        path: { subscriptionId: SUBSCRIPTION, location: "westus" },
      })
    ).rejects.toThrow("socket hang up");
  });
});

describe("AbortController timeouts and caller cancellation", () => {
  test("aborts a hung request after timeoutMs and raises TimeoutError", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          return;
        }
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true });
      });
    const client = new ComputeClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(
      client.request("VirtualMachines_List", {
        path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP },
      })
    ).rejects.toThrow(TimeoutError);
  });

  test("retries after a timeout when retries remain", async () => {
    let attempts = 0;
    const flaky: FetchLike = (_input, init) => {
      attempts += 1;
      if (attempts === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), {
            once: true,
          });
        });
      }
      return Promise.resolve(json({ value: [] }));
    };
    const client = new ComputeClient({ fetch: flaky, timeoutMs: 5, baseDelayMs: 1, maxRetries: 1 });
    await expect(
      client.request("VirtualMachineScaleSets_List", {
        path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP },
      })
    ).resolves.toMatchObject({ status: 200 });
    expect(attempts).toBe(2);
  });

  test("caller abort is never retried and rejects with AbortError", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), {
          once: true,
        });
      });
    };
    const client = new ComputeClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 3 });
    const pending = client.request("Images_ListByResourceGroup", {
      path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP },
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 1);
    await expect(pending).rejects.toThrow(AbortError);
    expect(calls).toBe(1);
  });

  test("pre-aborted signal short-circuits before any network call", async () => {
    const controller = new AbortController();
    controller.abort();
    const harness = mockFetch(() => json({}));
    const client = new ComputeClient({ fetch: harness.fetch });
    await expect(
      client.request("Usage_List", {
        path: { subscriptionId: SUBSCRIPTION, location: "westus" },
        signal: controller.signal,
      })
    ).rejects.toThrow(AbortError);
    expect(harness.calls).toHaveLength(0);
  });
});

describe("malformed and empty payloads", () => {
  test("rejects malformed JSON on a 2xx response", async () => {
    const harness = mockFetch(() => new Response('{"value":[', { status: 200 }));
    const client = new ComputeClient({ fetch: harness.fetch, maxRetries: 0 });
    await expect(
      client.request("Images_List", { path: { subscriptionId: SUBSCRIPTION } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text body when an error response is not JSON", async () => {
    const harness = mockFetch(() => new Response("<html>gateway error</html>", { status: 500 }));
    const client = new ComputeClient({ fetch: harness.fetch, maxRetries: 0 });
    const error = await client
      .request("Images_List", { path: { subscriptionId: SUBSCRIPTION } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway error</html>");
    }
  });

  test("treats an empty 204 body as undefined data", async () => {
    const harness = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ComputeClient({ fetch: harness.fetch });
    const response = await client.request("VirtualMachines_Delete", { path: VM_PATH });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
  });

  test("returns a 200 response with an empty body as undefined instead of throwing", async () => {
    const harness = mockFetch(() => new Response("", { status: 200 }));
    const client = new ComputeClient({ fetch: harness.fetch });
    const response = await client.request("VirtualMachineExtensions_Delete", {
      path: { ...VM_PATH, vmExtensionName: "ext1" },
    });
    expect(response.status).toBe(200);
    expect(response.data).toBeUndefined();
  });

  test("handles a truncated JSON stream by rejecting the success payload", async () => {
    const truncated = new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"value":[{"name":"vm'));
          controller.close();
        },
      }),
      { status: 200 }
    );
    const harness = mockFetch(() => truncated);
    const client = new ComputeClient({ fetch: harness.fetch, maxRetries: 0 });
    await expect(
      client.request("VirtualMachines_ListAll", { path: { subscriptionId: SUBSCRIPTION } })
    ).rejects.toThrow("Malformed JSON response");
  });
});
