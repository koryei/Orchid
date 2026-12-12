import { RegistryClientBase } from "./client-impl";
import type {
  ArtifactTypeInfo,
  ConfigurationProperty,
  DownloadRef,
  HeaderParams,
  LogConfiguration,
  NamedLogConfiguration,
  RequestOptions,
  RoleMapping,
  Rule,
  RuleType,
  UpdateConfigurationProperty,
  UpdateRole,
} from "./types";

const X_REGISTRY = "X-Registry-";

/** Admin surface: artifact types, configuration, loggers, roles and rules. */
export class RegistryAdmin extends RegistryClientBase {
  /** `GET /admin/artifactTypes` */
  listArtifactTypes(o?: RequestOptions): Promise<ArtifactTypeInfo[]> {
    return this.op("listArtifactTypes", o);
  }

  /** `GET /admin/config/properties` */
  listConfigProperties(o?: RequestOptions): Promise<ConfigurationProperty[]> {
    return this.op("listConfigProperties", o);
  }

  /** `DELETE /admin/config/properties/{propertyName}` */
  resetConfigProperty(propertyName: string, o?: RequestOptions): Promise<void> {
    return this.op("resetConfigProperty", o, [propertyName]);
  }

  /** `GET /admin/config/properties/{propertyName}` */
  getConfigProperty(propertyName: string, o?: RequestOptions): Promise<ConfigurationProperty> {
    return this.op("getConfigProperty", o, [propertyName]);
  }

  /** `PUT /admin/config/properties/{propertyName}` */
  updateConfigProperty(
    propertyName: string,
    body: UpdateConfigurationProperty,
    o?: RequestOptions
  ): Promise<void> {
    return this.op("updateConfigProperty", o, [propertyName], undefined, undefined, body);
  }

  /** `GET /admin/export` */
  exportData(params: { forBrowser?: boolean } = {}, o?: RequestOptions): Promise<DownloadRef | string> {
    return this.op("exportData", o, undefined, params);
  }

  /** `POST /admin/import` */
  importData(
    body: unknown,
    params: { preserveGlobalId?: boolean; preserveContentId?: boolean } = {},
    o?: RequestOptions
  ): Promise<void> {
    const h: HeaderParams = {};
    if (params.preserveGlobalId !== undefined) {
      h[`${X_REGISTRY}Preserve-GlobalId`] = String(params.preserveGlobalId);
    }
    if (params.preserveContentId !== undefined) {
      h[`${X_REGISTRY}Preserve-ContentId`] = String(params.preserveContentId);
    }
    return this.op("importData", o, undefined, undefined, h, body);
  }

  /** `GET /admin/loggers` */
  listLogConfigurations(o?: RequestOptions): Promise<NamedLogConfiguration[]> {
    return this.op("listLogConfigurations", o);
  }

  /** `DELETE /admin/loggers/{logger}` */
  removeLogConfiguration(logger: string, o?: RequestOptions): Promise<NamedLogConfiguration> {
    return this.op("removeLogConfiguration", o, [logger]);
  }

  /** `GET /admin/loggers/{logger}` */
  getLogConfiguration(logger: string, o?: RequestOptions): Promise<NamedLogConfiguration> {
    return this.op("getLogConfiguration", o, [logger]);
  }

  /** `PUT /admin/loggers/{logger}` */
  setLogConfiguration(
    logger: string,
    body: LogConfiguration,
    o?: RequestOptions
  ): Promise<NamedLogConfiguration> {
    return this.op("setLogConfiguration", o, [logger], undefined, undefined, body);
  }

  /** `GET /admin/roleMappings` */
  listRoleMappings(o?: RequestOptions): Promise<RoleMapping[]> {
    return this.op("listRoleMappings", o);
  }

  /** `POST /admin/roleMappings` */
  createRoleMapping(body: RoleMapping, o?: RequestOptions): Promise<void> {
    return this.op("createRoleMapping", o, undefined, undefined, undefined, body);
  }

  /** `DELETE /admin/roleMappings/{principalId}` */
  deleteRoleMapping(principalId: string, o?: RequestOptions): Promise<void> {
    return this.op("deleteRoleMapping", o, [principalId]);
  }

  /** `GET /admin/roleMappings/{principalId}` */
  getRoleMapping(principalId: string, o?: RequestOptions): Promise<RoleMapping> {
    return this.op("getRoleMapping", o, [principalId]);
  }

  /** `PUT /admin/roleMappings/{principalId}` */
  updateRoleMapping(principalId: string, body: UpdateRole, o?: RequestOptions): Promise<void> {
    return this.op("updateRoleMapping", o, [principalId], undefined, undefined, body);
  }

  /** `DELETE /admin/rules` */
  deleteAllGlobalRules(o?: RequestOptions): Promise<void> {
    return this.op("deleteAllGlobalRules", o);
  }

  /** `GET /admin/rules` */
  listGlobalRules(o?: RequestOptions): Promise<RuleType[]> {
    return this.op("listGlobalRules", o);
  }

  /** `POST /admin/rules` */
  createGlobalRule(body: Rule, o?: RequestOptions): Promise<void> {
    return this.op("createGlobalRule", o, undefined, undefined, undefined, body);
  }

  /** `DELETE /admin/rules/{rule}` */
  deleteGlobalRule(rule: RuleType, o?: RequestOptions): Promise<void> {
    return this.op("deleteGlobalRule", o, [rule]);
  }

  /** `GET /admin/rules/{rule}` */
  getGlobalRuleConfig(rule: RuleType, o?: RequestOptions): Promise<Rule> {
    return this.op("getGlobalRuleConfig", o, [rule]);
  }

  /** `PUT /admin/rules/{rule}` */
  updateGlobalRuleConfig(rule: RuleType, body: Rule, o?: RequestOptions): Promise<Rule> {
    return this.op("updateGlobalRuleConfig", o, [rule], undefined, undefined, body);
  }
}
