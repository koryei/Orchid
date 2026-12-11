import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type Project } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { sanitizeHeaderValue, sanitizePathParam } from "../src/security";
import { GROUP_NAME, PROJECT, PROJECT_NAME, RESOURCE_GROUP, SUB_ID } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function deepNest(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

const PROJECT_PARAMS = { resourceGroupName: RESOURCE_GROUP, projectName: PROJECT_NAME } as const;

describe("redteam: SSRF and origin override", () => {
  test("refuses non-http base URLs and origin-escaping path segments", () => {
    const hostile = new OrchidClient({ baseUrl: "javascript:alert(1)", subscriptionId: SUB_ID });
    expect(() => hostile.buildUrl("/projects")).toThrow("Unsupported protocol");

    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/projects/{projectName}", { projectName: "//evil.test/steal" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/projects/{projectName}", { projectName: "https://evil.test" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/projects/{projectName}", { projectName: "@evil.test" })).not.toThrow();
    expect(client.buildUrl("/projects/{projectName}", { projectName: "@evil.test" }).origin).toBe(
      "https://management.azure.com"
    );
  });

  test("refuses header and query injection through the api-version and query values", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/projects", {}, { "api-version": "1\r\nHost: evil.test" })).toThrow(
      "Invalid control character in query value"
    );
    expect(() => client.buildUrl("/projects", {}, { "api-version": "x".repeat(4100) })).toThrow(
      "Query value too long"
    );
    const safe = client.buildUrl("/projects", {}, { "api-version": "2018-02-02" });
    expect(safe.origin).toBe("https://management.azure.com");
    expect(safe.searchParams.get("api-version")).toBe("2018-02-02");
  });
});

describe("redteam: path traversal", () => {
  test("refuses every raw, encoded and double-encoded traversal form", () => {
    const hostile = [
      "..",
      "../admin",
      "..\\admin",
      "%2e%2e%2fadmin",
      "%2E%2E%2Fadmin",
      "%252e%252e%252fadmin",
      "a%2Fb",
      "a%5Cb",
      "group\u0000name",
    ];
    for (const value of hostile) {
      expect(() => sanitizePathParam(value)).toThrow("Unsafe path parameter");
    }
    expect(sanitizePathParam("group01")).toBe("group01");
    expect(sanitizePathParam("group 01")).toBe("group%2001");
  });

  test("SDK calls reject traversal in path parameters before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.getGroup({ ...PROJECT_PARAMS, groupName: "%2e%2e%2fadmin" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getProject({ ...PROJECT_PARAMS, projectName: "..%2f..%2fsubscriptions" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses prototype keys in request bodies before the request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as unknown as Project;
    await expect(client.createProject(PROJECT_PARAMS, polluted)).rejects.toThrow("Prototype pollution key");
    const nested = JSON.parse('{"tags":{"constructor":{"prototype":{"polluted":true}}}}') as unknown as Project;
    await expect(client.updateProject(PROJECT_PARAMS, nested)).rejects.toThrow("Prototype pollution key");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("strips prototype keys from hostile response bodies", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"__proto__":{"polluted":true},"name":"project01"}', { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getProject(PROJECT_PARAMS);
    expect(result.name).toBe("project01");
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("MCP schemas refuse prototype keys in tool input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PROJECT)).fetch }));
    const polluted = JSON.parse(
      '{"resourceGroupName":"rg","projectName":"p","project":{"__proto__":{"polluted":true}}}'
    );
    const result = await server.callTool("projects_create", polluted);
    expect(result.isError).toBe(true);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF and control characters in custom headers, bearer token and accept-language", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT));
    const custom = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(custom.getProject(PROJECT_PARAMS)).rejects.toThrow("Invalid CRLF sequence");

    const tokenClient = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0, accessToken: "tok\r\nX-Evil: 1" });
    await expect(tokenClient.getProject(PROJECT_PARAMS)).rejects.toThrow("Invalid CRLF sequence");

    const languageClient = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(
      languageClient.getProject(PROJECT_PARAMS, { acceptLanguage: "en-US\r\nX-Evil: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("header sanitizer refuses bare LF, NUL and accepts plain values", () => {
    expect(() => sanitizeHeaderValue("a\nb")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid control character");
    expect(sanitizeHeaderValue("application/json")).toBe("application/json");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("refuses deeply nested, oversized and cyclic request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const nested = deepNest(64) as unknown as Project;
    await expect(client.createProject(PROJECT_PARAMS, nested)).rejects.toThrow("Payload nesting too deep");

    const oversized = { tags: { blob: "x".repeat(70_000) } } as unknown as Project;
    await expect(client.createProject(PROJECT_PARAMS, oversized)).rejects.toThrow("Payload too large");

    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    await expect(client.createProject(PROJECT_PARAMS, cyclic as unknown as Project)).rejects.toThrow(
      "Cyclic payload rejected"
    );
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas refuse oversized and non-string path parameters without stalling", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PROJECT)).fetch }));
    const oversized = await server.callTool("machines_get", {
      ...PROJECT_PARAMS,
      machineName: "a".repeat(300),
    });
    expect(oversized.isError).toBe(true);
    const nested = await server.callTool("groups_get", {
      ...PROJECT_PARAMS,
      groupName: deepNest(32),
    });
    expect(nested.isError).toBe(true);
    const started = Date.now();
    const hostileName = `${"a".repeat(5000)}!`;
    const hostile = await server.callTool("groups_get", { ...PROJECT_PARAMS, groupName: hostileName });
    expect(hostile.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: auth token leakage and refresh race", () => {
  test("never echoes the bearer token in transport errors", async () => {
    const token = "sup3r-secret-token";
    const failing: FetchLike = async () => {
      throw new Error(`socket closed while sending ${token}`);
    };
    const client = new OrchidClient({ fetch: failing, subscriptionId: SUB_ID, maxRetries: 0, accessToken: token });
    const error = await client.getProject(PROJECT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message.includes(token)).toBe(false);
    expect(message.includes("[REDACTED]")).toBe(true);
  });

  test("never echoes the bearer token in HTTP error messages", async () => {
    const token = "sup3r-secret-token";
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: `bad Bearer ${token}` }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0, accessToken: token });
    const error = await client.getProject(PROJECT_PARAMS).catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message.includes(token)).toBe(false);
    expect(message.startsWith("HTTP 401")).toBe(true);
  });

  test("concurrent requests refresh the token without cross-contamination", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        issued += 1;
        const mine = issued;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${mine}`;
      },
    });
    const results = await Promise.all(Array.from({ length: 5 }, () => client.getProject(PROJECT_PARAMS)));
    expect(results).toHaveLength(5);
    const headers = calls.map((call) => call.headers.get("Authorization") ?? "");
    expect(headers.every((value) => /^Bearer token-\d+$/.test(value))).toBe(true);
    expect(headers.some((value) => value.includes("undefined"))).toBe(false);
    expect(new Set(headers).size).toBe(5);
  });

  test("group and project names stay inside the path during a token race", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => "token-race",
    });
    await Promise.all([
      client.getGroup({ ...PROJECT_PARAMS, groupName: GROUP_NAME }),
      client.getProject(PROJECT_PARAMS),
    ]);
    for (const call of calls) {
      expect(call.url.origin).toBe("https://management.azure.com");
      expect(call.url.pathname.includes("..")).toBe(false);
      expect(call.headers.get("Authorization")).toBe("Bearer token-race");
    }
  });
});
