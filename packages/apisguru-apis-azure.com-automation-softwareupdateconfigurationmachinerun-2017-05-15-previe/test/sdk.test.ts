import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SoftwareUpdateConfigurationMachineRunsClient,
  createClient,
  type FetchLike,
  type SoftwareUpdateConfigurationMachineRun,
  type SoftwareUpdateConfigurationMachineRunListResult,
} from "../src/client";
import {
  MACHINE_RUN_LIST_RESPONSE_SCHEMA,
  MACHINE_RUN_RESPONSE_SCHEMA,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "../src/mcp";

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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
const RESOURCE_GROUP = "mygroup";
const ACCOUNT = "myaccount";
const RUN_ID = "ca440719-34a4-4234-a1a9-3f84faf7788f";
const RUNS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationMachineRuns";
const RUNS_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/softwareUpdateConfigurationMachineRuns`;

const MACHINE_RUN: SoftwareUpdateConfigurationMachineRun = {
  id: `${RUNS_PATH}/${RUN_ID}`,
  name: RUN_ID,
  properties: {
    configuredDuration: "PT2H",
    correlationId: "0b943e57-44d3-4f05-898c-6e92aa617e59",
    creationTime: "2017-10-23T02:33:30.7484961+00:00",
    endTime: "2017-10-23T02:33:36.4166667+00:00",
    error: {},
    job: {},
    lastModifiedBy: "",
    lastModifiedTime: "2017-10-23T02:34:32.4366667+00:00",
    osType: "Windows",
    softwareUpdateConfiguration: { name: "mypatch" },
    sourceComputerId: "3d3f24bf-7037-424e-bfba-aae3b9752f8e",
    startTime: "2017-10-23T02:33:30.7484961+00:00",
    status: "Succeeded",
    targetComputer: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/myvm`,
    targetComputerType: "AzureVirtualMachines",
  },
};

const MACHINE_RUN_LIST: SoftwareUpdateConfigurationMachineRunListResult = {
  nextLink: `https://management.azure.com/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/softwareUpdateConfigurationRuns?api-version=2017-05-15-preview&$skip=100`,
  value: [MACHINE_RUN],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${RUNS_TEMPLATE}`,
      `GET ${RUNS_TEMPLATE}/{softwareUpdateConfigurationMachineRunId}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "SoftwareUpdateConfigurationMachineRuns_List",
      "SoftwareUpdateConfigurationMachineRuns_GetById",
    ]);
  });
});

