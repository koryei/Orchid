import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VisualStudioProjectsClient,
  createClient,
  type FetchLike,
  type ProjectResource,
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

const BASE = "https://management.azure.com";
const ACCOUNT = {
  subscriptionId: "0de7f055-dbea-498d-8e9e-da287eedca90",
  resourceGroupName: "VS-Example-Group",
  rootResourceName: "ExampleAccount",
};
const PROJECT = { ...ACCOUNT, resourceName: "ExampleProject" };
const ACCOUNT_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project";
const PROJECT_PATH = `${ACCOUNT_PATH}/{resourceName}`;
const RESOLVED_ACCOUNT_PATH = `/subscriptions/${ACCOUNT.subscriptionId}/resourceGroups/${ACCOUNT.resourceGroupName}/providers/microsoft.visualstudio/account/${ACCOUNT.rootResourceName}/project`;
const RESOLVED_PROJECT_PATH = `${RESOLVED_ACCOUNT_PATH}/ExampleProject`;

const SAMPLE_PROJECT: ProjectResource = {
  id: RESOLVED_PROJECT_PATH,
  kind: "bootstrappedProject",
  location: "North Central US",
  name: "ExampleProject",
  properties: {
    processTemplateId: "Scrum",
    tfsUniqueIdentifier: "vstfs:///Classification/TeamProject/7a4e6ba5",
    versionControlOption: "Git",
  },
  tags: {},
  type: "microsoft.visualstudio/account/project",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${ACCOUNT_PATH}`,
      `GET ${PROJECT_PATH}`,
      `PATCH ${PROJECT_PATH}`,
      `PUT ${PROJECT_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("VisualStudioProjectsClient", () => {
  test("listByAccountResource targets the account path and decodes JSON", async () => {
    const payload = { value: [SAMPLE_PROJECT] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VisualStudioProjectsClient({ fetch, token: "secret-token" });
    await expect(client.listByAccountResource(ACCOUNT)).resolves.toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(RESOLVED_ACCOUNT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get requests a single project resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROJECT));
    const client = createClient({ fetch });
    await expect(client.get(PROJECT)).resolves.toEqual(SAMPLE_PROJECT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOLVED_PROJECT_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("update PATCHes tags as JSON", async () => {
    const updated = { ...SAMPLE_PROJECT, tags: { NewTag: "NewTagValue" } };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = new VisualStudioProjectsClient({ fetch });
    await expect(client.update(PROJECT, { tags: { NewTag: "NewTagValue" } })).resolves.toEqual(updated);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { NewTag: "NewTagValue" } });
  });

  test("createOrUpdate PUTs the resource and forwards validating", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROJECT));
    const client = new VisualStudioProjectsClient({ fetch });
    await expect(client.createOrUpdate({ ...PROJECT, validating: "" }, SAMPLE_PROJECT)).resolves.toEqual(
      SAMPLE_PROJECT
    );
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(RESOLVED_PROJECT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-08-01-preview");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SAMPLE_PROJECT);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PROJECT)
    );
    const client = new VisualStudioProjectsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(PROJECT)).resolves.toEqual(SAMPLE_PROJECT);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "503" } }, 503));
    const failing = new VisualStudioProjectsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(PROJECT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF header injection and cross-origin base URLs", async () => {
    const client = new VisualStudioProjectsClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/project/../secrets")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/project", { tags: "a\r\nHost: evil" })).toThrow("Invalid CRLF sequence");
    expect(() => new VisualStudioProjectsClient({ baseUrl: "ftp://example.test" }).buildUrl("/project")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      new VisualStudioProjectsClient({
        fetch: mockFetch(() => new Response(null, { status: 500 })).fetch,
        maxRetries: 0,
      }).get(PROJECT)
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

  test("projects_list_by_account_resource handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [SAMPLE_PROJECT] }));
    const tools = createMcpTools(new VisualStudioProjectsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "projects_list_by_account_resource");
    if (!tool) {
      throw new Error("projects_list_by_account_resource tool missing");
    }
    const result = await tool.handler(ACCOUNT);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [SAMPLE_PROJECT] });
  });

  test("projects_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new VisualStudioProjectsClient({ fetch }));
    const invalid = await server.callTool("projects_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("projects_get", PROJECT);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("projects_update and projects_create_or_update forward request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROJECT));
    const server = createMcpServer(new VisualStudioProjectsClient({ fetch }));
    const patched = await server.callTool("projects_update", {
      ...PROJECT,
      tags: { NewTag: "NewTagValue" },
    });
    expect(patched.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { NewTag: "NewTagValue" } });

    const created = await server.callTool("projects_create_or_update", {
      ...PROJECT,
      resource: SAMPLE_PROJECT,
    });
    expect(created.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(SAMPLE_PROJECT);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
