---
name: apisguru-apis-isendpro-com-1-1-1-openapi
description: Call the API iSendPro API (version 1.1.1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-isendpro.com-1.1.1-openapi. Use when a task mentions API iSendPro or operations such as getCampagne, comptage, getCredit.
---

# API iSendPro

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API iSendPro API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-isendpro.com-1.1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-isendpro.com-1.1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apirest.isendpro.com/cgi-bin`.
4. Authentication: none declared in the OpenAPI document.

## Operations (14)

- `getCampagne` — `GET /campagne`: Retourne les SMS envoyés sur une période donnée
- `comptage` — `POST /comptage`: Compter le nombre de caractère
- `getCredit` — `GET /credit`: Interrogation credit
- `delListeNoire` — `POST /dellistenoire`: Ajoute un numero en liste noire
- `getListeNoire` — `POST /getlistenoire`: Retourne le liste noire
- `getHlr` — `POST /hlr`: Vérifier la validité d'un numéro
- `repertoire` — `PUT /repertoire`: Gestion repertoire (modification)
- `repertoireCrea` — `POST /repertoire`: Gestion repertoire (creation)
- `setListeNoire` — `POST /setlistenoire`: Ajoute un numero en liste noire
- `addShortlink` — `POST /shortlink`: add a shortlink
- `sendSms` — `POST /sms`: Envoyer un sms
- `sendSmsMulti` — `POST /smsmulti`: Envoyer des SMS
- `subaccountEdit` — `PUT /subaccount`: Edit a subaccount
- `subaccountAdd` — `POST /subaccount`: Ajoute un sous compte

## Verify

Run `bun test` inside `packages/apisguru-apis-isendpro.com-1.1.1-openapi/`.
