---
name: apisguru-apis-bigoven-com-partner-openapi
description: Call the 1,000,000+ Recipe and Grocery List API (v2) API (version partner, 66 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bigoven.com-partner-openapi. Use when a task mentions 1,000,000+ Recipe and Grocery List API (v2) or operations such as CollectionGetCollection, CollectionGetCollectionMeta, CollectionCollections.
---

# 1,000,000+ Recipe and Grocery List API (v2)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the 1,000,000+ Recipe and Grocery List API (v2) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bigoven.com-partner-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bigoven.com-partner-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api2.bigoven.com`.
4. Authentication: API key (`apikey`), HTTP Basic (`basic`).

## Operations (25 of 66 shown)

- `CollectionGetCollection` — `GET /collection/{id}`: Gets a recipe collection. A recipe collection is a curated set of recipes.
- `CollectionGetCollectionMeta` — `GET /collection/{id}/meta`: Gets a recipe collection metadata. A recipe collection is a curated set of recipes.
- `CollectionCollections` — `GET /collections`: Get the list of current, seasonal recipe collections. From here, you can use the /collection/{id}…
- `GroceryListGet` — `GET /grocerylist`: Get the user's grocery list. User is determined by Basic Authentication.
- `GroceryListDelete` — `DELETE /grocerylist`: Delete all the items on a grocery list; faster operation than a sync with deleted items.
- `GroceryListGroceryListRemoveMarkedItems` — `POST /grocerylist/clearcheckedlines`: Clears the checked lines.
- `GroceryListDepartment` — `POST /grocerylist/department`: Departmentalize a list of strings -- used for ad-hoc grocery list item addition
- `POST /grocerylist/item`: Add a single line item to the grocery list
- `GroceryListGroceryListItemGuid` — `PUT /grocerylist/item/{guid}`: Update a grocery item by GUID
- `GroceryListDeleteItemByGuid` — `DELETE /grocerylist/item/{guid}`: /grocerylist/item/{guid} DELETE will delete this item assuming you own it.
- `GroceryListPost` — `POST /grocerylist/line`: Add a single line item to the grocery list
- `GroceryListAddRecipe` — `POST /grocerylist/recipe`: Add a Recipe to the grocery list. In the request data, pass in recipeId, scale (scale=1.0 says to…
- `GroceryListPostGroceryListSync` — `POST /grocerylist/sync`: Synchronize the grocery list. Call this with a POST to /grocerylist/sync
- `ImagesUploadUserAvatar` — `POST /image/avatar`: POST: /image/avatar Testing with Postman (validated 11/20/2015): 1) Remove the Content-Type…
- `MeIndex` — `GET /me`: Indexes this instance.
- `MePutMe` — `PUT /me`: Puts me.
- `MePutMePersonal` — `PUT /me/personal`: Puts me personal.
- `MePutMePreferences` — `PUT /me/preferences`: Puts me preferences.
- `MeGetOptions` — `GET /me/preferences/options`: Gets the options.
- `PUT /me/profile`: Puts me.
- `MeSkinny` — `GET /me/skinny`: Skinnies this instance.
- `RecipePut` — `PUT /recipe`: Update a recipe
- `RecipePost` — `POST /recipe`: Add a new recipe
- `RecipeAutoComplete` — `GET /recipe/autocomplete`: Given a query, return recipe titles starting with query. Query must be at least 3 chars in length.
- `RecipeAutoCompleteAllRecipes` — `GET /recipe/autocomplete/all`: Automatics the complete all recipes.

## Verify

Run `bun test` inside `packages/apisguru-apis-bigoven.com-partner-openapi/`.
