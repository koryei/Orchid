import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const charityOrg = {
  charityOrgId: "100001",
  name: "Orchid Animal Rescue",
  missionStatement: "Rescue and rehome animals.",
  description: "A non-profit animal rescue organization.",
  registrationId: "12-3456789",
  website: "https://orchid-rescue.test",
  location: {
    address: { city: "San Jose", country: "US", postalCode: "95125", stateOrProvince: "CA" },
    geoCoordinates: { latitude: 37.33, longitude: -121.89 },
  },
  logoImage: { imageUrl: "https://orchid-rescue.test/logo.png", height: "100", width: "100" },
};

const searchResponse = {
  charityOrgs: [charityOrg],
  href: "/charity_org?limit=20&offset=0",
  limit: 20,
  offset: 0,
  total: 1,
  next: "/charity_org?limit=20&offset=20",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /charity_org",
      "GET /charity_org/{charity_org_id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCharityOrgs sends query params and the marketplace header", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = new OrchidClient({ fetch });
    const page = await client.getCharityOrgs({ marketplaceId: "EBAY_US", q: "animal", limit: "20" });
    expect(page.total).toBe(1);
    expect(page.charityOrgs?.[0]?.name).toBe("Orchid Animal Rescue");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const sent = new URL(calls[0]?.url ?? "");
    expect(sent.origin).toBe("https://api.ebay.com");
    expect(sent.pathname).toBe("/commerce/charity/v1/charity_org");
    expect(sent.searchParams.get("q")).toBe("animal");
    expect(sent.searchParams.get("limit")).toBe("20");
    expect(sent.searchParams.has("offset")).toBe(false);
    expect(sent.searchParams.has("registration_ids")).toBe(false);
  });

  test("getCharityOrgs maps registrationIds to registration_ids", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = createClient({ fetch, accessToken: "app-token" });
    await client.getCharityOrgs({ marketplaceId: "EBAY_GB", registrationIds: "1,2" });
    const sent = new URL(calls[0]?.url ?? "");
    expect(sent.searchParams.get("registration_ids")).toBe("1,2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer app-token");
  });

  test("getCharityOrg encodes the path id and decodes the organization", async () => {
    const { fetch, calls } = mockFetch(() => json(charityOrg));
    const client = new OrchidClient({ fetch });
    const org = await client.getCharityOrg({ charityOrgId: "100 001", marketplaceId: "EBAY_US" });
    expect(org.charityOrgId).toBe("100001");
    expect(org.location?.geoCoordinates?.latitude).toBe(37.33);
    expect(calls[0]?.url).toBe("https://api.ebay.com/commerce/charity/v1/charity_org/100%20001");
  });

  test("honours a custom base URL and per-call timeout override", async () => {
    const { fetch, calls } = mockFetch(() => json(charityOrg));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.test/charity/", timeoutMs: 1_000 });
    await client.getCharityOrg({ charityOrgId: "1", marketplaceId: "EBAY_GB" }, { timeoutMs: 5_000 });
    expect(calls[0]?.url).toBe("https://sandbox.test/charity/charity_org/1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(charityOrg)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const org = await client.getCharityOrg({ charityOrgId: "1", marketplaceId: "EBAY_US" });
    expect(org.name).toBe("Orchid Animal Rescue");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getCharityOrgs({ marketplaceId: "EBAY_US", q: "x" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid marketplace" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCharityOrg({ charityOrgId: "1", marketplaceId: "EBAY_US" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCharityOrgs({ marketplaceId: "EBAY_US", q: "x" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getCharityOrg({ charityOrgId: "1", marketplaceId: "EBAY_US" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/charity_org")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection in the marketplace header", async () => {
    const { fetch } = mockFetch(() => json(searchResponse));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getCharityOrgs({ marketplaceId: "EBAY_US\r\nX-Injected: 1" as "EBAY_US", q: "x" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /charity_org", "GET /charity_org/{charity_org_id}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_charity_orgs handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_charity_orgs");
    if (!tool) {
      throw new Error("search_charity_orgs tool missing");
    }
    const result = await tool.handler({ marketplaceId: "EBAY_US", q: "animal" });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.charityOrgs[0].charityOrgId).toBe("100001");
    expect(calls).toHaveLength(1);
  });

  test("get_charity_org handler returns the organization details", async () => {
    const { fetch, calls } = mockFetch(() => json(charityOrg));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_charity_org");
    if (!tool) {
      throw new Error("get_charity_org tool missing");
    }
    const result = await tool.handler({ charityOrgId: "100001", marketplaceId: "EBAY_GB" });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.missionStatement).toBe("Rescue and rehome animals.");
    expect(calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_GB");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_charity_orgs", { marketplaceId: "EBAY_XX" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search_charity_orgs", { marketplaceId: "EBAY_US", q: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(charityOrg)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