describe("SoftwareUpdateConfigurationMachineRunsClient", () => {
  test("listMachineRuns targets the management host with api-version, OData filters and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(MACHINE_RUN_LIST));
    const client = new SoftwareUpdateConfigurationMachineRunsClient({ fetch, token: "secret-token" });
    const result = await client.listMachineRuns({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      filter: "properties/correlationId eq 0b943e57-44d3-4f05-898c-6e92aa617e59",
      skip: "0",
      top: "50",
      clientRequestId: "req-1",
    });
    expect(result).toEqual(MACHINE_RUN_LIST);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(RUNS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
    expect(url.searchParams.get("$filter")).toBe(
      "properties/correlationId eq 0b943e57-44d3-4f05-898c-6e92aa617e59"
    );
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("$top")).toBe("50");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.headers.get("clientRequestId")).toBe("req-1");
  });

  test("listMachineRuns omits empty optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listMachineRuns({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      filter: "",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.has("$skip")).toBe(false);
    expect(url.searchParams.has("$top")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
  });

  test("getMachineRunById appends the run id segment and sends clientRequestId", async () => {
    const { fetch, calls } = mockFetch(() => json(MACHINE_RUN));
    const client = new SoftwareUpdateConfigurationMachineRunsClient({ fetch });
    const result = await client.getMachineRunById({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      softwareUpdateConfigurationMachineRunId: RUN_ID,
      clientRequestId: "req-2",
    });
    expect(result).toEqual(MACHINE_RUN);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${RUNS_PATH}/${RUN_ID}`);
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
    expect(calls[0]?.headers.get("clientRequestId")).toBe("req-2");
  });

  test("path segments are percent-encoded and a custom api-version is honoured", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new SoftwareUpdateConfigurationMachineRunsClient({ fetch, apiVersion: "2099-01-01" });
    await client.listMachineRuns({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg with space",
      automationAccountName: ACCOUNT,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/softwareUpdateConfigurationMachineRuns`
    );
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(MACHINE_RUN_LIST)
    );
    const client = new SoftwareUpdateConfigurationMachineRunsClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(
      client.listMachineRuns({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
      })
    ).resolves.toEqual(MACHINE_RUN_LIST);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const failing = new SoftwareUpdateConfigurationMachineRunsClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing
      .getMachineRunById({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
        softwareUpdateConfigurationMachineRunId: RUN_ID,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and unsafe URLs", async () => {
    const client = new SoftwareUpdateConfigurationMachineRunsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getMachineRunById({
        subscriptionId: "..",
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
        softwareUpdateConfigurationMachineRunId: RUN_ID,
      })
    ).rejects.toThrow("Path traversal segment rejected");

    await expect(
      client.listMachineRuns({ subscriptionId: SUBSCRIPTION, resourceGroupName: "", automationAccountName: ACCOUNT })
    ).rejects.toThrow("Missing path parameter: resourceGroupName");

    const malformed = new SoftwareUpdateConfigurationMachineRunsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listMachineRuns({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
      })
    ).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new SoftwareUpdateConfigurationMachineRunsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
    expect(() =>
      new SoftwareUpdateConfigurationMachineRunsClient({ baseUrl: "https://management.azure.com" }).buildUrl(
        "//evil.test/x"
      )
    ).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF header injection and aborts on caller signal", async () => {
    const injected = new SoftwareUpdateConfigurationMachineRunsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nb" },
    });
    await expect(
      injected.listMachineRuns({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");

    const hanging: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new SoftwareUpdateConfigurationMachineRunsClient({ fetch: hanging, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.listMachineRuns(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, automationAccountName: ACCOUNT },
      { signal: controller.signal }
    );
    controller.abort();
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const key of sdkKeys) {
      expect(covered.has(key)).toBe(true);
    }
  });

  test("input schemas enforce required params, resource group pattern and uuid format", () => {
    const listTool = MCP_TOOLS.find((tool) => tool.name.endsWith("_list"));
    const byIdTool = MCP_TOOLS.find((tool) => tool.name.endsWith("_get_by_id"));
    if (!listTool || !byIdTool) {
      throw new Error("MCP tools missing");
    }
    const base = { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, automationAccountName: ACCOUNT };
    expect(listTool.inputSchema.safeParse(base).success).toBe(true);
    expect(listTool.inputSchema.safeParse({ ...base, resourceGroupName: "bad name!" }).success).toBe(false);
    expect(listTool.inputSchema.safeParse({ ...base, filter: 42 }).success).toBe(false);

    expect(byIdTool.inputSchema.safeParse({ ...base, softwareUpdateConfigurationMachineRunId: RUN_ID }).success).toBe(
      true
    );
    expect(
      byIdTool.inputSchema.safeParse({ ...base, softwareUpdateConfigurationMachineRunId: "not-a-uuid" }).success
    ).toBe(false);
  });

  test("list handler executes the SDK call with filters", async () => {
    const { fetch, calls } = mockFetch(() => json(MACHINE_RUN_LIST));
    const tools = createMcpTools(new SoftwareUpdateConfigurationMachineRunsClient({ fetch }));
    const tool = tools.find((entry) => entry.name.endsWith("_list"));
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      top: "10",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(MACHINE_RUN_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(RUNS_PATH);
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("get_by_id handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(MACHINE_RUN));
    const tools = createMcpTools(new SoftwareUpdateConfigurationMachineRunsClient({ fetch }));
    const tool = tools.find((entry) => entry.name.endsWith("_get_by_id"));
    if (!tool) {
      throw new Error("get_by_id tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      softwareUpdateConfigurationMachineRunId: RUN_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(MACHINE_RUN);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RUNS_PATH}/${RUN_ID}`);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new SoftwareUpdateConfigurationMachineRunsClient({ fetch }));
    const invalid = await server.callTool("software_update_configuration_machine_runs_list", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("software_update_configuration_machine_runs_list", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("server lists tools, dispatches calls and rejects unknown tools", async () => {
    const { fetch } = mockFetch(() => json(MACHINE_RUN));
    const server = createMcpServer(new SoftwareUpdateConfigurationMachineRunsClient({ fetch }));
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.listTools().map((tool) => tool.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));

    const ok = await server.callTool("software_update_configuration_machine_runs_get_by_id", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      softwareUpdateConfigurationMachineRunId: RUN_ID,
    });
    expect(ok.isError).toBeUndefined();

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});

describe("Response schemas", () => {
  test("accept the documented machine run payloads", () => {
    expect(MACHINE_RUN_RESPONSE_SCHEMA.safeParse(MACHINE_RUN).success).toBe(true);
    expect(MACHINE_RUN_LIST_RESPONSE_SCHEMA.safeParse(MACHINE_RUN_LIST).success).toBe(true);
    expect(MACHINE_RUN_RESPONSE_SCHEMA.safeParse({ name: 42 }).success).toBe(false);
    expect(MACHINE_RUN_LIST_RESPONSE_SCHEMA.safeParse({ value: "nope" }).success).toBe(false);
  });
});
