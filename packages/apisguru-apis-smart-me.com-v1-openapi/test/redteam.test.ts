import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  SingleFlight,
  redactText,
  safeErrorMessage,
  serializeBody,
  toQueryEntries,
} from "../src/security";

const TOKEN = "sk-live-0123456789abcdef";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function recorder(response: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return response();
  };
  return { fetch: fetchImpl, calls };
}

function ok(): Response {
  return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
}

function unauthorized(): Response {
  return new Response(
    JSON.stringify({
      message: "unauthorized",
      access_token: TOKEN,
      detail: `Bearer ${TOKEN}`,
    }),
    { status: 401, headers: { "Content-Type": "application/json" } }
  );
}

describe("red-team: SSRF and origin override", () => {
  test("rejects a base URL that smuggles credentials, a query or a fragment", () => {
    expect(() => new OrchidClient({ baseUrl: "https://smart-me.com@evil.example" })).toThrow(
      /credentials/
    );
    expect(() => new OrchidClient({ baseUrl: "https://smart-me.com/?next=evil.example" })).toThrow(
      /query/
    );
    expect(() => new OrchidClient({ baseUrl: "https://smart-me.com/#frag" })).toThrow(/fragment/);
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" })).toThrow(/Unsupported/);
  });

  test("blocks origin override and protocol-relative endpoint paths", async () => {
    const client = createClient({ fetch: async () => ok() });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow(/Unsafe endpoint path/);
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow(/Unsafe endpoint path/);
    expect(() => client.buildUrl("/api/../admin")).toThrow(/Path traversal/);
    expect(() => client.buildUrl("/api/%5c..%5cadmin")).toThrow(/Unsafe endpoint path/);
    await expect(
      client.request("GET", "//evil.example/steal")
    ).rejects.toThrow(/Unsafe endpoint path/);
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot segments in raw, percent-encoded and backslash forms", async () => {
    const client = createClient({ fetch: async () => ok() });
    const hostile = [
      "..",
      "../../admin",
      "%2e%2e/admin",
      "..%2f..%2fadmin",
      "%252e%252e/admin",
      "a\\..\\b",
      "/absolute",
    ];
    for (const id of hostile) {
      await expect(client.request("GET", "/api/Devices/{id}", { pathParams: { id } })).rejects.toThrow(
        /traversal|rejected/
      );
    }
  });

  test("still encodes benign parameters that merely contain a slash", async () => {
    const { fetch, calls } = recorder(() => ok());
    const client = createClient({ fetch });
    await client.request("GET", "/api/Devices/{id}", { pathParams: { id: "a b/c" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Devices/a%20b%2Fc");
  });
});

describe("red-team: prototype pollution", () => {
  test("strips __proto__ and constructor.prototype from JSON bodies", async () => {
    const { fetch, calls } = recorder(() => ok());
    const client = createClient({ fetch });
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted2":true}},"safe":1}'
    );
    await client.request("POST", "/api/Devices", { body: hostile });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ safe: 1 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted2).toBeUndefined();
  });

  test("drops prototype keys from query parameters", () => {
    const query = JSON.parse('{"__proto__":"x","prototype":"y","ok":"1"}');
    expect(toQueryEntries(query)).toEqual([["ok", "1"]]);
  });

  test("strict MCP schemas refuse prototype-shaped input", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "health_get");
    if (!tool) {
      throw new Error("health_get tool missing");
    }
    expect(tool.inputSchema.safeParse(JSON.parse('{"__proto__":{"admin":true}}')).success).toBe(
      false
    );
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF and NUL in header values", async () => {
    const client = new OrchidClient({
      fetch: async () => ok(),
      headers: { "X-Trace": "abc\r\nX-Injected: 1" },
    });
    await expect(client.healthGet()).rejects.toThrow(/CRLF/);
    const nulClient = new OrchidClient({
      fetch: async () => ok(),
      headers: { "X-Trace": "abc\u0000def" },
    });
    await expect(nulClient.healthGet()).rejects.toThrow(/CRLF/);
  });

  test("rejects invalid header names", async () => {
    const client = new OrchidClient({
      fetch: async () => ok(),
      headers: { "X Bad Name": "value" },
    });
    await expect(client.healthGet()).rejects.toThrow(/Invalid header name/);
  });

  test("rejects CRLF smuggled through a path parameter", async () => {
    const client = createClient({ fetch: async () => ok() });
    await expect(
      client.request("GET", "/api/Devices/{id}", { pathParams: { id: "x%0d%0aX-Injected:1" } })
    ).rejects.toThrow(/Control character/);
    await expect(
      client.request("GET", "/api/Devices/{id}", { pathParams: { id: "x\r\ny" } })
    ).rejects.toThrow(/Control character/);
  });
});

describe("red-team: payload denial of service", () => {
  test("rejects deeply nested JSON before serialising", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    expect(() => serializeBody(deep)).toThrow(/nesting too deep/);
  });

  test("rejects oversized bodies and query values", async () => {
    expect(() => serializeBody(Array.from({ length: 9000 }, () => "y".repeat(200)))).toThrow(
      /too large/
    );
    const client = createClient({ fetch: async () => ok() });
    expect(() => client.buildUrl("/api/Health", { filter: "z".repeat(9000) })).toThrow(
      /Query parameter too long/
    );
  });

  test("MCP handlers bound and neutralise hostile nested input", async () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    const { fetch } = recorder(() => ok());
    const server = createMcpServer(new OrchidClient({ fetch }));
    const started = Date.now();
    const result = await server.callTool("devices_post", { body: deep });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(result.isError).toBe(true);
    expect((result.content[0]?.text ?? "").length).toBeLessThan(600);
  });
});

describe("red-team: credential leakage and OAuth refresh race", () => {
  test("ApiError never carries a token in its message or body", async () => {
    const client = new OrchidClient({ fetch: async () => unauthorized(), maxRetries: 0 });
    const error = await client.userGet().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (!(error instanceof ApiError)) {
      throw new Error("expected ApiError");
    }
    expect(error.message).not.toContain(TOKEN);
    expect(JSON.stringify(error.body)).not.toContain(TOKEN);
    expect(error.status).toBe(401);
  });

  test("redaction helpers mask bearer and key=value secrets", () => {
    expect(redactText(`Bearer ${TOKEN}`)).not.toContain(TOKEN);
    expect(redactText(`client_secret=${TOKEN}`)).not.toContain(TOKEN);
    expect(safeErrorMessage(new Error(`token=${TOKEN}`))).not.toContain(TOKEN);
  });

  test("MCP tool errors are redacted before they reach the caller", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => unauthorized() }));
    const result = await server.callTool("devices_get", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(TOKEN);
  });

  test("concurrent refreshes collapse into exactly one single flight", async () => {
    const flight = new SingleFlight();
    let refreshes = 0;
    const refresh = async (): Promise<void> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
    };
    const first = flight.run(refresh);
    expect(flight.pending).toBe(true);
    await Promise.all([first, flight.run(refresh), flight.run(refresh), flight.run(refresh)]);
    expect(refreshes).toBe(1);
    expect(flight.pending).toBe(false);
    await flight.run(refresh);
    expect(refreshes).toBe(2);
  });

  test("a failed refresh releases the single flight", async () => {
    const flight = new SingleFlight();
    await flight.run(async () => {
      throw new Error("refresh failed");
    }).catch(() => undefined);
    expect(flight.pending).toBe(false);
  });
});
