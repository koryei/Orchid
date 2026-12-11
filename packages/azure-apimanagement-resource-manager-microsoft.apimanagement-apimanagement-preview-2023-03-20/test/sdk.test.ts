import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONTRACT,
  CREATE_BODY,
  LIST,
  LIST_SECRETS_TEMPLATE,
  REGENERATE_PRIMARY_TEMPLATE,
  REGENERATE_SECONDARY_TEMPLATE,
  SECRETS,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SERVICE_TEMPLATE,
  SID,
  SUBSCRIPTION_PARAMS,
  SUBSCRIPTION_PATH,
  SUBSCRIPTION_TEMPLATE,
  UPDATE_BODY,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}`,
      `HEAD ${SUBSCRIPTION_TEMPLATE}`,
      `GET ${SUBSCRIPTION_TEMPLATE}`,
      `PUT ${SUBSCRIPTION_TEMPLATE}`,
      `PATCH ${SUBSCRIPTION_TEMPLATE}`,
      `DELETE ${SUBSCRIPTION_TEMPLATE}`,
      `POST ${REGENERATE_PRIMARY_TEMPLATE}`,
      `POST ${REGENERATE_SECONDARY_TEMPLATE}`,
      `POST ${LIST_SECRETS_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("subscriptionList forwards OData query options and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.subscriptionList(SERVICE_PARAMS, {
      top: 5,
      skip: 1,
      filter: "state eq 'active'",
    });
    expect(result.value?.length).toBe(2);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(SERVICE_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(call?.url.searchParams.get("$top")).toBe("5");
    expect(call?.url.searchParams.get("$skip")).toBe("1");
    expect(call?.url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("subscriptionGet interpolates the path and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.subscriptionGet(SUBSCRIPTION_PARAMS);
    expect(result.properties?.displayName).toBe("Unlimited");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("subscriptionGetEntityTag issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"etag-1"' } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionGetEntityTag(SUBSCRIPTION_PARAMS);
    expect(result.etag).toBe('"etag-1"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
  });

  test("subscriptionCreateOrUpdate sends a PUT body with If-Match, notify and appType", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionCreateOrUpdate(
      { ...SUBSCRIPTION_PARAMS, ifMatch: "*", body: CREATE_BODY },
      { notify: true, appType: "developerPortal" }
    );
    expect(result.name).toBe(SID);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.url.searchParams.get("notify")).toBe("true");
    expect(calls[0]?.url.searchParams.get("appType")).toBe("developerPortal");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("subscriptionUpdate sends a PATCH body and resolves on 200", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT));
    const client = new OrchidClient({ fetch });
    await expect(
      client.subscriptionUpdate(
        { ...SUBSCRIPTION_PARAMS, ifMatch: '"etag-1"', body: UPDATE_BODY },
        { notify: false }
      )
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(calls[0]?.url.searchParams.get("notify")).toBe("false");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("subscriptionDelete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.subscriptionDelete({ ...SUBSCRIPTION_PARAMS, ifMatch: "*" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("subscriptionListSecrets posts to the listSecrets route and returns the keys", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRETS));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionListSecrets(SUBSCRIPTION_PARAMS);
    expect(result.primaryKey).toBe(SECRETS.primaryKey);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${SUBSCRIPTION_PATH}/listSecrets`);
  });

  test("regenerate key actions post to their routes and resolve on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.subscriptionRegeneratePrimaryKey(SUBSCRIPTION_PARAMS)
    ).resolves.toBeUndefined();
    await expect(
      client.subscriptionRegenerateSecondaryKey(SUBSCRIPTION_PARAMS)
    ).resolves.toBeUndefined();
    expect(calls.map((call) => [call.method, call.url.pathname])).toEqual([
      ["POST", `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`],
      ["POST", `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`],
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "429" } }, 429, { "Retry-After": "0" }) : json(CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.subscriptionGet(SUBSCRIPTION_PARAMS)).resolves.toEqual(CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionList(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.subscriptionGet(SUBSCRIPTION_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subscriptionGet(SUBSCRIPTION_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal and missing parameters in path templates", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(SERVICE_TEMPLATE, {
        subscriptionId: "../other",
        resourceGroupName: "rg",
        serviceName: "svc",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(SUBSCRIPTION_TEMPLATE, { subscriptionId: "subid" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SERVICE_TEMPLATE)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(CONTRACT));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.subscriptionGet(SUBSCRIPTION_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.subscriptionGet(SUBSCRIPTION_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("times out a hanging request through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.subscriptionGet(SUBSCRIPTION_PARAMS)).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}`,
      `HEAD ${SUBSCRIPTION_TEMPLATE}`,
      `GET ${SUBSCRIPTION_TEMPLATE}`,
      `PUT ${SUBSCRIPTION_TEMPLATE}`,
      `PATCH ${SUBSCRIPTION_TEMPLATE}`,
      `DELETE ${SUBSCRIPTION_TEMPLATE}`,
      `POST ${REGENERATE_PRIMARY_TEMPLATE}`,
      `POST ${REGENERATE_SECONDARY_TEMPLATE}`,
      `POST ${LIST_SECRETS_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "subscription_list"
    );
    if (!tool) {
      throw new Error("subscription_list tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 2 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(2);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
  });

  test("subscription_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscription_get", {
      ...SUBSCRIPTION_PARAMS,
      serviceName: "bad name!",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscription_get", SUBSCRIPTION_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, update, head, secrets, regenerate and delete handlers round-trip", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "PUT") return json(CONTRACT, 201);
      if (init?.method === "HEAD")
        return new Response(null, { status: 200, headers: { ETag: '"e"' } });
      if (url.pathname.endsWith("/listSecrets")) return json(SECRETS);
      if (init?.method === "PATCH") return json(CONTRACT);
      return new Response(null, { status: 204 });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("subscription_create_or_update", {
      ...SUBSCRIPTION_PARAMS,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(SID);
    const head = await server.callTool("subscription_get_entity_tag", SUBSCRIPTION_PARAMS);
    expect(JSON.parse(head.content[0]?.text ?? "{}").etag).toBe('"e"');
    const secrets = await server.callTool("subscription_list_secrets", SUBSCRIPTION_PARAMS);
    expect(JSON.parse(secrets.content[0]?.text ?? "{}").primaryKey).toBe(SECRETS.primaryKey);
    const updated = await server.callTool("subscription_update", {
      ...SUBSCRIPTION_PARAMS,
      ifMatch: "*",
      body: UPDATE_BODY,
    });
    expect(updated.isError).toBeUndefined();
    const primary = await server.callTool(
      "subscription_regenerate_primary_key",
      SUBSCRIPTION_PARAMS
    );
    expect(primary.isError).toBeUndefined();
    const secondary = await server.callTool(
      "subscription_regenerate_secondary_key",
      SUBSCRIPTION_PARAMS
    );
    expect(secondary.isError).toBeUndefined();
    const deleted = await server.callTool("subscription_delete", {
      ...SUBSCRIPTION_PARAMS,
      ifMatch: "*",
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual([
      "PUT",
      "HEAD",
      "POST",
      "PATCH",
      "POST",
      "POST",
      "DELETE",
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LIST)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
