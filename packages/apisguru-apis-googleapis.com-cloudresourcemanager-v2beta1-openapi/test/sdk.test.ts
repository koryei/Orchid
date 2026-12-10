import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { CloudResourceManagerClient, CloudResourceManagerError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): CloudResourceManagerClient {
  return new CloudResourceManagerClient({
    baseUrl: "https://cloudresourcemanager.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("CloudResourceManagerClient", () => {
  test("getOperation issues a bearer-authenticated GET on the operations path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/abc", done: true }));
    const client = makeClient(fetch);
    const op = await client.getOperation("operations/abc");
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://cloudresourcemanager.googleapis.com/v1/operations/abc");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listFolders sends every optional query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { folders: [{ name: "folders/1" }] }));
    const client = makeClient(fetch);
    const res = await client.listFolders({ parent: "organizations/42", pageSize: 5, pageToken: "tok", showDeleted: true });
    expect(res.folders).toHaveLength(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v2/folders");
    expect(url.searchParams.get("parent")).toBe("organizations/42");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("showDeleted")).toBe("true");
  });

  test("createFolder posts a JSON body and forwards the parent query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/create" }));
    const client = makeClient(fetch);
    const op = await client.createFolder({ displayName: "Engineering", parent: "organizations/42" }, "organizations/42");
    expect(op.name).toBe("operations/create");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(String(calls[0]?.url)).searchParams.get("parent")).toBe("organizations/42");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "Engineering", parent: "organizations/42" });
  });

  test("searchFolders posts to the custom :search verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { folders: [], nextPageToken: "n" }));
    const client = makeClient(fetch);
    const res = await client.searchFolders({ query: "lifecycleState=ACTIVE", pageSize: 10 });
    expect(res.nextPageToken).toBe("n");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders:search");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ query: "lifecycleState=ACTIVE", pageSize: 10 });
  });

  test("getFolder keeps the slash in a multi-segment resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "folders/1234", displayName: "Eng" }));
    const client = makeClient(fetch);
    const folder = await client.getFolder("folders/1234");
    expect(folder.displayName).toBe("Eng");
    expect(calls[0]?.url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/1234");
  });

  test("deleteFolder accepts an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteFolder("folders/1234")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/1234");
  });

  test("patchFolder interpolates the name and the updateMask query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "folders/1234" }));
    const client = makeClient(fetch);
    await client.patchFolder("folders/1234", { displayName: "Renamed" }, { updateMask: "display_name" });
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v2/folders/1234");
    expect(url.searchParams.get("updateMask")).toBe("display_name");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "Renamed" });
  });

  test("moveFolder and undeleteFolder target the custom verbs", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op" }));
    const client = makeClient(fetch);
    await client.moveFolder("folders/1", { destinationParent: "folders/2" });
    await client.undeleteFolder("folders/1");
    expect(calls[0]?.url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/1:move");
    expect(calls[1]?.url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/1:undelete");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ destinationParent: "folders/2" });
  });

  test("getIamPolicy, setIamPolicy and testIamPermissions hit the IAM verbs", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 2
        ? jsonResponse(200, { permissions: ["resourcemanager.folders.get"] })
        : jsonResponse(200, { etag: "abc", version: 3 })
    );
    const client = makeClient(fetch);
    await client.getIamPolicy("folders/1", { options: { requestedPolicyVersion: 3 } });
    await client.setIamPolicy("folders/1", { policy: { version: 3 } });
    const perms = await client.testIamPermissions("folders/1", { permissions: ["resourcemanager.folders.get"] });
    expect(perms.permissions).toEqual(["resourcemanager.folders.get"]);
    expect(calls[0]?.url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/1:getIamPolicy");
    expect(calls[1]?.url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/1:setIamPolicy");
    expect(calls[2]?.url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/1:testIamPermissions");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { folders: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listFolders({ parent: "organizations/1" });
    expect(res.folders).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { name: "folders/1", lifecycleState: "ACTIVE" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const folder = await client.getFolder("folders/1");
    expect(folder.lifecycleState).toBe("ACTIVE");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a CloudResourceManagerError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: 404, message: "Folder not found" } }));
    const client = makeClient(fetch);
    const err = await client.getFolder("folders/9").catch((caught: unknown) => caught);
    expect(err instanceof CloudResourceManagerError).toBe(true);
    const apiError = err as CloudResourceManagerError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Folder not found");
  });

  test("refreshes the access token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new CloudResourceManagerClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getFolder("folders/1");
    await client.getFolder("folders/2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes each resource-name segment and appends query strings", () => {
    const url = buildUrl(
      "https://cloudresourcemanager.googleapis.com",
      "/v2/{name}",
      { name: "folders/1234" },
      { updateMask: "display_name", pageToken: undefined }
    );
    expect(url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/1234?updateMask=display_name");
  });

  test("percent-encodes characters that are unsafe inside a segment", () => {
    const url = buildUrl("https://cloudresourcemanager.googleapis.com", "/v2/{name}", { name: "folders/a b?c" });
    expect(url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/a%20b%3Fc");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://cloudresourcemanager.googleapis.com", "/v2/{name}", { name: "folders/../admin" })).toThrow();
    expect(() => buildUrl("https://cloudresourcemanager.googleapis.com", "/v2/{name}", { name: "folders//1234" })).toThrow();
    expect(() => buildUrl("https://cloudresourcemanager.googleapis.com", "/v2/{name}", { name: "folders\\1234" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v2/folders")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://cloudresourcemanager.googleapis.com", "/v2/{name}")).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://cloudresourcemanager.googleapis.com", "/v2/folders", undefined, {
      fields: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_folders handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { folders: [{ name: "folders/1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_folders", { parent: "organizations/42", pageSize: 2 }, client);
    expect(result).toEqual({ folders: [{ name: "folders/1" }] });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v2/folders");
    expect(url.searchParams.get("parent")).toBe("organizations/42");
  });

  test("create_folder handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/create" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_folder",
      { parent: "organizations/42", body: { displayName: "Platform" } },
      client
    );
    expect(result).toEqual({ name: "operations/create" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "Platform" });
  });

  test("move_folder handler interpolates the name path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/move" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("move_folder", { name: "folders/1", body: { destinationParent: "folders/2" } }, client);
    expect(result).toEqual({ name: "operations/move" });
    expect(calls[0]?.url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/1:move");
  });

  test("set_iam_policy handler forwards the policy payload", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { etag: "xyz", version: 3 }));
    const client = makeClient(fetch);
    const body = { policy: { bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }], version: 3 } };
    const result = await callMcpTool("set_iam_policy", { resource: "folders/1", body }, client);
    expect(result).toEqual({ etag: "xyz", version: 3 });
    expect(calls[0]?.url).toBe("https://cloudresourcemanager.googleapis.com/v2/folders/1:setIamPolicy");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("test_iam_permissions handler rejects wildcard-free violations of the schema", async () => {
    const tool = MCP_TOOLS_BY_NAME.get("test_iam_permissions");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ resource: "folders/1" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resource: "folders/1", body: { permissions: ["resourcemanager.folders.get"] } }).success
    ).toBe(true);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_folder");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "folders/1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "folders/../1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "folders/1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("covers all twelve operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    expect(SDK_ENDPOINTS.some((ep) => ep.operationId === "cloudresourcemanager.operations.get")).toBe(true);
    expect(SDK_ENDPOINTS.some((ep) => ep.operationId === "cloudresourcemanager.folders.search")).toBe(true);
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join("packages", "apisguru-apis-googleapis.com-cloudresourcemanager-v2beta1-openapi", "test")
      )
    ).toBe(true);
  });
});
