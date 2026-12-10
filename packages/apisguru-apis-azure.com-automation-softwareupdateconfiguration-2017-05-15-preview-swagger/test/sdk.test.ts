import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SoftwareUpdateConfigurationClient,
  createClient,
  type FetchLike,
  type SoftwareUpdateConfiguration,
  type SoftwareUpdateConfigurationListResult,
} from "../src/client";
import {
  MCP_TOOLS,
  SOFTWARE_UPDATE_CONFIGURATION_LIST_SCHEMA,
  SOFTWARE_UPDATE_CONFIGURATION_SCHEMA,
  createMcpServer,
  createMcpTools,
} from "../src/mcp";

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
const RESOURCE_GROUP = "rg-automation";
const ACCOUNT = "myAutomationAccount33";
const CONFIG_NAME = "testpatch";
const TEMPLATE_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurations";
const TEMPLATE_ITEM = `${TEMPLATE_COLLECTION}/{softwareUpdateConfigurationName}`;
const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/softwareUpdateConfigurations`;
const ITEM_PATH = `${COLLECTION_PATH}/${CONFIG_NAME}`;

const CONFIGURATION: SoftwareUpdateConfiguration = {
  id: ITEM_PATH,
  name: CONFIG_NAME,
  type: "Microsoft.Automation/automationAccounts/softwareUpdateConfigurations",
  properties: {
    creationTime: "2017-10-19T18:54:50.5233333+00:00",
    provisioningState: "Provisioning",
    scheduleInfo: {
      frequency: "Week",
      interval: 1,
      isEnabled: true,
      startTime: "2017-10-19T12:22:00-07:00",
      timeZone: "America/Los_Angeles",
    },
    updateConfiguration: {
      operatingSystem: "Windows",
      duration: "PT2H",
      azureVirtualMachines: [
        `/subscriptions/${SUBSCRIPTION}/resourceGroups/myresources/providers/Microsoft.Compute/virtualMachines/vm-01`,
      ],
      windows: { includedUpdateClassifications: "Critical" },
    },
  },
};

const LIST_RESULT: SoftwareUpdateConfigurationListResult = {
  value: [
    {
      id: ITEM_PATH,
      name: CONFIG_NAME,
      properties: {
        creationTime: "2017-10-19T18:54:50.5233333+00:00",
        frequency: "Week",
        provisioningState: "Succeeded",
        startTime: "2017-10-19T12:22:00-07:00",
        updateConfiguration: { duration: "PT2H" },
      },
    },
  ],
};

const BASE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  automationAccountName: ACCOUNT,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_COLLECTION}`,
      `DELETE ${TEMPLATE_ITEM}`,
      `GET ${TEMPLATE_ITEM}`,
      `PUT ${TEMPLATE_ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "SoftwareUpdateConfigurations_List",
      "SoftwareUpdateConfigurations_Delete",
      "SoftwareUpdateConfigurations_GetByName",
      "SoftwareUpdateConfigurations_Create",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("SoftwareUpdateConfigurationClient", () => {
  test("list targets the management host with api-version, $filter and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new SoftwareUpdateConfigurationClient({ fetch, token: "secret-token" });
    const result = await client.listSoftwareUpdateConfigurations({ ...BASE, filter: "name eq 'testpatch'" });
    expect(result).toEqual(LIST_RESULT);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'testpatch'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get by name sends clientRequestId and decodes the configuration", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIGURATION));
    const client = createClient({ fetch });
    const result = await client.getSoftwareUpdateConfigurationByName(
      { ...BASE, softwareUpdateConfigurationName: CONFIG_NAME },
      { clientRequestId: "req-1" }
    );
    expect(result).toEqual(CONFIGURATION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
    expect(calls[0]?.headers.get("clientRequestId")).toBe("req-1");
  });

  test("create issues a PUT with a JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIGURATION, 201));
    const client = new SoftwareUpdateConfigurationClient({ fetch });
    const result = await client.createSoftwareUpdateConfiguration({
      ...BASE,
      softwareUpdateConfigurationName: CONFIG_NAME,
      body: CONFIGURATION,
    });
    expect(result.name).toBe(CONFIG_NAME);
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(CONFIGURATION);
  });

  test("delete reports existence from the response status", async () => {
    const existing = mockFetch(() => new Response(null, { status: 200 }));
    const removed = await new SoftwareUpdateConfigurationClient({
      fetch: existing.fetch,
    }).deleteSoftwareUpdateConfiguration({ ...BASE, softwareUpdateConfigurationName: CONFIG_NAME });
    expect(removed).toEqual({ status: 200, deleted: true });
    expect(new URL(existing.calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
    expect(existing.calls[0]?.method).toBe("DELETE");

    const absent = mockFetch(() => new Response(null, { status: 204 }));
    const missing = await new SoftwareUpdateConfigurationClient({
      fetch: absent.fetch,
    }).deleteSoftwareUpdateConfiguration({ ...BASE, softwareUpdateConfigurationName: CONFIG_NAME });
    expect(missing).toEqual({ status: 204, deleted: false });
  });

  test("path segments are percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIGURATION));
    const client = new SoftwareUpdateConfigurationClient({ fetch });
    await client.getSoftwareUpdateConfigurationByName({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg with space",
      automationAccountName: ACCOUNT,
      softwareUpdateConfigurationName: "patch/one",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/softwareUpdateConfigurations/patch%2Fone`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CONFIGURATION)
    );
    const client = new SoftwareUpdateConfigurationClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getSoftwareUpdateConfigurationByName({
      ...BASE,
      softwareUpdateConfigurationName: CONFIG_NAME,
    });
    expect(result).toEqual(CONFIGURATION);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const failing = new SoftwareUpdateConfigurationClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listSoftwareUpdateConfigurations(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and unsafe base URLs", async () => {
    const client = new SoftwareUpdateConfigurationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getSoftwareUpdateConfigurationByName({
        subscriptionId: "..",
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
        softwareUpdateConfigurationName: CONFIG_NAME,
      })
    ).rejects.toThrow("Path traversal segment rejected");

    await expect(
      client.getSoftwareUpdateConfigurationByName({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "",
        automationAccountName: ACCOUNT,
        softwareUpdateConfigurationName: CONFIG_NAME,
      })
    ).rejects.toThrow("Missing path parameter: resourceGroupName");

    const malformed = new SoftwareUpdateConfigurationClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listSoftwareUpdateConfigurations(BASE)).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new SoftwareUpdateConfigurationClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
    expect(() =>
      new SoftwareUpdateConfigurationClient({ headers: { "X-Bad": "a\r\nb" } }).buildUrl("/providers")
    ).not.toThrow();
  });

  test("aborts the request when the caller signal fires", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new SoftwareUpdateConfigurationClient({ fetch: hanging, maxRetries: 0, timeoutMs: 5_000 });
    const controller = new AbortController();
    const pending = client.listSoftwareUpdateConfigurations(BASE, { signal: controller.signal });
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

  test("input schemas enforce the resource group pattern and required body", () => {
    const list = MCP_TOOLS.find((tool) => tool.name === "software_update_configurations_list");
    const create = MCP_TOOLS.find((tool) => tool.name === "software_update_configurations_create");
    if (!list || !create) {
      throw new Error("MCP tools missing");
    }
    expect(list.inputSchema.safeParse(BASE).success).toBe(true);
    expect(list.inputSchema.safeParse({ ...BASE, resourceGroupName: "bad name!" }).success).toBe(false);
    expect(create.inputSchema.safeParse(BASE).success).toBe(false);
    expect(
      create.inputSchema.safeParse({ ...BASE, softwareUpdateConfigurationName: CONFIG_NAME }).success
    ).toBe(false);
    expect(
      create.inputSchema.safeParse({
        ...BASE,
        softwareUpdateConfigurationName: CONFIG_NAME,
        body: { properties: { scheduleInfo: {}, updateConfiguration: {} } },
      }).success
    ).toBe(false);
    expect(
      create.inputSchema.safeParse({
        ...BASE,
        softwareUpdateConfigurationName: CONFIG_NAME,
        body: CONFIGURATION,
      }).success
    ).toBe(true);
  });

  test("list handler executes the SDK call with the filter", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new SoftwareUpdateConfigurationClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "software_update_configurations_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...BASE, filter: "name eq 'testpatch'" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(LIST_RESULT);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("name eq 'testpatch'");
  });

  test("create handler sends the body and returns the created resource", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIGURATION, 201));
    const server = createMcpServer(new SoftwareUpdateConfigurationClient({ fetch }));
    const result = await server.callTool("software_update_configurations_create", {
      ...BASE,
      softwareUpdateConfigurationName: CONFIG_NAME,
      body: CONFIGURATION,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(CONFIGURATION);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new SoftwareUpdateConfigurationClient({ fetch }));
    const invalid = await server.callTool("software_update_configurations_get_by_name", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("software_update_configurations_get_by_name", {
      ...BASE,
      softwareUpdateConfigurationName: CONFIG_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("delete dispatches through the server and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new SoftwareUpdateConfigurationClient({ fetch }));
    const deleted = await server.callTool("software_update_configurations_delete", {
      ...BASE,
      softwareUpdateConfigurationName: CONFIG_NAME,
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ status: 200, deleted: true });
    expect(calls[0]?.method).toBe("DELETE");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});

describe("Response schemas", () => {
  test("accept the documented example payloads", () => {
    expect(SOFTWARE_UPDATE_CONFIGURATION_LIST_SCHEMA.safeParse(LIST_RESULT).success).toBe(true);
    expect(SOFTWARE_UPDATE_CONFIGURATION_LIST_SCHEMA.safeParse({ value: [] }).success).toBe(true);
    expect(SOFTWARE_UPDATE_CONFIGURATION_SCHEMA.safeParse(CONFIGURATION).success).toBe(true);
    expect(SOFTWARE_UPDATE_CONFIGURATION_SCHEMA.safeParse({ properties: {} }).success).toBe(false);
  });
});
