import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient } from "../src/client";

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      if (url.pathname === "/slow") {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (url.pathname === "/html") {
        return new Response("<html>not json</html>", { status: 200 });
      }
      if (url.pathname === "/teapot") {
        return new Response(JSON.stringify({ message: "nope" }), {
          status: 418,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname }), { status: 200 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: { timeoutMs?: number; maxRetries?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    maxRetries: overrides.maxRetries ?? 0,
    baseDelayMs: 0,
    timeoutMs: overrides.timeoutMs ?? 5_000,
  });
}

describe("client hardening", () => {
  test("createClient returns a usable OrchidClient with the default base url", () => {
    const instance = createClient();
    expect(instance).toBeInstanceOf(OrchidClient);
    expect(instance.baseUrl).toBe("https://pinpoint.us-east-1.amazonaws.com");
  });

  test("buildUrl encodes path parameters and rejects unsupported protocols", () => {
    const url = client().buildUrl("/v1/apps/{application-id}/endpoints/{endpoint-id}", {
      "application-id": "a b",
      "endpoint-id": "x/y",
    });
    expect(url.pathname).toBe("/v1/apps/a%20b/endpoints/x%2Fy");
    const hostile = new OrchidClient({ baseUrl: "file:///etc" });
    expect(() => hostile.buildUrl("/passwd")).toThrow("Unsupported protocol");
  });

  test("header values containing CRLF are rejected before the request", async () => {
    await expect(
      client().request("GET", "/v1/apps", { headers: { "X-Test": "value\r\nInjected: 1" } })
    ).rejects.toThrow("CRLF");
  });

  test("a slow response is aborted by the per-attempt timeout", async () => {
    await expect(client({ timeoutMs: 20 }).request("GET", "/slow")).rejects.toThrow();
  });

  test("non-JSON response bodies are returned as plain text", async () => {
    const body = await client().request<string>("GET", "/html");
    expect(body).toBe("<html>not json</html>");
  });

  test("non-retryable status raises ApiError carrying status and parsed body", async () => {
    try {
      await client().request("GET", "/teapot");
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(418);
      expect(apiError.body).toEqual({ message: "nope" });
    }
  });

  test("unknown operation ids are rejected", () => {
    expect(() => client().operation("NoSuchOperation")).toThrow("Unknown operation");
  });

  test("an already aborted signal short-circuits the request", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(client().request("GET", "/v1/apps", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});
