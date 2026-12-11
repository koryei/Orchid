import { describe, expect, test } from "bun:test";
import { VpcLatticeApiError, VpcLatticeClient } from "../src/client";
import { callTool } from "../src/mcp";
import {
  captureError,
  chaosClient,
  hangingFetch,
  json,
  malformedJson,
  mockFetch,
  noContent,
} from "./chaos-harness";

const SERVICE_ID = "svc-0123456789abcdef0";

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const transport = mockFetch((_call, index) => {
      if (index === 0) {
        return json({ message: "slow down" }, 429, { "Retry-After": "0" });
      }
      return json({ items: [{ id: SERVICE_ID }] });
    });
    const client = chaosClient(transport);

    const res = await client.listServices();

    expect(Array.isArray(res.items)).toBe(true);
    expect(transport.calls).toHaveLength(2);
  });

  test("a persistent 429 exhausts the retry budget and surfaces the status", async () => {
    const transport = mockFetch(() => json({ message: "throttled" }, 429, { "Retry-After": "0" }));
    const client = chaosClient(transport, { maxRetries: 2 });

    const error = await captureError(() => client.getService(SERVICE_ID));

    expect(error).toBeInstanceOf(VpcLatticeApiError);
    expect((error as VpcLatticeApiError).status).toBe(429);
    expect(transport.calls).toHaveLength(3);
  });

  test("429 without Retry-After still backs off and retries", async () => {
    const transport = mockFetch((_call, index) =>
      index < 2 ? json({}, 429) : json({ id: SERVICE_ID })
    );
    const client = chaosClient(transport);

    const res = await client.getService(SERVICE_ID);

    expect(res.id).toBe(SERVICE_ID);
    expect(transport.calls).toHaveLength(3);
  });

  test("Retry-After is capped so a hostile value cannot stall the client", async () => {
    const transport = mockFetch((_call, index) =>
      index === 0 ? json({}, 429, { "Retry-After": "86400" }) : json({ items: [] })
    );
    const client = chaosClient(transport);

    const started = performance.now();
    await client.listServices();
    const elapsed = performance.now() - started;

    expect(transport.calls).toHaveLength(2);
    expect(elapsed).toBeLessThan(5000);
  });
});

