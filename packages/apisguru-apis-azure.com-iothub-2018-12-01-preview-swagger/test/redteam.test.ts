import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  encodeSegment,
  redactSecrets,
  sanitizeHeaderValue,
  type FetchLike,
} from "../src/client";
import { assertSafePayload, isPollutionKey, PayloadLimitError } from "../src/limits";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { SingleFlightTokenProvider } from "./auth";
import { delay } from "./chaos-mock";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Client wired to an in-memory fetch that records every request. */
function recorder(response: () => Response = () => new Response("{}", { status: 200 })): {
  client: OrchidClient;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return response();
  };
  return { client: new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }), calls };
}

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", resourceName: "hub" };

describe("redteam: SSRF and origin override", () => {
  test("an absolute or protocol-relative path cannot retarget the request host", () => {
    const { client } = recorder();
    expect(() => client.buildUrl("https://169.254.169.254/latest/meta-data")).toThrow(
      "Unsafe request path"
    );
    expect(() => client.buildUrl("//evil.example/providers/Microsoft.Devices/operations")).toThrow(
      "Unsafe request path"
    );
    expect(() => client.buildUrl("http://evil.example/")).toThrow("Unsafe request path");
  });

  test("credentials embedded in the API root are refused", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")
    ).toThrow("Credentials in URL are not allowed");
    expect(() =>
      new OrchidClient({ baseUrl: "https://management.azure.com/#@evil.example" }).buildUrl("/x")
    ).not.toThrow();
  });

  test("a non-HTTP API root is refused", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  const payloads = ["../../etc/passwd", "%2e%2e%2fsecrets", "..%2fadmin", "a/b", "a\\b"];

  for (const payload of payloads) {
    test(`rejects ${payload} in resourceName`, () => {
      const { client, calls } = recorder();
      expect(() => client.iotHubResourceGet({ ...SCOPE, resourceName: payload })).toThrow(
        /Path traversal blocked|Illegal path parameter/
      );
      expect(calls).toHaveLength(0);
    });
  }

  test("rejects malformed percent-encoding", () => {
    expect(() => encodeSegment("%zz", "jobId")).toThrow("Invalid path parameter encoding");
  });

  test("a hostile iotHubName never escapes the resource group", () => {
    const { client } = recorder();
    expect(() =>
      client.iotHubResourceGetEndpointHealth({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        iotHubName: "../../../subscriptions/other",
      })
    ).toThrow("Path traversal blocked");
  });

  test("benign names are still percent-encoded, not passed through", async () => {
    const { client, calls } = recorder();
    await client.iotHubResourceGet({ ...SCOPE, resourceName: "hub 1" });
    expect(calls[0]?.url.pathname.endsWith("/IotHubs/hub%201")).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in a request body is refused and Object.prototype stays clean", async () => {
    const { client, calls } = recorder();
    const body = JSON.parse('{"tags":{"__proto__":{"polluted":"yes"}}}') as Record<string, unknown>;
    await expect(
      client.iotHubResourceUpdate({ ...SCOPE, body: body as never })
    ).rejects.toThrow("Prototype pollution blocked");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype nested in an array is refused", async () => {
    const { client } = recorder();
    const body = JSON.parse('[{"constructor":{"prototype":{"x":1}}}]') as Record<string, unknown>;
    await expect(
      client.iotHubResourceCreateOrUpdate({ ...SCOPE, body: body as never })
    ).rejects.toThrow("Prototype pollution blocked");
  });

  test("clean bodies are serialized with an inert prototype chain", async () => {
    const { client, calls } = recorder();
    await client.iotHubResourceUpdate({ ...SCOPE, body: { tags: { env: "prod" } } });
    expect(calls[0]?.body).toBe('{"tags":{"env":"prod"}}');
    expect(Object.getPrototypeOf(JSON.parse(calls[0]?.body ?? "{}"))).toBe(Object.prototype);
  });

  test("MCP schemas reject pollution keys in records and free-form properties", () => {
    const updateTool = MCP_TOOLS.find((tool) => tool.name === "iot_hub_resource_update");
    const createTool = MCP_TOOLS.find((tool) => tool.name === "iot_hub_resource_create_or_update");
    if (!updateTool || !createTool) {
      throw new Error("expected MCP tools are missing");
    }
    const polluted = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, string>;
    const update = updateTool.inputSchema.safeParse({ ...SCOPE, body: { tags: polluted } });
    expect(update.success).toBe(false);
    const create = createTool.inputSchema.safeParse({
      ...SCOPE,
      body: { location: "westus", sku: { name: "S1" }, properties: polluted },
    });
    expect(create.success).toBe(false);
    expect(isPollutionKey("a.__proto__.b")).toBe(true);
    expect(isPollutionKey("tags")).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is rejected before any request", async () => {
    const { client, calls } = recorder();
    const injected = new OrchidClient({
      fetch: async () => new Response("{}"),
      headers: { "X-Trace": "ok\r\nX-Admin: true" },
    });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(await client.operationsList()).toEqual({});
    expect(calls).toHaveLength(1);
  });

  test("CRLF in the bearer token or If-Match is rejected", async () => {
    const { client } = recorder();
    const tokenClient = new OrchidClient({
      fetch: async () => new Response("{}"),
      accessToken: "abc\r\nX-Admin: true",
    });
    await expect(tokenClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      client.certificatesGet({ ...SCOPE, certificateName: "cert", ifMatch: "etag\nX: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("ok\0nul")).toThrow("Invalid CRLF sequence");
  });

  test("a hostile header name is rejected too", async () => {
    const hostile = new OrchidClient({
      fetch: async () => new Response("{}"),
      headers: { "X-Evil\r\nX-Admin": "1" },
    });
    await expect(hostile.operationsList()).rejects.toThrow();
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested payloads are rejected without overflowing the stack", () => {
    let deep: Record<string, unknown> = { end: true };
    for (let i = 0; i < 500; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafePayload(deep)).toThrow(PayloadLimitError);
  });

  test("oversized strings are rejected by the bounded MCP schemas", () => {
    const exportTool = MCP_TOOLS.find((tool) => tool.name === "iot_hub_resource_export_devices");
    if (!exportTool) {
      throw new Error("export tool missing");
    }
    const huge = "a".repeat(64 * 1024 + 1);
    const parsed = exportTool.inputSchema.safeParse({
      ...SCOPE,
      body: { exportBlobContainerUri: huge, excludeKeys: false },
    });
    expect(parsed.success).toBe(false);
  });

  test("a huge array of tags is rejected quickly", () => {
    const updateTool = MCP_TOOLS.find((tool) => tool.name === "iot_hub_resource_update");
    if (!updateTool) {
      throw new Error("update tool missing");
    }
    const tags: Record<string, string> = {};
    for (let i = 0; i < 1_200; i += 1) {
      tags[`key-${i}`] = "v";
    }
    const started = Date.now();
    const parsed = updateTool.inputSchema.safeParse({ ...SCOPE, body: { tags } });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  const TOKEN = "supersecret-token-value";

  test("a transport error carrying the bearer token is redacted", async () => {
    const leaking: FetchLike = async () => {
      throw new TypeError(`connect failed for Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: leaking, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[REDACTED]");
  });

  test("ApiError messages and MCP results never echo the token", async () => {
    const unauthorized: FetchLike = async () =>
      new Response(JSON.stringify({ message: `bad token ${TOKEN}` }), { status: 401 });
    const client = new OrchidClient({ fetch: unauthorized, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as ApiError).message)).not.toContain(TOKEN);

    const server = createMcpServer(client);
    const result = await server.callTool("iot_hub_resource_get", SCOPE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
    expect(redactSecrets(`Bearer ${TOKEN}`)).not.toContain(TOKEN);
  });

  test("concurrent refresh during a token rotation happens exactly once", async () => {
    let valid = "token-1";
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider({
      refresh: async () => {
        refreshes += 1;
        await delay(5);
        valid = `token-${refreshes + 1}`;
        return valid;
      },
    });
    const fetchImpl: FetchLike = async (_input, init) => {
      const token = await provider.getToken();
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${token}`);
      return new Response(JSON.stringify({ authorized: headers.get("Authorization") === `Bearer ${valid}` }), {
        status: 200,
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const results = await Promise.all(Array.from({ length: 12 }, () => client.operationsList()));
    expect(refreshes).toBe(1);
    expect(results.every((entry) => (entry as { authorized: boolean }).authorized)).toBe(true);
  });
});
