import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DomainsClient,
  SDK_ENDPOINTS,
  createClient,
  type Domain,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "my-rg";
const DOMAIN = "example.com";
const DOMAIN_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains";
const OWNERSHIP_TEMPLATE = `${DOMAIN_TEMPLATE}/{domainName}/domainOwnershipIdentifiers`;
const DOMAIN_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.DomainRegistration/domains`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/checkDomainAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/domains",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/generateSsoRequest",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/listDomainRecommendations",
      `GET ${DOMAIN_TEMPLATE}`,
      `DELETE ${DOMAIN_TEMPLATE}/{domainName}`,
      `GET ${DOMAIN_TEMPLATE}/{domainName}`,
      `PATCH ${DOMAIN_TEMPLATE}/{domainName}`,
      `PUT ${DOMAIN_TEMPLATE}/{domainName}`,
      `GET ${OWNERSHIP_TEMPLATE}`,
      `DELETE ${OWNERSHIP_TEMPLATE}/{name}`,
      `GET ${OWNERSHIP_TEMPLATE}/{name}`,
      `PATCH ${OWNERSHIP_TEMPLATE}/{name}`,
      `PUT ${OWNERSHIP_TEMPLATE}/{name}`,
      `POST ${DOMAIN_TEMPLATE}/{domainName}/renew`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("DomainsClient", () => {
  test("listDomains targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: DOMAIN, location: "global" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DomainsClient({ fetch, token: "secret-token" });
    const result = await client.listDomains(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.DomainRegistration/domains`);
    expect(url.searchParams.get("api-version")).toBe("2015-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("checkAvailability posts a JSON body", async () => {
    const result = { available: true, domainType: "Regular", name: DOMAIN };
    const { fetch, calls } = mockFetch(() => json(result));
    const client = createClient({ fetch });
    await expect(client.checkAvailability(SUBSCRIPTION, { name: DOMAIN })).resolves.toEqual(result);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: DOMAIN });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.DomainRegistration/checkDomainAvailability`
    );
  });

  test("createOrUpdateDomain sends PUT with the domain body and returns the domain", async () => {
    const body: Domain = { location: "global", properties: { autoRenew: true } };
    const created: Domain = { ...body, id: `/domains/${DOMAIN}`, name: DOMAIN };
    const { fetch, calls } = mockFetch(() => json(created, 202));
    const client = createClient({ fetch });
    await expect(client.createOrUpdateDomain(SUBSCRIPTION, GROUP, DOMAIN, body)).resolves.toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DOMAIN_BASE}/${DOMAIN}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteDomain forwards forceHardDeleteDomain and renewDomain posts", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await expect(
      client.deleteDomain(SUBSCRIPTION, GROUP, DOMAIN, { forceHardDeleteDomain: true })
    ).resolves.toBeUndefined();
    await expect(client.renewDomain(SUBSCRIPTION, GROUP, DOMAIN)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("forceHardDeleteDomain")).toBe("true");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${DOMAIN_BASE}/${DOMAIN}/renew`);
  });

  test("ownership identifier lifecycle resolves paths correctly", async () => {
    const identifier = { name: "id1", properties: { ownershipId: "owner" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(identifier) : json(identifier, 201)
    );
    const client = createClient({ fetch });
    await expect(client.getOwnershipIdentifier(SUBSCRIPTION, GROUP, DOMAIN, "id1")).resolves.toEqual(identifier);
    await expect(
      client.createOrUpdateOwnershipIdentifier(SUBSCRIPTION, GROUP, DOMAIN, "id1", identifier)
    ).resolves.toEqual(identifier);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${DOMAIN_BASE}/${DOMAIN}/domainOwnershipIdentifiers/id1`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const collection = { value: [] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new DomainsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDomains(SUBSCRIPTION)).resolves.toEqual(collection);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DomainsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listDomains(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new DomainsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getDomain(SUBSCRIPTION, GROUP, "..")).rejects.toThrow("Path traversal segment rejected");

    const malformed = new DomainsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listDomains(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new DomainsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("domains_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: DOMAIN }] }));
    const tools = createMcpTools(new DomainsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "domains_list");
    if (!tool) {
      throw new Error("domains_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"example.com\"}]}");
  });

  test("domains_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DomainsClient({ fetch }));
    const invalid = await server.callTool("domains_get", { subscriptionId: "", resourceGroupName: GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("domains_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      domainName: DOMAIN,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("domains_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DOMAIN }));
    const server = createMcpServer(new DomainsClient({ fetch }));
    const result = await server.callTool("domains_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      domainName: DOMAIN,
      body: { properties: { autoRenew: false } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { autoRenew: false } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});
