import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, VrniApiError, VrniClient, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, listMcpTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): VrniClient {
  return new VrniClient({
    baseUrl: "https://vrni.example.com/api/ni",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("VrniClient", () => {
  test("createAuthToken posts credentials and returns a token", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { token: "abc==", expiry: 1509332642 }));
    const client = makeClient(fetch);
    const token = await client.createAuthToken({ username: "admin@vrni.com", password: "pw" });
    expect(token.token).toBe("abc==");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/auth/token");
    expect(calls[0]?.headers.get("Authorization")).toBe("NetworkInsight test-token");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ username: "admin@vrni.com", password: "pw" });
  });

  test("deleteAuthToken accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteAuthToken()).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/auth/token");
  });

  test("listEntities forwards paging parameters as a query string", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, {
        results: [{ entity_id: "18230:1:1158969162", entity_type: "VirtualMachine", time: 1509283414 }],
        total_count: 1,
      })
    );
    const client = makeClient(fetch);
    const page = await client.listEntities("vms", { size: 10, cursor: "MTA=" });
    expect(page.total_count).toBe(1);
    expect(page.results?.[0]?.entity_type).toBe("VirtualMachine");
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/entities/vms?size=10&cursor=MTA%3D");
  });

  test("getEntity interpolates the path id and the time query parameter", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { entity_id: "18230:4:1256074202", name: "10.197.17.228" })
    );
    const client = makeClient(fetch);
    const host = await client.getEntity("hosts", "18230:4:1256074202", 1509283414);
    expect(host.entity_id).toBe("18230:4:1256074202");
    expect(calls[0]?.url).toBe(
      "https://vrni.example.com/api/ni/entities/hosts/18230%3A4%3A1256074202?time=1509283414"
    );
  });

  test("getNames posts a names request body", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { entities: [{ entity_id: "18230:1:1", entity_type: "VirtualMachine", name: "vm-1" }] })
    );
    const client = makeClient(fetch);
    const names = await client.getNames({ entities: [{ entity_id: "18230:1:1" }] });
    expect(names.entities?.[0]?.name).toBe("vm-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/entities/names");
  });

  test("getName hits the single-entity names path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { entity_id: "18230:1:1", name: "vm-1" }));
    const client = makeClient(fetch);
    const name = await client.getName("18230:1:1");
    expect(name.name).toBe("vm-1");
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/entities/names/18230%3A1%3A1");
  });

  test("updateSnmpConfig sends the SNMP payload for a data source", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { snmp_enabled: true, snmp_version: "v2c" }));
    const client = makeClient(fetch);
    const cfg = await client.updateSnmpConfig("cisco-switches", "18230:20:1", {
      snmp_enabled: true,
      snmp_version: "v2c",
      config_snmp_2c: { community_string: "public" },
    });
    expect(cfg.snmp_version).toBe("v2c");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(
      "https://vrni.example.com/api/ni/data-sources/cisco-switches/18230%3A20%3A1/snmp-config"
    );
  });

  test("toggleDataSource posts to the enable or disable sub-path", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.toggleDataSource("vcenters", "18230:902:993642895", "disable");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://vrni.example.com/api/ni/data-sources/vcenters/18230%3A902%3A993642895/disable"
    );
  });

  test("addTier posts a tier request under an application", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(201, { entity_id: "18230:562:1266458745", name: "tier-1" })
    );
    const client = makeClient(fetch);
    const tier = await client.addTier("18230:561:271275765", {
      name: "tier-1",
      group_membership_criteria: [
        {
          membership_type: "SearchMembershipCriteria",
          search_membership_criteria: { entity_type: "VirtualMachine", filter: "name = 'vm-1'" },
        },
      ],
    });
    expect(tier.name).toBe("tier-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://vrni.example.com/api/ni/groups/applications/18230%3A561%3A271275765/tiers"
    );
  });

  test("getTier resolves the tier-id path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { entity_id: "18230:562:1266458745" }));
    const client = makeClient(fetch);
    await client.getTier("18230:562:1266458745");
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/groups/tiers/18230%3A562%3A1266458745");
  });

  test("listRecommendedRules posts the group request", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, {
        results: [{ action: "ALLOW", protocols: ["UDP"] }],
        time_range: { start_time: 1, end_time: 2 },
      })
    );
    const client = makeClient(fetch);
    const rules = await client.listRecommendedRules({
      group_1: { entity: { entity_id: "10000:562:1904698621", entity_type: "Tier" } },
      group_2: { entity: { entity_id: "10000:562:1780351215", entity_type: "Tier" } },
    });
    expect(rules.results?.[0]?.action).toBe("ALLOW");
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/micro-seg/recommended-rules");
  });

  test("getVersion returns the API version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { api_version: "1.0.0" }));
    const client = makeClient(fetch);
    const version = await client.getVersion();
    expect(version.api_version).toBe("1.0.0");
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/info/version");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { results: [], total_count: 0 })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const nodes = await client.listNodes();
    expect(nodes.total_count).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "1" })
        : jsonResponse(200, { api_version: "1.0.0" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const version = await client.getVersion();
    expect(version.api_version).toBe("1.0.0");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a VrniApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { code: 404, message: "Not Found" }));
    const client = makeClient(fetch);
    const err = await client.getNode("missing").catch((caught: unknown) => caught);
    expect(err instanceof VrniApiError).toBe(true);
    const apiError = err as VrniApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.apiError?.message).toBe("Not Found");
  });

  test("refreshes the token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new VrniClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getVersion();
    await client.listNodes();
    expect(calls[0]?.headers.get("Authorization")).toBe("NetworkInsight token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("NetworkInsight token-2");
  });

  test("invoke dispatches any operationId from the manifest", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { id: "18230:901:1585583463", node_type: "PROXY_VM" })
    );
    const client = makeClient(fetch);
    const node = await client.invoke<{ node_type?: string }>("getNode", {
      pathParams: { id: "18230:901:1585583463" },
    });
    expect(node.node_type).toBe("PROXY_VM");
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/infra/nodes/18230%3A901%3A1585583463");
  });

  test("invoke rejects an unknown operationId", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.invoke("doesNotExist")).rejects.toThrow("Unknown operation");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://vrni.example.com/api/ni",
      "/entities/{kind}/{id}",
      { kind: "vms", id: "a b" },
      { size: 10, cursor: undefined }
    );
    expect(url).toBe("https://vrni.example.com/api/ni/entities/vms/a%20b?size=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://vrni.example.com/api/ni", "/entities/{id}", { id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/info/version")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://vrni.example.com/api/ni", "/entities/{id}")).toThrow(
      "Missing required path parameter: id"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://vrni.example.com/api/ni", "/search", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("tool names are unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("listMcpTools summarises every tool", () => {
    const listing = listMcpTools();
    expect(listing).toHaveLength(MCP_TOOLS.length);
    expect(listing[0]?.name).toBe(MCP_TOOLS[0]?.name);
  });

  test("entities_list_vms handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { results: [], total_count: 0 }));
    const client = makeClient(fetch);
    const result = await callMcpTool("entities_list_vms", { size: 5 }, client);
    expect(result).toEqual({ results: [], total_count: 0 });
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/entities/vms?size=5");
  });

  test("entities_get_host handler interpolates the path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { entity_id: "18230:4:1", entity_type: "Host" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("entities_get_host", { id: "18230:4:1", time: 1509283414 }, client);
    expect(result).toEqual({ entity_id: "18230:4:1", entity_type: "Host" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/entities/hosts/18230%3A4%3A1?time=1509283414");
  });

  test("search_search_entities handler forwards the request body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { results: [], total_count: 0 }));
    const client = makeClient(fetch);
    const body = { entity_type: "VirtualMachine", filter: "name = 'vm-1'", size: 10 };
    await callMcpTool("search_search_entities", { body }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("applications_add_tier handler forwards the tier body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { entity_id: "18230:562:1", name: "tier-1" }));
    const client = makeClient(fetch);
    const body = { name: "tier-1" };
    const result = await callMcpTool("applications_add_tier", { id: "18230:561:1", body }, client);
    expect(result).toEqual({ entity_id: "18230:562:1", name: "tier-1" });
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/groups/applications/18230%3A561%3A1/tiers");
  });

  test("auth_create handler posts user credentials", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { token: "t", expiry: 1 }));
    const client = makeClient(fetch);
    await callMcpTool("auth_create", { body: { username: "admin@vrni.com", password: "pw" } }, client);
    expect(calls[0]?.url).toBe("https://vrni.example.com/api/ni/auth/token");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ username: "admin@vrni.com", password: "pw" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("entities_list_vms");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ size: "ten" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ size: 10 }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package parity", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(ep.method);
    }
  });

  test("MCP_TOOLS_BY_NAME covers every tool", () => {
    expect(MCP_TOOLS_BY_NAME.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(MCP_TOOLS_BY_NAME.get(tool.name)).toBe(tool);
    }
  });

  test("every templated path parameter is declared by its input schema", () => {
    for (const tool of MCP_TOOLS) {
      const declared = tool.path.match(/\{[^}]+\}/g) ?? [];
      const shape = (tool.inputSchema as { shape?: Record<string, unknown> }).shape ?? {};
      for (const placeholder of declared) {
        expect(Object.keys(shape)).toContain(placeholder.slice(1, -1));
      }
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-vmware.local-vrni-1.0.0-openapi", "test"))).toBe(true);
  });
});
