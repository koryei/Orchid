import { describe, expect, test } from "bun:test";
import { GkeHubApiError, GkeHubClient, type JsonObject } from "../src/client";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A fetch that hangs until the request signal aborts, then rejects. */
function hangingFetch(reason: "timeout" | "external"): typeof globalThis.fetch {
  const impl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal ?? undefined;
      const fail = (): void => {
        const error = new Error(`request aborted by ${reason}`);
        error.name = "AbortError";
        reject(error);
      };
      if (signal === undefined) return;
      if (signal.aborted) {
        fail();
        return;
      }
      signal.addEventListener("abort", fail, { once: true });
    });
  return impl as typeof globalThis.fetch;
}

const PROJECT = "projects/p1/locations/global";

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
        : json({ resources: [] })
    );
    const client = new GkeHubClient({ fetch, maxRetries: 2 });

    const res = await client.listMemberships({ parent: PROJECT });

    expect(res.resources).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const started = Date.now();
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? new Response("slow down", { status: 429 }) : json({ scopes: [] })
    );
    const client = new GkeHubClient({ fetch, maxRetries: 1 });

    const res = await client.listScopes({ parent: PROJECT });

    expect(res.scopes).toEqual([]);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("429 with a hostile Retry-After value is clamped instead of hanging", async () => {
    const started = Date.now();
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "999999" } })
        : json({ operations: [] })
    );
    const client = new GkeHubClient({ fetch, maxRetries: 1 });

    await client.listOperations({ name: PROJECT });

    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(4000);
  });

  test("502 transient outage is retried", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? new Response("bad gateway", { status: 502 }) : json({ fleets: [] })
    );
    const client = new GkeHubClient({ fetch, maxRetries: 1 });

    const res = await client.listFleets({ parent: PROJECT });

    expect(res.fleets).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("503 and 504 are both retried before succeeding", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) return new Response("unavailable", { status: 503 });
      if (index === 1) return new Response("gateway timeout", { status: 504 });
      return json({ locations: [] });
    });
    const client = new GkeHubClient({ fetch, maxRetries: 2 });

    const res = await client.listLocations({ name: PROJECT });

    expect(res.locations).toEqual([]);
    expect(calls).toHaveLength(3);
  });

  test("500 is retried as well", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? new Response("boom", { status: 500 }) : json({})
    );
    const client = new GkeHubClient({ fetch, maxRetries: 1 });

    await client.cancelOperation({ name: "operations/op1" }, {});

    expect(calls).toHaveLength(2);
  });

  test("persistent 503 stops after maxRetries and reports the status", async () => {
    const { fetch, calls } = mockFetch(() => new Response("down", { status: 503 }));
    const client = new GkeHubClient({ fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.listFeatures({ parent: PROJECT });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(GkeHubApiError);
    expect((caught as GkeHubApiError).status).toBe(503);
    expect(calls).toHaveLength(3);
  });

  test("404 is not retried", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 404 } }, 404));
    const client = new GkeHubClient({ fetch, maxRetries: 3 });

    await expect(client.listBindings({ parent: PROJECT })).rejects.toBeInstanceOf(GkeHubApiError);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("a hung request is aborted by the configured timeout", async () => {
    const client = new GkeHubClient({
      fetch: hangingFetch("timeout"),
      timeoutMs: 5,
      maxRetries: 0,
    });

    await expect(client.listPermittedScopes({ parent: PROJECT })).rejects.toThrow(/aborted/);
  });

  test("a hung request is retried on timeout before giving up", async () => {
    let seen = 0;
    const hang = hangingFetch("timeout");
    const timedOut = ((input: string | URL | Request, init?: RequestInit) => {
      seen += 1;
      return hang(input, init);
    }) as typeof globalThis.fetch;
    const client = new GkeHubClient({ fetch: timedOut, timeoutMs: 5, maxRetries: 1 });

    await expect(client.listScopes({ parent: PROJECT })).rejects.toThrow();
    expect(seen).toBe(2);
  });

  test("an external AbortController cancels an in-flight request", async () => {
    const controller = new AbortController();
    const client = new GkeHubClient({
      fetch: hangingFetch("external"),
      timeoutMs: 5000,
      maxRetries: 0,
    });
    const pending = client.listMemberships({ parent: PROJECT }, { signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toThrow(/aborted/);
  });

  test("an already-aborted signal does not reach the network", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GkeHubClient({ fetch, maxRetries: 0 });

    await expect(
      client.listMemberships({ parent: PROJECT }, { signal: controller.signal })
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON is surfaced as raw text instead of throwing", async () => {
    const { fetch } = mockFetch(() => new Response('{"resources": [', { status: 200 }));
    const client = new GkeHubClient({ fetch });

    const res = await client.listMemberships({ parent: PROJECT });

    expect(res as unknown).toBe('{"resources": [');
  });

  test("malformed JSON on an error status is kept in the error body", async () => {
    const { fetch } = mockFetch(() => new Response("<html>oops</html>", { status: 400 }));
    const client = new GkeHubClient({ fetch });

    let caught: unknown;
    try {
      await client.listMemberships({ parent: PROJECT });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(GkeHubApiError);
    expect((caught as GkeHubApiError).body).toBe("<html>oops</html>");
  });

  test("an empty 204 response resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new GkeHubClient({ fetch });

    const res = await client.deleteRbacrolebinding({ name: `${PROJECT}/rbacrolebindings/r1` });

    expect(res).toBeUndefined();
  });

  test("an empty body on 200 resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new GkeHubClient({ fetch });

    const res = await client.cancelOperation({ name: "operations/op1" }, {});

    expect(res).toBeUndefined();
  });

  test("a JSON null body is preserved", async () => {
    const { fetch } = mockFetch(() => new Response("null", { status: 200 }));
    const client = new GkeHubClient({ fetch });

    const res = await client.getIamPolicy({ resource: PROJECT });

    expect(res as unknown).toBeNull();
  });
});

describe("chaos: request hardening", () => {
  test("path traversal segments are refused", () => {
    const client = new GkeHubClient({ fetch: mockFetch(() => json({})).fetch });

    expect(() => client.getRbacrolebinding({ name: "../../etc/passwd" })).toThrow(
      /dot path segment/
    );
  });

  test("CRLF and header-injection characters are percent-encoded in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GkeHubClient({ fetch });

    await client.getRbacrolebinding({ name: `${PROJECT}/rbacrolebindings/a\r\nX-Injected: 1` });

    const path = new URL((calls[0] as RecordedCall).url).pathname;
    expect(path).not.toContain("\r");
    expect(path).not.toContain("\n");
    expect(path).toContain("X-Injected%3A%201");
  });

  test("query keys named __proto__ cannot pollute Object.prototype", () => {
    const client = new GkeHubClient({ baseUrl: "https://example.test" });
    const url = client.buildUrl("/things", { ["__proto__"]: "polluted", constructor: "x" });

    expect(url).toContain("__proto__=polluted");
    expect(({} as JsonObject).polluted).toBeUndefined();
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  });

  test("repeated query values are appended in order and nulls are dropped", () => {
    const client = new GkeHubClient({ baseUrl: "https://example.test" });
    const url = new URL(client.buildUrl("/things", { tag: ["a", "b"], empty: null, n: 3 }));

    expect(url.searchParams.getAll("tag")).toEqual(["a", "b"]);
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.get("n")).toBe("3");
  });

  test("a foreign-origin base path is still confined to the configured origin", () => {
    const client = new GkeHubClient({ baseUrl: "https://example.test/api" });
    const url = new URL(client.buildUrl("/v1alpha/scopes"));

    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1alpha/scopes");
  });
});
