# Swiggy MCP public tool catalogue

Research snapshot, 21 December 2026. [Live reference](https://mcp.swiggy.com/builders/docs/reference/) and [index](https://mcp.swiggy.com/builders/llms.txt) list 62 tools: Food 20, Instamart 16, Dineout 11, Scenes 15. Same-named tools on different servers are counted separately. [Full text](https://mcp.swiggy.com/builders/llms-full.txt) was served as an older three-server snapshot; do not use it as current inventory.

**Coverage limitation:** Individual reference pages were inaccessible for some tools, including all Scenes tools. Fields below are a compact discovery aid, not a full schema: nested input constraints, defaults, and output structure are not exhaustively reproduced. Follow each link and verify current schemas and descriptions before implementation. An omitted field or table means **not verified**, not that no parameters or outputs exist. Some tools document conditional requirements beyond the yes/no flags. This catalogue does not replace authenticated tool discovery.

The SDK's `tools/list` exposes current account-specific input schemas and can return fewer or beta tools beyond the public catalogue; no authenticated call was made. Output field lists below are unstructured field-name inventories: repeated names can occur at different levels; consult the reference for types, nesting and conditional variants. Outputs and inputs may vary with live availability. Common responses may contain `structuredContent`, `content`, `isError`, and a success/data or error envelope; see [reading results](https://mcp.swiggy.com/builders/docs/build/read-tool-results/).

Financial and external action warnings: cart, address, booking, payment, order and checkout mutations can change remote state; checkout, booking, placement and confirmation can commit a purchase or payment. Payment status may advance or finalize an order in some flows; treat it as potentially mutating unless the specific tool says otherwise. A documentation read-only label is not a security guarantee. Require explicit user authorization for purchases and cart replacements.

## Food

### [apply_food_coupon](https://mcp.swiggy.com/builders/docs/reference/food/apply_food_coupon/)

Purpose: apply food coupon (Food domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `couponCode` | `string` | yes
- `addressId` | `string` | yes
- `cartId` | `string` | no

Documented output field names (partial, nesting omitted): `statusCode`, `statusMessage`, `data`, `cart_id`, `result`, `pricing`, `item_total`, `delivery_fee`, `packaging_fee`, `taxes`, `coupon_discount`, `to_pay`, `offers`, `coupon_applied`, `item_count`.

### [check_payment_status](https://mcp.swiggy.com/builders/docs/reference/food/check_payment_status/)

Purpose: check payment status (Food domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `paasId` | `string` | yes
- `orderId` | `string` | no
- `addressId` | `string` | no
- `cartId` | `string` | no
- `lat` | `number` | no
- `lng` | `number` | no

Documented output field names (partial, nesting omitted): `paasId`, `status`, `terminal`, `isTerminalSuccess`, `isTerminalFailure`, `confirmed`, `orderStatus`, `cartTotal`, `orderId`, `addressId`, `cartId`, `lat`, `lng`.

### [confirm_order](https://mcp.swiggy.com/builders/docs/reference/food/confirm_order/)

Purpose: confirm order (Food domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `orderId` | `string` | yes
- `transactionId` | `string` | no
- `paasId` | `string` | no
- `addressId` | `string` | yes for Food
- `cartId` | `string` | no
- `lat` | `number` | yes for Food
- `lng` | `number` | yes for Food

Documented output field names (partial, nesting omitted): `orderId`, `paasId`, `orderStatus`, `result`.

### [create_address](https://mcp.swiggy.com/builders/docs/reference/food/create_address/)

Purpose: create address (Food domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [delete_address](https://mcp.swiggy.com/builders/docs/reference/food/delete_address/)

Purpose: delete address (Food domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [fetch_food_coupons](https://mcp.swiggy.com/builders/docs/reference/food/fetch_food_coupons/)

Purpose: fetch food coupons (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `restaurantId` | `string` | yes
- `addressId` | `string` | yes
- `couponCode` | `string` | no

Documented output field names (partial, nesting omitted): `status_message`, `coupon_sections`, `title`, `type`, `coupons`, `id`, `applicable`, `subtitle`, `description`, `ribbon_text`, `terms_and_conditions`, `bullet_texts`, `summary`, `total_coupons`, `applicable_coupons`, `sections_count`, `filter_applied`.

### [flush_food_cart](https://mcp.swiggy.com/builders/docs/reference/food/flush_food_cart/)

Purpose: flush food cart (Food domain). Behaviour not verified. Individual reference accessed.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [get_addresses](https://mcp.swiggy.com/builders/docs/reference/food/get_addresses/)

Purpose: get addresses (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `page` | `number` | no
- `pageSize` | `number` | no
- `explicitAddressId` | `string` | no
- `selectedAddressId` | `string` | no
- `latitude` | `number` | no
- `longitude` | `number` | no

Documented output field names (partial, nesting omitted): `addresses`, `id`, `addressLine`, `phoneNumber`, `addressCategory`, `addressTag`, `pagination`, `page`, `pageSize`, `total`, `totalPages`, `hasMore`, `resolution`, `defaultAddressId`, `resolutionSource`, `needsUserClarification`, `candidateAddressIds`, `scoreUsed`.

### [get_food_cart](https://mcp.swiggy.com/builders/docs/reference/food/get_food_cart/)

Purpose: get food cart (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | yes
- `restaurantName` | `string` | no

Documented output field names (partial, nesting omitted): `data`, `cart_id`, `result`, `restaurant`, `items`, `item_count`, `pricing`, `offers`, `addressId`, `availablePaymentMethods`, `paymentOptions`, `gpoError`, `id`, `name`, `area`, `deliverySubtitle`, `menu_item_id`, `imageUrl`, `quantity`, `is_veg`, `subtotal`, `total`, `final_price`, `in_stock`, `variants`, `addons`, `valid_addons`, `group_id`, `groupId`, `variation_id`, `variationId`, `price`, `minAddons`, `maxAddons`, `choices`.

### [get_food_delivery_status](https://mcp.swiggy.com/builders/docs/reference/food/get_food_delivery_status/)

Purpose: get food delivery status (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `orderId` | `string` | yes

Documented output field names (partial, nesting omitted): `orderId`, `deliveryBy`, `serverNow`, `etaText`, `cancelled`, `delivered`, `disabled`, `statusText`, `pollIntervalSec`.

### [get_food_order_details](https://mcp.swiggy.com/builders/docs/reference/food/get_food_order_details/)

Purpose: get food order details (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `orderId` | `string` | yes

Documented output field names (partial, nesting omitted): `order`, `order_id`, `delivery_address`, `order_items`, `charges`, `is_coupon_applied`, `coupon_applied`, `order_time`, `confirmed_time`, `customer_id`, `order_status`, `post_status`, `order_type`, `restaurant_id`, `restaurant_name`, `restaurant_address`, `restaurant_locality`, `restaurant_area_name`, `restaurant_cuisine`, `payment_method`, `order_total`, `item_total`, `order_tax`, `order_discount`, `coupon_discount`, `order_delivery_charge`, `is_cancellable`, `is_reorderable_order`, `statusMessage`, `id`, `name`, `address_line1`, `address_line2`, `address`, `landmark`.

### [get_food_orders](https://mcp.swiggy.com/builders/docs/reference/food/get_food_orders/)

Purpose: get food orders (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | yes
- `activeOnly` | `boolean` | no
- `orderCount` | `number` | no

Documented output field names (partial, nesting omitted): `orders`, `orderId`, `restaurantId`, `restaurantName`, `restaurantAreaName`, `orderTotal`, `orderStatus`, `orderDeliveryStatus`, `orderType`, `orderedItems`, `orderedTime`, `isActiveOrder`, `actions`, `statusMessage`, `type`, `priority`, `title`, `isEnabled`, `reorderMeta`, `orderItems`, `restaurantCoverImageId`, `rateDeliveryMeta`, `ratingType`, `rateAll`, `ratingTitle`, `menu_item_id`, `item_id`, `name`, `quantity`, `variants`, `variation_id`, `group_id`, `price`, `addons`, `addon_id`.

### [get_payment_options](https://mcp.swiggy.com/builders/docs/reference/food/get_payment_options/)

Purpose: get payment options (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | no

Documented output field names (partial, nesting omitted): `platforms`, `mobile`, `desktop`, `cod`, `swiggyMoney`, `reservePay`, `agenticPaymentEligible`, `allMethods`, `paymentAmount`, `addressId`, `placeOrderToolName`, `id`, `groupName`, `displayName`, `kind`, `iconUrl`, `enabled`.

### [get_restaurant_menu](https://mcp.swiggy.com/builders/docs/reference/food/get_restaurant_menu/)

Purpose: get restaurant menu (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | no
- `latitude` | `number` | no
- `longitude` | `number` | no
- `restaurantId` | `string` | yes
- `page` | `number` | no
- `pageSize` | `number` | no

Documented output field names (partial, nesting omitted): `restaurant`, `id`, `name`, `city`, `areaName`, `cuisines`, `avgRating`, `avgRatingString`, `totalRatingsString`, `costForTwoMessage`, `isOpen`, `deliveryTime`, `slaString`, `address`, `imageUrl`, `categories`, `totalCategories`, `page`, `pageSize`, `hasMore`, `title`, `categoryId`, `totalItems`, `hasMoreItems`, `items`, `subcategories`, `totalSubcategories`.

### [place_food_order](https://mcp.swiggy.com/builders/docs/reference/food/place_food_order/)

Purpose: place food order (Food domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | yes
- `paymentMethod` | `string` | no  |
- `intentApp` | `string` | no
- `generateUPIQR` | `boolean` | no
- `noteToRestaurant` | `string` | no

Documented output field names (partial, nesting omitted): `orderId`, `status`, `normalizedStatus`, `items`, `restaurantName`, `restaurantAddress`, `totalAmount`, `estimatedDelivery`, `deliveryAddress`, `paasId`, `transactionId`, `upiIntentUrl`, `bridgeUrl`, `isQrFlow`, `pollingIntervalInMs`, `maxTimeToPollForInMs`, `paymentMethod`, `addressId`, `cartId`, `lat`, `lng`, `item_id`, `name`, `quantity`, `total`, `subtotal`, `final_price`.

### [report_error](https://mcp.swiggy.com/builders/docs/reference/food/report_error/)

Purpose: report error (Food domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `tool` | `string` | yes
- `domain` | `string` | no
- `errorMessage` | `string` | yes
- `flowDescription` | `string` | no
- `toolContext` | `object` | no
- `userNotes` | `string` | no

Output schema: not verified; consult linked reference.

### [search_menu](https://mcp.swiggy.com/builders/docs/reference/food/search_menu/)

Purpose: search menu (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | no
- `latitude` | `number` | no
- `longitude` | `number` | no
- `query` | `string` | yes
- `restaurantIdOfAddedItem` | `string` | no
- `vegFilter` | `0 | 1`
- `offset` | `number` | no

Documented output field names (partial, nesting omitted): `items`, `query`, `restaurantIdOfAddedItem`, `totalItems`, `hasMore`, `nextOffset`, `name`, `price`, `isVeg`, `menu_item_id`, `inStock`, `restaurant_id`, `restaurant_name`, `imageUrl`, `rating`, `totalRatings`, `hasVariants`, `hasAddons`, `isBestseller`, `priceModel`, `variations`, `variantsV2`, `addons`.

### [search_restaurants](https://mcp.swiggy.com/builders/docs/reference/food/search_restaurants/)

Purpose: search restaurants (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | no
- `latitude` | `number` | no
- `longitude` | `number` | no
- `query` | `string` | yes
- `offset` | `number` | no
- `filters` | `string[]` | no
- `sortKey` | `string` | no

Documented output field names (partial, nesting omitted): `restaurants`, `id`, `name`, `cuisines`, `avgRating`, `totalRatings`, `costForTwo`, `areaName`, `distanceKm`, `deliveryTimeMinutes`, `deliveryTimeRange`, `veg`, `offer`, `imageUrl`, `availabilityStatus`, `nextOpenTime`, `dishes`, `price`, `isVeg`, `description`, `category`, `inStock`, `restaurantId`, `restaurantName`, `restaurantRating`, `restaurantAreaName`, `nextOffset`, `query`, `totalRestaurants`, `hasMore`.

### [track_food_order](https://mcp.swiggy.com/builders/docs/reference/food/track_food_order/)

Purpose: track food order (Food domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `orderId` | `string` | no

Documented output field names (partial, nesting omitted): `orders`, `orderId`, `title`, `subtitle`, `etaText`, `orderStatus`, `progressPercentage`, `pollingDuration`, `icon`, `businessLine`, `statusMessage`.

### [update_food_cart](https://mcp.swiggy.com/builders/docs/reference/food/update_food_cart/)

Purpose: update food cart (Food domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `restaurantId` | `string` | yes
- `cartItems` | `object[]` | yes
- `addressId` | `string` | no
- `latitude` | `number` | no
- `longitude` | `number` | no
- `restaurantName` | `string` | no
- `cutleryOptIn` | `boolean` | no

Documented output field names (partial, nesting omitted): `data`, `cart_id`, `result`, `restaurant`, `items`, `item_count`, `pricing`, `offers`, `modifier_issue`, `statusCode`, `statusMessage`, `id`, `name`, `area`, `deliverySubtitle`, `menu_item_id`, `imageUrl`, `quantity`, `is_veg`, `subtotal`, `total`, `final_price`, `in_stock`, `variants`, `addons`, `valid_addons`, `group_id`, `groupId`, `variation_id`, `variationId`, `price`, `minAddons`, `maxAddons`, `choices`, `item_total`.

## Instamart

### [check_payment_status](https://mcp.swiggy.com/builders/docs/reference/instamart/check_payment_status/)

Purpose: check payment status (Instamart domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `paasId` | `string` | yes
- `orderId` | `string` | no
- `addressId` | `string` | no
- `cartId` | `string` | no
- `lat` | `number` | no
- `lng` | `number` | no

Documented output field names (partial, nesting omitted): `paasId`, `status`, `terminal`, `isTerminalSuccess`, `isTerminalFailure`, `confirmed`, `orderStatus`, `cartTotal`, `orderId`, `addressId`, `cartId`, `lat`, `lng`.

### [checkout](https://mcp.swiggy.com/builders/docs/reference/instamart/checkout/)

Purpose: checkout (Instamart domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | yes
- `paymentMethod` | `string` | no
- `intentApp` | `string` | no
- `generateUPIQR` | `boolean` | no
- `confirmDuplicate` | `boolean` | no

Documented output field names (partial, nesting omitted): `orderId`, `status`, `paymentMethod`, `cartTotal`, `addressId`, `deliveryAddress`, `deliveryLabel`, `orders`, `orderCount`, `successCount`, `failureCount`, `allSucceeded`, `transactionId`, `paasId`, `upiIntentUrl`, `bridgeUrl`, `isQrFlow`, `pollingIntervalInMs`, `maxTimeToPollForInMs`.

### [clear_cart](https://mcp.swiggy.com/builders/docs/reference/instamart/clear_cart/)

Purpose: clear cart (Instamart domain). Documented behavior: mutating. Individual reference accessed.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [confirm_order](https://mcp.swiggy.com/builders/docs/reference/instamart/confirm_order/)

Purpose: confirm order (Instamart domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `orderId` | `string` | yes
- `transactionId` | `string` | no
- `paasId` | `string` | yes for IM/Dineout
- `addressId` | `string` | no
- `cartId` | `string` | no
- `lat` | `number` | no
- `lng` | `number` | no

Documented output field names (partial, nesting omitted): `orderId`, `paasId`, `orderStatus`, `result`.

### [create_address](https://mcp.swiggy.com/builders/docs/reference/instamart/create_address/)

Purpose: create address (Instamart domain). Behaviour not verified. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressCategory``"HOME" | "WORK" | "OFFICE"

Output schema: not verified; consult linked reference.

### [delete_address](https://mcp.swiggy.com/builders/docs/reference/instamart/delete_address/)

Purpose: delete address (Instamart domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | yes

Output schema: not verified; consult linked reference.

### [get_addresses](https://mcp.swiggy.com/builders/docs/reference/instamart/get_addresses/)

Purpose: get addresses (Instamart domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `page` | `number` | no
- `pageSize` | `number` | no
- `explicitAddressId` | `string` | no
- `selectedAddressId` | `string` | no
- `latitude` | `number` | no
- `longitude` | `number` | no

Documented output field names (partial, nesting omitted): `addresses`, `id`, `addressLine`, `phoneNumber`, `addressCategory`, `addressTag`, `pagination`, `page`, `pageSize`, `total`, `totalPages`, `hasMore`, `resolution`, `defaultAddressId`, `resolutionSource`, `needsUserClarification`, `candidateAddressIds`, `scoreUsed`.

### [get_cart](https://mcp.swiggy.com/builders/docs/reference/instamart/get_cart/)

Purpose: get cart (Instamart domain). Documented behavior: read-only. Individual reference accessed.

Input schema: not verified; consult linked reference.

Documented output field names (partial, nesting omitted): `availablePaymentMethods`, `paymentOptions`, `allMethods`, `upiMethods`, `allGroups`, `paymentAmount`, `markdown`, `gpoError`, `selectedAddress`, `selectedAddressDetails`, `id`, `address`, `area`, `name`, `mobile`, `annotation`, `category`, `flatNo`, `city`, `cartTotalAmount`, `items`, `billBreakdown`, `lineItems`, `toPay`, `cartId`, `addressWarning`, `unserviceableItems`, `cartAbsent`, `cartAbsentReason`, `cartWarning`, `superData`, `spinId`, `storeId`, `skuId`, `productId`.

### [get_delivery_status](https://mcp.swiggy.com/builders/docs/reference/instamart/get_delivery_status/)

Purpose: get delivery status (Instamart domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [get_orders](https://mcp.swiggy.com/builders/docs/reference/instamart/get_orders/)

Purpose: get orders (Instamart domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `count` | `number` | no
- `orderType` | `string` | no
- `activeOnly` | `boolean` | no
- `cursor` | `string` | no

Documented output field names (partial, nesting omitted): `orders`, `orderId`, `status`, `createdAt`, `updatedAt`, `estimatedDeliveryTime`, `itemCount`, `totalAmount`, `deliveryAddress`, `paymentMethod`, `orderType`, `isActive`, `currentStatus`, `statusMessage`, `historyStatus`, `storeName`, `items`, `billDetails`, `paymentStatus`, `refundStatus`, `hasMore`.

### [get_payment_options](https://mcp.swiggy.com/builders/docs/reference/instamart/get_payment_options/)

Purpose: get payment options (Instamart domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | no

Documented output field names (partial, nesting omitted): `platforms`, `mobile`, `desktop`, `cod`, `swiggyMoney`, `reservePay`, `agenticPaymentEligible`, `allMethods`, `paymentAmount`, `placeOrderToolName`, `id`, `groupName`, `displayName`, `kind`, `iconUrl`, `enabled`.

### [report_error](https://mcp.swiggy.com/builders/docs/reference/instamart/report_error/)

Purpose: report error (Instamart domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `tool` | `string` | yes
- `domain` | `string` | no
- `errorMessage` | `string` | yes
- `flowDescription` | `string` | no
- `toolContext` | `object` | no
- `userNotes` | `string` | no

Output schema: not verified; consult linked reference.

### [search_products](https://mcp.swiggy.com/builders/docs/reference/instamart/search_products/)

Purpose: search products (Instamart domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | no
- `latitude` | `number` | no
- `longitude` | `number` | no
- `query` | `string` | yes
- `offset` | `number` | no
- `filters` | `string[]` | no

Documented output field names (partial, nesting omitted): `nextOffset`, `products`, `similarProducts`, `displayName`, `brand`, `inStock`, `isAvail`, `productId`, `parentProductId`, `isPromoted`, `badges`, `variations`, `spinId`, `skuId`, `quantityDescription`, `brandName`, `price`, `isInStockAndAvailable`, `imageUrl`, `rating`, `sla`, `vegClassifier`, `maxQuantity`, `maxQuantityMessage`.

### [track_order](https://mcp.swiggy.com/builders/docs/reference/instamart/track_order/)

Purpose: track order (Instamart domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `orderId` | `string` | yes
- `lat` | `number` | yes
- `lng` | `number` | yes

Documented output field names (partial, nesting omitted): `orderId`, `orderTitle`, `orderSubtitle`, `status`, `statusMessage`, `subStatusMessage`, `etaMinutes`, `etaText`, `storeInfo`, `deliveryInfo`, `items`, `itemCount`, `placedAt`, `paymentInfo`, `mapInfo`, `storeLocation`, `storeAnnotation`, `deliveryLocation`, `deliveryAnnotation`, `riderLocation`, `pollingIntervalSeconds`, `latitude`, `longitude`.

### [update_cart](https://mcp.swiggy.com/builders/docs/reference/instamart/update_cart/)

Purpose: update cart (Instamart domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `selectedAddressId` | `string` | no
- `latitude` | `number` | no
- `longitude` | `number` | no
- `items` | `object[]` | yes

Documented output field names (partial, nesting omitted): `removedOutOfStockItems`, `reducedQuantityItems`, `spinId`, `itemName`, `requestedQuantity`, `cappedQuantity`, `reason`.

### [your_go_to_items](https://mcp.swiggy.com/builders/docs/reference/instamart/your_go_to_items/)

Purpose: your go to items (Instamart domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `addressId` | `string` | yes
- `offset` | `number` | no

Documented output field names (partial, nesting omitted): `nextOffset`, `products`, `similarProducts`.

## Dineout

### [book_table](https://mcp.swiggy.com/builders/docs/reference/dineout/book_table/)

Purpose: book table (Dineout domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `restaurantId` | `string` | yes
- `slotId` | `number` | yes
- `itemId` | `string` | yes
- `reservationTime` | `number` | yes
- `guestCount` | `number` | yes
- `latitude` | `number` | yes
- `longitude` | `number` | yes
- `paymentMethod` | `"Cash" | "UPI"`
- `cartKey` | `string` | no
- `intentApp` | `string` | no
- `generateUPIQR` | `boolean` | no

Documented output field names (partial, nesting omitted): `orderId`, `isDineout`, `restaurantName`, `restaurantLocation`, `reservationDate`, `reservationTime`, `guestCount`, `status`, `paasId`, `transactionId`, `upiIntentUrl`, `bridgeUrl`, `isQrFlow`, `pollingIntervalInMs`, `maxTimeToPollForInMs`, `paymentMethod`.

### [check_payment_status](https://mcp.swiggy.com/builders/docs/reference/dineout/check_payment_status/)

Purpose: check payment status (Dineout domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `paasId` | `string` | yes
- `orderId` | `string` | cond.
- `finalize` | `boolean` | no

Output schema: not verified; consult linked reference.

### [confirm_order](https://mcp.swiggy.com/builders/docs/reference/dineout/confirm_order/)

Purpose: confirm order (Dineout domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `orderId` | `string` | yes
- `paasId` | `string` | yes

Output schema: not verified; consult linked reference.

### [create_cart](https://mcp.swiggy.com/builders/docs/reference/dineout/create_cart/)

Purpose: create cart (Dineout domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `restaurantId` | `string` | yes
- `cartType` | `"DEAL_TICKET_PURCHASE" | "DINEOUT"`
- `latitude` | `number` | yes
- `longitude` | `number` | yes
- `slotId` | `number` | yes for DEAL_TICKET_PURCHASE
- `itemId` | `string` | yes for DEAL_TICKET_PURCHASE
- `reservationTime` | `number` | yes for DEAL_TICKET_PURCHASE
- `guestCount` | `number` | yes for DEAL_TICKET_PURCHASE
- `billAmount` | `number` | yes for DINEOUT
- `source` | `string` | no

Documented output field names (partial, nesting omitted): `cart`, `cartId`, `cartKey`, `cartType`, `restaurantId`, `bill`, `billToPay`, `skipPayment`, `dineoutPricingInfo`, `availablePaymentMethods`, `paymentOptions`, `gpoError`, `allMethods`, `upiMethods`, `allGroups`, `paymentAmount`, `markdown`, `id`, `groupName`, `displayName`, `kind`, `iconUrl`, `enabled`.

### [get_available_slots](https://mcp.swiggy.com/builders/docs/reference/dineout/get_available_slots/)

Purpose: get available slots (Dineout domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `restaurantId` | `string` | yes
- `date` | `string` | yes
- `latitude` | `number` | yes
- `longitude` | `number` | yes

Documented output field names (partial, nesting omitted): `slots`, `isFree`, `slotId`, `displayTime`, `reservationTime`, `slotGroupName`, `availableInventory`, `dateStr`, `subText`, `daySubtext`, `deals`, `itemId`, `ticketId`, `title`, `discountPercentage`, `displayFee`, `bookingPrice`, `dealCategory`, `isOneExclusive`, `soldOut`, `restaurantId`, `date`, `restaurantName`, `guestCount`, `latitude`, `longitude`.

### [get_booking_status](https://mcp.swiggy.com/builders/docs/reference/dineout/get_booking_status/)

Purpose: get booking status (Dineout domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `orderId` | `string` | yes

Output schema: not verified; consult linked reference.

### [get_payment_options](https://mcp.swiggy.com/builders/docs/reference/dineout/get_payment_options/)

Purpose: get payment options (Dineout domain). Documented behavior: read-only. Individual reference accessed.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [get_restaurant_details](https://mcp.swiggy.com/builders/docs/reference/dineout/get_restaurant_details/)

Purpose: get restaurant details (Dineout domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `restaurantId` | `string` | yes
- `latitude` | `number` | yes
- `longitude` | `number` | yes

Documented output field names (partial, nesting omitted): `statusCode`, `statusMessage`, `data`, `restaurantId`, `restaurant`, `id`, `name`, `cuisines`, `locality`, `area`, `address`, `avgRating`, `totalRatings`, `costForTwo`, `distance`, `imageUrl`, `mastheadImageUrls`, `description`, `timings`, `deals`, `partnerType`, `menuImages`, `menuImageGroups`, `title`, `images`, `amenities`, `locationMapUrl`, `discountPercentage`, `coverCharge`, `slotGroupName`, `offerCategory`, `adjoiningSubtext`, `secondarySubtext`, `offerLogo`, `label`.

### [render_restaurants_dineout](https://mcp.swiggy.com/builders/docs/reference/dineout/render_restaurants_dineout/)

Purpose: render restaurants dineout (Dineout domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [report_error](https://mcp.swiggy.com/builders/docs/reference/dineout/report_error/)

Purpose: report error (Dineout domain). Documented behavior: mutating. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `tool` | `string` | yes
- `domain` | `string` | no
- `errorMessage` | `string` | yes
- `flowDescription` | `string` | no
- `toolContext` | `object` | no
- `userNotes` | `string` | no

Output schema: not verified; consult linked reference.

### [search_restaurants_dineout](https://mcp.swiggy.com/builders/docs/reference/dineout/search_restaurants_dineout/)

Purpose: search restaurants dineout (Dineout domain). Documented behavior: read-only. Individual reference accessed.

Input names, types and required flags (yes/no; conditional rules and defaults require reference):

- `query` | `string` | yes
- `entityType` | `"locality" | "CUISINE"
- `latitude` | `number` | yes
- `longitude` | `number` | yes
- `limit` | `number` | no
- `filters` | `string[]` | no
- `sortKey` | `string` | no
- `offset` | `number` | no

Documented output field names (partial, nesting omitted): `restaurants`, `latitude`, `longitude`, `total`, `offset`, `nextOffset`, `id`, `name`, `cuisine`, `locality`, `area`, `rating`, `costForTwo`, `imageUrl`, `distance`, `highlights`, `offers`, `bankOffers`, `vendorHighlights`, `availableDeals`.

## Scenes

### [check_payment_status](https://mcp.swiggy.com/builders/docs/reference/scenes/check_payment_status/)

Purpose: check payment status (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [confirm_order](https://mcp.swiggy.com/builders/docs/reference/scenes/confirm_order/)

Purpose: confirm order (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [create_event_cart](https://mcp.swiggy.com/builders/docs/reference/scenes/create_event_cart/)

Purpose: create event cart (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [discover_events](https://mcp.swiggy.com/builders/docs/reference/scenes/discover_events/)

Purpose: discover events (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [get_event_booking_status](https://mcp.swiggy.com/builders/docs/reference/scenes/get_event_booking_status/)

Purpose: get event booking status (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [get_event_cart](https://mcp.swiggy.com/builders/docs/reference/scenes/get_event_cart/)

Purpose: get event cart (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [get_event_details](https://mcp.swiggy.com/builders/docs/reference/scenes/get_event_details/)

Purpose: get event details (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [get_event_venue_info](https://mcp.swiggy.com/builders/docs/reference/scenes/get_event_venue_info/)

Purpose: get event venue info (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [get_events_collection](https://mcp.swiggy.com/builders/docs/reference/scenes/get_events_collection/)

Purpose: get events collection (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [get_payment_options](https://mcp.swiggy.com/builders/docs/reference/scenes/get_payment_options/)

Purpose: get payment options (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [get_saved_locations](https://mcp.swiggy.com/builders/docs/reference/scenes/get_saved_locations/)

Purpose: get saved locations (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [list_event_shows](https://mcp.swiggy.com/builders/docs/reference/scenes/list_event_shows/)

Purpose: list event shows (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [place_event_order](https://mcp.swiggy.com/builders/docs/reference/scenes/place_event_order/)

Purpose: place event order (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [report_error](https://mcp.swiggy.com/builders/docs/reference/scenes/report_error/)

Purpose: report error (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

### [search_events](https://mcp.swiggy.com/builders/docs/reference/scenes/search_events/)

Purpose: search events (Scenes domain). Behaviour not verified. Individual reference unavailable during research; purpose inferred only from public index.

Input schema: not verified; consult linked reference.

Output schema: not verified; consult linked reference.

## Shared constraints and recovery

- Food carts are bound to one restaurant. A restaurant change through `update_food_cart` replaces the cart; inspect it and get consent first. Re-read cart after mutation and before order confirmation.
- Search menu is paginated; use returned continuation. Preserve item customization format, select variants first and use the cart's `valid_addons` for compatible choices. Live availability and price can change.
- Recommend restaurants with `availabilityStatus` equal to `OPEN`. The Food recipe states a ₹1,000 cart cap; ask Swiggy whether it applies to this account and all payment methods.
- Place orders only with explicit confirmation of the current cart, total, address and payment method. For UPI, check terminal payment status and call `confirm_order` only when needed and not already confirmed. Do not blindly retry a placement, payment or ambiguous mutation; reconcile state first.
- 401: refresh if supported or repeat authorization; 429: honor Retry-After. Input and domain errors require correction or a user decision. Published symbolic error codes are described as planned in the older [error reference](https://mcp.swiggy.com/builders/docs/reference/errors/); verify before branching on them. See the [rate limits](https://mcp.swiggy.com/builders/docs/operate/rate-limits/) and [production guidance](https://mcp.swiggy.com/builders/docs/build/ship-to-production/).

