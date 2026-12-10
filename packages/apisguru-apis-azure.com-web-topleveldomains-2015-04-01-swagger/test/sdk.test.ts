import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TopLevelDomainsClient,
  createClient,
  type FetchLike,
  type TldLegalAgreement,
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

const SUBSCRIPTION = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const TEMPLATE_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains";
const BASE_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.DomainRegistration/topLevelDomains`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `GET ${TEMPLATE_PATH}/{name}`,
      `POST ${TEMPLATE_PATH}/{name}/listAgreements`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("TopLevelDomainsClient", () => {
  test("listTopLevelDomains targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ id: `${BASE_PATH}/com`, name: "com", properties: { name: "com", privacy: true } }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new TopLevelDomainsClient({ fetch, token: "secret-token" });
    await expect(client.listTopLevelDomains(SUBSCRIPTION)).resolves.toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getTopLevelDomain encodes the domain name into the path", async () => {
    const payload = { name: "co.uk", properties: { name: "co.uk", privacy: false } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.getTopLevelDomain(SUBSCRIPTION, "co.uk")).resolves.toEqual(payload);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/co.uk`);
  });

  test("listTopLevelDomainAgreements posts the agreement options as JSON", async () => {
    const agreement: TldLegalAgreement = { agreementKey: "DNRA", title: "Agreement", content: "<p>text</p>" };
    const { fetch, calls } = mockFetch(() => json({ value: [agreement] }));
    const client = createClient({ fetch });
    const result = await client.listTopLevelDomainAgreements(SUBSCRIPTION, "in", {
      forTransfer: true,
      includePrivacy: false,
    });
    expect(result.value).toEqual([agreement]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ forTransfer: true, includePrivacy: false });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/in/listAgreements`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: "net" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new TopLevelDomainsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTopLevelDomains(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new TopLevelDomainsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getTopLevelDomain(SUBSCRIPTION, "com").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new TopLevelDomainsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getTopLevelDomain(SUBSCRIPTION, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new TopLevelDomainsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listTopLevelDomains(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new TopLevelDomainsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("top_level_domains_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "com", properties: { privacy: true } }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new TopLevelDomainsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "top_level_domains_list");
    if (!tool) {
      throw new Error("top_level_domains_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("top_level_domains_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new TopLevelDomainsClient({ fetch }));
    const invalid = await server.callTool("top_level_domains_get", { subscriptionId: "", name: "com" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("top_level_domains_get", { subscriptionId: SUBSCRIPTION, name: "com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("top_level_domains_list_agreements forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new TopLevelDomainsClient({ fetch }));
    const result = await server.callTool("top_level_domains_list_agreements", {
      subscriptionId: SUBSCRIPTION,
      name: "org",
      body: { includePrivacy: true },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ includePrivacy: true });

    const rejected = await server.callTool("top_level_domains_list_agreements", {
      subscriptionId: SUBSCRIPTION,
      name: "org",
      body: { includePrivacy: "yes" },
    });
    expect(rejected.isError).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
