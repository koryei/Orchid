import { describe, expect, test } from "bun:test";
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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const subscriptionId = "75dd7e42-4fd1-4512-af04-83ad9864335b";
const resourceGroupName = "myResourceGroup";
const projectName = "project01";
const groupName = "group01";
const assessmentName = "assessment01";

const PROJECTS_PATH_LOWER = `/subscriptions/${subscriptionId}/resourcegroups/${resourceGroupName}/providers/Microsoft.Migrate/projects`;
const PROJECT_PATH_LOWER = `${PROJECTS_PATH_LOWER}/${projectName}`;
const PROJECT_PATH = `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Migrate/projects/${projectName}`;
const GROUP_PATH = `${PROJECT_PATH}/groups/${groupName}`;
const ASSESSMENT_PATH = `${GROUP_PATH}/assessments/${assessmentName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("GET /providers/Microsoft.Migrate/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/keys"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}/groups/{groupName}/assessments/{assessmentName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Read", origin: "user,system" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Migrate/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-11-11-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("projectsList builds the resource group scoped URL and forwards the language header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: projectName }] }));
    const client = createClient({ fetch, acceptLanguage: "en-US" });
    const result = await client.projectsList({ subscriptionId, resourceGroupName });
    expect(result.value?.[0]?.name).toBe(projectName);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PROJECTS_PATH_LOWER);
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-US");
  });

  test("groupsCreate sends a JSON body with PUT and per-call language override", async () => {
    const body = { properties: { machines: ["/machines/vm1"] } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: groupName }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const created = await client.groupsCreate(
      { subscriptionId, resourceGroupName, projectName, groupName },
      body,
      { acceptLanguage: "fr-FR" }
    );
    expect(created.name).toBe(groupName);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("fr-FR");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP_PATH);
  });

  test("assessmentsGetReportDownloadUrl posts without a body and returns the download URL", async () => {
    const payload = { assessmentReportUrl: "https://example.test/report", expirationTime: "2017-09-12T13:17:23Z" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.assessmentsGetReportDownloadUrl({
      subscriptionId,
      resourceGroupName,
      projectName,
      groupName,
      assessmentName,
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ASSESSMENT_PATH}/downloadUrl`);
  });

  test("assessmentsListByProject and assessmentsListByGroup resolve distinct paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.assessmentsListByProject({ subscriptionId, resourceGroupName, projectName });
    await client.assessmentsListByGroup({ subscriptionId, resourceGroupName, projectName, groupName });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PROJECT_PATH}/assessments`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${GROUP_PATH}/assessments`);
  });

  test("projects CRUD operations use the lowercase resourcegroups segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId, resourceGroupName, projectName };
    await client.projectsGet(params);
    await client.projectsUpdate(params, { tags: { env: "test" } });
    await client.projectsCreate(params, { location: "westus" });
    await client.projectsGetKeys(params);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${PROJECT_PATH_LOWER}`,
      `PATCH ${PROJECT_PATH_LOWER}`,
      `PUT ${PROJECT_PATH_LOWER}`,
      `POST ${PROJECT_PATH_LOWER}/keys`,
    ]);
  });

  test("path parameters are percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.machinesGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      projectName: "project name",
      machineName: "vm?1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Migrate/projects/project%20name/machines/vm%3F1"
    );
  });

  test("projectsDelete resolves to undefined on an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.projectsDelete({ subscriptionId, resourceGroupName, projectName })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.projectsGet({ subscriptionId, resourceGroupName, projectName })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported base URL protocols", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.groupsGet({ subscriptionId, resourceGroupName, projectName, groupName: "" })
    ).rejects.toThrow("Missing path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/providers/Microsoft.Migrate/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts when the caller signal fires", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("times out via AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(21);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "Read" }] }));
  });

  test("groups_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("groups_get", { subscriptionId });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("groups_get", {
      subscriptionId,
      resourceGroupName,
      projectName,
      groupName,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("projects_create forwards the request body through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: projectName, location: "westus" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("projects_create", {
      subscriptionId,
      resourceGroupName,
      projectName,
      body: { location: "westus", properties: { customerWorkspaceId: "ws" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { customerWorkspaceId: "ws" },
    });
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
