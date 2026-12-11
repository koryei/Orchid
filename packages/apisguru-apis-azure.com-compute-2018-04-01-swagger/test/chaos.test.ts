import { describe, expect, test } from "bun:test";
import { ApiError, ComputeClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";
import { createTokenRefresher } from "../src/secure";
import { SUB, json, mockFetch, settled } from "./helpers";

/** Fetch that never answers until its abort signal fires. */
function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const abort = (): void => reject(new DOMException("The operation was aborted.", "AbortError"));
      if (!signal) return;
      if (signal.aborted) {
        abort();
        return;
      }
      signal.addEventListener("abort", abort);
    });
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 Retry-After wins over the linear backoff", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ComputeClient({ fetch, baseDelayMs: 400, maxRetries: 1 });
    const started = Date.now();
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(Date.now() - started).toBeLessThan(300);
    expect(calls).toHaveLength(2);
  });

  test("429 without Retry-After falls back to linear backoff", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429) : json({ value: [] })
    );
    const client = new ComputeClient({ fetch, baseDelayMs: 60, maxRetries: 1 });
    const started = Date.now();
    await client.call("Operations_List");
    expect(Date.now() - started).toBeGreaterThanOrEqual(50);
  });

  test("stateful 429 twice then success is retried within the budget", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [{ id: "ok" }] })
    );
    const client = new ComputeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [{ id: "ok" }] });
    expect(calls).toHaveLength(3);
  });

  test("502 gateway errors are retried", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json({ value: [] })
    );
    const client = new ComputeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("503 service unavailable is retried with the same URL and method", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "unavailable" }, 503) : json({ value: [] })
    );
    const client = new ComputeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.call("AvailabilitySets_List", { path: { subscriptionId: SUB, resourceGroupName: "rg" } });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url).toBe(calls[0]?.url);
    expect(calls[1]?.method).toBe("GET");
  });

  test("504 surfaces ApiError with the parsed body once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "gateway timeout" }, 504));
    const client = new ComputeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await settled(client.call("Operations_List"));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ message: "gateway timeout" });
    }
    expect(calls).toHaveLength(2);
  });

  test("429 surfaces ApiError once retries are exhausted", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 429, { "Retry-After": "0" }));
    const client = new ComputeClient({ fetch, maxRetries: 0 });
    const error = await settled(client.call("Operations_List"));
    expect(error instanceof ApiError && error.status === 429).toBe(true);
  });

  test("502 with a non-JSON body keeps the raw text body", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad gateway</html>", { status: 502 }));
    const client = new ComputeClient({ fetch, maxRetries: 0 });
    const error = await settled(client.call("Operations_List"));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("400 and 501 are never retried", async () => {
    for (const status of [400, 501]) {
      const { fetch, calls } = mockFetch(() => json({ message: "client" }, status));
      const client = new ComputeClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
      await settled(client.call("Operations_List"));
      expect(calls).toHaveLength(1);
    }
  });

  test("500 is not treated as transient", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "boom" }, 500));
    const client = new ComputeClient({ fetch, maxRetries: 3 });
    const error = await settled(client.call("Operations_List"));
    expect(error instanceof ApiError && error.status === 500).toBe(true);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: aborts, timeouts and malformed payloads", () => {
  test("a hanging request is aborted by the client timeout", async () => {
    const client = new ComputeClient({ fetch: hangingFetch(), timeoutMs: 20, maxRetries: 0 });
    const started = Date.now();
    const error = await settled(client.call("Operations_List"));
    expect(error instanceof Error).toBe(true);
    expect((error as Error).name).toBe("AbortError");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("timeouts across retries still terminate quickly", async () => {
    const client = new ComputeClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    const error = await settled(client.call("Operations_List"));
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("caller abort cancels an in-flight request", async () => {
    const controller = new AbortController();
    const client = new ComputeClient({ fetch: hangingFetch(), timeoutMs: 5_000, maxRetries: 0 });
    const pending = settled(client.call("Operations_List", {}, { signal: controller.signal }));
    controller.abort();
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });

  test("malformed JSON on a 200 rejects with ApiError", async () => {
    const { fetch } = mockFetch(() => new Response('{"value":', { status: 200 }));
    const client = new ComputeClient({ fetch, maxRetries: 0 });
    const error = await settled(client.call("Operations_List"));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on a retryable status is retried, then parsed", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response("<html>503</html>", { status: 503 }) : json({ value: [1] })
    );
    const client = new ComputeClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [1] });
    expect(calls).toHaveLength(2);
  });

  test("204 with an empty body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ComputeClient({ fetch, maxRetries: 0 });
    await expect(client.call("Operations_List")).resolves.toBeUndefined();
  });

  test("204 through an MCP tool returns a JSON text block", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new ComputeClient({ fetch, maxRetries: 0 }));
    const tool = tools[0];
    if (!tool) throw new Error("tool catalogue is empty");
    const result = await tool.handler({ path: {} });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("MCP tool survives a stateful 503 then returns the payload", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "unavailable" }, 503) : json({ value: [{ name: "vm" }] })
    );
    const tools = createMcpTools(new ComputeClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const tool = tools.find((entry) => entry.operationId === "VirtualMachines_Get");
    if (!tool) throw new Error("VirtualMachines_Get tool missing");
    const result = await tool.handler({ path: { subscriptionId: SUB, resourceGroupName: "rg", vmName: "vm" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"vm"}]}');
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401 bursts trigger exactly one refresh", async () => {
    let issued = 0;
    const refresher = createTokenRefresher({
      getToken: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    const tokens = await Promise.all(Array.from({ length: 12 }, () => refresher.refresh()));
    expect(issued).toBe(1);
    expect(refresher.refreshCount()).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("overlapping batches share the in-flight refresh", async () => {
    let issued = 0;
    const refresher = createTokenRefresher({
      getToken: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${issued}`;
      },
    });
    const first = refresher.refresh();
    await new Promise((resolve) => setTimeout(resolve, 2));
    const second = refresher.refresh();
    expect(await first).toBe(await second);
    expect(issued).toBe(1);
  });

  test("a completed refresh allows the next one to issue a new token", async () => {
    let issued = 0;
    const refresher = createTokenRefresher({
      getToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    expect(await refresher.refresh()).toBe("token-1");
    expect(await refresher.refresh()).toBe("token-2");
    expect(refresher.refreshCount()).toBe(2);
  });

  test("a failed refresh clears the single-flight so the next call retries", async () => {
    let attempts = 0;
    const refresher = createTokenRefresher({
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("token endpoint down");
        return "token-ok";
      },
    });
    const [failed, alsoFailed] = await Promise.all([settled(refresher.refresh()), settled(refresher.refresh())]);
    expect(failed instanceof Error).toBe(true);
    expect(alsoFailed instanceof Error).toBe(true);
    expect(attempts).toBe(1);
    expect(await refresher.refresh()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("refreshCount counts real token requests, not callers", async () => {
    const refresher = createTokenRefresher({
      getToken: async () => {
        await new Promise((resolve) => setTimeout(resolve, 3));
        return "token";
      },
    });
    await Promise.all(Array.from({ length: 20 }, () => refresher.refresh()));
    expect(refresher.refreshCount()).toBe(1);
  });
});
