/**
 * Typed operation surface of the Model Management SDK: one short method per
 * OpenAPI operation on top of the shared request engine.
 */
import { OrchidClient as BaseClient } from "./client-impl";
import { encodeSegment } from "./guards";
import type {
  ClientOptions,
  GetModelMetricsParams,
  GetServiceParams,
  ListAssetsParams,
  ListModelsParams,
  ListProfilesParams,
  ListServicesParams,
  RequestOptions,
  ScopeParams,
} from "./params";
import type {
  Asset,
  AsyncOperationStatus,
  AuthKeys,
  AuthToken,
  JsonPatchOperation,
  Model,
  ModelOperationalState,
  PaginatedAssetList,
  PaginatedModelList,
  PaginatedProfileResponseList,
  PaginatedServiceList,
  ProfileRequestBase,
  ProfileResponse,
  ServiceResponseBase,
} from "./types";
import type { CreateServiceRequest, RegenerateServiceKeysRequest } from "./types-extra";

/** Typed client for the Azure Machine Learning Model Management Service. */
export class OrchidClient extends BaseClient {
  async listAssets(p: ListAssetsParams = {}, o: RequestOptions = {}): Promise<PaginatedAssetList> {
    return this.request("GET", `${this.scopePath(p)}/assets`, { runId: p.runId, name: p.name, count: p.count, $skipToken: p.skipToken, tags: p.tags, properties: p.properties, orderby: p.orderby }, undefined, o);
  }

  async createAsset(body: Asset, p: ScopeParams = {}, o: RequestOptions = {}): Promise<Asset> {
    return this.request("POST", `${this.scopePath(p)}/assets`, {}, body, o);
  }

  async deleteAsset(id: string, p: ScopeParams = {}, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", `${this.scopePath(p)}/assets/${encodeSegment(id)}`, {}, undefined, o);
  }

  async getAsset(id: string, p: ScopeParams = {}, o: RequestOptions = {}): Promise<Asset> {
    return this.request("GET", `${this.scopePath(p)}/assets/${encodeSegment(id)}`, {}, undefined, o);
  }

  async patchAsset(id: string, body: JsonPatchOperation[], p: ScopeParams = {}, o: RequestOptions = {}): Promise<Asset> {
    return this.request("PATCH", `${this.scopePath(p)}/assets/${encodeSegment(id)}`, {}, body, o, "application/json-patch+json");
  }

  async listProfiles(imageId: string, p: ListProfilesParams = {}, o: RequestOptions = {}): Promise<PaginatedProfileResponseList> {
    return this.request("GET", `${this.scopePath(p)}/images/${encodeSegment(imageId)}/profiles`, { name: p.name, description: p.description, tags: p.tags, properties: p.properties, count: p.count, $skipToken: p.skipToken, orderBy: p.orderBy }, undefined, o);
  }

  async createProfile(imageId: string, body: ProfileRequestBase, p: ScopeParams = {}, o: RequestOptions = {}): Promise<void> {
    await this.request("POST", `${this.scopePath(p)}/images/${encodeSegment(imageId)}/profiles`, {}, body, o);
  }

  async getProfile(imageId: string, id: string, p: ScopeParams = {}, o: RequestOptions = {}): Promise<ProfileResponse> {
    return this.request("GET", `${this.scopePath(p)}/images/${encodeSegment(imageId)}/profiles/${encodeSegment(id)}`, {}, undefined, o);
  }

  async listModels(p: ListModelsParams = {}, o: RequestOptions = {}): Promise<PaginatedModelList> {
    return this.request("GET", `${this.scopePath(p)}/models`, { name: p.name, framework: p.framework, description: p.description, count: p.count, $skipToken: p.skipToken, tags: p.tags, properties: p.properties, runId: p.runId, orderBy: p.orderBy }, undefined, o);
  }

  async registerModel(body: Model, p: ScopeParams = {}, o: RequestOptions = {}): Promise<Model> {
    return this.request("POST", `${this.scopePath(p)}/models`, {}, body, o);
  }

  async deleteModel(id: string, p: ScopeParams = {}, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", `${this.scopePath(p)}/models/${encodeSegment(id)}`, {}, undefined, o);
  }

  async getModel(id: string, p: ScopeParams = {}, o: RequestOptions = {}): Promise<Model> {
    return this.request("GET", `${this.scopePath(p)}/models/${encodeSegment(id)}`, {}, undefined, o);
  }

  async patchModel(id: string, body: JsonPatchOperation[], p: ScopeParams = {}, o: RequestOptions = {}): Promise<Model> {
    return this.request("PATCH", `${this.scopePath(p)}/models/${encodeSegment(id)}`, {}, body, o, "application/json-patch+json");
  }

  async getModelMetrics(id: string, p: GetModelMetricsParams = {}, o: RequestOptions = {}): Promise<ModelOperationalState> {
    return this.request("GET", `${this.scopePath(p)}/models/${encodeSegment(id)}/metrics`, { startDate: p.startDate, endDate: p.endDate }, undefined, o);
  }

  async getOperation(id: string, p: ScopeParams = {}, o: RequestOptions = {}): Promise<AsyncOperationStatus> {
    return this.request("GET", `${this.scopePath(p)}/operations/${encodeSegment(id)}`, {}, undefined, o);
  }

  async listServices(p: ListServicesParams = {}, o: RequestOptions = {}): Promise<PaginatedServiceList> {
    return this.request("GET", `${this.scopePath(p)}/services`, { imageId: p.imageId, imageName: p.imageName, modelId: p.modelId, modelName: p.modelName, name: p.name, count: p.count, computeType: p.computeType, $skipToken: p.skipToken, tags: p.tags, properties: p.properties, expand: p.expand, orderby: p.orderby }, undefined, o);
  }

  async createService(body: CreateServiceRequest, p: ScopeParams = {}, o: RequestOptions = {}): Promise<void> {
    await this.request("POST", `${this.scopePath(p)}/services`, {}, body, o);
  }

  async deleteService(id: string, p: ScopeParams = {}, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", `${this.scopePath(p)}/services/${encodeSegment(id)}`, {}, undefined, o);
  }

  async getService(id: string, p: GetServiceParams = {}, o: RequestOptions = {}): Promise<ServiceResponseBase> {
    return this.request("GET", `${this.scopePath(p)}/services/${encodeSegment(id)}`, { expand: p.expand }, undefined, o);
  }

  async patchService(id: string, body: JsonPatchOperation[], p: ScopeParams = {}, o: RequestOptions = {}): Promise<void> {
    await this.request("PATCH", `${this.scopePath(p)}/services/${encodeSegment(id)}`, {}, body, o, "application/json-patch+json");
  }

  async listServiceKeys(id: string, p: ScopeParams = {}, o: RequestOptions = {}): Promise<AuthKeys> {
    return this.request("POST", `${this.scopePath(p)}/services/${encodeSegment(id)}/listkeys`, {}, undefined, o);
  }

  async regenerateServiceKeys(id: string, body: RegenerateServiceKeysRequest, p: ScopeParams = {}, o: RequestOptions = {}): Promise<AuthKeys> {
    return this.request("POST", `${this.scopePath(p)}/services/${encodeSegment(id)}/regenerateKeys`, {}, body, o);
  }

  async getServiceToken(id: string, p: ScopeParams = {}, o: RequestOptions = {}): Promise<AuthToken> {
    return this.request("POST", `${this.scopePath(p)}/services/${encodeSegment(id)}/token`, {}, undefined, o);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
