import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DeploymentScriptsClient,
  SDK_ENDPOINTS,
  createClient,
  type DeploymentScript,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "script-rg";
const NAME = "MyDeploymentScript";
const BASE = "https://management.azure.com";

const SCRIPT: DeploymentScript = {
  identity: { type: "UserAssigned", userAssignedIdentities: {} },
  kind: "AzurePowerShell",
  location: "westus",
  properties: {
    azPowerShellVersion: "1.7.0",
    retentionInterval: "P7D",
    scriptContent: "Write-Output 'hello'",
    timeout: "PT1H",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deploymentScripts`,
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts`,
      `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}`,
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}`,
      `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}`,
      `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}`,
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}/logs`,
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}/logs/default`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DeploymentScriptsClient", () => {
  test("listBySubscription targets the subscription collection with api-version and bearer auth", async () => {
    const payload = { value: [SCRIPT], nextLink: "https://next.test" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DeploymentScriptsClient({ subscriptionId: SUB, fetch, token: "secret-token" });
    await expect(client.listBySubscription()).resolves.toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Resources/deploymentScripts`);
    expect(url.searchParams.get("api-version")).toBe("2019-10-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup and get encode resource group and script name path segments", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [SCRIPT] }) : json(SCRIPT)
    );
    const client = createClient({ subscriptionId: SUB, fetch });
    await expect(client.listByResourceGroup({ resourceGroupName: RG })).resolves.toEqual({ value: [SCRIPT] });
    await expect(client.get({ resourceGroupName: RG, scriptName: NAME })).resolves.toEqual(SCRIPT);

    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.Resources/deploymentScripts`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.Resources/deploymentScripts/${NAME}`
    );
  });

  test("create sends the deployment script as a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(SCRIPT, 201));
    const client = createClient({ subscriptionId: SUB, fetch });
    await expect(client.create({ resourceGroupName: RG, scriptName: NAME }, SCRIPT)).resolves.toEqual(SCRIPT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SCRIPT);
  });

  test("updateTags patches only the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...SCRIPT, tags: { env: "test" } }));
    const client = createClient({ subscriptionId: SUB, fetch });
    const updated = await client.updateTags(
      { resourceGroupName: RG, scriptName: NAME },
      { tags: { env: "test" } }
    );
    expect(updated.tags).toEqual({ env: "test" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("deleteScript resolves on 204 with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ subscriptionId: SUB, fetch });
    await expect(client.deleteScript({ resourceGroupName: RG, scriptName: NAME })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getLogs and getLogsDefault hit the log sub-resources", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ properties: { log: "line-1" } }] }) : json({ properties: { log: "line-2" } })
    );
    const client = createClient({ subscriptionId: SUB, fetch });
    await expect(client.getLogs({ resourceGroupName: RG, scriptName: NAME })).resolves.toEqual({
      value: [{ properties: { log: "line-1" } }],
    });
    await expect(client.getLogsDefault({ resourceGroupName: RG, scriptName: NAME })).resolves.toEqual({
      properties: { log: "line-2" },
    });
    const base = `/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.Resources/deploymentScripts/${NAME}/logs`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/default`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SCRIPT)
    );
    const client = new DeploymentScriptsClient({
      subscriptionId: SUB,
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.get({ resourceGroupName: RG, scriptName: NAME })).resolves.toEqual(SCRIPT);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const failing = new DeploymentScriptsClient({
      subscriptionId: SUB,
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF injection and non-http base URLs", async () => {
    const client = new DeploymentScriptsClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/subscriptions/../secrets")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/certs", { query: "a\r\nHost: evil" })).toThrow("Invalid CRLF sequence");
    expect(() => new DeploymentScriptsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.listBySubscription()).toThrow("subscriptionId is required");
    await expect(
      new DeploymentScriptsClient({
        subscriptionId: SUB,
        fetch: mockFetch(() => new Response(null, { status: 500 })).fetch,
        maxRetries: 0,
      }).listByResourceGroup({ resourceGroupName: RG })
    ).rejects.toThrow("HTTP 500");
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

  test("deployment_scripts_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SCRIPT));
    const tools = createMcpTools(createClient({ subscriptionId: SUB, fetch }));
    const tool = tools.find((entry) => entry.name === "deployment_scripts_get");
    if (!tool) {
      throw new Error("deployment_scripts_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, scriptName: NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(SCRIPT);
  });

  test("create tool validates the body schema and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json(SCRIPT, 201));
    const server = createMcpServer(createClient({ subscriptionId: SUB, fetch }));
    const invalid = await server.callTool("deployment_scripts_create", {
      resourceGroupName: RG,
      scriptName: NAME,
      body: { kind: "AzurePowerShell" },
    });
    expect(invalid.isError).toBe(true);

    const created = await server.callTool("deployment_scripts_create", {
      resourceGroupName: RG,
      scriptName: NAME,
      body: SCRIPT,
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");

    const unauthorized = createMcpServer(
      createClient({ subscriptionId: SUB, fetch: mockFetch(() => json("unauthorized", 401)).fetch })
    );
    const failure = await unauthorized.callTool("deployment_scripts_list_by_subscription", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tool forwards path parameters and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(createClient({ subscriptionId: SUB, fetch }));
    const result = await server.callTool("deployment_scripts_delete", {
      resourceGroupName: RG,
      scriptName: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