describe("chaos: transient outages", () => {
  test("502, 503 and 504 in sequence are all retried before success", async () => {
    const statuses = [502, 503, 504];
    const transport = mockFetch((_call, index) => {
      const status = statuses[index];
      if (status !== undefined) {
        return json({ message: `upstream ${status}` }, status);
      }
      return json({ items: [] });
    });
    const client = chaosClient(transport, { maxRetries: 3 });

    const res = await client.listServices();

    expect(res.items).toEqual([]);
    expect(transport.calls).toHaveLength(4);
  });

  test("500 is retried as well", async () => {
    const transport = mockFetch((_call, index) =>
      index === 0 ? json({}, 500) : json({ id: SERVICE_ID })
    );
    const client = chaosClient(transport);

    await client.getService(SERVICE_ID);

    expect(transport.calls).toHaveLength(2);
  });

  test("a non-retryable 403 fails immediately", async () => {
    const transport = mockFetch(() => json({ message: "denied" }, 403));
    const client = chaosClient(transport);

    const error = await captureError(() => client.listServices());

    expect((error as VpcLatticeApiError).status).toBe(403);
    expect(transport.calls).toHaveLength(1);
  });

  test("a final 503 after the retry budget keeps the parsed error body", async () => {
    const transport = mockFetch(() => json({ message: "still down" }, 503));
    const client = chaosClient(transport, { maxRetries: 1 });

    const error = await captureError(() => client.listServices());

    expect((error as VpcLatticeApiError).status).toBe(503);
    expect((error as VpcLatticeApiError).body).toEqual({ message: "still down" });
    expect(transport.calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is aborted by the timeout and then retried", async () => {
    const transport = mockFetch((_call, index) => {
      if (index === 0) {
        return new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 30);
        });
      }
      return json({ id: SERVICE_ID });
    });
    const client = new VpcLatticeClient({ fetch: transport.fetch, timeoutMs: 20, maxRetries: 1 });

    const res = await client.getService(SERVICE_ID);

    expect(res.id).toBe(SERVICE_ID);
    expect(transport.calls).toHaveLength(2);
  });

  test("a permanently hanging server rejects after the timeout budget", async () => {
    const client = new VpcLatticeClient({ fetch: hangingFetch, timeoutMs: 20, maxRetries: 0 });

    const error = await captureError(() => client.listServices());

    expect(error.message).toMatch(/abort/i);
  });

  test("the caller's abort signal is honoured and never retried", async () => {
    let dispatches = 0;
    const countingHang = (async (
      _input: string | URL | Request,
      init?: RequestInit
    ): Promise<Response> => {
      dispatches += 1;
      const signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new Error("aborted by caller")));
      });
    }) as typeof globalThis.fetch;
    const controller = new AbortController();
    const client = new VpcLatticeClient({ fetch: countingHang, timeoutMs: 5000, maxRetries: 3 });

    const pending = captureError(() => client.listServices({}, { signal: controller.signal }));
    setTimeout(() => controller.abort(), 10);
    const error = await pending;

    expect(error.message).toMatch(/abort/i);
    expect(dispatches).toBe(1);
  });

  test("an already-aborted signal dispatches nothing", async () => {
    const controller = new AbortController();
    controller.abort();
    const transport = mockFetch(() => json({}));
    const client = chaosClient(transport);

    await captureError(() => client.getService(SERVICE_ID, { signal: controller.signal }));

    expect(transport.calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on a 200 is rejected as malformed", async () => {
    const transport = mockFetch(() => malformedJson());
    const client = chaosClient(transport, { maxRetries: 0 });

    const error = await captureError(() => client.getService(SERVICE_ID));

    expect(error).toBeInstanceOf(VpcLatticeApiError);
    expect(error.message).toMatch(/Malformed JSON/);
    expect((error as VpcLatticeApiError).body).toBe('{"id": "svc-1", "broken":');
  });

  test("a JSON array body is rejected because the API returns objects", async () => {
    const transport = mockFetch(() => json([{ id: SERVICE_ID }]));
    const client = chaosClient(transport, { maxRetries: 0 });

    const error = await captureError(() => client.getService(SERVICE_ID));

    expect(error.message).toMatch(/Malformed JSON/);
  });

  test("truncated JSON on a 500 is retried and the error body stays raw text", async () => {
    const transport = mockFetch(() => malformedJson(500));
    const client = chaosClient(transport, { maxRetries: 1 });

    const error = await captureError(() => client.listServices());

    expect((error as VpcLatticeApiError).status).toBe(500);
    expect(typeof (error as VpcLatticeApiError).body).toBe("string");
    expect(transport.calls).toHaveLength(2);
  });

  test("an empty 204 resolves with an empty result object", async () => {
    const transport = mockFetch(() => noContent());
    const client = chaosClient(transport);

    const res = await client.deleteService(SERVICE_ID);

    expect(res).toEqual({});
    expect(transport.calls[0]?.method).toBe("DELETE");
  });

  test("a 200 with a blank body resolves with an empty result object", async () => {
    const transport = mockFetch(() => new Response("   ", { status: 200 }));
    const client = chaosClient(transport);

    const res = await client.getService(SERVICE_ID);

    expect(res).toEqual({});
  });

  test("a malformed body surfaces through the MCP handler as a redacted error", async () => {
    const transport = mockFetch(() => malformedJson());
    const client = chaosClient(transport, { maxRetries: 0 });

    const error = await captureError(() =>
      callTool("GetService", { serviceIdentifier: SERVICE_ID }, client)
    );

    expect(error.message).toMatch(/Malformed JSON/);
  });
});
