/**
 * Entity operations, one thin method per endpoint row.
 */
import { DocumentOperations } from "./operations-document";
import type {
  ApiResult,
  BlacklistParams,
  CheckClassParams,
  EntityChecksParams,
  EntityStatusParams,
  EntityVerifyParams,
  PushToMobileParams,
  RequestBody,
  RequestOptions,
  SetFlagParams,
  UpdateFlagsParams,
  WatchlistParams,
} from "./types";

/** Every entity operation of the OpenAPI document. */
export class EntityOperations extends DocumentOperations {
  /** `POST /entity` - create a new entity. */
  createEntity(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/entity", { body }, options);
  }

  /** `POST /entity/new/idvalidate/getToken` - create an entity and get an IDV token. */
  createEntityGetIDVToken(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/entity/new/idvalidate/getToken", { body }, options);
  }

  /** `POST /entity/new/verify/pushToMobile` - create an entity and push a self-verification link. */
  createCheckEntityPushToMobile(
    body: RequestBody,
    params: PushToMobileParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/entity/new/verify/pushToMobile", { body, query: { nopush: params.nopush } }, options);
  }

  /** `POST /entity/new/verify/{checkType}/{resultLevel}` - create and verify an entity. */
  createCheckEntity(
    checkType: string,
    resultLevel: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/new/verify/{checkType}/{resultLevel}",
      { path: { checkType, resultLevel }, body },
      options
    );
  }

  /** `POST /entity/search` - search for an entity. */
  searchEntity(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/entity/search", { body }, options);
  }

  /** `DELETE /entity/{entityId}` - delete an entity. */
  deleteEntity(entityId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("DELETE", "/entity/{entityId}", { path: { entityId } }, options);
  }

  /** `GET /entity/{entityId}` - retrieve entity details. */
  queryEntity(entityId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/entity/{entityId}", { path: { entityId } }, options);
  }

  /** `POST /entity/{entityId}` - update an existing entity. */
  updateEntity(
    entityId: string,
    body: RequestBody,
    params: UpdateFlagsParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}",
      { path: { entityId }, body, query: { noInvalidate: params.noInvalidate } },
      options
    );
  }

  /** `POST /entity/{entityId}/check/{checkId}/{checkClass}` - batch update check result states. */
  updateCheckClassResults(
    entityId: string,
    checkId: string,
    checkClass: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/check/{checkId}/{checkClass}",
      { path: { entityId, checkId, checkClass }, body },
      options
    );
  }

  /** `POST /entity/{entityId}/check/{checkId}/{checkClass}/{checkClassId}` - update one state. */
  updateCheckClassResult(
    entityId: string,
    checkId: string,
    checkClass: string,
    checkClassId: string,
    params: CheckClassParams,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/check/{checkId}/{checkClass}/{checkClassId}",
      { path: { entityId, checkId, checkClass, checkClassId }, query: { status: params.status, undo: params.undo } },
      options
    );
  }

  /** `GET /entity/{entityId}/checks` - retrieve entity verification check details. */
  queryEntityChecks(entityId: string, params: EntityChecksParams = {}, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/entity/{entityId}/checks", { path: { entityId }, query: { alldata: params.alldata } }, options);
  }

  /** `POST /entity/{entityId}/flag/blacklist` - set the entity blacklist state. */
  blacklistEntity(entityId: string, params: BlacklistParams, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/flag/blacklist",
      {
        path: { entityId },
        query: {
          set: params.set,
          reason: params.reason,
          blockedBy: params.blockedBy,
          attribute: params.attribute,
          originalId: params.originalId,
        },
      },
      options
    );
  }

  /** `POST /entity/{entityId}/flag/duplicate/{otherId}` - resolve duplicate states. */
  flagDuplicateEntity(
    entityId: string,
    otherId: string,
    params: SetFlagParams,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/flag/duplicate/{otherId}",
      { path: { entityId, otherId }, query: { set: params.set } },
      options
    );
  }

  /** `POST /entity/{entityId}/flag/monitor` - set ongoing AML monitoring state. */
  entityMonitoring(entityId: string, params: SetFlagParams, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/entity/{entityId}/flag/monitor", { path: { entityId }, query: { set: params.set } }, options);
  }

  /** `POST /entity/{entityId}/flag/watchlist` - set the entity watchlist state. */
  watchlistEntity(entityId: string, params: WatchlistParams, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/flag/watchlist",
      { path: { entityId }, query: { set: params.set, reason: params.reason, comment: params.comment } },
      options
    );
  }

  /** `GET /entity/{entityId}/full` - retrieve entity details with document scan data. */
  queryEntityFull(entityId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/entity/{entityId}/full", { path: { entityId } }, options);
  }

  /** `POST /entity/{entityId}/idvalidate/getToken` - update an entity and get an IDV token. */
  updateEntityGetIDVToken(entityId: string, body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/entity/{entityId}/idvalidate/getToken", { path: { entityId }, body }, options);
  }

  /** `POST /entity/{entityId}/idvalidate/initProcess` - update an entity and start the IDV process. */
  updateEntityInitIDVProcess(entityId: string, body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/entity/{entityId}/idvalidate/initProcess", { path: { entityId }, body }, options);
  }

  /** `POST /entity/{entityId}/status` - update entity states. */
  updateEntityState(entityId: string, params: EntityStatusParams = {}, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/status",
      { path: { entityId }, query: { set: params.set, risk: params.risk, comment: params.comment } },
      options
    );
  }

  /** `POST /entity/{entityId}/verify/pushToMobile` - update an entity and push a link. */
  updateCheckEntityPushToMobile(
    entityId: string,
    body: RequestBody,
    params: PushToMobileParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/verify/pushToMobile",
      { path: { entityId }, body, query: { nopush: params.nopush, phase: params.phase } },
      options
    );
  }

  /** `POST /entity/{entityId}/verify/{checkType}/{resultLevel}` - update and verify an entity. */
  updateCheckEntity(
    entityId: string,
    checkType: string,
    resultLevel: string,
    body: RequestBody,
    params: EntityVerifyParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/verify/{checkType}/{resultLevel}",
      {
        path: { entityId, checkType, resultLevel },
        body,
        query: { force: params.force, noInvalidate: params.noInvalidate },
      },
      options
    );
  }
}
