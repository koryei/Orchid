import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApigatewayClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
} from "../src/client.js";
import {
  DeleteOperationInput,
  ListLocationsInput,
  MCP_TOOLS,
  SetIamPolicyInput,
  createGetIamPolicyTool,
  createGetOperationTool,
  createListLocationsTool,
  createListOperationsTool,
  createCancelOperationTool,
  createSetIamPolicyTool,
  createTestIamPermissionsTool,
  createDeleteOperationTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const OPERATION = {
  name: "projects/p/locations/us-central1/operations/op-1",
  done: true,
  metadata: { "@type": "type.googleapis.com/google.cloud.apigateway.v1alpha2.OperationMetadata" },
  response: { "@type": "type.googleapis.com/google.protobuf.Empty" },
};

const POLICY = {
  version: 3,
  etag: "BwWWja0YfJA=",
  bindings: [
    {
      role: "roles/apigateway.viewer",
      members: ["user:alice@example.com"],
      condition: { title: "expirable", expression: "request.time < timestamp('2030-01-01T00:00:00Z')" },
    },
  ],
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(SDK_ENDPOINTS.length).toBe(8);
    expect(new Set(keys).size).toBe(8);
    for (const expected of [
      "DELETE /v1alpha2/{name}",
      "GET /v1alpha2/{name}",
      "GET /v1alpha2/{name}/locations",
      "GET /v1alpha2/{name}/operations",
      "POST /v1alpha2/{name}:cancel",
      "GET /v1alpha2/{resource}:getIamPolicy",
      "POST /v1alpha2/{resource}:setIamPolicy",
      "POST /v1alpha2/{resource}:testIamPermissions",
    ]) {
      expect(keys).toContain(expected);
    }
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.startsWith("apigateway.")).toBe(true);
    }
  });

  test("MCP_TOOLS mirrors the SDK endpoint manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("apigateway_list_locations")?.path).toBe("/v1alpha2/{name}/locations");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("expands template parameters and keeps collection separators", () => {
    const name = "projects/p1/locations/us-central1/operations/op-1";
    expect(expandPath("/v1alpha2/{name}", { name })).toBe(`/v1alpha2/${name}`);
    expect(expandPath("/v1alpha2/{name}:cancel", { name })).toBe(`/v1alpha2/${name}:cancel`);
  });

  test("rejects traversal segments and missing parameters", () => {
    expect(() => expandPath("/v1alpha2/{name}", { name: "projects/p/../../secrets" })).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => expandPath("/v1alpha2/{name}", {})).toThrow("Missing path parameter: name");
    expect(() => expandPath("/v1alpha2/{name}", { name: "" })).toThrow("must not be empty");
  });
});

