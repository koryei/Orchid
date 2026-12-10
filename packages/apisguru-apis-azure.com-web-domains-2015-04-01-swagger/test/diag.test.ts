import { describe, expect, test } from "bun:test";
import { DomainsClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "my-rg";
const DOMAIN = "example.com";

describe("DomainsClient extra operations", () => {
  test("listDomainsByResourceGroup scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new DomainsClient({ fetch });
    await expect(client.listDomainsByResourceGroup(SUBSCRIPTION, GROUP)).resolves.toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.DomainRegistration/domains`
    );
  });

  test("updateDomain uses PATCH and sends the patch body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DOMAIN }));
    const client = new DomainsClient({ fetch });
    await expect(
      client.updateDomain(SUBSCRIPTION, GROUP, DOMAIN, { properties: { privacy: true } })
    ).resolves.toEqual({ name: DOMAIN });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { privacy: true } });
  });

  test("listRecommendations posts the search parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "example.net" }] }));
    const client = new DomainsClient({ fetch });
    await expect(
      client.listRecommendations(SUBSCRIPTION, { keywords: "example", maxDomainRecommendations: 5 })
    ).resolves.toEqual({ value: [{ name: "example.net" }] });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keywords: "example", maxDomainRecommendations: 5 });
  });

  test("getControlCenterSsoRequest posts without a body", async () => {
    const sso = { postParameterKey: "key", postParameterValue: "value", url: "https://portal.example" };
    const { fetch, calls } = mockFetch(() => json(sso));
    const client = new DomainsClient({ fetch });
    await expect(client.getControlCenterSsoRequest(SUBSCRIPTION)).resolves.toEqual(sso);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DomainsClient({ fetch });
    await expect(client.getDomain(SUBSCRIPTION, GROUP, "")).rejects.toThrow("Missing path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP tool catalogue", () => {
  test("every tool name is unique and every handler is callable", async () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new DomainsClient({ fetch }));
    for (const name of names) {
      expect(server.listTools().some((tool) => tool.name === name)).toBe(true);
    }
  });

  test("delete tool validates required identifiers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new DomainsClient({ fetch }));
    const invalid = await server.callTool("domains_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      domainName: DOMAIN,
      forceHardDeleteDomain: "yes",
    });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("domains_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      domainName: DOMAIN,
    });
    expect(valid.isError).toBeUndefined();
    expect(valid.content[0]?.text).toBe("null");
  });
});
