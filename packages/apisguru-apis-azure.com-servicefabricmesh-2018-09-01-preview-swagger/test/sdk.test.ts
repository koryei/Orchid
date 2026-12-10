import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceFabricMeshClient,
  createClient,
  type ApplicationResourceDescriptionList,
  type FetchLike,
  type OperationListResult,
  type SecretValue,
  type VolumeResourceDescription,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { assertOriginPinned, json, mockFetch } from "./fixtures";

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "sbz_demo";
const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-09-01-preview";
const MESH = "/providers/Microsoft.ServiceFabricMesh";
const OPERATIONS_PATH = `${MESH}/operations`;

const OPERATION_LIST: OperationListResult = {
  value: [
    {
      name: "Microsoft.ServiceFabricMesh/applications/write",
      display: { operation: "Create or update application", provider: "Microsoft ServiceFabricMesh" },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

const APPLICATION_LIST: ApplicationResourceDescriptionList = {
  value: [
    {
      id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}${MESH}/applications/sampleApplication`,
      location: "EastUS",
      name: "sampleApplication",
      properties: { description: "Service Fabric Mesh sample application.", status: "Ready" },
    },
  ],
};

const VOLUME_BODY: VolumeResourceDescription = {
  location: "EastUS",
  properties: { provider: "SFAzureFile", description: "sample volume" },
};

function keyOf(entry: { method: string; path: string }): string {
  return `${entry.method} ${entry.path}`;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(36);
    const keys = SDK_ENDPOINTS.map(keyOf);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(`GET ${OPERATIONS_PATH}`);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${MESH}/applications`
    );
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${MESH}/secrets/{secretResourceName}/values/{secretValueResourceName}/list_value`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("ServiceFabricMeshClient", () => {
  test("operationsList targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const client = new ServiceFabricMeshClient({ fetch, token: "secret-token" });
    const result = await client.operationsList();

    expect(result).toEqual(OPERATION_LIST);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE_URL);
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("resource list calls encode every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION_LIST));
    const client = createClient({ fetch });
    await client.applicationListBySubscription(SUBSCRIPTION);
    await client.applicationListByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    await client.serviceGet(SUBSCRIPTION, RESOURCE_GROUP, "sampleApplication", "helloWorldService");

    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}${MESH}/applications`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}${MESH}/applications`
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}${MESH}/applications/sampleApplication/services/helloWorldService`
    );
    for (const call of calls) {
      expect(new URL(call.url).searchParams.get("api-version")).toBe(API_VERSION);
    }
  });

  test("mutating calls send the JSON body and honour the HTTP method", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sampleVolume" }));
    const client = new ServiceFabricMeshClient({ fetch });
    await client.volumeCreate(SUBSCRIPTION, RESOURCE_GROUP, "sampleVolume", VOLUME_BODY);
    await client.applicationDelete(SUBSCRIPTION, RESOURCE_GROUP, "sampleApplication");

    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(VOLUME_BODY);
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.body).toBeUndefined();
  });

  test("codePackageGetContainerLogs forwards the tail query and list_value posts", async () => {
    const secret: SecretValue = { value: "s3cr3t" };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("list_value") ? json(secret) : json({ content: "log" })
    );
    const client = createClient({ fetch });
    const logs = await client.codePackageGetContainerLogs(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      "sbzDocApp",
      "sbzDocService",
      "0",
      "sbzDocCode",
      50
    );
    const listed = await client.secretValueListValue(SUBSCRIPTION, RESOURCE_GROUP, "dbConnectionString", "v1");

    expect(logs).toEqual({ content: "log" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("tail")).toBe("50");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("POST");
    expect(listed).toEqual(secret);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATION_LIST)
    );
    const client = new ServiceFabricMeshClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(OPERATION_LIST);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ServiceFabricMeshClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON and header injection, and pins the request origin", async () => {
    const malformed = new ServiceFabricMeshClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.operationsList()).rejects.toThrow("Malformed JSON response");

    const injected = new ServiceFabricMeshClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      token: "bad\r\nX-Evil: 1",
    });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() =>
      new ServiceFabricMeshClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)
    ).toThrow("Unsupported protocol");
    const pinned = new ServiceFabricMeshClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/steal");
    assertOriginPinned(pinned, "https://example.test");
    expect(pinned.host).toBe("example.test");

    const traversal = new ServiceFabricMeshClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.applicationGet(SUBSCRIPTION, RESOURCE_GROUP, "../../etc/passwd")).rejects.toThrow(
      "Unsafe path parameter"
    );
  });

  test("aborts in-flight requests on timeout and on an external signal", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        }
      });

    const timedOut = new ServiceFabricMeshClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(timedOut.operationsList()).rejects.toThrow("aborted");

    const controller = new AbortController();
    const pending = new ServiceFabricMeshClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 60_000 });
    const request = pending.operationsList({ signal: controller.signal });
    controller.abort();
    await expect(request).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((entry) => keyOf(entry))).toEqual(SDK_ENDPOINTS.map(keyOf));
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS).toHaveLength(36);
  });

  test("application_list_by_resource_group handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION_LIST));
    const tools = createMcpTools(new ServiceFabricMeshClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "application_list_by_resource_group");
    if (!entry) {
      throw new Error("application_list_by_resource_group tool missing");
    }
    const result = await entry.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(APPLICATION_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}${MESH}/applications`
    );
  });

  test("secret_value_list_value handler posts to list_value", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "plain" }));
    const server = createMcpServer(new ServiceFabricMeshClient({ fetch }));
    const result = await server.callTool("secret_value_list_value", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      secretResourceName: "dbConnectionString",
      secretValueResourceName: "v1",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/values/v1/list_value")).toBe(true);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ServiceFabricMeshClient({ fetch }));

    const invalid = await server.callTool("application_get", { subscriptionId: 42 });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("application_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationResourceName: "sampleApplication",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(36);
  });
});
