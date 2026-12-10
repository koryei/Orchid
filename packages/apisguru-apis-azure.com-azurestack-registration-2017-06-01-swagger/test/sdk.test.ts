import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  parseRegistrationList,
  type FetchLike,
  type Registration,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SUBSCRIPTION_ID = "dd8597b4-8739-4467-8b10-f8679f62bfbf";
const RESOURCE_GROUP = "azurestack";
const REGISTRATION_NAME = "testregistration";
const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations";
const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AzureStack/registrations`;
const REGISTRATION_TOKEN = "registration-token-value";

const REGISTRATION: Registration = {
  etag: "0d00527e-0000-0000-0000-5a81ebdf0000",
  id: `${COLLECTION_PATH}/${REGISTRATION_NAME}`,
  location: "global",
  name: REGISTRATION_NAME,
  type: "Microsoft.AzureStack/registrations",
  properties: { billingModel: "Development", objectId: "9e9704ab-561a-4498-ac60-64b2314456ee" },
};

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `DELETE ${TEMPLATE_PATH}/{registrationName}`,
      `GET ${TEMPLATE_PATH}/{registrationName}`,
      `PATCH ${TEMPLATE_PATH}/{registrationName}`,
      `PUT ${TEMPLATE_PATH}/{registrationName}`,
      `POST ${TEMPLATE_PATH}/{registrationName}/getactivationkey`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Registrations_List",
      "Registrations_Delete",
      "Registrations_Get",
      "Registrations_Update",
      "Registrations_CreateOrUpdate",
      "Registrations_GetActivationKey",
    ]);
  });
});

describe("OrchidClient", () => {
  test("registrationsList expands path params and the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [REGISTRATION], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.registrationsList({ subscriptionId: SUBSCRIPTION_ID, resourceGroup: RESOURCE_GROUP });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("registrationsGet sends the bearer token and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRATION));
    const client = createClient({ fetch, accessToken: "token-value" });
    const registration = await client.registrationsGet({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroup: RESOURCE_GROUP,
      registrationName: REGISTRATION_NAME,
      apiVersion: "2017-06-01-preview",
    });
    expect(registration.name).toBe(REGISTRATION_NAME);
    expect(registration.properties?.billingModel).toBe("Development");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION_PATH}/${REGISTRATION_NAME}`);
    expect(url.searchParams.get("api-version")).toBe("2017-06-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("registrationsCreateOrUpdate PUTs the JSON body and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRATION));
    const client = new OrchidClient({ fetch });
    const created = await client.registrationsCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroup: RESOURCE_GROUP,
      registrationName: REGISTRATION_NAME,
      body: { location: "global", properties: { registrationToken: REGISTRATION_TOKEN } },
    });
    expect(created.id).toBe(REGISTRATION.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "global",
      properties: { registrationToken: REGISTRATION_TOKEN },
    });
  });

  test("registrationsUpdate PATCHes the registration payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...REGISTRATION, tags: { key1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.registrationsUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroup: RESOURCE_GROUP,
      registrationName: REGISTRATION_NAME,
      body: { properties: { registrationToken: REGISTRATION_TOKEN } },
    });
    expect(updated.tags).toEqual({ key1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("registrationsDelete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.registrationsDelete({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroup: RESOURCE_GROUP,
        registrationName: REGISTRATION_NAME,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("registrationsGetActivationKey POSTs and decodes the activation key", async () => {
    const { fetch, calls } = mockFetch(() => json({ activationKey: "activation-key-value" }));
    const client = new OrchidClient({ fetch });
    const result = await client.registrationsGetActivationKey({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroup: RESOURCE_GROUP,
      registrationName: REGISTRATION_NAME,
    });
    expect(result.activationKey).toBe("activation-key-value");
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION_PATH}/${REGISTRATION_NAME}/getactivationkey`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(REGISTRATION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const registration = await client.registrationsGet({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroup: RESOURCE_GROUP,
      registrationName: REGISTRATION_NAME,
    });
    expect(registration.name).toBe(REGISTRATION_NAME);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .registrationsList({ subscriptionId: SUBSCRIPTION_ID, resourceGroup: RESOURCE_GROUP })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.registrationsGet({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroup: RESOURCE_GROUP,
        registrationName: REGISTRATION_NAME,
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.registrationsList({ subscriptionId: SUBSCRIPTION_ID, resourceGroup: RESOURCE_GROUP })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal attempts in path parameters", async () => {
    const client = new OrchidClient();
    await expect(
      client.registrationsGet({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroup: "../other",
        registrationName: REGISTRATION_NAME,
      })
    ).rejects.toThrow("Invalid path parameter resourceGroup");
    await expect(
      client.registrationsList({ subscriptionId: "", resourceGroup: RESOURCE_GROUP })
    ).rejects.toThrow("Invalid path parameter subscriptionId");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/registrations")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(
      client.registrationsList({ subscriptionId: SUBSCRIPTION_ID, resourceGroup: RESOURCE_GROUP })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.registrationsList({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroup: RESOURCE_GROUP,
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });

  test("parseRegistrationList ignores hostile payload shapes", () => {
    const parsed = parseRegistrationList({ value: [REGISTRATION, 42], nextLink: 7 });
    expect(parsed.nextLink).toBeUndefined();
    expect(parsed.value).toHaveLength(2);
    expect(parsed.value?.[1]?.properties).toBeUndefined();
    expect(parseRegistrationList("nope").value).toEqual([]);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `GET ${TEMPLATE_PATH}/{registrationName}`,
      `DELETE ${TEMPLATE_PATH}/{registrationName}`,
      `PATCH ${TEMPLATE_PATH}/{registrationName}`,
      `PUT ${TEMPLATE_PATH}/{registrationName}`,
      `POST ${TEMPLATE_PATH}/{registrationName}/getactivationkey`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("registrations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [REGISTRATION] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "registrations_list");
    if (!tool) {
      throw new Error("registrations_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID, resourceGroup: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.value).toHaveLength(1);
    expect(payload.value[0].name).toBe(REGISTRATION_NAME);
  });

  test("registrations_delete handler reports a no-content result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("registrations_delete", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroup: RESOURCE_GROUP,
      registrationName: REGISTRATION_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("registrations_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("registrations_create_or_update", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroup: RESOURCE_GROUP,
      registrationName: REGISTRATION_NAME,
      body: { properties: {} },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("registrations_create_or_update", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroup: RESOURCE_GROUP,
      registrationName: REGISTRATION_NAME,
      body: { properties: { registrationToken: REGISTRATION_TOKEN } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("registrations_get_activation_key handler returns the activation key", async () => {
    const { fetch } = mockFetch(() => json({ activationKey: "activation-key-value" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("registrations_get_activation_key", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroup: RESOURCE_GROUP,
      registrationName: REGISTRATION_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ activationKey: "activation-key-value" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
