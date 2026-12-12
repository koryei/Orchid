/**
 * Zero-dependency TypeScript SDK for the Adobe Experience Manager (AEM) API
 * (`apisguru-apis-adobe.com-aem-3.7.1-pre.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`,
 * `AbortController` and `btoa`. Covers 100% of the operations of the
 * OpenAPI document.
 */

import { isRetryableStatus, retryDelay, sleep } from "./retry";
import { SingleFlightTokenProvider } from "./oauth";

/** A value accepted by a query-string parameter. */
export type ParamValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** A query-string value. */
export type QueryValue = ParamValue;

/** Primitive type of an OpenAPI parameter. */
export type ParamType = "string" | "number" | "boolean" | "array";

/** One parameter of an OpenAPI operation. */
export interface ParamSpec {
  /** Parameter name exactly as declared in the OpenAPI document. */
  readonly name: string;
  /** Where the parameter is carried. */
  readonly in: "path" | "query";
  /** Whether the OpenAPI document marks the parameter as required. */
  readonly required: boolean;
  /** Primitive type of the parameter. */
  readonly type: ParamType;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly params: readonly ParamSpec[];
}

/** How the response body is decoded. */
export type ResponseKind = "json" | "text" | "binary";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  /** Signal used to cancel the request. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link AemClient}. */
export interface ClientOptions {
  /** AEM host root, e.g. `http://localhost:4502`. */
  readonly baseUrl?: string;
  /** Basic-auth user name (`aemAuth`). */
  readonly username?: string;
  /** Basic-auth password (`aemAuth`). */
  readonly password?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
  /** OAuth token provider; when set, a `Bearer` header replaces basic auth. */
  readonly oauth?: SingleFlightTokenProvider;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  /** HTTP status code (0 for transport failures). */
  readonly status: number;
  /** Decoded response body. */
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Bundle data entry. */
export interface BundleDataProp {
  readonly key?: string;
  readonly value?: string;
}

/** One OSGi bundle. */
export interface BundleData {
  readonly category?: string;
  readonly fragment?: boolean;
  readonly id?: number;
  readonly name?: string;
  readonly props?: readonly BundleDataProp[];
  readonly state?: string;
  readonly stateRaw?: number;
  readonly symbolicName?: string;
  readonly version?: string;
}

/** OSGi bundle listing. */
export interface BundleInfo {
  readonly data?: readonly BundleData[];
  readonly s?: readonly number[];
  readonly status?: string;
}

/** CRX package-manager install status. */
export interface InstallStatus {
  readonly status?: { readonly finished?: boolean; readonly itemCount?: number };
}

/** One certificate of a keystore chain. */
export interface KeystoreChainItems {
  readonly issuer?: string;
  readonly notAfter?: string;
  readonly notBefore?: string;
  readonly serialNumber?: number;
  readonly subject?: string;
}

/** One keystore alias. */
export interface KeystoreItems {
  readonly algorithm?: string;
  readonly alias?: string;
  readonly chain?: readonly KeystoreChainItems[];
  readonly entryType?: string;
  readonly format?: string;
}

/** Keystore information. */
export interface KeystoreInfo {
  readonly aliases?: readonly KeystoreItems[];
  readonly exists?: boolean;
}

/** One truststore alias. */
export interface TruststoreItems {
  readonly alias?: string;
  readonly entryType?: string;
  readonly issuer?: string;
  readonly notAfter?: string;
  readonly notBefore?: string;
  readonly serialNumber?: number;
  readonly subject?: string;
}

/** Truststore information. */
export interface TruststoreInfo {
  readonly aliases?: readonly TruststoreItems[];
  readonly exists?: boolean;
}

/** SAML configuration property holding an array value. */
export interface SamlConfigurationPropertyItemsArray {
  readonly description?: string;
  readonly is_set?: boolean;
  readonly name?: string;
  readonly optional?: boolean;
  readonly type?: number;
  readonly values?: readonly string[];
}

/** SAML configuration property holding a string value. */
export interface SamlConfigurationPropertyItemsString {
  readonly description?: string;
  readonly is_set?: boolean;
  readonly name?: string;
  readonly optional?: boolean;
  readonly type?: number;
  readonly value?: string;
}

/** SAML configuration properties. */
export interface SamlConfigurationProperties {
  readonly [property: string]: unknown;
}

/** SAML configuration payload. */
export interface SamlConfigurationInfo {
  readonly bundle_location?: string;
  readonly description?: string;
  readonly pid?: string;
  readonly properties?: SamlConfigurationProperties;
  readonly service_location?: string;
  readonly title?: string;
}

const q = (name: string, type: ParamType, required = false): ParamSpec => ({
  name,
  in: "query",
  required,
  type,
});

const p = (name: string): ParamSpec => ({ name, in: "path", required: true, type: "string" });

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/.cqactions.html",
    operationId: "postCqActions",
    params: [q("authorizableId", "string", true), q("changelog", "string", true)],
  },
  {
    method: "POST",
    path: "/apps/system/config/com.adobe.granite.auth.saml.SamlAuthenticationHandler.config",
    operationId: "postConfigAdobeGraniteSamlAuthenticationHandler",
    params: [
      q("keyStorePassword", "string"),
      q("keyStorePassword@TypeHint", "string"),
      q("service.ranking", "number"),
      q("service.ranking@TypeHint", "string"),
      q("idpHttpRedirect", "boolean"),
      q("idpHttpRedirect@TypeHint", "string"),
      q("createUser", "boolean"),
      q("createUser@TypeHint", "string"),
      q("defaultRedirectUrl", "string"),
      q("defaultRedirectUrl@TypeHint", "string"),
      q("userIDAttribute", "string"),
      q("userIDAttribute@TypeHint", "string"),
      q("defaultGroups", "array"),
      q("defaultGroups@TypeHint", "string"),
      q("idpCertAlias", "string"),
      q("idpCertAlias@TypeHint", "string"),
      q("addGroupMemberships", "boolean"),
      q("addGroupMemberships@TypeHint", "string"),
      q("path", "array"),
      q("path@TypeHint", "string"),
      q("synchronizeAttributes", "array"),
      q("synchronizeAttributes@TypeHint", "string"),
      q("clockTolerance", "number"),
      q("clockTolerance@TypeHint", "string"),
      q("groupMembershipAttribute", "string"),
      q("groupMembershipAttribute@TypeHint", "string"),
      q("idpUrl", "string"),
      q("idpUrl@TypeHint", "string"),
      q("logoutUrl", "string"),
      q("logoutUrl@TypeHint", "string"),
      q("serviceProviderEntityId", "string"),
      q("serviceProviderEntityId@TypeHint", "string"),
      q("assertionConsumerServiceURL", "string"),
      q("assertionConsumerServiceURL@TypeHint", "string"),
      q("handleLogout", "boolean"),
      q("handleLogout@TypeHint", "string"),
      q("spPrivateKeyAlias", "string"),
      q("spPrivateKeyAlias@TypeHint", "string"),
      q("useEncryption", "boolean"),
      q("useEncryption@TypeHint", "string"),
      q("nameIdFormat", "string"),
      q("nameIdFormat@TypeHint", "string"),
      q("digestMethod", "string"),
      q("digestMethod@TypeHint", "string"),
      q("signatureMethod", "string"),
      q("signatureMethod@TypeHint", "string"),
      q("userIntermediatePath", "string"),
      q("userIntermediatePath@TypeHint", "string"),
    ],
  },
  {
    method: "POST",
    path: "/apps/system/config/com.shinesolutions.aem.passwordreset.Activator",
    operationId: "postConfigAemPasswordReset",
    params: [q("pwdreset.authorizables", "array"), q("pwdreset.authorizables@TypeHint", "string")],
  },
  {
    method: "POST",
    path: "/apps/system/config/com.shinesolutions.healthcheck.hc.impl.ActiveBundleHealthCheck",
    operationId: "postConfigAemHealthCheckServlet",
    params: [q("bundles.ignored", "array"), q("bundles.ignored@TypeHint", "string")],
  },
  {
    method: "POST",
    path: "/apps/system/config/org.apache.felix.http",
    operationId: "postConfigApacheFelixJettyBasedHttpService",
    params: [
      q("org.apache.felix.https.nio", "boolean"),
      q("org.apache.felix.https.nio@TypeHint", "string"),
      q("org.apache.felix.https.keystore", "string"),
      q("org.apache.felix.https.keystore@TypeHint", "string"),
      q("org.apache.felix.https.keystore.password", "string"),
      q("org.apache.felix.https.keystore.password@TypeHint", "string"),
      q("org.apache.felix.https.keystore.key", "string"),
      q("org.apache.felix.https.keystore.key@TypeHint", "string"),
      q("org.apache.felix.https.keystore.key.password", "string"),
      q("org.apache.felix.https.keystore.key.password@TypeHint", "string"),
      q("org.apache.felix.https.truststore", "string"),
      q("org.apache.felix.https.truststore@TypeHint", "string"),
      q("org.apache.felix.https.truststore.password", "string"),
      q("org.apache.felix.https.truststore.password@TypeHint", "string"),
      q("org.apache.felix.https.clientcertificate", "string"),
      q("org.apache.felix.https.clientcertificate@TypeHint", "string"),
      q("org.apache.felix.https.enable", "boolean"),
      q("org.apache.felix.https.enable@TypeHint", "string"),
      q("org.osgi.service.http.port.secure", "string"),
      q("org.osgi.service.http.port.secure@TypeHint", "string"),
    ],
  },
  {
    method: "POST",
    path: "/apps/system/config/org.apache.http.proxyconfigurator.config",
    operationId: "postConfigApacheHttpComponentsProxyConfiguration",
    params: [
      q("proxy.host", "string"),
      q("proxy.host@TypeHint", "string"),
      q("proxy.port", "number"),
      q("proxy.port@TypeHint", "string"),
      q("proxy.exceptions", "array"),
      q("proxy.exceptions@TypeHint", "string"),
      q("proxy.enabled", "boolean"),
      q("proxy.enabled@TypeHint", "string"),
      q("proxy.user", "string"),
      q("proxy.user@TypeHint", "string"),
      q("proxy.password", "string"),
      q("proxy.password@TypeHint", "string"),
    ],
  },
  {
    method: "POST",
    path: "/apps/system/config/org.apache.sling.jcr.davex.impl.servlets.SlingDavExServlet",
    operationId: "postConfigApacheSlingDavExServlet",
    params: [
      q("alias", "string"),
      q("alias@TypeHint", "string"),
      q("dav.create-absolute-uri", "boolean"),
      q("dav.create-absolute-uri@TypeHint", "string"),
    ],
  },
  {
    method: "POST",
    path: "/apps/system/config/org.apache.sling.security.impl.ReferrerFilter",
    operationId: "postConfigApacheSlingReferrerFilter",
    params: [
      q("allow.empty", "boolean"),
      q("allow.empty@TypeHint", "string"),
      q("allow.hosts", "string"),
      q("allow.hosts@TypeHint", "string"),
      q("allow.hosts.regexp", "string"),
      q("allow.hosts.regexp@TypeHint", "string"),
      q("filter.methods", "string"),
      q("filter.methods@TypeHint", "string"),
    ],
  },
  {
    method: "POST",
    path: "/apps/system/config/org.apache.sling.servlets.get.DefaultGetServlet",
    operationId: "postConfigApacheSlingGetServlet",
    params: [
      q("json.maximumresults", "string"),
      q("json.maximumresults@TypeHint", "string"),
      q("enable.html", "boolean"),
      q("enable.html@TypeHint", "string"),
      q("enable.txt", "boolean"),
      q("enable.txt@TypeHint", "string"),
      q("enable.xml", "boolean"),
      q("enable.xml@TypeHint", "string"),
    ],
  },
  {
    method: "POST",
    path: "/apps/system/config/{configNodeName}",
    operationId: "postConfigProperty",
    params: [p("configNodeName")],
  },
  {
    method: "GET",
    path: "/bin/querybuilder.json",
    operationId: "getQuery",
    params: [
      q("path", "string", true),
      q("p.limit", "number", true),
      q("1_property", "string", true),
      q("1_property.value", "string", true),
    ],
  },
  {
    method: "POST",
    path: "/bin/querybuilder.json",
    operationId: "postQuery",
    params: [
      q("path", "string", true),
      q("p.limit", "number", true),
      q("1_property", "string", true),
      q("1_property.value", "string", true),
    ],
  },
  {
    method: "POST",
    path: "/crx/explorer/ui/setpassword.jsp",
    operationId: "postSetPassword",
    params: [q("old", "string", true), q("plain", "string", true), q("verify", "string", true)],
  },
  {
    method: "GET",
    path: "/crx/packmgr/installstatus.jsp",
    operationId: "getInstallStatus",
    params: [],
  },
  {
    method: "POST",
    path: "/crx/packmgr/service.jsp",
    operationId: "postPackageService",
    params: [q("cmd", "string", true)],
  },
  {
    method: "POST",
    path: "/crx/packmgr/service/.json/{path}",
    operationId: "postPackageServiceJson",
    params: [
      p("path"),
      q("cmd", "string", true),
      q("groupName", "string"),
      q("packageName", "string"),
      q("packageVersion", "string"),
      q("_charset_", "string"),
      q("force", "boolean"),
      q("recursive", "boolean"),
    ],
  },
  {
    method: "GET",
    path: "/crx/packmgr/service/script.html",
    operationId: "getPackageManagerServlet",
    params: [],
  },
  {
    method: "POST",
    path: "/crx/packmgr/update.jsp",
    operationId: "postPackageUpdate",
    params: [
      q("groupName", "string", true),
      q("packageName", "string", true),
      q("version", "string", true),
      q("path", "string", true),
      q("filter", "string"),
      q("_charset_", "string"),
    ],
  },
  {
    method: "GET",
    path: "/crx/server/crx.default/jcr:root/.1.json",
    operationId: "getCrxdeStatus",
    params: [],
  },
  {
    method: "GET",
    path: "/etc/packages/{group}/{name}-{version}.zip",
    operationId: "getPackage",
    params: [p("group"), p("name"), p("version")],
  },
  {
    method: "GET",
    path: "/etc/packages/{group}/{name}-{version}.zip/jcr:content/vlt:definition/filter.tidy.2.json",
    operationId: "getPackageFilter",
    params: [p("group"), p("name"), p("version")],
  },
  {
    method: "GET",
    path: "/etc/replication/agents.{runmode}.-1.json",
    operationId: "getAgents",
    params: [p("runmode")],
  },
  {
    method: "DELETE",
    path: "/etc/replication/agents.{runmode}/{name}",
    operationId: "deleteAgent",
    params: [p("runmode"), p("name")],
  },
  {
    method: "GET",
    path: "/etc/replication/agents.{runmode}/{name}",
    operationId: "getAgent",
    params: [p("runmode"), p("name")],
  },
  {
    method: "POST",
    path: "/etc/replication/agents.{runmode}/{name}",
    operationId: "postAgent",
    params: [
      p("runmode"),
      p("name"),
      q("jcr:content/cq:distribute", "boolean"),
      q("jcr:content/cq:distribute@TypeHint", "string"),
      q("jcr:content/cq:name", "string"),
      q("jcr:content/cq:template", "string"),
      q("jcr:content/enabled", "boolean"),
      q("jcr:content/jcr:description", "string"),
      q("jcr:content/jcr:lastModified", "string"),
      q("jcr:content/jcr:lastModifiedBy", "string"),
      q("jcr:content/jcr:mixinTypes", "string"),
      q("jcr:content/jcr:title", "string"),
      q("jcr:content/logLevel", "string"),
      q("jcr:content/noStatusUpdate", "boolean"),
      q("jcr:content/noVersioning", "boolean"),
      q("jcr:content/protocolConnectTimeout", "number"),
      q("jcr:content/protocolHTTPConnectionClosed", "boolean"),
      q("jcr:content/protocolHTTPExpired", "string"),
      q("jcr:content/protocolHTTPHeaders", "array"),
      q("jcr:content/protocolHTTPHeaders@TypeHint", "string"),
      q("jcr:content/protocolHTTPMethod", "string"),
      q("jcr:content/protocolHTTPSRelaxed", "boolean"),
      q("jcr:content/protocolInterface", "string"),
      q("jcr:content/protocolSocketTimeout", "number"),
      q("jcr:content/protocolVersion", "string"),
      q("jcr:content/proxyNTLMDomain", "string"),
      q("jcr:content/proxyNTLMHost", "string"),
      q("jcr:content/proxyHost", "string"),
      q("jcr:content/proxyPassword", "string"),
      q("jcr:content/proxyPort", "number"),
      q("jcr:content/proxyUser", "string"),
      q("jcr:content/queueBatchMaxSize", "number"),
      q("jcr:content/queueBatchMode", "string"),
      q("jcr:content/queueBatchWaitTime", "number"),
      q("jcr:content/retryDelay", "string"),
      q("jcr:content/reverseReplication", "boolean"),
      q("jcr:content/serializationType", "string"),
      q("jcr:content/sling:resourceType", "string"),
      q("jcr:content/ssl", "string"),
      q("jcr:content/transportNTLMDomain", "string"),
      q("jcr:content/transportNTLMHost", "string"),
      q("jcr:content/transportPassword", "string"),
      q("jcr:content/transportUri", "string"),
      q("jcr:content/transportUser", "string"),
      q("jcr:content/triggerDistribute", "boolean"),
      q("jcr:content/triggerModified", "boolean"),
      q("jcr:content/triggerOnOffTime", "boolean"),
      q("jcr:content/triggerReceive", "boolean"),
      q("jcr:content/triggerSpecific", "boolean"),
      q("jcr:content/userId", "string"),
      q("jcr:primaryType", "string"),
      q(":operation", "string"),
    ],
  },
  { method: "POST", path: "/etc/truststore", operationId: "postTruststorePKCS12", params: [] },
  { method: "GET", path: "/etc/truststore/truststore.p12", operationId: "getTruststore", params: [] },
  { method: "GET", path: "/libs/granite/core/content/login.html", operationId: "getLoginPage", params: [] },
  {
    method: "POST",
    path: "/libs/granite/security/post/authorizables",
    operationId: "postAuthorizables",
    params: [
      q("authorizableId", "string", true),
      q("intermediatePath", "string", true),
      q("createUser", "string"),
      q("createGroup", "string"),
      q("rep:password", "string"),
      q("profile/givenName", "string"),
    ],
  },
  {
    method: "POST",
    path: "/libs/granite/security/post/sslSetup.html",
    operationId: "sslSetup",
    params: [
      q("keystorePassword", "string", true),
      q("keystorePasswordConfirm", "string", true),
      q("truststorePassword", "string", true),
      q("truststorePasswordConfirm", "string", true),
      q("httpsHostname", "string", true),
      q("httpsPort", "string", true),
    ],
  },
  {
    method: "POST",
    path: "/libs/granite/security/post/truststore",
    operationId: "postTruststore",
    params: [
      q(":operation", "string"),
      q("newPassword", "string"),
      q("rePassword", "string"),
      q("keyStoreType", "string"),
      q("removeAlias", "string"),
    ],
  },
  {
    method: "GET",
    path: "/libs/granite/security/truststore.json",
    operationId: "getTruststoreInfo",
    params: [],
  },
  {
    method: "POST",
    path: "/libs/replication/treeactivation.html",
    operationId: "postTreeActivation",
    params: [
      q("ignoredeactivated", "boolean", true),
      q("onlymodified", "boolean", true),
      q("path", "string", true),
      q("cmd", "string", true),
    ],
  },
  {
    method: "POST",
    path: "/system/console/bundles/{name}",
    operationId: "postBundle",
    params: [p("name"), q("action", "string", true)],
  },
  {
    method: "GET",
    path: "/system/console/bundles/{name}.json",
    operationId: "getBundleInfo",
    params: [p("name")],
  },
  { method: "GET", path: "/system/console/configMgr", operationId: "getConfigMgr", params: [] },
  {
    method: "POST",
    path: "/system/console/configMgr/com.adobe.granite.auth.saml.SamlAuthenticationHandler",
    operationId: "postSamlConfiguration",
    params: [
      q("post", "boolean"),
      q("apply", "boolean"),
      q("delete", "boolean"),
      q("action", "string"),
      q("$location", "string"),
      q("path", "array"),
      q("service.ranking", "number"),
      q("idpUrl", "string"),
      q("idpCertAlias", "string"),
      q("idpHttpRedirect", "boolean"),
      q("serviceProviderEntityId", "string"),
      q("assertionConsumerServiceURL", "string"),
      q("spPrivateKeyAlias", "string"),
      q("keyStorePassword", "string"),
      q("defaultRedirectUrl", "string"),
      q("userIDAttribute", "string"),
      q("useEncryption", "boolean"),
      q("createUser", "boolean"),
      q("addGroupMemberships", "boolean"),
      q("groupMembershipAttribute", "string"),
      q("defaultGroups", "array"),
      q("nameIdFormat", "string"),
      q("synchronizeAttributes", "array"),
      q("handleLogout", "boolean"),
      q("logoutUrl", "string"),
      q("clockTolerance", "number"),
      q("digestMethod", "string"),
      q("signatureMethod", "string"),
      q("userIntermediatePath", "string"),
      q("propertylist", "array"),
    ],
  },
  {
    method: "POST",
    path: "/system/console/jmx/com.adobe.granite:type=Repository/op/{action}",
    operationId: "postJmxRepository",
    params: [p("action")],
  },
  {
    method: "GET",
    path: "/system/console/status-productinfo.json",
    operationId: "getAemProductInfo",
    params: [],
  },
  {
    method: "GET",
    path: "/system/health",
    operationId: "getAemHealthCheck",
    params: [q("tags", "string"), q("combineTagsOr", "boolean")],
  },
  {
    method: "POST",
    path: "/{intermediatePath}/{authorizableId}.ks.html",
    operationId: "postAuthorizableKeystore",
    params: [
      p("intermediatePath"),
      p("authorizableId"),
      q(":operation", "string"),
      q("currentPassword", "string"),
      q("newPassword", "string"),
      q("rePassword", "string"),
      q("keyPassword", "string"),
      q("keyStorePass", "string"),
      q("alias", "string"),
      q("newAlias", "string"),
      q("removeAlias", "string"),
    ],
  },
  {
    method: "GET",
    path: "/{intermediatePath}/{authorizableId}.ks.json",
    operationId: "getAuthorizableKeystore",
    params: [p("intermediatePath"), p("authorizableId")],
  },
  {
    method: "GET",
    path: "/{intermediatePath}/{authorizableId}/keystore/store.p12",
    operationId: "getKeystore",
    params: [p("intermediatePath"), p("authorizableId")],
  },
  {
    method: "POST",
    path: "/{path}/",
    operationId: "postPath",
    params: [p("path"), q("jcr:primaryType", "string", true), q(":name", "string", true)],
  },
  {
    method: "DELETE",
    path: "/{path}/{name}",
    operationId: "deleteNode",
    params: [p("path"), p("name")],
  },
  {
    method: "GET",
    path: "/{path}/{name}",
    operationId: "getNode",
    params: [p("path"), p("name")],
  },
  {
    method: "POST",
    path: "/{path}/{name}",
    operationId: "postNode",
    params: [p("path"), p("name"), q(":operation", "string"), q("deleteAuthorizable", "string")],
  },
  {
    method: "POST",
    path: "/{path}/{name}.rw.html",
    operationId: "postNodeRw",
    params: [p("path"), p("name"), q("addMembers", "string")],
  },
];

