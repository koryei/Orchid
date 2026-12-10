import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Domain,
  type DomainAvailabilityCheckResult,
  type DomainOwnershipIdentifier,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const DOMAIN: Domain = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DomainRegistration/domains/example.com",
  kind: "domain",
  location: "global",
  name: "example.com",
  type: "Microsoft.DomainRegistration/domains",
  properties: { provisioningState: "Succeeded", autoRenew: true },
};

const OWNERSHIP: DomainOwnershipIdentifier = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DomainRegistration/domains/example.com/domainOwnershipIdentifiers/oid",
  name: "oid",
  properties: { ownershipId: "own-1" },
};

const DOMAIN_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/checkDomainAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/domains",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/generateSsoRequest",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/listDomainRecommendations",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains",
      `DELETE ${DOMAIN_PATH}`,
      `GET ${DOMAIN_PATH}`,
      `PATCH ${DOMAIN_PATH}`,
      `PUT ${DOMAIN_PATH}`,
      `GET ${DOMAIN_PATH}/domainOwnershipIdentifiers`,
      `DELETE ${DOMAIN_PATH}/domainOwnershipIdentifiers/{name}`,
      `GET ${DOMAIN_PATH}/domainOwnershipIdentifiers/{name}`,
      `PATCH ${DOMAIN_PATH}/domainOwnershipIdentifiers/{name}`,
      `PUT ${DOMAIN_PATH}/domainOwnershipIdentifiers/{name}`,
      `POST ${DOMAIN_PATH}/renew`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("checkAvailability posts the body to the checkDomainAvailability path", async () => {
    const payload: DomainAvailabilityCheckResult = {
      available: true,
      domainType: "Regular",
      name: "example.com",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.checkAvailability({ subscriptionId: "sub", body: { name: "example.com" } });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.DomainRegistration/checkDomainAvailability"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "example.com" });
  });

  test("domainsList hits the subscription domains collection with bearer auth", async () => {
    const payload = { value: [DOMAIN] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.domainsList({ subscriptionId: "sub" });
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.DomainRegistration/domains"
    );
  });

  test("getControlCenterSsoRequest and listRecommendations use POST", async () => {
    const sso = { postParameterKey: "k", postParameterValue: "v", url: "https://portal.example" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sso) : json({ value: [{ name: "example.com" }] })
    );
    const client = new OrchidClient({ fetch });
    const ssoResult = await client.getControlCenterSsoRequest({ subscriptionId: "sub" });
    expect(ssoResult).toEqual(sso);
    const recommendations = await client.listRecommendations({
      subscriptionId: "sub",
      body: { keywords: "example", maxDomainRecommendations: 5 },
    });
    expect(recommendations.value[0]?.name).toBe("example.com");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("domainsGet encodes resource group and domain path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(DOMAIN));
    const client = new OrchidClient({ fetch });
    const result = await client.domainsGet({
      subscriptionId: "sub",
      resourceGroupName: "my rg",
      domainName: "example.com",
    });
    expect(result.name).toBe("example.com");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/my%20rg/providers/Microsoft.DomainRegistration/domains/example.com"
    );
  });

  test("domainsListByResourceGroup, update and createOrUpdate reach their paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [DOMAIN] }) : json(DOMAIN, call === 2 ? 200 : 202)
    );
    const client = new OrchidClient({ fetch });
    await client.domainsListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    await client.domainsUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      domainName: "example.com",
      body: { location: "global" },
    });
    await client.domainsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      domainName: "example.com",
      body: { location: "global" },
    });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DomainRegistration/domains"
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DomainRegistration/domains/example.com"
    );
  });

  test("domainsDelete sends the optional forceHardDeleteDomain query flag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.domainsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      domainName: "example.com",
      forceHardDeleteDomain: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("forceHardDeleteDomain")).toBe("true");
  });

  test("ownership identifier CRUD uses the collection and item paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ value: [OWNERSHIP] });
      if (call === 2) return new Response(null, { status: 204 });
      return json(OWNERSHIP);
    });
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg", domainName: "example.com" };
    const listed = await client.listOwnershipIdentifiers(base);
    expect(listed.value[0]?.properties?.ownershipId).toBe("own-1");
    await client.deleteOwnershipIdentifier({ ...base, name: "oid" });
    await client.getOwnershipIdentifier({ ...base, name: "oid" });
    await client.updateOwnershipIdentifier({
      ...base,
      name: "oid",
      body: { properties: { ownershipId: "own-1" } },
    });
    await client.createOrUpdateOwnershipIdentifier({
      ...base,
      name: "oid",
      body: { properties: { ownershipId: "own-1" } },
    });
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE", "GET", "PATCH", "PUT"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/domainOwnershipIdentifiers")).toBe(true);
    expect(new URL(calls[4]?.url ?? "").pathname.endsWith("/domainOwnershipIdentifiers/oid")).toBe(true);
  });

  test("domainsRenew posts to the renew sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.domainsRenew({ subscriptionId: "sub", resourceGroupName: "rg", domainName: "example.com" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/domains/example.com/renew")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DOMAIN)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.domainsGet({ subscriptionId: "s", resourceGroupName: "rg", domainName: "example.com" })
    ).resolves.toEqual(DOMAIN);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.domainsList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.domainsList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.domainsList({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/x/providers/Microsoft.DomainRegistration/domains"
      )
    ).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient({ baseUrl: "https://example.test" }).domainsGet({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        domainName: "",
      })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(DOMAIN));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Bad": "value\r\nInjected: 1" },
    });
    await expect(client.domainsList({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
      client.domainsList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(15);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain(`PUT ${DOMAIN_PATH}/domainOwnershipIdentifiers/{name}`);
    expect(keys).toContain(`POST ${DOMAIN_PATH}/renew`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("domains_get handler executes the SDK call and serializes the payload", async () => {
    const { fetch } = mockFetch(() => json(DOMAIN));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "domains_get");
    if (!tool) {
      throw new Error("domains_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      domainName: "example.com",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DOMAIN));
  });

  test("domains_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("domains_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      domainName: "example.com",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("domains_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      domainName: "example.com",
      body: { location: "global" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("domains_list returns serialized data and unknown tools error", async () => {
    const payload = { value: [DOMAIN] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("domains_list", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });

  test("domains_renew handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "domains_renew");
    if (!tool) {
      throw new Error("domains_renew tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      domainName: "example.com",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });
});
