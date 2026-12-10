import { describe, expect, test } from "bun:test";
import {
  SDK_ENDPOINTS,
  ServiceFabricMeshClient,
  type ApplicationResourceDescription,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpTools, type McpTool } from "../src/mcp";
import { assertOriginPinned, json, mockFetch } from "./fixtures";

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "sbz_demo";
const BASE_URL = "https://management.azure.com";
const SECRET_TOKEN = "rt-super-secret-token-value";

function toolNamed(tools: readonly McpTool[], name: string): McpTool {
  const entry = tools.find((candidate) => candidate.name === name);
  if (!entry) {
    throw new Error(`missing tool ${name}`);
  }
  return entry;
}

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let level = 0; level < depth; level += 1) {
    node = { child: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("pins every request to the configured origin regardless of hostile paths", () => {
    const client = new ServiceFabricMeshClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of ["//evil.test/steal", "/\\evil.test", "https://evil.test/x", "@evil.test/x"]) {
      const url = client.buildUrl(hostile);
      assertOriginPinned(url, BASE_URL);
      expect(url.host).toBe("management.azure.com");
    }
  });

  test("rejects credential-bearing, non-HTTP and malformed base URLs", () => {
    expect(() =>
      new ServiceFabricMeshClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")
    ).toThrow("must not embed credentials");
    expect(() => new ServiceFabricMeshClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new ServiceFabricMeshClient({ baseUrl: "not a url" }).buildUrl("/x")).toThrow(
      "Invalid base URL"
    );
  });
});

describe("redteam: path traversal", () => {
  test("blocks literal, encoded and double-encoded traversal plus encoded slashes", async () => {
    const client = new ServiceFabricMeshClient({ fetch: mockFetch(() => json({})).fetch });
    const hostile = [
      "../../etc/passwd",
      "..%2f..%2fetc",
      "%2e%2e%2fsecrets",
      "%252e%252e%252fsecrets",
      "a/b",
      "a\\b",
      "..",
      ".",
      "name\r\nX-Injected: 1",
    ];
    for (const value of hostile) {
      await expect(client.applicationGet(SUBSCRIPTION, RESOURCE_GROUP, value)).rejects.toThrow(
        "Unsafe path parameter"
      );
    }
    await expect(client.applicationGet(SUBSCRIPTION, RESOURCE_GROUP, "a".repeat(513))).rejects.toThrow(
      "Path parameter too long"
    );
  });

  test("still encodes benign identifiers exactly once", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceFabricMeshClient({ fetch });
    await client.applicationGet(SUBSCRIPTION, RESOURCE_GROUP, "my app.v1");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/applications/my%20app.v1")).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__ and constructor keys from outbound bodies", async () => {
    const hostile = JSON.parse(
      '{"location":"EastUS","properties":{"safe":1},"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}}}'
    ) as ApplicationResourceDescription;
    const { fetch, calls } = mockFetch(() => json({ name: "app" }));
    const client = new ServiceFabricMeshClient({ fetch });
    await client.applicationCreate(SUBSCRIPTION, RESOURCE_GROUP, "app", hostile);

    const sent = calls[0]?.body ?? "";
    expect(sent).not.toContain("__proto__");
    expect(sent).not.toContain("polluted");
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
    expect(JSON.parse(sent)).toEqual({ location: "EastUS", properties: { safe: 1 } });
  });

  test("drops polluting keys from parsed responses", async () => {
    const { fetch } = mockFetch(() => new Response('{"value":[],"__proto__":{"polluted":"yes"}}'));
    const client = new ServiceFabricMeshClient({ fetch });
    const result = await client.operationsList();
    expect(Object.keys(result)).toEqual(["value"]);
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and NUL in custom headers and bearer tokens", async () => {
    const headerClient = new ServiceFabricMeshClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "X-Custom": "ok\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(headerClient.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    const tokenClient = new ServiceFabricMeshClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      token: "abc\u0000def",
      maxRetries: 0,
    });
    await expect(tokenClient.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects request-line smuggling through the HTTP method", async () => {
    const client = new ServiceFabricMeshClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.request("GET\r\nX-Evil: 1", "/x")).rejects.toThrow("Invalid HTTP method");
  });
});

