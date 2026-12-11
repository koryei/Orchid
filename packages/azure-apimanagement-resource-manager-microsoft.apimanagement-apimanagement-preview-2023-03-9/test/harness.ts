export const SUB = "sub-1";
export const RG = "rg-1";
export const SVC = "apim-1";
export const PROV = "prov-1";
export const AUTH = "auth-1";
export const POL = "pol-1";

export const SERVICE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}`;
export const PROVIDERS = `${SERVICE}/authorizationProviders`;
export const PROVIDER = `${PROVIDERS}/${PROV}`;
export const AUTHORIZATIONS = `${PROVIDER}/authorizations`;
export const AUTHORIZATION = `${AUTHORIZATIONS}/${AUTH}`;
export const LOGIN_LINKS = `${AUTHORIZATION}/getLoginLinks`;
export const CONSENT_CODE = `${AUTHORIZATION}/confirmConsentCode`;
export const ACCESS_POLICIES = `${AUTHORIZATION}/accessPolicies`;
export const ACCESS_POLICY = `${ACCESS_POLICIES}/${POL}`;

export interface RecordedCall {
  readonly method: string;
  readonly path: string;
  readonly search: URLSearchParams;
  readonly headers: Headers;
  readonly body: string;
}

export type Responder = (call: RecordedCall) => Response | Promise<Response>;

export interface MockServer {
  readonly baseUrl: string;
  readonly calls: RecordedCall[];
  stop(): void;
}

/** Start a stateful mock HTTP server on an ephemeral port. */
export function startMock(responder: Responder): MockServer {
  const calls: RecordedCall[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(req: Request): Promise<Response> {
      const url = new URL(req.url);
      const call: RecordedCall = {
        method: req.method,
        path: url.pathname,
        search: url.searchParams,
        headers: req.headers,
        body: await req.text(),
      };
      calls.push(call);
      return responder(call);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

export async function withMock<T>(responder: Responder, run: (mock: MockServer) => Promise<T>): Promise<T> {
  const mock = startMock(responder);
  try {
    return await run(mock);
  } finally {
    mock.stop();
  }
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export const serviceParams = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC };
export const providerParams = { ...serviceParams, authorizationProviderId: PROV };
export const authorizationParams = { ...providerParams, authorizationId: AUTH };
export const accessPolicyParams = { ...authorizationParams, authorizationAccessPolicyId: POL };

export const PROVIDER_BODY = { properties: { displayName: "GitHub", identityProvider: "GitHub" } };
export const AUTHORIZATION_BODY = { properties: { authorizationType: "OAuth2", oauth2GrantType: "AuthorizationCode" } };
export const ACCESS_POLICY_BODY = { properties: { objectId: "obj-1", tenantId: "tenant-1" } };
