import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, type McpTool } from "../src/mcp";
import {
  assertSafeHeaderName,
  inspectJsonShape,
  isUnsafeKey,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizePathParam,
} from "../src/security";
import { HUB, HUB_NAME, HUB_PARAMS, RG, SUB_ID } from "./fixtures";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function tool(name: string): McpTool {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing tool ${name}`);
  }
  return found;
}

function oneShotFetch(response: () => Response): FetchLike {
  return async () => response();
}

/** Parse JSON so that `__proto__` becomes an own enumerable key (unlike an object literal). */
function parsed<T>(text: string): T {
  return JSON.parse(text) as T;
}

describe("red-team: SSRF and origin override", () => {
  test("rejects protocol-relative templates, embedded credentials and foreign origins", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Unsafe path template");
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("Unsafe path template");
    expect(() => client.buildUrl("/providers/../secrets")).toThrow("Unsafe path template");
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "Credentials in base URL"
    );
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs", {
        subscriptionId: "https://evil.example",
      })
    ).toThrow("Unsafe path parameter");
    expect(client.buildUrl("/providers/Microsoft.Devices/operations").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("never forwards a request to an attacker-controlled origin", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      seen.push(String(input));
      return json(HUB);
    };
    const client = createClient({ fetch: fetchImpl });
    await client.iotHubResourceGet(HUB_PARAMS);
    expect(seen).toHaveLength(1);
    expect(new URL(seen[0] ?? "").origin).toBe("https://management.azure.com");
  });
});

describe("red-team: path traversal", () => {
  test("rejects raw, encoded, double-encoded and separator payloads", () => {
    for (const payload of [
      "../other",
      "..%2Fother",
      "%2e%2e%2fother",
      "%252e%252e%252fother",
      "..\\other",
      "a/b",
      "hub\nname",
      "",
    ]) {
      expect(() => sanitizePathParam(payload)).toThrow();
    }
    expect(sanitizePathParam("hub-1")).toBe("hub-1");
    expect(sanitizePathParam("hub 1")).toBe("hub%201");
  });

  test("MCP schemas reject traversal inside every path parameter", () => {
    const getHub = tool("iot_hub_resource_get");
    for (const resourceName of ["../secrets", "..%2Fsecrets", "hub/other", "hub\nother"]) {
      expect(getHub.inputSchema.safeParse({ ...HUB_PARAMS, resourceName }).success).toBe(false);
    }
    expect(getHub.inputSchema.safeParse(HUB_PARAMS).success).toBe(true);
  });

  test("SDK refuses traversal before it ever reaches fetch", async () => {
    let called = false;
    const client = new OrchidClient({
      fetch: async () => {
        called = true;
        return json(HUB);
      },
    });
    await expect(client.iotHubResourceGet({ ...HUB_PARAMS, resourceName: "../../keys" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(called).toBe(false);
  });
});

describe("red-team: prototype pollution", () => {
  test("strips __proto__ / constructor / prototype keys from JSON bodies", async () => {
    const bodies: (string | undefined)[] = [];
    const client = new OrchidClient({
      fetch: async (_input, init) => {
        bodies.push(typeof init?.body === "string" ? init.body : undefined);
        return json(HUB);
      },
    });
    const payload = parsed<{ tags?: Record<string, string> }>(
      '{"tags":{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"safe":"yes"}}'
    );
    await client.iotHubResourceUpdate(HUB_PARAMS, payload);
    const sent = parsed<{ tags?: Record<string, unknown> }>(bodies[0] ?? "{}");
    expect(Object.keys(sent.tags ?? {})).toEqual(["safe"]);
    expect(sent.tags?.safe).toBe("yes");
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects unsafe query names and header names", () => {
    const client = new OrchidClient();
    const query = parsed<Record<string, string>>('{"__proto__":"1"}');
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations", {}, query)).toThrow(
      "Unsafe query parameter name"
    );
    const headerObject = parsed<Record<string, string>>('{"__proto__":"x","X-Ok":"1"}');
    expect(() => Object.entries(headerObject).map(([key]) => assertSafeHeaderName(key))).toThrow(
      "Invalid header name"
    );
    expect(isUnsafeKey("constructor")).toBe(true);
    expect(isUnsafeKey("X-Ok")).toBe(false);
  });

  test("MCP tag and property schemas reject pollution keys", () => {
    const update = tool("iot_hub_resource_update");
    const pollutedTags = parsed<unknown>('{"tags":{"__proto__":{"polluted":true}}}');
    expect(update.inputSchema.safeParse({ ...HUB_PARAMS, body: pollutedTags }).success).toBe(false);
    const create = tool("iot_hub_resource_create_or_update");
    const pollutedProperties = parsed<unknown>(
      '{"location":"centraluseuap","sku":{"name":"S1"},"properties":{"constructor":{"prototype":{}}}}'
    );
    expect(create.inputSchema.safeParse({ ...HUB_PARAMS, body: pollutedProperties }).success).toBe(false);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects control characters in header names and values", async () => {
    expect(() => assertSafeHeaderName("X-Bad\r\nX-Evil")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderValue("a\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("x".repeat(9000))).toThrow("maximum length");

    const client = new OrchidClient({
      fetch: oneShotFetch(() => json(HUB)),
      headers: { "X-Custom": "safe" },
      maxRetries: 0,
    });
    await expect(client.iotHubResourceGet(HUB_PARAMS, { apiVersion: "2019-07-01-preview" })).resolves.toEqual(HUB);
  });

  test("rejects CRLF injected auth tokens and If-Match values", async () => {
    const injectedToken = new OrchidClient({
      fetch: oneShotFetch(() => json(HUB)),
      accessToken: "token\r\nX-Evil: 1",
      maxRetries: 0,
    });
    await expect(injectedToken.operationsList()).rejects.toThrow("Invalid CRLF sequence");

    const injectedIfMatch = new OrchidClient({ fetch: oneShotFetch(() => json(HUB)), maxRetries: 0 });
    await expect(
      injectedIfMatch.iotHubResourceCreateOrUpdate(HUB_PARAMS, HUB, {}, "etag\r\nX-Evil: 1")
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("MCP schemas reject oversized strings without pathological backtracking", async () => {
    const listTool = tool("iot_hub_resource_list_by_subscription");
    const started = Date.now();
    const result = await listTool.handler({ subscriptionId: "a".repeat(200_000) });
    const elapsed = Date.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("rejects deeply nested and node-flooded payloads before Zod parsing", async () => {
    let deep: Record<string, unknown> = {};
    const root = deep;
    for (let i = 0; i < 200; i += 1) {
      const next: Record<string, unknown> = {};
      deep.next = next;
      deep = next;
    }
    expect(inspectJsonShape(root, 32, 20_000)).toContain("maximum nesting depth");
    expect(inspectJsonShape({ a: 1 }, 32, 20_000)).toBeNull();

    const server = createMcpServer(new OrchidClient({ fetch: oneShotFetch(() => json(HUB)) }));
    const deepResult = await server.callTool("iot_hub_resource_create_or_update", {
      ...HUB_PARAMS,
      body: { location: "centraluseuap", sku: { name: "S1" }, properties: root },
    });
    expect(deepResult.isError).toBe(true);
    expect(deepResult.content[0]?.text).toContain("maximum nesting depth");

    const flooded = Object.fromEntries(
      Array.from({ length: 30_000 }, (_unused, index) => [`k${index}`, index])
    );
    const floodResult = await server.callTool("iot_hub_resource_create_or_update", {
      ...HUB_PARAMS,
      body: { location: "centraluseuap", sku: { name: "S1" }, properties: flooded },
    });
    expect(floodResult.isError).toBe(true);
    expect(floodResult.content[0]?.text).toContain("maximum node count");
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("redacts bearer tokens from surfaced errors", async () => {
    const secret = "super-secret-token-value";
    const client = new OrchidClient({
      fetch: async () => {
        throw new Error(`upstream rejected Authorization: Bearer ${secret}`);
      },
      accessToken: secret,
      maxRetries: 0,
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("[REDACTED]");
    expect(redactSecrets(`Bearer ${secret}`, secret)).not.toContain(secret);
  });

  test("MCP error results never echo the bearer token", async () => {
    const secret = "mcp-secret-token";
    const server = createMcpServer(
      new OrchidClient({
        fetch: async () => {
          throw new ApiError(`HTTP 401 for GET /x (Bearer ${secret})`, 401, undefined);
        },
        accessToken: secret,
        maxRetries: 0,
      })
    );
    const result = await server.callTool("iot_hub_resource_get", HUB_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });

  test("concurrent requests share a single OAuth refresh (mutex)", async () => {
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: oneShotFetch(() => json(HUB)),
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return "raced-token";
      },
    });
    await Promise.all([
      client.iotHubResourceGet(HUB_PARAMS),
      client.iotHubResourceGet(HUB_PARAMS),
      client.iotHubResourceGet(HUB_PARAMS),
      client.operationsList(),
    ]);
    expect(refreshes).toBe(1);
  });

  test("a failed refresh is not cached and the next call retries it", async () => {
    let attempts = 0;
    const client = createClient({
      fetch: oneShotFetch(() => json(HUB)),
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "second-token";
      },
      maxRetries: 0,
    });
    await expect(client.iotHubResourceGet(HUB_PARAMS)).rejects.toThrow("refresh failed");
    await expect(client.iotHubResourceGet(HUB_PARAMS)).resolves.toEqual(HUB);
    expect(attempts).toBe(2);
  });
});

describe("red-team: schema hygiene", () => {
  test("every MCP tool rejects unknown keys and keeps strict object schemas", () => {
    for (const entry of MCP_TOOLS) {
      expect(entry.inputSchema.safeParse({ unexpected: true, subscriptionId: SUB_ID }).success).toBe(false);
      expect(typeof entry.handler).toBe("function");
      expect(entry.path.startsWith("/")).toBe(true);
    }
    const tools = createMcpTools(new OrchidClient());
    expect(tools).toHaveLength(MCP_TOOLS.length);
    expect(sanitizeJson({ ok: true })).toEqual({ ok: true });
    expect(sanitizeJson(parsed<Record<string, unknown>>('{"__proto__":{"bad":true},"ok":1}'))).toEqual({ ok: 1 });
    expect(HUB_NAME).toBeTruthy();
    expect(RG).toBeTruthy();
  });
});