describe("ApigatewayClient", () => {
  test("getOperation issues GET /v1alpha2/{name} with system parameters", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getOperation("projects/p/locations/us-central1/operations/op-1", {
      prettyPrint: true,
      alt: "json",
    });

    expect(result.done).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://apigateway.googleapis.com");
    expect(url.pathname).toBe("/v1alpha2/projects/p/locations/us-central1/operations/op-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("listLocations forwards filter, pageSize and pageToken", async () => {
    const mock = makeFetch([
      jsonResponse({ locations: [{ locationId: "us-central1", displayName: "Iowa" }] }),
    ]);
    const client = new ApigatewayClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listLocations("projects/p", {
      filter: "displayName=tokyo",
      pageSize: 25,
      pageToken: "next-token",
    });

    expect(result.locations?.[0]?.locationId).toBe("us-central1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha2/projects/p/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("next-token");
  });

  test("cancelOperation posts a JSON body to /v1alpha2/{name}:cancel", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await client.cancelOperation("projects/p/locations/us-central1/operations/op-1", {});

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBe("{}");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/v1alpha2/projects/p/locations/us-central1/operations/op-1:cancel"
    );
  });

  test("deleteOperation issues DELETE and parses an Empty response", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteOperation("projects/p/locations/us-central1/operations/op-1");

    expect(result).toEqual({});
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("setIamPolicy posts the policy body and returns the updated policy", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "ya29.token" });
    const result = await client.setIamPolicy("projects/p/locations/global/gateways/gw-1", {
      policy: { version: 3, etag: "BwWWja0YfJA=" },
      updateMask: "bindings,etag",
    });

    expect(result.version).toBe(3);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Authorization")).toBe("Bearer ya29.token");
    const body = JSON.parse(call?.body ?? "{}") as {
      policy?: { version?: number };
      updateMask?: string;
    };
    expect(body.policy?.version).toBe(3);
    expect(body.updateMask).toBe("bindings,etag");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/v1alpha2/projects/p/locations/global/gateways/gw-1:setIamPolicy"
    );
  });

  test("retries a 429 response honoring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(OPERATION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getOperation("projects/p/operations/op-1");

    expect(result.name).toBe(OPERATION.name);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(OPERATION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getOperation("projects/p/operations/op-1");

    expect(result.done).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 403, message: "denied" } }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getIamPolicy("projects/p/locations/global/gateways/gw-1")).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations("projects/p")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects header values containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "abc\r\nX-Evil: 1" } });

    await expect(client.getOperation("projects/p/operations/op-1")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getOperation("projects/p/operations/op-1")).rejects.toThrow(
      "Unsupported protocol: file:"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list_locations handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ locations: [{ locationId: "europe-west1" }] })]);
    const tool = createListLocationsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ name: "projects/p", pageSize: 5 });
    expect(parsed.success).toBe(true);

    const result = (await tool.handler(parsed.success ? parsed.data : {})) as {
      locations?: { locationId?: string }[];
    };
    expect(result.locations?.[0]?.locationId).toBe("europe-west1");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("list_operations handler forwards pagination and filter", async () => {
    const mock = makeFetch([jsonResponse({ operations: [OPERATION], nextPageToken: "t2" })]);
    const tool = createListOperationsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      name: "projects/p/locations/us-central1",
      filter: "done=true",
      pageToken: "t1",
    });
    expect(parsed.success).toBe(true);

    const result = (await tool.handler(parsed.success ? parsed.data : {})) as {
      nextPageToken?: string;
    };
    expect(result.nextPageToken).toBe("t2");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha2/projects/p/locations/us-central1/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageToken")).toBe("t1");
  });

  test("get_operation handler returns the operation payload", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const tool = createGetOperationTool({ fetch: mock.fetch });
    const result = (await tool.handler({ name: "projects/p/operations/op-1" })) as {
      name?: string;
    };
    expect(result.name).toBe(OPERATION.name);
  });

  test("delete_operation handler resolves the path parameter", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = createDeleteOperationTool({ fetch: mock.fetch });
    const result = (await tool.handler({ name: "projects/p/operations/op-1" })) as Record<
      string,
      unknown
    >;
    expect(result).toEqual({});
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("cancel_operation handler posts to the cancel endpoint", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = createCancelOperationTool({ fetch: mock.fetch });
    await tool.handler({ name: "projects/p/operations/op-1" });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1alpha2/projects/p/operations/op-1:cancel");
  });

  test("get_iam_policy handler sends options.requestedPolicyVersion", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const tool = createGetIamPolicyTool({ fetch: mock.fetch });
    const result = (await tool.handler({
      resource: "projects/p/locations/global/gateways/gw-1",
      optionsRequestedPolicyVersion: 3,
    })) as { version?: number };
    expect(result.version).toBe(3);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("set_iam_policy handler serializes the policy body", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const tool = createSetIamPolicyTool({ fetch: mock.fetch });
    await tool.handler({
      resource: "projects/p/locations/global/gateways/gw-1",
      policy: { bindings: [{ role: "roles/apigateway.admin", members: ["user:bob@example.com"] }] },
    });
    const body = JSON.parse(mock.calls[0]?.body ?? "{}") as {
      policy?: { bindings?: { role?: string }[] };
    };
    expect(body.policy?.bindings?.[0]?.role).toBe("roles/apigateway.admin");
  });

  test("test_iam_permissions handler returns granted permissions", async () => {
    const mock = makeFetch([jsonResponse({ permissions: ["apigateway.gateways.get"] })]);
    const tool = createTestIamPermissionsTool({ fetch: mock.fetch });
    const result = (await tool.handler({
      resource: "projects/p/locations/global/gateways/gw-1",
      permissions: ["apigateway.gateways.get", "apigateway.gateways.delete"],
    })) as { permissions?: string[] };
    expect(result.permissions).toEqual(["apigateway.gateways.get"]);
  });

  test("schemas reject unknown properties and empty resource names", () => {
    expect(ListLocationsInput.safeParse({ name: "projects/p", unexpected: true }).success).toBe(false);
    expect(ListLocationsInput.safeParse({ name: "" }).success).toBe(false);
    expect(DeleteOperationInput.safeParse({}).success).toBe(false);
    expect(SetIamPolicyInput.safeParse({ resource: "projects/p/gateways/g", policy: { bogus: 1 } }).success).toBe(
      false
    );
    expect(SetIamPolicyInput.safeParse({ resource: "projects/p/gateways/g", policy: { version: 3 } }).success).toBe(
      true
    );
  });
});
