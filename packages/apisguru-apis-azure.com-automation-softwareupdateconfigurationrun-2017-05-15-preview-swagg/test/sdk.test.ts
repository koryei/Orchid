import { describe, expect, it, test } from "bun:test";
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

const SUBSCRIPTION = "51766542-3ed7-4a72-a187-0c8ab644ddab";
const RUN_ID = "2bd77cfa-2e9c-41b4-a45b-684a77cfeca9";
const TEMPLATE_COLLECTION = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationRuns";
const TEMPLATE_ITEM = `${TEMPLATE_COLLECTION}/{softwareUpdateConfigurationRunId}`;
const CONCRETE_COLLECTION = `/subscriptions/${SUBSCRIPTION}/resourceGroups/mygroup/providers/Microsoft.Automation/automationAccounts/myaccount/softwareUpdateConfigurationRuns`;

const runSample = {
  id: `${CONCRETE_COLLECTION}/${RUN_ID}`,
  name: RUN_ID,
  properties: {
    computerCount: 1,
    configuredDuration: "PT2H",
    creationTime: "2017-10-23T02:30:36.2401233+00:00",
    endTime: "2017-10-23T02:30:42.8466667+00:00",
    failedCount: 0,
    lastModifiedBy: "",
    lastModifiedTime: "2017-10-23T02:31:39.3966667+00:00",
    osType: "Windows",
    softwareUpdateConfiguration: { name: "mypatch" },
    startTime: "2017-10-23T02:30:36.2401233+00:00",
    status: "Succeeded",
    tasks: { preTask: { jobId: "be430e9e-2290-462e-8f86-686407c35fab", source: "preRunbook", status: "Completed" } },
  },
};

const scope = { subscriptionId: SUBSCRIPTION, resourceGroupName: "mygroup", automationAccountName: "myaccount" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TEMPLATE_COLLECTION}`,
      `GET ${TEMPLATE_ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listRuns hits the collection path with api-version and returns the run list", async () => {
    const payload = { value: [runSample], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listRuns(scope);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CONCRETE_COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRuns forwards $filter, $skip, $top and clientRequestId", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listRuns({
      ...scope,
      filter: "properties/status eq 'Failed'",
      skip: "100",
      top: "50",
      clientRequestId: "req-1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("properties/status eq 'Failed'");
    expect(url.searchParams.get("$skip")).toBe("100");
    expect(url.searchParams.get("$top")).toBe("50");
    expect(calls[0]?.headers.get("clientRequestId")).toBe("req-1");
  });

  test("getRunById appends the run id segment and honours a custom apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(runSample));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getRunById({ ...scope, softwareUpdateConfigurationRunId: RUN_ID, apiVersion: "2020-01-01" });
    expect(result).toEqual(runSample);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${CONCRETE_COLLECTION}/${RUN_ID}`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRuns(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  it("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRunById({ ...scope, softwareUpdateConfigurationRunId: RUN_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized", message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listRuns(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRuns(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRuns(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal in parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/softwareUpdateConfigurationRuns")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() =>
      safe.getRunById({ ...scope, softwareUpdateConfigurationRunId: "../../secrets" })
    ).toThrow("Invalid path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${TEMPLATE_COLLECTION}`, `GET ${TEMPLATE_ITEM}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call and serialises the result", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [runSample] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "software_update_configuration_runs_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...scope, top: "10" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [runSample] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("10");
  });

  test("get-by-id tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("software_update_configuration_runs_get_by_id", {
      ...scope,
      softwareUpdateConfigurationRunId: "not-a-uuid",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("software_update_configuration_runs_get_by_id", {
      ...scope,
      softwareUpdateConfigurationRunId: RUN_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
