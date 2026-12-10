import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AutomationVariableClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Variable,
  type VariableListResult,
} from "../src/client";
import {
  MCP_TOOLS,
  VARIABLE_LIST_RESPONSE_SCHEMA,
  VARIABLE_RESPONSE_SCHEMA,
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
const VARIABLE_NAME = "myVariable";
const VARIABLES_PATH_TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/variables";
const VARIABLE_PATH_TEMPLATE = `${VARIABLES_PATH_TEMPLATE}/{variableName}`;
const VARIABLES_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/variables`;
const VARIABLE_PATH = `${VARIABLES_PATH}/${VARIABLE_NAME}`;

const account = {
  resourceGroupName: RESOURCE_GROUP,
  automationAccountName: ACCOUNT,
  subscriptionId: SUBSCRIPTION,
};

const SAMPLE_VARIABLE: Variable = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/variables/${VARIABLE_NAME}`,
  name: VARIABLE_NAME,
  type: "Microsoft.Automation/AutomationAccounts/Variables",
  properties: {
    creationTime: "2017-03-28T22:59:00.937+00:00",
    description: "my description",
    isEncrypted: false,
    lastModifiedTime: "2017-03-28T22:59:00.937+00:00",
    value: "\"ComputerName.domain.com\"",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI method/path pair exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(
      [
        `DELETE ${VARIABLE_PATH_TEMPLATE}`,
        `GET ${VARIABLES_PATH_TEMPLATE}`,
        `GET ${VARIABLE_PATH_TEMPLATE}`,
        `PATCH ${VARIABLE_PATH_TEMPLATE}`,
        `PUT ${VARIABLE_PATH_TEMPLATE}`,
      ].sort()
    );
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId).sort()).toEqual(
      [
        "Variable_CreateOrUpdate",
        "Variable_Delete",
        "Variable_Get",
        "Variable_ListByAutomationAccount",
        "Variable_Update",
      ].sort()
    );
  });
});

