import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SourceControlClient,
  createClient,
  type FetchLike,
  type SourceControl,
  type SourceControlListResult,
} from "../src/client";
import {
  MCP_TOOLS,
  SOURCE_CONTROL_LIST_RESPONSE_SCHEMA,
  SOURCE_CONTROL_RESPONSE_SCHEMA,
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
const CONTROL = "mySourceControl";
const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/sourceControls`;
const ITEM_PATH = `${COLLECTION_PATH}/${CONTROL}`;
const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls";
const ITEM_TEMPLATE = `${COLLECTION_TEMPLATE}/{sourceControlName}`;

const SOURCE_CONTROL: SourceControl = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/sourcecontrols/${CONTROL}`,
  name: CONTROL,
  type: "Microsoft.Automation/AutomationAccounts/SourceControls",
  properties: {
    autoSync: true,
    branch: "master",
    creationTime: "2017-03-28T22:59:00.937+00:00",
    description: "my description",
    folderPath: "/folderOne/folderTwo",
    lastModifiedTime: "2017-03-28T22:59:00.937+00:00",
    publishRunbook: true,
    repoUrl: "https://github.com/SampleUserRepro/PowerShell",
    sourceType: "GitHub",
  },
};

const LIST_RESULT: SourceControlListResult = {
  value: [SOURCE_CONTROL],
  nextLink: "https://management.azure.com/next",
};

const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  automationAccountName: ACCOUNT,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "SourceControl_ListByAutomationAccount",
      "SourceControl_Delete",
      "SourceControl_Get",
      "SourceControl_Update",
      "SourceControl_CreateOrUpdate",
    ]);
  });
});