/** Parameters accepted by one SDK call: path/query values plus multipart fields. */
export interface CallParams {
  /** Values for the `{placeholders}` of the path template. */
  readonly path?: Readonly<Record<string, string>>;
  /** Values for the declared query parameters. */
  readonly query?: Readonly<Record<string, ParamValue>>;
  /** Multipart form fields (binary fields accept `Blob`). */
  readonly form?: Readonly<Record<string, string | Blob>>;
  /** Signal used to cancel the request. */
  readonly signal?: AbortSignal;
}

/** A typed request: one OpenAPI operation plus its parameter values. */
export interface Request_ {
  readonly method: string;
  readonly path: string;
  readonly params?: CallParams;
}

/** How a given operation encodes its response. */
export function responseKindOf(path: string): ResponseKind {
  if (path.endsWith(".zip") || path.endsWith(".p12")) return "binary";
  if (path.endsWith(".json")) return "json";
  return "text";
}

const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const DEFAULT_BASE_URL = "http://localhost:4502";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, values: Readonly<Record<string, string>> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    if (FORBIDDEN_KEYS.has(name)) {
      throw new Error(`Refusing unsafe path parameter name: ${name}`);
    }
    const value = values?.[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Builds a parameter bag without ever letting a `__proto__` key reach a
 * prototype setter (prototype-pollution guard).
 */
export function sealed(values: Readonly<Record<string, ParamValue>> | undefined): Map<string, ParamValue> {
  const out = new Map<string, ParamValue>();
  for (const [key, value] of Object.entries(values ?? {})) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Refusing unsafe parameter name: ${key}`);
    }
    out.set(key, value);
  }
  return out;
}

function appendQuery(url: URL, values: Readonly<Record<string, ParamValue>> | undefined): void {
  for (const [key, value] of sealed(values)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function parseBody(text: string, kind: ResponseKind, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  if (kind === "json") {
    try {
      return JSON.parse(text);
    } catch {
      if (ok) throw new ApiError("Malformed JSON response", 200, text);
      return text;
    }
  }
  return text;
}

/** Typed, zero-dependency client for the Adobe Experience Manager API. */
export class AemClient {
  /** Host root used to resolve every request URL. */
  readonly baseUrl: string;
  private readonly authorization: string | null;
  private readonly oauth: SingleFlightTokenProvider | null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization =
      options.username !== undefined
        ? `Basic ${btoa(`${options.username}:${options.password ?? ""}`)}`
        : null;
    this.oauth = options.oauth ?? null;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an operation path template. */
  buildUrl(
    template: string,
    pathParams?: Readonly<Record<string, string>>,
    query?: Readonly<Record<string, ParamValue>>
  ): URL {
    const base = new URL(this.baseUrl);
    const filled = fillPath(template, pathParams);
    const url = new URL(filled.replace(/^\//, ""), base.origin + "/");
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /**
   * Execute one operation and decode its body according to `kind`.
   *
   * Retries 429/502/503/504 and transport failures with bounded backoff. A
   * caller-supplied abort stops the loop immediately; a per-attempt timeout
   * is retried like any other transport failure.
   */
  async call<T>(request: Request_, kind: ResponseKind = responseKindOf(request.path)): Promise<T> {
    const url = this.buildUrl(request.path, request.params?.path, request.params?.query);
    const form = request.params?.form;
    const signal = request.params?.signal;
    if (signal?.aborted) {
      throw new Error("Request aborted before it was sent");
    }

    let body: FormData | undefined;
    if (form) {
      body = new FormData();
      for (const [key, value] of Object.entries(form)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Refusing unsafe form field name: ${key}`);
        }
        body.append(key, value);
      }
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.oauth !== null) {
          headers.set("Authorization", sanitizeHeaderValue(await this.oauth.authorizationHeader()));
        } else if (this.authorization !== null) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }
        headers.set("Accept", kind === "json" ? "application/json" : "*/*");

        const init: RequestInit = { method: request.method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        const response = await this.fetchFn(url, init);
        const text = kind === "binary" ? "" : await response.text();
        const parsed = kind === "binary" ? await response.arrayBuffer() : parseBody(text, kind, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${request.method} ${request.path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${request.method} ${request.path}`);
  }
}

/** Convenience factory mirroring `new AemClient(options)`. */
export function createClient(options: ClientOptions = {}): AemClient {
  return new AemClient(options);
}
