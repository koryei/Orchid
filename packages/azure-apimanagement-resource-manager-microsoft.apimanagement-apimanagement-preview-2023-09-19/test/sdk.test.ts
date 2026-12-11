import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, type SubscriptionContract } from "../src/client";
import {
  TPL_USERS,
  TPL_USER,
  USER,
  USERS,
  SID,
  USER_ID,
  calls,
  client,
  lastCall,
  service,
  startMock,
  user,
} from "./mock";

let mock: ReturnType<typeof startMock>;

beforeAll(() => {
  mock = startMock();
});

afterAll(() => {
  mock.stop();
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TPL_USERS}`,
      `DELETE ${TPL_USER}`,
      `GET ${TPL_USER}`,
      `HEAD ${TPL_USER}`,
      `PATCH ${TPL_USER}`,
      `PUT ${TPL_USER}`,
      `POST ${TPL_USER}/confirmations/password/send`,
      `POST ${TPL_USER}/generateSsoUrl`,
      `GET ${TPL_USER}/groups`,
      `GET ${TPL_USER}/identities`,
      `GET ${TPL_USER}/subscriptions`,
      `GET ${TPL_USER}/subscriptions/{sid}`,
      `POST ${TPL_USER}/token`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("UserSubscription_Get");
  });
});

describe("OrchidClient", () => {
  test("listUsers sends api-version, OData params and auth headers", async () => {
    calls.length = 0;
    const result = await client(mock.baseUrl).listUsers({
      ...service,
      filter: "name eq 'u'",
      top: 10,
      skip: 5,
      expandGroups: true,
    });
    expect(result.value?.[0]?.properties?.firstName).toBe("foo");
    expect(result.nextLink).toBe("https://management.azure.com/next");
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.url.pathname).toBe(USERS);
    expect(call.url.searchParams.get("api-version")).toBe("2023-09-01-preview");
    expect(call.url.searchParams.get("$filter")).toBe("name eq 'u'");
    expect(call.url.searchParams.get("$top")).toBe("10");
    expect(call.url.searchParams.get("$skip")).toBe("5");
    expect(call.url.searchParams.get("expandGroups")).toBe("true");
    expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("getUser and getUserEntityTag target the user resource", async () => {
    calls.length = 0;
    const api = client(mock.baseUrl);
    const fetched = await api.getUser(user);
    expect(fetched.properties?.email).toBe("foobar@outlook.com");
    const tag = await api.getUserEntityTag(user);
    expect(tag.etag).toBe('W/"tag-9"');
    expect(tag.status).toBe(200);
    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD"]);
    expect(calls[1]?.url.pathname).toBe(USER);
  });

  test("createOrUpdateUser, updateUser and deleteUser send bodies and If-Match", async () => {
    calls.length = 0;
    const api = client(mock.baseUrl);
    const created = await api.createOrUpdateUser({
      ...user,
      ifMatch: "etag-2",
      notify: true,
      body: { properties: { email: "a@b.com", firstName: "a", lastName: "b" } },
    });
    expect(created.name).toBe(USER_ID);
    await api.updateUser({ ...user, ifMatch: "*", body: { properties: { firstName: "x" } } });
    await api.deleteUser({
      ...user,
      ifMatch: "*",
      deleteSubscriptions: true,
      notify: false,
      appType: "developerPortal",
    });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
    expect(calls[0]?.url.searchParams.get("notify")).toBe("true");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[2]?.url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(calls[2]?.url.searchParams.get("appType")).toBe("developerPortal");
  });

  test("sub-resource and action operations hit their paths", async () => {
    calls.length = 0;
    const api = client(mock.baseUrl);
    expect((await api.generateSsoUrl(user)).value).toContain("signin-sso");
    await api.sendPasswordConfirmation({ ...user, appType: "portal" });
    expect((await api.listUserGroups({ ...user, top: 1 })).value).toHaveLength(1);
    expect((await api.listUserIdentities(user)).count).toBe(1);
    expect((await api.listUserSubscriptions({ ...user, skip: 2 })).value).toHaveLength(1);
    const subscription: SubscriptionContract = await api.getUserSubscription({
      ...user,
      sid: SID,
    });
    expect(subscription.properties?.state).toBe("active");
    const token = await api.getSharedAccessToken({
      ...user,
      body: { properties: { keyType: "primary", expiry: "2019-04-21T00:44:00Z" } },
    });
    expect(token.value).toBe("userId1718&201904210044&token");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${USER}/generateSsoUrl`,
      `${USER}/confirmations/password/send`,
      `${USER}/groups`,
      `${USER}/identities`,
      `${USER}/subscriptions`,
      `${USER}/subscriptions/${SID}`,
      `${USER}/token`,
    ]);
    expect(calls[2]?.url.searchParams.get("$top")).toBe("1");
    expect(calls[4]?.url.searchParams.get("$skip")).toBe("2");
  });

  test("maps a 404 response to ApiError with the parsed body", async () => {
    const api = client(mock.baseUrl);
    const error = await api.getUser({ ...user, userId: "missing" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect((error.body as { error?: { code?: string } }).error?.code).toBe("NotFound");
    }
  });

  test("rejects traversal, bad service names and CRLF header injection", async () => {
    const api = client(mock.baseUrl);
    await expect(api.getUser({ ...user, resourceGroupName: "../other" })).rejects.toThrow(
      "Invalid resourceGroupName"
    );
    await expect(api.listUsers({ ...service, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
    const injected = client(mock.baseUrl, { headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(injected.listUsers(service)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects non-http protocols and keeps requests same-origin", () => {
    expect(() => client("ftp://example.test").buildUrl("/subscriptions/x")).toThrow(
      "Unsupported protocol"
    );
    const nested = client(`${mock.baseUrl}/nested`);
    expect(nested.buildUrl("/subscriptions/x").origin).toBe(new URL(mock.baseUrl).origin);
    expect(nested.buildUrl("/subscriptions/x").pathname).toBe("/nested/subscriptions/x");
  });
});
