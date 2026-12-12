---
name: apisguru-apis-adobe-com-aem-3-7-1-pre-0-openapi
description: Call the Adobe Experience Manager (AEM) API API (version 3.7.1-pre.0, 48 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adobe.com-aem-3.7.1-pre.0-openapi. Use when a task mentions Adobe Experience Manager (AEM) API or operations such as postCqActions, postConfigAdobeGraniteSamlAuthenticationHandler, postConfigAemPasswordReset.
---

# Adobe Experience Manager (AEM) API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adobe Experience Manager (AEM) API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adobe.com-aem-3.7.1-pre.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adobe.com-aem-3.7.1-pre.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/`.
4. Authentication: HTTP Basic (`aemAuth`).

## Operations (25 of 48 shown)

- `postCqActions` — `POST /.cqactions.html`
- `postConfigAdobeGraniteSamlAuthenticationHandler` — `POST /apps/system/config/com.adobe.granite.auth.saml.SamlAuthenticationHandler.config`
- `postConfigAemPasswordReset` — `POST /apps/system/config/com.shinesolutions.aem.passwordreset.Activator`
- `postConfigAemHealthCheckServlet` — `POST /apps/system/config/com.shinesolutions.healthcheck.hc.impl.ActiveBundleHealthCheck`
- `postConfigApacheFelixJettyBasedHttpService` — `POST /apps/system/config/org.apache.felix.http`
- `postConfigApacheHttpComponentsProxyConfiguration` — `POST /apps/system/config/org.apache.http.proxyconfigurator.config`
- `postConfigApacheSlingDavExServlet` — `POST /apps/system/config/org.apache.sling.jcr.davex.impl.servlets.SlingDavExServlet`
- `postConfigApacheSlingReferrerFilter` — `POST /apps/system/config/org.apache.sling.security.impl.ReferrerFilter`
- `postConfigApacheSlingGetServlet` — `POST /apps/system/config/org.apache.sling.servlets.get.DefaultGetServlet`
- `postConfigProperty` — `POST /apps/system/config/{configNodeName}`
- `getQuery` — `GET /bin/querybuilder.json`
- `postQuery` — `POST /bin/querybuilder.json`
- `postSetPassword` — `POST /crx/explorer/ui/setpassword.jsp`
- `getInstallStatus` — `GET /crx/packmgr/installstatus.jsp`
- `postPackageService` — `POST /crx/packmgr/service.jsp`
- `postPackageServiceJson` — `POST /crx/packmgr/service/.json/{path}`
- `getPackageManagerServlet` — `GET /crx/packmgr/service/script.html`
- `postPackageUpdate` — `POST /crx/packmgr/update.jsp`
- `getCrxdeStatus` — `GET /crx/server/crx.default/jcr:root/.1.json`
- `getPackage` — `GET /etc/packages/{group}/{name}-{version}.zip`
- `getPackageFilter` — `GET /etc/packages/{group}/{name}-{version}.zip/jcr:content/vlt:definition/filter.tidy.2.json`
- `getAgents` — `GET /etc/replication/agents.{runmode}.-1.json`
- `getAgent` — `GET /etc/replication/agents.{runmode}/{name}`
- `postAgent` — `POST /etc/replication/agents.{runmode}/{name}`
- `deleteAgent` — `DELETE /etc/replication/agents.{runmode}/{name}`

## Verify

Run `bun test` inside `packages/apisguru-apis-adobe.com-aem-3.7.1-pre.0-openapi/`.