describe("SourceControlClient", () => {
  test("listByAutomationAccount sends $filter and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new SourceControlClient({ fetch, token: "secret-token" });
    const result = await client.listByAutomationAccount({ ...SCOPE, filter: "properties/autoSync eq true" });
    expect(result).toEqual(LIST_RESULT);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("$filter")).toBe("properties/autoSync eq true");
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get returns a single source control", async () => {
    const { fetch, calls } = mockFetch(() => json(SOURCE_CONTROL));
    const client = createClient({ fetch });
    const result = await client.get({ ...SCOPE, sourceControlName: CONTROL });
    expect(result).toEqual(SOURCE_CONTROL);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("createOrUpdate PUTs the JSON body and update PATCHes it", async () => {
    const { fetch, calls } = mockFetch(() => json(SOURCE_CONTROL));
    const client = new SourceControlClient({ fetch });
    await client.createOrUpdate({
      ...SCOPE,
      sourceControlName: CONTROL,
      body: { properties: { repoUrl: SOURCE_CONTROL.properties?.repoUrl, sourceType: "GitHub" } },
    });
    await client.update({
      ...SCOPE,
      sourceControlName: CONTROL,
      body: { properties: { branch: "dev" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { repoUrl: SOURCE_CONTROL.properties?.repoUrl, sourceType: "GitHub" },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { branch: "dev" } });
  });

  test("delete resolves on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new SourceControlClient({ fetch });
    await expect(client.delete({ ...SCOPE, sourceControlName: CONTROL })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("path segments are percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json(SOURCE_CONTROL));
    const client = new SourceControlClient({ fetch });
    await client.get({ ...SCOPE, resourceGroupName: "rg with space", sourceControlName: CONTROL });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/sourceControls/${CONTROL}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SOURCE_CONTROL)
    );
    const client = new SourceControlClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get({ ...SCOPE, sourceControlName: CONTROL })).resolves.toEqual(SOURCE_CONTROL);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const failing = new SourceControlClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get({ ...SCOPE, sourceControlName: CONTROL }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SourceControlClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get({ ...SCOPE, sourceControlName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    await expect(traversal.get({ ...SCOPE, resourceGroupName: "", sourceControlName: CONTROL })).rejects.toThrow(
      "Missing path parameter: resourceGroupName"
    );

    const malformed = new SourceControlClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.get({ ...SCOPE, sourceControlName: CONTROL })).rejects.toThrow("Malformed JSON response");

    expect(() => new SourceControlClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new SourceControlClient({}).buildUrl("/providers", { a: 1 })).not.toThrow();
  });

  test("aborts the request when the caller signal fires", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new SourceControlClient({ fetch: hanging, maxRetries: 0, timeoutMs: 5_000 });
    const controller = new AbortController();
    const pending = client.get({ ...SCOPE, sourceControlName: CONTROL }, { signal: controller.signal });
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
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("input schemas enforce the resource group pattern and required names", () => {
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "SourceControl_Get");
    if (!getTool) {
      throw new Error("SourceControl_Get tool missing");
    }
    expect(getTool.inputSchema.safeParse({ ...SCOPE, sourceControlName: CONTROL }).success).toBe(true);
    expect(getTool.inputSchema.safeParse({ ...SCOPE, sourceControlName: CONTROL, extra: 1 }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ ...SCOPE, resourceGroupName: "bad name!" }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION }).success).toBe(false);

    const createTool = MCP_TOOLS.find((tool) => tool.operationId === "SourceControl_CreateOrUpdate");
    if (!createTool) {
      throw new Error("SourceControl_CreateOrUpdate tool missing");
    }
    expect(createTool.inputSchema.safeParse({ ...SCOPE, sourceControlName: CONTROL }).success).toBe(false);
    expect(
      createTool.inputSchema.safeParse({
        ...SCOPE,
        sourceControlName: CONTROL,
        properties: { sourceType: "GitHub", repoUrl: "https://github.com/x/y" },
      }).success
    ).toBe(true);
    expect(
      createTool.inputSchema.safeParse({
        ...SCOPE,
        sourceControlName: CONTROL,
        properties: { sourceType: "Svn" },
      }).success
    ).toBe(false);
  });

  test("handlers execute the SDK call for every operation", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === COLLECTION_PATH ? json(LIST_RESULT) : json(SOURCE_CONTROL)
    );
    const server = createMcpServer(new SourceControlClient({ fetch }));
    const tools = createMcpTools(new SourceControlClient({ fetch }));
    const input = { ...SCOPE, sourceControlName: CONTROL };

    const list = await server.callTool("source_control_list_by_automation_account", {
      ...SCOPE,
      filter: "name eq 'x'",
    });
    expect(list.isError).toBeUndefined();
    expect(JSON.parse(list.content[0]?.text ?? "{}")).toEqual(LIST_RESULT);

    const fetched = await server.callTool("source_control_get", input);
    expect(fetched.isError).toBeUndefined();
    expect(JSON.parse(fetched.content[0]?.text ?? "{}")).toEqual(SOURCE_CONTROL);

    const created = await server.callTool("source_control_create_or_update", {
      ...input,
      properties: { sourceType: "VsoGit" },
    });
    expect(created.isError).toBeUndefined();

    const updated = await server.callTool("source_control_update", {
      ...input,
      properties: { publishRunbook: false },
    });
    expect(updated.isError).toBeUndefined();

    const deleted = await server.callTool("source_control_delete", input);
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("name eq 'x'");
    expect(tools).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new SourceControlClient({ fetch }));
    const invalid = await server.callTool("source_control_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("source_control_get", { ...SCOPE, sourceControlName: CONTROL });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});

describe("Response schemas", () => {
  test("accept the documented example payloads", () => {
    expect(SOURCE_CONTROL_RESPONSE_SCHEMA.safeParse(SOURCE_CONTROL).success).toBe(true);
    expect(SOURCE_CONTROL_LIST_RESPONSE_SCHEMA.safeParse(LIST_RESULT).success).toBe(true);
    expect(SOURCE_CONTROL_RESPONSE_SCHEMA.safeParse({ properties: { sourceType: "Svn" } }).success).toBe(false);
  });
});