describe("AutomationVariableClient", () => {
  test("listVariables targets the management host with api-version and decodes JSON", async () => {
    const list: VariableListResult = { value: [SAMPLE_VARIABLE], nextLink: "" };
    const { fetch, calls } = mockFetch(() => json(list));
    const client = new AutomationVariableClient({ fetch, token: "secret-token" });
    const result = await client.listVariables(account);
    expect(result).toEqual(list);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(VARIABLES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getVariable addresses the requested variable name", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_VARIABLE));
    const client = createClient({ fetch });
    const variable = await client.getVariable({ ...account, variableName: VARIABLE_NAME });
    expect(variable).toEqual(SAMPLE_VARIABLE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(VARIABLE_PATH);
  });

  test("createOrUpdateVariable sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_VARIABLE, 201));
    const client = new AutomationVariableClient({ fetch });
    const body = { name: VARIABLE_NAME, properties: { value: "\"a\"", isEncrypted: false } };
    await client.createOrUpdateVariable({ ...account, variableName: VARIABLE_NAME, body });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(VARIABLE_PATH);
  });

  test("updateVariable sends PATCH and deleteVariable resolves on 200", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ ...SAMPLE_VARIABLE, properties: { ...SAMPLE_VARIABLE.properties, value: "\"new\"" } })
        : new Response(null, { status: 200 })
    );
    const client = new AutomationVariableClient({ fetch });
    const updated = await client.updateVariable({
      ...account,
      variableName: VARIABLE_NAME,
      body: { properties: { value: "\"new\"" } },
    });
    expect(updated.properties?.value).toBe("\"new\"");
    await expect(client.deleteVariable({ ...account, variableName: VARIABLE_NAME })).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("listAllVariables follows nextLink and rejects cross-origin pages", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.has("$skip")
        ? json({ value: [{ name: "second" }] })
        : json({ value: [{ name: "first" }], nextLink: `https://management.azure.com${VARIABLES_PATH}?$skip=100` })
    );
    const client = new AutomationVariableClient({ fetch });
    const all = await client.listAllVariables(account);
    expect(all.map((entry) => entry.name)).toEqual(["first", "second"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skip")).toBe("100");

    const hostile = mockFetch(() => json({ value: [], nextLink: "https://evil.example/steal" }));
    const guarded = new AutomationVariableClient({ fetch: hostile.fetch });
    await expect(guarded.listAllVariables(account)).rejects.toThrow("URL origin mismatch");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_VARIABLE)
    );
    const client = new AutomationVariableClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVariable({ ...account, variableName: VARIABLE_NAME })).resolves.toEqual(SAMPLE_VARIABLE);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const failing = new AutomationVariableClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getVariable({ ...account, variableName: VARIABLE_NAME })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and unsupported protocols", async () => {
    const traversal = new AutomationVariableClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getVariable({ ...account, variableName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    await expect(traversal.listVariables({ ...account, resourceGroupName: "" })).rejects.toThrow(
      "Missing path parameter: resourceGroupName"
    );

    const malformed = new AutomationVariableClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listVariables(account)).rejects.toThrow("Malformed JSON response");

    expect(() => new AutomationVariableClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new AutomationVariableClient({ headers: { "X-Bad": "a\r\nb" } }).buildUrl("/providers")).not.toThrow();
  });

  test("aborts the request when the caller signal fires", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new AutomationVariableClient({ fetch: hanging, maxRetries: 0, timeoutMs: 5_000 });
    const controller = new AbortController();
    const pending = client.listVariables(account, { signal: controller.signal });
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

  test("input schemas enforce the resource group pattern and required variable name", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "variable_get");
    if (!tool) {
      throw new Error("variable_get tool missing");
    }
    const valid = { ...account, variableName: VARIABLE_NAME };
    expect(tool.inputSchema.safeParse(valid).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...valid, resourceGroupName: "bad name!" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...valid, variableName: "" }).success).toBe(false);
  });

  test("variable_list_by_automation_account handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SAMPLE_VARIABLE] }));
    const tools = createMcpTools(new AutomationVariableClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "variable_list_by_automation_account");
    if (!tool) {
      throw new Error("variable_list_by_automation_account tool missing");
    }
    const result = await tool.handler(account);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [SAMPLE_VARIABLE] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(VARIABLES_PATH);
  });

  test("write tools dispatch through the server with their payloads", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_VARIABLE));
    const server = createMcpServer(new AutomationVariableClient({ fetch }));
    const create = await server.callTool("variable_create_or_update", {
      ...account,
      variableName: VARIABLE_NAME,
      body: { name: VARIABLE_NAME, properties: { value: "\"v\"" } },
    });
    expect(create.isError).toBeUndefined();
    const update = await server.callTool("variable_update", {
      ...account,
      variableName: VARIABLE_NAME,
      body: { properties: { description: "updated" } },
    });
    expect(update.isError).toBeUndefined();
    const remove = await server.callTool("variable_delete", { ...account, variableName: VARIABLE_NAME });
    expect(remove.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new AutomationVariableClient({ fetch }));
    const invalid = await server.callTool("variable_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("variable_get", { ...account, variableName: VARIABLE_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});

describe("Response schemas", () => {
  test("accept the documented variable example payloads", () => {
    expect(VARIABLE_RESPONSE_SCHEMA.safeParse(SAMPLE_VARIABLE).success).toBe(true);
    expect(VARIABLE_RESPONSE_SCHEMA.safeParse({ properties: { isEncrypted: null } }).success).toBe(true);
    expect(VARIABLE_RESPONSE_SCHEMA.safeParse({ properties: { isEncrypted: "no" } }).success).toBe(false);
    expect(
      VARIABLE_LIST_RESPONSE_SCHEMA.safeParse({ nextLink: "https://management.azure.com/next", value: [SAMPLE_VARIABLE] })
        .success
    ).toBe(true);
  });
});
