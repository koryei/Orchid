import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import {
  ACCESS_POLICIES,
  ACCESS_POLICY,
  ACCESS_POLICY_BODY,
  AUTHORIZATION,
  AUTHORIZATIONS,
  CONSENT_CODE,
  LOGIN_LINKS,
  PROV,
  PROVIDER,
  PROVIDER_BODY,
  PROVIDERS,
  accessPolicyParams,
  authorizationParams,
  json,
  providerParams,
  serviceParams,
  withMock,
} from "./harness";

describe("OrchidClient over a real mock HTTP server", () => {
  test("lists authorization providers with filter, paging and api-version", async () => {
    await withMock(
      () => json({ value: [{ name: PROV, properties: { displayName: "GitHub" } }] }),
      async (mock) => {
        const client = new OrchidClient({ baseUrl: mock.baseUrl, accessToken: "token-123" });
        const result = await client.authorizationProviderListByService({
          ...serviceParams,
          filter: "name eq 'GitHub'",
          top: 5,
          skip: 0,
        });
        expect(result.value?.[0]?.name).toBe(PROV);
        const call = mock.calls[0];
        expect(call?.method).toBe("GET");
        expect(call?.path).toBe(PROVIDERS);
        expect(call?.search.get("api-version")).toBe("2023-03-01-preview");
        expect(call?.search.get("$filter")).toBe("name eq 'GitHub'");
        expect(call?.search.get("$top")).toBe("5");
        expect(call?.search.get("$skip")).toBe("0");
        expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
        expect(call?.headers.get("Accept")).toBe("application/json");
      }
    );
  });

  test("gets a single authorization provider through the templated route", async () => {
    await withMock(() => json({ name: PROV }, 200, { ETag: '"e1"' }), async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl });
      const result = await client.authorizationProviderGet(providerParams);
      expect(result.name).toBe(PROV);
      expect(mock.calls[0]?.path).toBe(PROVIDER);
      expect(mock.calls[0]?.method).toBe("GET");
    });
  });

  test("creates or updates a provider with a JSON PUT body and If-Match header", async () => {
    await withMock(() => json({ name: PROV }, 201), async (mock) => {
      const client = new OrchidClient({ baseUrl: mock.baseUrl });
      const result = await client.authorizationProviderCreateOrUpdate({
        ...providerParams,
        body: PROVIDER_BODY,
        ifMatch: '"etag-0"',
      });
      expect(result.name).toBe(PROV);
      const call = mock.calls[0];
      expect(call?.method).toBe("PUT");
      expect(call?.headers.get("Content-Type")).toBe("application/json");
      expect(call?.headers.get("If-Match")).toBe('"etag-0"');
      expect(JSON.parse(call?.body ?? "{}")).toEqual(PROVIDER_BODY);
    });
  });

  test("deletes a provider and resolves void on 204 No Content", async () => {
    await withMock(() => new Response(null, { status: 204 }), async (mock) => {
      const client = new OrchidClient({ baseUrl: mock.baseUrl });
      await expect(client.authorizationProviderDelete({ ...providerParams, ifMatch: '"e2"' })).resolves.toBeUndefined();
      expect(mock.calls[0]?.method).toBe("DELETE");
      expect(mock.calls[0]?.path).toBe(PROVIDER);
      expect(mock.calls[0]?.headers.get("If-Match")).toBe('"e2"');
    });
  });

  test("lists and fetches authorizations of a provider", async () => {
    await withMock(
      (call) => (call.path === AUTHORIZATIONS ? json({ value: [{ name: "auth-1" }] }) : json({ name: "auth-1" })),
      async (mock) => {
        const client = new OrchidClient({ baseUrl: mock.baseUrl });
        const list = await client.authorizationListByAuthorizationProvider({ ...providerParams, top: 1 });
        expect(list.value?.[0]?.name).toBe("auth-1");
        const one = await client.authorizationGet(authorizationParams);
        expect(one.name).toBe("auth-1");
        expect(mock.calls.map((call) => call.path)).toEqual([AUTHORIZATIONS, AUTHORIZATION]);
        expect(mock.calls[0]?.search.get("$top")).toBe("1");
      }
    );
  });

  test("creates and deletes an authorization", async () => {
    await withMock(
      (call) => (call.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: "auth-1" }, 200)),
      async (mock) => {
        const client = new OrchidClient({ baseUrl: mock.baseUrl });
        const created = await client.authorizationCreateOrUpdate({
          ...authorizationParams,
          body: { properties: { authorizationType: "OAuth2" } },
        });
        expect(created.name).toBe("auth-1");
        await expect(client.authorizationDelete({ ...authorizationParams, ifMatch: '"e5"' })).resolves.toBeUndefined();
        expect(mock.calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
      }
    );
  });

  test("posts login links and confirms a consent code", async () => {
    await withMock(
      (call) => (call.path === LOGIN_LINKS ? json({ loginLink: "https://login" }) : new Response(null, { status: 200 })),
      async (mock) => {
        const client = new OrchidClient({ baseUrl: mock.baseUrl });
        const links = await client.authorizationLoginLinksPost({
          ...authorizationParams,
          body: { postLoginRedirectUrl: "https://app" },
        });
        expect(links.loginLink).toBe("https://login");
        await expect(
          client.authorizationConfirmConsentCode({ ...authorizationParams, body: { consentCode: "123" } })
        ).resolves.toBeUndefined();
        expect(mock.calls.map((call) => `${call.method} ${call.path}`)).toEqual([
          `POST ${LOGIN_LINKS}`,
          `POST ${CONSENT_CODE}`,
        ]);
        expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ postLoginRedirectUrl: "https://app" });
      }
    );
  });

  test("round-trips access policies: list, get, create and delete", async () => {
    await withMock(
      (call) => {
        if (call.method === "GET" && call.path === ACCESS_POLICIES) {
          return json({ value: [{ name: "pol-1" }] });
        }
        if (call.method === "GET") {
          return json({ name: "pol-1", properties: ACCESS_POLICY_BODY.properties });
        }
        if (call.method === "PUT") {
          return json({ name: "pol-1" }, 201);
        }
        return new Response(null, { status: 204 });
      },
      async (mock) => {
        const client = new OrchidClient({ baseUrl: mock.baseUrl });
        const list = await client.authorizationAccessPolicyListByAuthorization({ ...authorizationParams });
        expect(list.value?.[0]?.name).toBe("pol-1");
        const one = await client.authorizationAccessPolicyGet(accessPolicyParams);
        expect(one.properties?.objectId).toBe("obj-1");
        const created = await client.authorizationAccessPolicyCreateOrUpdate({
          ...accessPolicyParams,
          body: ACCESS_POLICY_BODY,
        });
        expect(created.name).toBe("pol-1");
        await expect(
          client.authorizationAccessPolicyDelete({ ...accessPolicyParams, ifMatch: '"e3"' })
        ).resolves.toBeUndefined();
        expect(mock.calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
        expect(mock.calls[3]?.path).toBe(ACCESS_POLICY);
      }
    );
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    let attempts = 0;
    await withMock(
      () => {
        attempts += 1;
        return attempts === 1
          ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
          : json({ value: [] });
      },
      async (mock) => {
        const client = new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 2 });
        const result = await client.authorizationProviderListByService(serviceParams);
        expect(result).toEqual({ value: [] });
        expect(mock.calls.length).toBe(2);
      }
    );
  });

  test("raises ApiError with the status and parsed body after exhausting retries", async () => {
    await withMock(() => json({ error: { code: "ServiceUnavailable" } }, 503), async (mock) => {
      const client = new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 1 });
      const error = await client.authorizationProviderGet(providerParams).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(503);
        expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
      }
      expect(mock.calls.length).toBe(2);
    });
  });

  test("does not retry 404 client errors", async () => {
    await withMock(() => json({ error: { code: "NotFound" } }, 404), async (mock) => {
      const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 3 });
      await expect(client.authorizationGet(authorizationParams)).rejects.toThrow("HTTP 404");
      expect(mock.calls.length).toBe(1);
    });
  });

  test("rejects CRLF header injection before any request is sent", async () => {
    await withMock(() => json({}), async (mock) => {
      const client = new OrchidClient({ baseUrl: mock.baseUrl, headers: { "X-Trace": "a\r\nInjected: 1" } });
      await expect(client.authorizationProviderListByService(serviceParams)).rejects.toThrow("Invalid CRLF sequence");
      expect(mock.calls.length).toBe(0);
    });
  });

  test("propagates caller aborts to the in-flight request", async () => {
    const controller = new AbortController();
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        setTimeout(() => controller.abort(), 5);
      });
    const client = new OrchidClient({ baseUrl: "http://127.0.0.1:1", fetch: hangingFetch, maxRetries: 0 });
    await expect(
      client.authorizationProviderListByService(serviceParams, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});