describe("redteam: ReDoS and payload exhaustion in Zod schemas", () => {
  test("rejects oversized identifier strings without pathological backtracking", () => {
    const schema = toolNamed(MCP_TOOLS, "application_get").inputSchema;
    const started = Date.now();
    const result = schema.safeParse({
      subscriptionId: "a".repeat(200_000),
      resourceGroupName: RESOURCE_GROUP,
      applicationResourceName: "app",
    });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("rejects encoded traversal and control characters at the schema boundary", () => {
    const schema = toolNamed(MCP_TOOLS, "application_get").inputSchema;
    for (const value of ["%2e%2e%2f", "%252e%252e%252f", "a/b", "a\\b", "..", ".", "x\r\nY: 1"]) {
      expect(
        schema.safeParse({
          subscriptionId: SUBSCRIPTION,
          resourceGroupName: RESOURCE_GROUP,
          applicationResourceName: value,
        }).success
      ).toBe(false);
    }
    expect(
      schema.safeParse({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        applicationResourceName: "valid-name_v1",
      }).success
    ).toBe(true);
  });

  test("rejects deeply nested and key-flooded MCP request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "app" }));
    const entry = toolNamed(createMcpTools(new ServiceFabricMeshClient({ fetch })), "application_create");
    const base = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationResourceName: "app",
    };

    const deep = await entry.handler({
      ...base,
      body: { location: "EastUS", properties: { node: nested(60) } },
    });
    expect(deep.isError).toBe(true);

    const flooded: Record<string, unknown> = {};
    for (let index = 0; index < 300; index += 1) {
      flooded[`key${index}`] = index;
    }
    const wide = await entry.handler({ ...base, body: { location: "EastUS", properties: flooded } });
    expect(wide.isError).toBe(true);

    const poisoned = await entry.handler({
      ...base,
      body: JSON.parse('{"location":"EastUS","properties":{"__proto__":{"x":1}}}'),
    });
    expect(poisoned.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const valid = await entry.handler({
      ...base,
      body: { location: "EastUS", properties: { description: "ok" }, tags: { env: "test" } },
    });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("rejects oversized and over-deep SDK payloads", async () => {
    const client = new ServiceFabricMeshClient({ fetch: mockFetch(() => json({})).fetch });
    const deepBody = nested(30) as unknown as ApplicationResourceDescription;
    await expect(client.applicationCreate(SUBSCRIPTION, RESOURCE_GROUP, "app", deepBody)).rejects.toThrow(
      "Payload nesting too deep"
    );

    const oversized = {
      location: "EastUS",
      properties: { blob: "x".repeat(1_100_000) },
    } as unknown as ApplicationResourceDescription;
    await expect(client.applicationCreate(SUBSCRIPTION, RESOURCE_GROUP, "app", oversized)).rejects.toThrow(
      "Payload too large"
    );
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("never echoes the bearer token into transport error messages", async () => {
    const leakyFetch: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${SECRET_TOKEN}`);
    };
    const client = new ServiceFabricMeshClient({ fetch: leakyFetch, token: SECRET_TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET_TOKEN);
    expect(message).toContain("[REDACTED]");
  });

  test("collapses concurrent refreshes into a single provider call", async () => {
    let providerCalls = 0;
    const tokenProvider = async (): Promise<string> => {
      providerCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return SECRET_TOKEN;
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ServiceFabricMeshClient({ fetch, tokenProvider });
    await Promise.all([client.operationsList(), client.operationsList(), client.operationsList()]);
    expect(providerCalls).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${SECRET_TOKEN}`);
    }
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
  });
});
