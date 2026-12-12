import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { TokenManager } from "../src/auth";
import { MAX_RESPONSE_BYTES } from "../src/guards";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

describe("request encoding edge cases", () => {
  test("empty, null and undefined query values are dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.listService({ PageSize: 0, PageToken: "", Page: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("PageSize")).toBe("0");
    expect(url.searchParams.has("PageToken")).toBe(false);
    expect(url.searchParams.has("Page")).toBe(false);
  });

  test("array form values are appended once per entry", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "ZB1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createBuild("ZS1", { AssetVersions: ["ZN1", "ZN2"], Runtime: "node18" });
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.getAll("AssetVersions")).toEqual(["ZN1", "ZN2"]);
    expect(body.get("Runtime")).toBe("node18");
  });

  test("a GET with no arguments sends no query string and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [] }));
    const client = new OrchidClient({ fetch });
    await client.listService();
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("no Authorization header is sent without credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.fetchService("ZS1");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("a token provider with a custom token type sets the scheme", async () => {
    const manager = new TokenManager({ refresh: async () => "tok-custom" });
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      token: { tokenType: "Token", getToken: () => manager.getToken() },
    });
    await client.fetchService("ZS1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Token tok-custom");
  });

  test("extra headers are merged with the default Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "abc" } });
    await client.fetchService("ZS1");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });
});

describe("failure handling edge cases", () => {
  test("a hanging attempt is cut off by the per-attempt timeout", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("The operation timed out.");
          error.name = "TimeoutError";
          reject(error);
        });
      });
    const client = new OrchidClient({
      fetch: fetchImpl,
      timeoutMs: 5,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const error = await client.listService().catch((thrown: unknown) => thrown);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("timed out");
    }
  });

  test("rejects a response body larger than the byte cap", async () => {
    const huge = new Response("x".repeat(MAX_RESPONSE_BYTES + 1), { status: 200 });
    const client = new OrchidClient({ fetch: async () => huge, maxRetries: 0 });
    await expect(client.listService()).rejects.toThrow("Response too large");
  });

  test("a Retry-After header is clamped and a second 429 eventually fails", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "slow" }, 429, { "Retry-After": "1" }));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.listService()).rejects.toThrow("HTTP 429");
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("a non-JSON error body is surfaced verbatim on the ApiError", async () => {
    const client = new OrchidClient({
      fetch: async () => new Response("gateway down", { status: 400 }),
      maxRetries: 0,
    });
    const error = await client.listService().catch((thrown: unknown) => thrown);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error && "body" in error) {
      expect(error.body).toBe("gateway down");
      expect((error as unknown as { status: number }).status).toBe(400);
    }
  });

  test("a 204 response resolves to undefined", async () => {
    const client = new OrchidClient({
      fetch: async () => new Response(null, { status: 204 }),
      maxRetries: 0,
    });
    await expect(client.deleteService("ZS1")).resolves.toBeUndefined();
  });
});

describe("MCP input validation edge cases", () => {
  test("path parameters must be single segments and non-empty", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    for (const Sid of ["", ".", "..", "a/b", "a\\b", "a\u0000b"]) {
      const result = await server.callTool("fetch_service", { Sid });
      expect(result.isError).toBe(true);
    }
  });

  test("oversized path parameters are rejected", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("fetch_service", { Sid: "a".repeat(129) });
    expect(result.isError).toBe(true);
  });

  test("optional extra fields may be omitted for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "ZD1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_deployment", {
      ServiceSid: "ZS1",
      EnvironmentSid: "ZE2",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.body).toBeNull();
  });

  test("boolean extra fields survive validation", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "ZS1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_service", {
      UniqueName: "acme",
      FriendlyName: "Acme",
      IncludeCredentials: true,
    });
    expect(result.isError).toBeUndefined();
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("IncludeCredentials")).toBe("true");
  });

  test("every tool schema is strict and requires its path parameters", () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.tools).toHaveLength(39);
    for (const tool of server.tools) {
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.description).toContain(":");
      const slots = [...tool.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
      const empty = tool.inputSchema.safeParse({});
      const requiredExtra = tool.name.startsWith("create_service") || tool.name.startsWith("create_variable");
      expect(empty.success).toBe(slots.length === 0 && !requiredExtra);
      expect(tool.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
      const filled = Object.fromEntries(slots.map((name) => [name, "ZS1"]));
      const parsed = tool.inputSchema.safeParse(filled);
      if (!parsed.success) {
        expect(tool.name.startsWith("create_") || tool.name.startsWith("update_")).toBe(true);
      }
    }
  });
});
