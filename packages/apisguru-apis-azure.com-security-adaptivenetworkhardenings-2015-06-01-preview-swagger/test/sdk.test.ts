import { describe, expect, test } from "bun:test";
import {
  AdaptiveNetworkHardeningsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type AdaptiveNetworkHardening,
  type AdaptiveNetworkHardeningEnforceRequest,
  type AdaptiveNetworkHardeningsList,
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "rg1",
  resourceNamespace: "Microsoft.Compute",
  resourceType: "virtualMachines",
  resourceName: "vm1",
};
const HARDENING_NAME = "default";
const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings";
const SCOPE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1/providers/Microsoft.Security/adaptiveNetworkHardenings`;
const NSG_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/nicNsg`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `GET ${TEMPLATE_PATH}/{adaptiveNetworkHardeningResourceName}`,
      `POST ${TEMPLATE_PATH}/{adaptiveNetworkHardeningResourceName}/{adaptiveNetworkHardeningEnforceAction}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AdaptiveNetworkHardeningsClient", () => {
  test("listByExtendedResource targets the management host with api-version and decodes JSON", async () => {
    const payload: AdaptiveNetworkHardeningsList = {
      value: [
        {
          id: `${SCOPE_PATH}/${HARDENING_NAME}`,
          name: HARDENING_NAME,
          properties: { rules: [{ destinationPort: 3389, direction: "Inbound", protocols: ["TCP"] }] },
          type: "Microsoft.Security/adaptiveNetworkHardenings",
        },
      ],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AdaptiveNetworkHardeningsClient({ fetch, token: "secret-token" });
    const result = await client.listByExtendedResource(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SCOPE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get resolves the single resource path and returns the hardening resource", async () => {
    const resource: AdaptiveNetworkHardening = {
      id: `${SCOPE_PATH}/${HARDENING_NAME}`,
      name: HARDENING_NAME,
      properties: { rulesCalculationTime: "2018-08-15T00:00:00.0000000Z" },
    };
    const { fetch, calls } = mockFetch(() => json(resource));
    const client = createClient({ fetch });
    const result = await client.get({ ...SCOPE, adaptiveNetworkHardeningResourceName: HARDENING_NAME });
    expect(result).toEqual(resource);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SCOPE_PATH}/${HARDENING_NAME}`);
  });

  test("enforce posts the rules body to the enforce action path", async () => {
    const body: AdaptiveNetworkHardeningEnforceRequest = {
      networkSecurityGroups: [NSG_ID],
      rules: [{ destinationPort: 22, direction: "Inbound", ipAddresses: [], name: "rule2", protocols: ["TCP"] }],
    };
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await expect(
      client.enforce({ ...SCOPE, adaptiveNetworkHardeningResourceName: HARDENING_NAME }, body)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SCOPE_PATH}/${HARDENING_NAME}/enforce`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
  });

  test("keeps multi-segment resource ids and encodes single segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByExtendedResource({
      ...SCOPE,
      resourceNamespace: "Microsoft.Network",
      resourceType: "virtualNetworks/subnets",
      resourceName: "vnet 1/subnet a",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/subnets/${encodeURIComponent(
        "vnet 1"
      )}/${encodeURIComponent("subnet a")}/providers/Microsoft.Security/adaptiveNetworkHardenings`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload: AdaptiveNetworkHardeningsList = { value: [{ name: HARDENING_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new AdaptiveNetworkHardeningsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByExtendedResource(SCOPE)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new AdaptiveNetworkHardeningsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .get({ ...SCOPE, adaptiveNetworkHardeningResourceName: HARDENING_NAME })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new AdaptiveNetworkHardeningsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.get({ ...SCOPE, resourceName: "..", adaptiveNetworkHardeningResourceName: HARDENING_NAME })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new AdaptiveNetworkHardeningsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByExtendedResource(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new AdaptiveNetworkHardeningsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
    const crlf = new AdaptiveNetworkHardeningsClient({
      token: "bad\r\nvalue",
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(crlf.listByExtendedResource(SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("list tool handler executes the SDK call", async () => {
    const payload: AdaptiveNetworkHardeningsList = { value: [{ name: HARDENING_NAME }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new AdaptiveNetworkHardeningsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "adaptive_network_hardenings_list_by_extended_resource");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new AdaptiveNetworkHardeningsClient({ fetch }));
    const invalid = await server.callTool("adaptive_network_hardenings_get", {
      ...SCOPE,
      subscriptionId: "not-a-guid",
      adaptiveNetworkHardeningResourceName: HARDENING_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("adaptive_network_hardenings_get", {
      ...SCOPE,
      adaptiveNetworkHardeningResourceName: HARDENING_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("enforce tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new AdaptiveNetworkHardeningsClient({ fetch }));
    const body: AdaptiveNetworkHardeningEnforceRequest = {
      networkSecurityGroups: [NSG_ID],
      rules: [{ destinationPort: 3389, direction: "Inbound", protocols: ["TCP", "UDP"], name: "rule1" }],
    };
    const result = await server.callTool("adaptive_network_hardenings_enforce", {
      ...SCOPE,
      adaptiveNetworkHardeningResourceName: HARDENING_NAME,
      body,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
