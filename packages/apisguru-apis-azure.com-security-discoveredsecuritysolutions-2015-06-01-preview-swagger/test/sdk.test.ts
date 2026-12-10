import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DISCOVERED_SECURITY_SOLUTIONS_BY_HOME_REGION_PATH,
  DISCOVERED_SECURITY_SOLUTIONS_PATH,
  DISCOVERED_SECURITY_SOLUTION_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DiscoveredSecuritySolution,
  type DiscoveredSecuritySolutionList,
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

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const RESOURCE_GROUP = "myRg2";
const LOCATION = "centralus";

const SOLUTION: DiscoveredSecuritySolution = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/discoveredSecuritySolutions/paloalto7`,
  location: "eastus2",
  name: "paloalto7",
  type: "Microsoft.Security/locations/discoveredSecuritySolutions",
  properties: {
    offer: "vmseries1",
    publisher: "paloaltonetworks",
    securityFamily: "Ngfw",
    sku: "byol",
  },
};

const SOLUTION_LIST: DiscoveredSecuritySolutionList = {
  value: [SOLUTION],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${DISCOVERED_SECURITY_SOLUTIONS_PATH}`,
      `GET ${DISCOVERED_SECURITY_SOLUTIONS_BY_HOME_REGION_PATH}`,
      `GET ${DISCOVERED_SECURITY_SOLUTION_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("discoveredSecuritySolutionsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SOLUTION_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.discoveredSecuritySolutionsList({ subscriptionId: SUBSCRIPTION_ID });
    expect(result).toEqual(SOLUTION_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Security/discoveredSecuritySolutions`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("discoveredSecuritySolutionsListByHomeRegion interpolates the location", async () => {
    const { fetch, calls } = mockFetch(() => json(SOLUTION_LIST));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.discoveredSecuritySolutionsListByHomeRegion({
      subscriptionId: SUBSCRIPTION_ID,
      ascLocation: LOCATION,
    });
    expect(result).toEqual(SOLUTION_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Security/locations/${LOCATION}/discoveredSecuritySolutions`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("discoveredSecuritySolutionsGet builds the fully qualified resource path", async () => {
    const { fetch, calls } = mockFetch(() => json(SOLUTION));
    const client = new OrchidClient({ fetch });
    const result = await client.discoveredSecuritySolutionsGet({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      ascLocation: LOCATION,
      discoveredSecuritySolutionName: "paloalto7",
    });
    expect(result).toEqual(SOLUTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/discoveredSecuritySolutions/paloalto7`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(SOLUTION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.discoveredSecuritySolutionsList({ subscriptionId: SUBSCRIPTION_ID });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(SOLUTION_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.discoveredSecuritySolutionsList({ subscriptionId: SUBSCRIPTION_ID })).resolves.toEqual(
      SOLUTION_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .discoveredSecuritySolutionsList({ subscriptionId: SUBSCRIPTION_ID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.discoveredSecuritySolutionsList({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.discoveredSecuritySolutionsList({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/operations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.discoveredSecuritySolutionsList({ subscriptionId: "../secrets" })
    ).toThrow("Unsafe path parameter");
    expect(() => httpsClient.discoveredSecuritySolutionsList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/operations/{location}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(SOLUTION_LIST));
    const client = new OrchidClient({ fetch });
    await expect(client.discoveredSecuritySolutionsList({ subscriptionId: SUBSCRIPTION_ID })).resolves.toEqual(
      SOLUTION_LIST
    );
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.discoveredSecuritySolutionsList({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(1);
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
      client.discoveredSecuritySolutionsList({ subscriptionId: SUBSCRIPTION_ID }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${DISCOVERED_SECURITY_SOLUTIONS_PATH}`,
      `GET ${DISCOVERED_SECURITY_SOLUTIONS_BY_HOME_REGION_PATH}`,
      `GET ${DISCOVERED_SECURITY_SOLUTION_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("discovered_security_solutions_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SOLUTION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "discovered_security_solutions_list");
    if (!tool) {
      throw new Error("discovered_security_solutions_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SOLUTION_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Security/discoveredSecuritySolutions`
    );
  });

  test("discovered_security_solutions_get handler forwards every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SOLUTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "discovered_security_solutions_get");
    if (!tool) {
      throw new Error("discovered_security_solutions_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      ascLocation: LOCATION,
      discoveredSecuritySolutionName: "paloalto7",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SOLUTION));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/discoveredSecuritySolutions/paloalto7`
    );
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized", message: "nope" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("discovered_security_solutions_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("discovered_security_solutions_list", {
      subscriptionId: SUBSCRIPTION_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(SOLUTION_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(3);
    expect(server.tools).toHaveLength(3);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("discovered_security_solutions_list_by_home_region", {
      subscriptionId: SUBSCRIPTION_ID,
      ascLocation: LOCATION,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SOLUTION_LIST));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(SOLUTION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("discovered_security_solutions_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
