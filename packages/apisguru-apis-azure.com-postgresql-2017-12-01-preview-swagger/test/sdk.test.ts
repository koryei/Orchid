import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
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

const SUB = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const RG = "TestGroup";
const SERVER = "testserver";
const scope = { subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER };
const serverRoot = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DBforPostgreSQL/servers/${SERVER}`;

describe("SDK endpoint manifest", () => {
  test("covers every (METHOD, path) of the OpenAPI document", () => {
    const spec = JSON.parse(
      readFileSync(
        join(
          import.meta.dir,
          "../../../specs/valid/apisguru-apis-azure.com-postgresql-2017-12-01-preview-swagger.json"
        ),
        "utf8"
      )
    ) as { paths: Record<string, Record<string, unknown>> };
    const expected: string[] = [];
    for (const [path, ops] of Object.entries(spec.paths)) {
      for (const method of ["get", "post", "put", "patch", "delete", "head", "options"]) {
        if (ops[method]) {
          expected.push(`${method.toUpperCase()} ${path}`);
        }
      }
    }
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual.slice().sort()).toEqual(expected.slice().sort());
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "Microsoft.DBforPostgreSQL/servers/read" }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.DBforPostgreSQL/servers/read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DBforPostgreSQL/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-12-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serversGet expands path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SERVER }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const server = await client.serversGet(scope);
    expect(server.name).toBe(SERVER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(serverRoot);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("serversCreate PUTs a JSON body and returns the created server", async () => {
    const body = {
      location: "westus",
      properties: {
        createMode: "Default" as const,
        administratorLogin: "cloudsa",
        administratorLoginPassword: "secret",
      },
      sku: { name: "B_Gen4_1", tier: "Basic" as const, capacity: 1 },
    };
    const { fetch, calls } = mockFetch(() => json({ name: SERVER, location: "westus" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.serversCreate(scope, body);
    expect(created.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("serversDelete resolves to undefined on a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.serversDelete(scope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("database operations encode names and honour the api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "db1" }));
    const client = new OrchidClient({ fetch, apiVersion: "2019-01-01" });
    await client.databasesGet({ ...scope, databaseName: "db 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${serverRoot}/databases/db%201`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("checkNameAvailabilityExecute posts to the subscription-level endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, message: "", reason: "" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.checkNameAvailabilityExecute({}, { name: "pgtestsvc1" });
    expect(result.nameAvailable).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.DBforPostgreSQL/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
  });

  test("locationBasedPerformanceTierList expands locationName", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "Basic" }] }));
    const client = new OrchidClient({ fetch });
    const tiers = await client.locationBasedPerformanceTierList({
      subscriptionId: SUB,
      locationName: "WestUS",
    });
    expect(tiers.value?.[0]?.id).toBe("Basic");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.DBforPostgreSQL/locations/WestUS/performanceTiers`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serversList({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.logFilesListByServer(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.replicasListByServer(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.configurationsListByServer(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.firewallRulesListByServer(scope, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl("/x")
    ).not.toThrow();
  });

  test("throws when a required path parameter is missing", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.configurationsGet({ ...scope, configurationName: "" })).rejects.toThrow(
      "Missing path parameter: configurationName"
    );
  });

  test("createClient returns a configured OrchidClient", () => {
    const client = createClient({ subscriptionId: SUB });
    expect(client).toBeInstanceOf(OrchidClient);
    expect(client.apiVersion).toBe("2017-12-01-preview");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(33);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("servers_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: SERVER }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "servers_get");
    if (!tool) {
      throw new Error("servers_get tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${SERVER}"}`);
  });

  test("firewall_rules_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("firewall_rules_create_or_update", {
      ...scope,
      firewallRuleName: "rule1",
      body: { properties: { startIpAddress: "999.0.0.1", endIpAddress: "1.0.0.1" } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("firewall_rules_create_or_update", {
      ...scope,
      firewallRuleName: "rule1",
      body: { properties: { startIpAddress: "0.0.0.0", endIpAddress: "255.255.255.255" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("servers_restart handler reports success for a 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("servers_restart", scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"ok":true}');
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${serverRoot}/restart`);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(33);
  });
});
