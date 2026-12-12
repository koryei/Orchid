/**
 * Zero-dependency TypeScript SDK for the AWS IAM Identity Center (SSO Admin)
 * API, version 2020-07-20.
 *
 * Every operation is a JSON `POST` to the service root whose `X-Amz-Target`
 * header selects the operation. The transport, retry, auth-refresh and
 * hardening pipeline is shared through @factory/core, so this package keeps
 * only its operation table and its typed surface.
 */
import {
  AwsJsonTargetClient,
  DEFAULT_REGION,
  SsoAdminApiError,
  SERVICE_TARGET_PREFIX,
  endpointPath,
  methodName,
  type EndpointSpec,
  type QueryParams,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin";
import type { JsonObject, RequestOptions } from "./reexports";
import type { SsoAdminClientConfig } from "./types";
import { OPERATION_IDS, type SsoAdminMethods } from "./operations";

export * from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin";
export { OPERATION_IDS } from "./operations";
export type { OperationId } from "./operations";

/** Default endpoint of the SSO Admin API for the default region. */
export const DEFAULT_BASE_URL = `https://sso.${DEFAULT_REGION}.amazonaws.com`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: endpointPath(operationId),
  operationId,
}));

/** Typed method surface of the client, one method per operation. */
export interface SsoAdminClient extends SsoAdminMethods {}

/** Endpoint of one region, used when no explicit base URL is configured. */
function regionBaseUrl(region: string): string {
  return `https://sso.${region}.amazonaws.com`;
}

/**
 * Client for the AWS IAM Identity Center (SSO Admin) API.
 *
 * One generic request pipeline serves every operation: the operation selector
 * travels in the `X-Amz-Target` header, pagination in the query string and the
 * remaining parameters in the JSON body.
 */
export class SsoAdminClient extends AwsJsonTargetClient {
  constructor(config: SsoAdminClientConfig = {}) {
    super(config, {
      baseUrl: config.baseUrl ?? regionBaseUrl(config.region ?? DEFAULT_REGION),
      targetPrefix: SERVICE_TARGET_PREFIX,
      errorClass: SsoAdminApiError,
    });
    const methods = this as unknown as Record<string, unknown>;
    for (const operationId of OPERATION_IDS) {
      methods[methodName(operationId)] = (
        input: JsonObject = {},
        options?: RequestOptions
      ): Promise<unknown> => {
        const { MaxResults, NextToken, ...body } = input;
        const query: QueryParams = {
          MaxResults: MaxResults as QueryParams[string],
          NextToken: NextToken as QueryParams[string],
        };
        return this.invoke(operationId, body, options, query);
      };
    }
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SsoAdminClientConfig = {}): SsoAdminClient {
  return new SsoAdminClient(config);
}
