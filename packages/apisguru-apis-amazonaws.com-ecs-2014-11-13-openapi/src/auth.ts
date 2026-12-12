/**
 * Single-flight credential refresh for the Amazon ECS SDK.
 *
 * The provider lives in `@factory/core` so every AWS JSON kit shares the same
 * stampede-proof implementation.
 */
export { SingleFlightTokenProvider } from "@factory/core/kits/apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi/auth";
export type { TokenProviderOptions } from "@factory/core/kits/apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi/auth";
