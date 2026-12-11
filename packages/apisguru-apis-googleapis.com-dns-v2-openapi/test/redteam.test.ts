import { describe, expect, test } from "bun:test";
import { CloudDnsClient, type FetchLike, type JsonObject, type QueryMap } from "../src/client";
import { createMcpServer } from "../src/mcp";

function jsonResponse(body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function okFetch(): FetchLike {
  return async () => jsonResponse({ id: "demo" });
}

function deepObject(levels: number): JsonObject {
  let node: JsonObject = { leaf: true };
  for (let index = 0; index < levels; index += 1) {
    node = { next: node };
  }
  return node;
}

const ZONE = "/dns/v2/projects/{project}/locations/{location}/managedZones";
const ZONE1 = `${ZONE}/{managedZone}`;
const RRSETS = `${ZONE1}/rrsets`;

describe("redteam: SSRF and origin override", () => {
  test("rejects base URLs with embedded credentials, whitespace or backslashes", () => {
    for (const baseUrl of [
      "https://user:pass@evil.test",
      "https://dns.googleapis.com\\@evil.test",
      "https://dns.googleapis.com\r\n.evil.test",
      "ftp://dns.googleapis.com",
    ]) {
      const client = new CloudDnsClient({ baseUrl });
      expect(() => client.buildUrl("/dns/v2/x")).toThrow();
    }
  });

  test("path parameters cannot rewrite the origin, path or query", () => {
    const client = new CloudDnsClient({ baseUrl: "https://dns.googleapis.com" });
    const path = "/dns/v2/{resource}:getIamPolicy";
    expect(() => client.buildUrl(path, { resource: "//evil.test/x" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(path, { resource: "projects/p/../../../etc" })).toThrow(
      "Unsafe path parameter"
    );
    const url = client.buildUrl(path, { resource: "projects/p?x=evil#frag" });
    expect(url.origin).toBe("https://dns.googleapis.com");
    expect(url.searchParams.has("x")).toBe(false);
    expect(url.hash).toBe("");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, percent-encoded octets and encoded slashes", () => {
    const client = new CloudDnsClient({ fetch: okFetch() });
    for (const managedZone of [
      "..",
      "../secret",
      "a/../../b",
      "%2e%2e%2fsecret",
      "a%2Fb",
      "a%5cb",
      "zone\\..\\secret",
      "zone\u0000name",
    ]) {
      expect(() => client.buildUrl(ZONE1, { project: "demo", location: "global", managedZone })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("rejects oversized path parameters before building the URL", () => {
    const client = new CloudDnsClient({ fetch: okFetch() });
    expect(() =>
      client.buildUrl("/dns/v2/projects/{project}/locations/{location}", {
        project: "a".repeat(5000),
        location: "global",
      })
    ).toThrow("Path parameter too long");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON bodies", async () => {
    const client = new CloudDnsClient({ fetch: okFetch(), maxRetries: 0 });
    const direct: JsonObject = JSON.parse('{"__proto__":{"polluted":true}}');
    await expect(
      client.call("POST", ZONE, { project: "demo", location: "global" }, { body: direct })
    ).rejects.toThrow("Prototype pollution key rejected");
    const nested: JsonObject = JSON.parse('{"name":"z","nested":{"constructor":{"prototype":{"x":1}}}}');
    await expect(
      client.call("POST", ZONE, { project: "demo", location: "global" }, { body: nested })
    ).rejects.toThrow("Prototype pollution key rejected");
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("rejects prototype keys smuggled through query parameters", () => {
    const client = new CloudDnsClient({ fetch: okFetch() });
    const query: QueryMap = JSON.parse('{"__proto__":"1"}');
    expect(() => client.buildUrl("/dns/v2/x", {}, query)).toThrow("Prototype pollution key rejected");
    const malformed: QueryMap = JSON.parse('{"bad key":"1"}');
    expect(() => client.buildUrl("/dns/v2/x", {}, malformed)).toThrow("Invalid query parameter name");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom header values and injected header names", async () => {
    const injected = new CloudDnsClient({
      fetch: okFetch(),
      headers: { "X-Trace": "a\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.call("GET", "/dns/v2/projects/{project}/locations/{location}", {
        project: "demo",
        location: "global",
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    const badName = new CloudDnsClient({
      fetch: okFetch(),
      headers: { "X-Bad\r\nInjected": "1" },
      maxRetries: 0,
    });
    await expect(
      badName.call("GET", "/dns/v2/projects/{project}/locations/{location}", {
        project: "demo",
        location: "global",
      })
    ).rejects.toThrow("Invalid header name");
  });

  test("rejects CRLF in the bearer token and control characters in query values", async () => {
    const client = new CloudDnsClient({
      fetch: okFetch(),
      token: "abc\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(
      client.call("GET", "/dns/v2/projects/{project}/locations/{location}", {
        project: "demo",
        location: "global",
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    const clean = new CloudDnsClient({ fetch: okFetch() });
    expect(() => clean.buildUrl("/dns/v2/x", {}, { fields: "a\r\nb" })).toThrow(
      "Invalid control character in query value"
    );
  });
});

describe("redteam: resource exhaustion", () => {
  test("rejects deeply nested and oversized JSON bodies", async () => {
    const client = new CloudDnsClient({ fetch: okFetch(), maxRetries: 0 });
    await expect(
      client.call("POST", ZONE, { project: "demo", location: "global" }, { body: deepObject(20) })
    ).rejects.toThrow("nested too deeply");
    await expect(
      client.call(
        "POST",
        ZONE,
        { project: "demo", location: "global" },
        { body: { name: "a".repeat(100_000) } }
      )
    ).rejects.toThrow("string too long");
    const wide: JsonObject = { rrdatas: new Array(600).fill("a") };
    await expect(
      client.call(
        "POST",
        RRSETS,
        { project: "demo", location: "global", managedZone: "z1" },
        { body: wide }
      )
    ).rejects.toThrow("maximum node count");
  });

  test("sanitises pathological strings in linear time", () => {
    const client = new CloudDnsClient({ fetch: okFetch() });
    const started = Date.now();
    expect(() => client.buildUrl("/dns/v2/x", {}, { fields: `${"a/".repeat(50_000)}!` })).toThrow(
      "Query value too long"
    );
    expect(() =>
      client.buildUrl("/dns/v2/projects/{project}/locations/{location}", {
        project: `${"../".repeat(300)}x`,
        location: "global",
      })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/dns/v2/projects/{project}/locations/{location}", {
        project: `${"../".repeat(20_000)}x`,
        location: "global",
      })
    ).toThrow("Path parameter too long");
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP tools reject oversized and deeply nested input without reaching fetch", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return jsonResponse({});
    };
    const server = createMcpServer(new CloudDnsClient({ fetch: fetchImpl, maxRetries: 0 }));
    const nested = await server.callTool("dns_responsePolicyRules_create", {
      project: "demo",
      location: "global",
      responsePolicy: "rp1",
      body: { localData: deepObject(20) },
    });
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("nested too deeply");
    const oversized = await server.callTool("dns_managedZones_list", {
      project: "demo",
      location: "global",
      query: { fields: "a".repeat(10_000) },
    });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("MCP input string too long");
    const polluted = await server.callTool("dns_responsePolicyRules_create", {
      project: "demo",
      location: "global",
      responsePolicy: "rp1",
      body: JSON.parse('{"localData":{"__proto__":{"polluted":true}}}'),
    });
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("Prototype pollution key rejected");
    expect(calls).toBe(0);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("error messages never echo the bearer token or API key", async () => {
    const token = "sup3r-s3cret-token-value";
    const apiKey = "ak_live_987654321";
    const failing: FetchLike = async () => {
      throw new Error(`upstream refused Bearer ${token} (key ${apiKey})`);
    };
    const client = new CloudDnsClient({ fetch: failing, token, apiKey, maxRetries: 0 });
    const error = await client
      .call("GET", "/dns/v2/projects/{project}/locations/{location}", { project: "demo", location: "global" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).not.toContain(apiKey);
    expect(message).toContain("[redacted]");
  });

  test("concurrent requests share credentials without cross-aborting or leaking", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        seen.push(new Headers(init?.headers).get("Authorization") ?? "");
        const timer = setTimeout(() => resolve(jsonResponse({ id: "demo" })), 10);
        signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted"));
        });
      });
    const client = new CloudDnsClient({ fetch: fetchImpl, token: "shared-token-123", maxRetries: 0 });
    const controller = new AbortController();
    const path = "/dns/v2/projects/{project}/locations/{location}";
    const params = { project: "demo", location: "global" };
    const aborted = client.call("GET", path, params, { signal: controller.signal });
    const survivor = client.call("GET", path, params);
    controller.abort();
    await expect(aborted).rejects.toThrow("aborted");
    await expect(survivor).resolves.toEqual({ id: "demo" });
    expect(new Set(seen)).toEqual(new Set(["Bearer shared-token-123"]));
  });

  test("a stale token is never retried after an auth failure", async () => {
    const attempts: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      attempts.push(auth);
      if (attempts.length === 1) {
        return new Response(JSON.stringify({ message: "expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return jsonResponse({ id: "demo" });
    };
    const client = new CloudDnsClient({ fetch: fetchImpl, token: "stale-token-000", maxRetries: 0 });
    await expect(
      client.call("GET", "/dns/v2/projects/{project}/locations/{location}", {
        project: "demo",
        location: "global",
      })
    ).rejects.toThrow("HTTP 401");
    expect(attempts).toEqual(["Bearer stale-token-000"]);
  });
});
