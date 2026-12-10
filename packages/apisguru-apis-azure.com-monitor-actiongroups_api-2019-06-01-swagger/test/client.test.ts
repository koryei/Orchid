import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";

const SUB_ID = "187f412d-1758-44d9-b052-169e2564721d";
const RESOURCE_GROUP = "Default-NotificationRules";
const GROUP_NAME = "SampleActionGroup";

const SUBSCRIPTION_TEMPLATE = "/subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups";
const GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups";

const SUBSCRIPTION_PATH = `/subscriptions/${SUB_ID}/providers/microsoft.insights/actionGroups`;
const RESOURCE_GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.insights/actionGroups`;
const ACTION_GROUP_PATH = `${RESOURCE_GROUP_PATH}/${GROUP_NAME}`;

const GROUP_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  actionGroupName: GROUP_NAME,
};

const ACTION_GROUP = {
  id: ACTION_GROUP_PATH,
  location: "Global",
  name: GROUP_NAME,
  tags: {},
  type: "Microsoft.Insights/ActionGroups",
  properties: {
    enabled: true,
    groupShortName: "sample",
    emailReceivers: [
      {
        emailAddress: "johndoe@email.com",
        name: "John Doe's email",
        status: "Enabled" as const,
        useCommonAlertSchema: true,
      },
    ],
    smsReceivers: [
      { countryCode: "1", name: "John Doe's mobile", phoneNumber: "1234567890", status: "Disabled" as const },
    ],
    webhookReceivers: [
      { name: "Sample webhook", serviceUri: "http://www.example.com/webhook", useCommonAlertSchema: false },
    ],
  },
};

const ACTION_GROUP_LIST = { value: [ACTION_GROUP] };
const ERROR_RESPONSE = { code: "ResourceNotFound", message: "The action group was not found." };

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("OrchidClient transport", () => {
  test("listBySubscriptionId hits the subscription path with api-version and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_GROUP_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listBySubscriptionId(SUB_ID);
    expect(result.value?.length).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listByResourceGroup resolves the token lazily and honours the apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://management.azure.com/next" }));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.listByResourceGroup(
      { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP },
      { apiVersion: "2019-06-02" }
    );
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-02");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("getActionGroup interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_GROUP));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.getActionGroup(GROUP_PARAMS);
    expect(result.name).toBe(GROUP_NAME);
    expect(calls[0]?.url.pathname).toBe(ACTION_GROUP_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateActionGroup PUTs the JSON body and accepts 201 Created", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_GROUP, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateActionGroup(GROUP_PARAMS, ACTION_GROUP);
    expect(result.properties?.groupShortName).toBe("sample");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe(GROUP_NAME);
  });

  test("updateActionGroup sends PATCH with the patch body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ...ACTION_GROUP, properties: { enabled: false, groupShortName: "sample" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.updateActionGroup(GROUP_PARAMS, {
      properties: { enabled: false },
      tags: { key1: "value1" },
    });
    expect(result.properties?.enabled).toBe(false);
    expect(calls[0]?.method).toBe("PATCH");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.properties.enabled).toBe(false);
    expect(sent.tags.key1).toBe("value1");
  });

  test("deleteActionGroup resolves undefined for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteActionGroup(GROUP_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(ACTION_GROUP_PATH);
  });

  test("enableReceiver POSTs the receiver name to the subscribe route", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.enableReceiver(GROUP_PARAMS, { receiverName: "John Doe's email" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${ACTION_GROUP_PATH}/subscribe`);
    expect(JSON.parse(calls[0]?.body ?? "{}").receiverName).toBe("John Doe's email");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ERROR_RESPONSE, 429, { "Retry-After": "0" }) : json(ACTION_GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getActionGroup(GROUP_PARAMS)).resolves.toEqual(ACTION_GROUP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_RESPONSE, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBySubscriptionId(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(ERROR_RESPONSE);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_RESPONSE, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getActionGroup({ ...GROUP_PARAMS, actionGroupName: "Missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBySubscriptionId(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(GROUP_TEMPLATE, { subscriptionId: SUB_ID, resourceGroupName: "../other" })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects CRLF header injection before dispatching a request", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_GROUP_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" } });
    await expect(client.listBySubscriptionId(SUB_ID)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SUBSCRIPTION_TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBySubscriptionId(SUB_ID, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("times out a hanging request through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listBySubscriptionId(SUB_ID)).rejects.toThrow("timeout");
  });
});
