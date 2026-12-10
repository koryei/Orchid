import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

function empty(status = 204): Response {
  return new Response(null, { status });
}

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RG = "my-rg";
const DOMAIN_NAME = "example.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/checkDomainAvailability`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/domains`,
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/generateSsoRequest`,
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/listDomainRecommendations`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/renew`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS).toHaveLength(15);
  });
});

describe("OrchidClient", () => {
  test("listDomains issues GET with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ id: "/sub/1", location: "westus" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, token: "secret-token" });
    const result = await client.listDomains();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.DomainRegistration/domains`);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("checkDomainAvailability posts a JSON body to the provider path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ available: true, domainType: "Regular", name: DOMAIN_NAME })
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkDomainAvailability({ name: DOMAIN_NAME });
    expect(result.available).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.DomainRegistration/checkDomainAvailability`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ name: DOMAIN_NAME });
  });

  test("getDomain encodes path parameters for the domain resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DOMAIN_NAME, location: "westus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getDomain(RG, DOMAIN_NAME);
    expect(result.name).toBe(DOMAIN_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.DomainRegistration/domains/${DOMAIN_NAME}`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateDomain sends PUT with the domain body", async () => {
    const body = { location: "westus", properties: { autoRenew: true } };
    const { fetch, calls } = mockFetch(() => json({ ...body, id: "/sub/1" }, 202));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.createOrUpdateDomain(RG, DOMAIN_NAME, body);
    expect(result.id).toBe("/sub/1");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("deleteDomain forwards forceHardDeleteDomain and tolerates empty 204", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(
      client.deleteDomain(RG, DOMAIN_NAME, { forceHardDeleteDomain: true })
    ).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("forceHardDeleteDomain")).toBe("true");
  });

  test("ownership identifier CRUD hits the nested collection path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "id-1" }] })
        : call === 2
          ? json({ name: "id-1", properties: { ownershipId: "abc" } })
          : json({ name: "id-1", properties: { ownershipId: "xyz" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.listOwnershipIdentifiers(RG, DOMAIN_NAME);
    expect(list.value).toHaveLength(1);
    const got = await client.getOwnershipIdentifier(RG, DOMAIN_NAME, "id-1");
    expect(got.properties?.ownershipId).toBe("abc");
    const patched = await client.updateOwnershipIdentifier(RG, DOMAIN_NAME, "id-1", {
      properties: { ownershipId: "xyz" },
    });
    expect(patched.properties?.ownershipId).toBe("xyz");
    expect(calls).toHaveLength(3);
    const url = new URL(calls[2]?.url ?? "");
    expect(calls[2]?.method).toBe("PATCH");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.DomainRegistration/domains/${DOMAIN_NAME}/domainOwnershipIdentifiers/id-1`
    );
  });

  test("renewDomain posts to the renew action", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.renewDomain(RG, DOMAIN_NAME);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/domains/${DOMAIN_NAME}/renew`)).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listDomains()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listDomains().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.listDomains()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listDomains()).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscription id", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/x", {})).not.toThrow();
    expect(() => client.resolveSubscriptionId({})).toThrow("Missing subscriptionId");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/a/{name}", { name: "../etc/passwd" })).toThrow(
      "Invalid path parameter: name"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Test": "ok\r\nX-Evil: 1" },
    });
    await expect(client.listDomains()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/domains")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({
      fetch: fetchImpl,
      subscriptionId: SUB_ID,
      maxRetries: 0,
    });
    await expect(client.listDomains({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("list_domains handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: DOMAIN_NAME }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "list_domains");
    if (!tool) {
      throw new Error("list_domains tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: DOMAIN_NAME }] }));
  });

  test("get_domain handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("get_domain", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_domain", {
      resourceGroupName: RG,
      domainName: DOMAIN_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("renew_domain handler posts and reports success", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("renew_domain", {
      resourceGroupName: RG,
      domainName: DOMAIN_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ renewed: true }));
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});
