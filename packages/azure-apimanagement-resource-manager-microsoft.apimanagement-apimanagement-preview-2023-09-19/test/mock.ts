import { OrchidClient, createClient, type UserCollection, type UserContract } from "../src/client";

export interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

export const calls: Recorded[] = [];

export const SUB = "subid";
export const RG = "rg1";
export const SERVICE = "apimService1";
export const USER_ID = "5931a75ae4bbd512a88c680b";
export const SID = "sid1";

export const TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const TPL_USERS = `${TEMPLATE}/users`;
export const TPL_USER = `${TPL_USERS}/{userId}`;

export const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
export const USERS = `${BASE}/users`;
export const USER = `${USERS}/${USER_ID}`;

export const service = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
export const user = { ...service, userId: USER_ID };

export const USER_CONTRACT: UserContract = {
  id: USER,
  name: USER_ID,
  type: "Microsoft.ApiManagement/service/users",
  properties: {
    email: "foobar@outlook.com",
    firstName: "foo",
    lastName: "bar",
    registrationDate: "2017-06-02T17:58:50.357Z",
    state: "active",
    identities: [{ id: "masked", provider: "Microsoft" }],
  },
};

export const USER_PAGE: UserCollection = {
  value: [USER_CONTRACT],
  nextLink: "https://management.azure.com/next",
};

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function noContent(): Response {
  return new Response(null, { status: 204 });
}

function handle(request: Request): Response {
  const path = new URL(request.url).pathname;
  const method = request.method;
  if (method === "GET" && path === USERS) {
    return json(USER_PAGE);
  }
  if (path === USER) {
    if (method === "GET") return json(USER_CONTRACT, 200, { ETag: "etag-1" });
    if (method === "HEAD") return new Response(null, { status: 200, headers: { ETag: 'W/"tag-9"' } });
    if (method === "PUT") return json(USER_CONTRACT, 201);
    if (method === "PATCH" || method === "DELETE") return noContent();
  }
  if (method === "POST" && path === `${USER}/generateSsoUrl`) {
    return json({ value: "https://apimService1.portal.azure-api.net/signin-sso?token=abc" });
  }
  if (method === "POST" && path === `${USER}/confirmations/password/send`) {
    return noContent();
  }
  if (method === "GET" && path === `${USER}/groups`) {
    return json({ value: [{ properties: { displayName: "Developers", type: "system" } }] });
  }
  if (method === "GET" && path === `${USER}/identities`) {
    return json({ count: 1, value: [{ id: "086cf9", provider: "Microsoft" }] });
  }
  if (method === "GET" && path === `${USER}/subscriptions`) {
    return json({ value: [{ properties: { scope: "/products/1", state: "active" } }] });
  }
  if (method === "GET" && path === `${USER}/subscriptions/${SID}`) {
    return json({ name: SID, properties: { scope: "/apis", state: "active" } });
  }
  if (method === "POST" && path === `${USER}/token`) {
    return json({ value: "userId1718&201904210044&token" });
  }
  return json({ error: { code: "NotFound", message: `no route ${method} ${path}` } }, 404);
}

/** Start the stateful mock HTTP server on an ephemeral port. */
export function startMock(): { baseUrl: string; stop: () => void } {
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      calls.push({
        url: new URL(request.url),
        method: request.method,
        headers: new Headers(request.headers),
      });
      return handle(request);
    },
  });
  return {
    baseUrl: `http://localhost:${server.port}`,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Client factory pointed at the mock server. */
export function client(
  baseUrl: string,
  options: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}
): OrchidClient {
  return createClient({ baseUrl, accessToken: "token-1", ...options });
}

/** Last recorded request, or an error when nothing was sent. */
export function lastCall(): Recorded {
  const call = calls[calls.length - 1];
  if (!call) {
    throw new Error("no request recorded");
  }
  return call;
}
