import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type CustomerInput, type FetchLike } from "../src/client";
import { redact } from "../src/guard";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response = () =>
    new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } })
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function hostileClient(): OrchidClient {
  return new OrchidClient({ fetch: recordingFetch().fetch, maxRetries: 0, baseDelayMs: 1 });
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative paths never override the configured origin", () => {
    const client = hostileClient();
    for (const hostile of ["//attacker.example/steal", "///attacker.example/steal", "/\\attacker.example"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://sandbox-api.onsched.com");
      expect(url.hostname).toBe("sandbox-api.onsched.com");
    }
    expect(client.buildUrl("/consumer/v1/customers").origin).toBe("https://sandbox-api.onsched.com");
  });

  test("rejects base URLs with embedded credentials, non-http protocols or control characters", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@sandbox-api.onsched.com" })).toThrow(
      "must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "https://sandbox-api.onsched.com\r\nHost: evil" })).toThrow(
      "Invalid control character"
    );
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/consumer/v1/customers")).toThrow("Unsupported protocol");
    const jsClient = new OrchidClient({ baseUrl: "javascript:alert(1)" });
    expect(() => jsClient.buildUrl("/consumer/v1/customers")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded dots and encoded slashes in path parameters", async () => {
    const client = hostileClient();
    for (const hostile of ["../admin", "..%2fadmin", "%2e%2e/admin", "..\\admin", "%2E%2E%5Cadmin", "a%2Fb"]) {
      await expect(client.getCustomer(hostile)).rejects.toThrow("Unsafe path parameter");
    }
  });

  test("rejects control characters in path parameters", async () => {
    const client = hostileClient();
    await expect(client.getAppointment("abc\r\nHost: evil")).rejects.toThrow("Invalid control character");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON bodies", async () => {
    const client = hostileClient();
    const protoBody = JSON.parse('{"name":"mallory","__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.createCustomer(protoBody as unknown as CustomerInput)).rejects.toThrow(
      "Unsafe object key rejected"
    );
    const ctorBody = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    await expect(client.createCustomer(ctorBody as unknown as CustomerInput)).rejects.toThrow(
      "Unsafe object key rejected"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("rejects prototype-polluting query parameter names", () => {
    const client = hostileClient();
    expect(() => client.buildUrl("/consumer/v1/customers", { ["__proto__"]: "x" })).toThrow(
      "Unsafe query parameter name"
    );
    expect(() => client.buildUrl("/consumer/v1/customers", { ["constructor"]: "x" })).toThrow(
      "Unsafe query parameter name"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and control characters in configured headers", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } })).toThrow(
      "Invalid control character"
    );
    expect(() => new OrchidClient({ headers: { "X Bad Name": "value" } })).toThrow("Invalid header name");
  });

  test("rejects CRLF in the bearer token before any request is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, tokenProvider: () => "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.listCountries()).rejects.toThrow("Invalid control character");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: resource exhaustion", () => {
  test("rejects deeply nested and oversized payloads before serialisation", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    let nested: Record<string, unknown> = { leaf: true };
    for (let depth = 0; depth < 200; depth += 1) {
      nested = { child: nested };
    }
    await expect(client.createCustomer(nested as unknown as CustomerInput)).rejects.toThrow(
      "maximum nesting depth"
    );
    await expect(client.createCustomer({ name: "x".repeat(200_000) })).rejects.toThrow("longer than");
    expect(calls).toHaveLength(0);
  });

  test("MCP tool handlers contain hostile nested payloads as tool errors", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch, maxRetries: 0 }));
    let nested: Record<string, unknown> = { leaf: 1 };
    for (let depth = 0; depth < 200; depth += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("set_appointment_no_show", { id: 1, body: nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum nesting depth");
  });
});

describe("redteam: auth leakage and refresh races", () => {
  test("redacts bearer tokens and secret pairs from surfaced errors", () => {
    const error = new ApiError(
      "upstream rejected Bearer sk-live-123456789 because access_token=supersecret",
      401,
      null
    );
    expect(error.message).not.toContain("sk-live-123456789");
    expect(error.message).not.toContain("supersecret");
    expect(redact("Authorization: Bearer abc.def.ghi")).not.toContain("abc.def.ghi");
    expect(redact("client_secret=topsecretvalue")).not.toContain("topsecretvalue");
  });

  test("collapses concurrent OAuth refreshes into a single provider call", async () => {
    const { fetch, calls } = recordingFetch();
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
    ]);
    expect(issued).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });
});
