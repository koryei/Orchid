import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface RecordedCall {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | undefined;
  at: number;
}

type Handler = (call: RecordedCall, index: number) => Response | Promise<Response>;

function statefulFetch(handler: Handler): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal ?? undefined,
      at: performance.now(),
    };
    calls.push(call);
    return handler(call, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hangUntilAborted(call: RecordedCall): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    call.signal?.addEventListener("abort", () => reject(new Error("timed out")), { once: true });
  });
}

describe("chaos: 429 rate limiting", () => {
  test("honours a numeric Retry-After over the base delay", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0.05" }) : jsonResponse({ id: "1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLocation("1")).resolves.toEqual({ id: "1" });
    expect(calls).toHaveLength(2);
    const waited = (calls[1]?.at ?? 0) - (calls[0]?.at ?? 0);
    expect(waited).toBeGreaterThanOrEqual(40);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 ? jsonResponse({ message: "slow down" }, 429) : jsonResponse({ id: "2" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 20, maxRetries: 1 });
    await expect(client.getServiceGroup(2)).resolves.toEqual({ id: "2" });
    const waited = (calls[1]?.at ?? 0) - (calls[0]?.at ?? 0);
    expect(waited).toBeGreaterThanOrEqual(15);
  });

  test("accepts an HTTP-date Retry-After without stalling", async () => {
    const pastDate = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": pastDate }) : jsonResponse({ id: "3" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = performance.now();
    await expect(client.getResourceGroup("rg")).resolves.toEqual({ id: "3" });
    expect(calls).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(500);
  });

  test("ignores a non-numeric Retry-After and retries with backoff", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 ? jsonResponse({}, 429, { "Retry-After": "later" }) : jsonResponse({ id: "4" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getService(4)).resolves.toEqual({ id: "4" });
    expect(calls).toHaveLength(2);
  });

  test("exhausts the retry budget and surfaces ApiError 429", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listServices().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: transient outages", () => {
  test("retries a single 502 and then succeeds", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 ? jsonResponse({ message: "bad gateway" }, 502) : jsonResponse({ id: "5" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCustomer("c1")).resolves.toEqual({ id: "5" });
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 then a 504 before succeeding", async () => {
    const { fetch, calls } = statefulFetch((_call, index) => {
      if (index === 1) return jsonResponse({}, 503);
      if (index === 2) return jsonResponse({}, 504);
      return jsonResponse({ id: "6" });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLocation("6")).resolves.toEqual({ id: "6" });
    expect(calls).toHaveLength(3);
  });

  test("surfaces ApiError 504 when retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse({ message: "timeout" }, 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCountries().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a non-retryable 500", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse({ message: "boom" }, 500));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.listStates()).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("resets the retry budget for every request", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 || index === 3 ? jsonResponse({}, 503) : jsonResponse({ id: `ok-${index}` })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getLocation("a")).resolves.toEqual({ id: "ok-2" });
    await expect(client.getLocation("b")).resolves.toEqual({ id: "ok-4" });
    expect(calls).toHaveLength(4);
  });

  test("retries a network failure and then succeeds", async () => {
    const { fetch, calls } = statefulFetch((_call, index) => {
      if (index === 1) throw new Error("socket hang up");
      return jsonResponse({ id: "7" });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getService(7)).resolves.toEqual({ id: "7" });
    expect(calls).toHaveLength(2);
  });

  test("rethrows the last network error when retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch(() => {
      throw new Error("connection refused");
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getService(8)).rejects.toThrow("connection refused");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hung request after timeoutMs", async () => {
    const { fetch } = statefulFetch((call) => hangUntilAborted(call));
    const client = new OrchidClient({ fetch, timeoutMs: 10, maxRetries: 0 });
    const started = performance.now();
    await expect(client.getLocation("slow")).rejects.toThrow("timed out");
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("retries after a timeout and then succeeds", async () => {
    const { fetch, calls } = statefulFetch((call, index) =>
      index === 1 ? hangUntilAborted(call) : jsonResponse({ id: "9" })
    );
    const client = new OrchidClient({ fetch, timeoutMs: 10, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getResource(9)).resolves.toEqual({ id: "9" });
    expect(calls).toHaveLength(2);
  });

  test("stops retrying when the caller aborts during backoff", async () => {
    const controller = new AbortController();
    const { fetch, calls } = statefulFetch(() => jsonResponse({}, 503, { "Retry-After": "0.3" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const started = performance.now();
    const pending = client.listServices({}, { signal: controller.signal }).catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 20);
    const outcome = await pending;
    expect(outcome instanceof Error).toBe(true);
    expect((outcome as Error).message).toBe("Request aborted");
    expect(calls).toHaveLength(1);
    expect(performance.now() - started).toBeLessThan(250);
  });

  test("does not dispatch when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = statefulFetch(() => jsonResponse({ id: "10" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.listCountries({ signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects a truncated JSON stream", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"data": ['));
        controller.close();
      },
    });
    const { fetch } = statefulFetch(() => new Response(stream, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listAppointments().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON response");
    }
  });

  test("rejects a byte-order-mark prefixed payload", async () => {
    const { fetch } = statefulFetch(() => new Response('\uFEFF{"id":"1"}', { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getLocation("1")).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for an empty 204 response", async () => {
    const { fetch } = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.deleteCustomer("c9")).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 200 response", async () => {
    const { fetch } = statefulFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.setAppointmentNoShow(3)).resolves.toBeUndefined();
  });

  test("rejects a non-JSON 200 payload", async () => {
    const { fetch } = statefulFetch(() => new Response("<html>gateway</html>", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listResourceGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text of a malformed error payload", async () => {
    const { fetch } = statefulFetch(() => new Response("upstream exploded", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listLocations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("preserves a JSON null body", async () => {
    const { fetch } = statefulFetch(() => new Response("null", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getServiceAllocation("sa-1")).resolves.toBeNull();
  });

  test("preserves array payloads from list endpoints", async () => {
    const { fetch } = statefulFetch(() => jsonResponse([{ code: "US" }, { code: "CA" }]));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCountries()).resolves.toEqual([{ code: "US" }, { code: "CA" }]);
  });
});

describe("chaos: stateful mock HTTP", () => {
  test("keeps appointment state across create, read and delete", async () => {
    const store = new Map<string, { id: string; status: string }>();
    const { fetch } = statefulFetch((call) => {
      const path = call.url.pathname;
      if (call.method === "POST" && path === "/consumer/v1/appointments") {
        const created = { id: "appt-1", status: "IN" };
        store.set(created.id, created);
        return jsonResponse(created, 201);
      }
      const match = /^\/consumer\/v1\/appointments\/([^/]+)$/.exec(path);
      if (match) {
        const id = decodeURIComponent(match[1] ?? "");
        if (call.method === "DELETE") {
          return store.delete(id) ? new Response(null, { status: 204 }) : jsonResponse({ message: "missing" }, 404);
        }
        const found = store.get(id);
        return found ? jsonResponse(found) : jsonResponse({ message: "missing" }, 404);
      }
      return jsonResponse({ message: "unexpected" }, 400);
    });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const created = await client.createAppointment({
      startDateTime: "2024-05-01T09:00:00-05:00",
      endDateTime: "2024-05-01T09:30:00-05:00",
      serviceId: "42",
    });
    expect(created).toEqual({ id: "appt-1", status: "IN" });
    await expect(client.getAppointment("appt-1")).resolves.toEqual({ id: "appt-1", status: "IN" });
    await expect(client.deleteAppointment("appt-1")).resolves.toBeUndefined();
    const error = await client.getAppointment("appt-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });
});

describe("chaos: OAuth refresh races", () => {
  test("collapses eight concurrent refreshes into one provider call", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse([]));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    await Promise.all([
      client.listCountries(),
      client.listStates(),
      client.listLocations(),
      client.listServices(),
      client.listResources(),
      client.listResourceGroups(),
      client.listServiceGroups(),
      client.listCustomers(),
    ]);
    expect(issued).toBe(1);
    expect(calls).toHaveLength(8);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("refreshes once per sequential request", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse([]));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      tokenProvider: () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.listCountries();
    await client.listCountries();
    expect(issued).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("recovers after a failed refresh", async () => {
    const { fetch } = statefulFetch(() => jsonResponse([]));
    let attempts = 0;
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
    });
    const results = await Promise.allSettled([client.listCountries(), client.listStates()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    await expect(client.listCountries()).resolves.toEqual([]);
    expect(attempts).toBe(2);
  });

  test("re-resolves the token on a retry attempt", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 ? jsonResponse({}, 429, { "Retry-After": "0" }) : jsonResponse({ id: "11" })
    );
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 1,
      tokenProvider: () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await expect(client.getLocation("11")).resolves.toEqual({ id: "11" });
    expect(issued).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("rejects a refreshed token carrying CRLF before any request", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse([]));
    const client = new OrchidClient({ fetch, tokenProvider: () => "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.listCountries()).rejects.toThrow("Invalid control character");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: MCP dispatch", () => {
  test("reports an exhausted 503 as a tool error with the status prefix", async () => {
    const { fetch } = statefulFetch(() => jsonResponse({ message: "unavailable" }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("get_location", { id: "loc-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("rejects extra keys without dispatching a request", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse({ id: "1" }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_location", { id: "1", extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("shares one refresh across concurrent MCP tool calls", async () => {
    const { fetch } = statefulFetch(() => jsonResponse({ id: "1" }));
    let issued = 0;
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        tokenProvider: async () => {
          issued += 1;
          await new Promise((resolve) => setTimeout(resolve, 5));
          return "mcp-token";
        },
      })
    );
    const results = await Promise.all([
      server.callTool("get_location", { id: "a" }),
      server.callTool("get_service", { id: 1 }),
      server.callTool("list_countries", {}),
    ]);
    expect(issued).toBe(1);
    for (const result of results) {
      expect(result.isError).toBeUndefined();
    }
  });
});
