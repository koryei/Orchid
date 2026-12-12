---
name: apisguru-apis-spoonacular-com-1-1-openapi
description: Call the spoonacular API API (version 1.1, 99 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-spoonacular.com-1.1-openapi. Use when a task mentions spoonacular API or operations such as talkToChatbot, getConversationSuggests, searchCustomFoods.
---

# spoonacular API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the spoonacular API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-spoonacular.com-1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-spoonacular.com-1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.spoonacular.com`.
4. Authentication: API key (`apiKeyScheme`).

## Operations (25 of 99 shown)

- `talkToChatbot` — `GET /food/converse`: Talk to Chatbot
- `getConversationSuggests` — `GET /food/converse/suggest`: Conversation Suggests
- `searchCustomFoods` — `GET /food/customFoods/search`: Search Custom Foods
- `detectFoodInText` — `POST /food/detect`: Detect Food in Text
- `imageAnalysisByURL` — `GET /food/images/analyze`: Image Analysis by URL
- `imageClassificationByURL` — `GET /food/images/classify`: Image Classification by URL
- `autocompleteIngredientSearch` — `GET /food/ingredients/autocomplete`: Autocomplete Ingredient Search
- `computeGlycemicLoad` — `POST /food/ingredients/glycemicLoad`: Compute Glycemic Load
- `mapIngredientsToGroceryProducts` — `POST /food/ingredients/map`: Map Ingredients to Grocery Products
- `ingredientSearch` — `GET /food/ingredients/search`: Ingredient Search
- `getIngredientSubstitutes` — `GET /food/ingredients/substitutes`: Get Ingredient Substitutes
- `computeIngredientAmount` — `GET /food/ingredients/{id}/amount`: Compute Ingredient Amount
- `getIngredientInformation` — `GET /food/ingredients/{id}/information`: Get Ingredient Information
- `getIngredientSubstitutesByID` — `GET /food/ingredients/{id}/substitutes`: Get Ingredient Substitutes by ID
- `getARandomFoodJoke` — `GET /food/jokes/random`: Random Food Joke
- `searchMenuItems` — `GET /food/menuItems/search`: Search Menu Items
- `autocompleteMenuItemSearch` — `GET /food/menuItems/suggest`: Autocomplete Menu Item Search
- `getMenuItemInformation` — `GET /food/menuItems/{id}`: Get Menu Item Information
- `menuItemNutritionLabelWidget` — `GET /food/menuItems/{id}/nutritionLabel`: Menu Item Nutrition Label Widget
- `menuItemNutritionLabelImage` — `GET /food/menuItems/{id}/nutritionLabel.png`: Menu Item Nutrition Label Image
- `visualizeMenuItemNutritionByID` — `GET /food/menuItems/{id}/nutritionWidget`: Menu Item Nutrition by ID Widget
- `menuItemNutritionByIDImage` — `GET /food/menuItems/{id}/nutritionWidget.png`: Menu Item Nutrition by ID Image
- `classifyGroceryProduct` — `POST /food/products/classify`: Classify Grocery Product
- `classifyGroceryProductBulk` — `POST /food/products/classifyBatch`: Classify Grocery Product Bulk
- `searchGroceryProducts` — `GET /food/products/search`: Search Grocery Products

## Verify

Run `bun test` inside `packages/apisguru-apis-spoonacular.com-1.1-openapi/`.
