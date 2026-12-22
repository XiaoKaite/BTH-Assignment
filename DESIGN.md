# Assignment 1 — Solution Design

## Scope

The program is a single-session command-line shop. A catalogue is held in
memory, `readline` collects commands, and a pure domain layer handles adding
items and checking out. Keeping input/output separate from those rules lets
most tests call functions directly; a smaller set drives the real command
loop. There is no persistence or network access.

## Test specification

Tests are grouped in four Vitest files. Parameterised cases are shown as one
test description below.

### Catalogue (`createProducts`)

- creates a non-empty catalogue whose products have `id`, `name`,
  `description`, `price` and `quantityAvailable` with valid types and values
- returns unique ids and contains both in-stock and out-of-stock products
- returns fresh products on every call, so changing one result does not alter
  the catalogue used by another run

### Lookup, quantity parsing and totals (`findProduct`, `parseQuantity`,
`calculateCartTotal`)

- finds a product by string id, numeric id or an id surrounded by whitespace
- returns `undefined` for an unknown, empty or missing id
- accepts positive safe whole numbers as numbers or decimal strings
- rejects zero, negative, fractional, non-numeric, unsafe, empty, missing and
  non-string/non-number quantities
- returns zero for an empty cart
- sums all `totalPrice` values, rounds the result to cents, does not mutate the
  cart, and rejects a non-array cart with `TypeError`

### Adding to the cart (`addToCart`)

- adds a new product with exactly `productId`, `quantity` and `totalPrice`
- adds different products as separate lines and reports the combined total
- merges repeated additions of one product and recalculates its line total
- rejects an unknown id with `PRODUCT_NOT_FOUND` and leaves the cart unchanged
- rejects a request above available stock with `INSUFFICIENT_STOCK`
- counts quantity already in the cart when enforcing stock
- rejects an out-of-stock product, allows exactly all remaining stock, and then
  rejects one more unit
- rejects invalid quantities without changing the cart
- calculates line totals in cents rather than accumulating floating-point noise
- accepts numeric or padded ids and stores the catalogue's canonical id
- never reduces stock merely by adding an item; success also leaves the old
  cart array unchanged

### Checkout (`checkout`)

- returns `EMPTY_CART` and changes nothing for an empty cart
- decreases stock, clears the cart and returns the amount paid, purchased lines
  and new stock levels
- decreases only products that were in the cart
- combines duplicate product lines when checking and reducing stock
- fails atomically if stock fell after an item was added
- does not partially reduce stock when one of several cart lines cannot be met
- returns `PRODUCT_NOT_FOUND` for an unknown cart product without changing stock
- rejects invalid quantities, malformed lines and missing lines with
  `INVALID_CART_ITEM`; a non-array or empty cart returns `EMPTY_CART`
- uses returned stock in later operations, allowing the last available unit to
  be bought and then refusing further additions
- leaves its `products` and `cart` inputs unchanged on every path

### Display formatting (`formatMoney`, `formatProducts`, `formatCart`)

- formats zero, whole-dollar, one-decimal and two-decimal amounts with `$` and
  two fraction digits
- lists every product's id, name, description, price and stock status
- explains that an empty cart is empty
- shows each cart line's quantity and line total plus the cart total
- falls back to a product id if a displayed cart line has no catalogue match

### Command loop (`runShoppingCart`, `createPrompter`)

- loops through several successful adds, displays the cart, checks out and
  reduces the returned stock
- reports an unknown product and then continues to another action
- reports an invalid or over-stock quantity without changing the cart and then
  continues
- ends after an empty checkout, reports the error, and leaves stock unchanged
- supports `help`, `cart`, blank input and case-insensitive/trimmed commands;
  every non-exit command returns to the product prompt
- quits without checking out or changing stock
- handles end-of-input both through an injected prompter and a real readline
  stream
- works with all answers written at once to a real readline stream, proving
  that buffered input is not lost

## Program design

| Function | Parameters | Return value / effect | Responsibility |
| --- | --- | --- | --- |
| `createProducts()` | none | a new product array | Build a fresh mutable catalogue from the initial product data. |
| `findProduct(products, productId)` | product array; string/number id | product or `undefined` | Compare normalized ids and locate a product. |
| `parseQuantity(value)` | number or string | positive integer or `null` | Accept only a positive, safe whole number. |
| `addToCart(products, cart, productId, quantity)` | current catalogue; current cart; id; raw quantity | `{ ok, cart, item, product, addedQuantity, total }` or `{ ok: false, code, message, ... }` | Validate, enforce combined stock, create/update one line and return a new cart. |
| `calculateCartTotal(cart)` | cart array | number in dollars | Sum line totals using integer cents. |
| `checkout(products, cart)` | current catalogue; current cart | `{ ok, products, cart: [], total, purchasedItems }` or `{ ok: false, code, message, ... }` | Validate every line, then atomically reduce stock and clear the cart. |
| `formatMoney(amount)` | non-negative number | display string such as `$12.50` | Apply the currency format consistently. |
| `formatProducts(products)` | product array | multi-line string | Render the product listing with stock status. |
| `formatCart(products, cart)` | catalogue; cart | multi-line string | Render quantities, line totals and overall total. |
| `createPrompter({ input, output })` | Node readable/writable streams | `{ ask, close }` | Adapt `readline` to promises, queue buffered lines and reject on end-of-input. |
| `runShoppingCart(options)` | injectable streams, catalogue and prompter | final `{ reason, cart, products, total }` | Display the catalogue, loop on commands, connect input to domain functions and print results. |
| `InputClosedError` | message is fixed | Error object with `code: 'INPUT_CLOSED'` | Let the loop distinguish end-of-input from an unexpected failure. |

### Data and control flow

A product is `{ id, name, description, price, quantityAvailable }`. A cart
line is `{ productId, quantity, totalPrice }`. `runShoppingCart` starts with
`createProducts()` and `cart = []`. After reading a command it either calls
`addToCart`, handles a display command, calls `checkout`, or returns. A
successful add replaces its local cart with the returned cart; a successful
checkout also replaces its local catalogue with the returned stock array.

Domain failures are ordinary result objects with a stable code, a message for
the user and useful details such as available stock. Invalid arguments and
state are therefore not allowed to partially update arrays. Only unexpected
program errors propagate to `index.js`, which prints them and sets a non-zero
exit code.

### Design decisions and assumptions

1. Adding the same product twice produces one line whose quantity and line
   total are recalculated. This avoids duplicate product lines in a receipt.
2. Availability is checked against stock minus what is already in the cart.
   Stock itself changes only on checkout because the assignment explicitly
   places stock reduction there.
3. Checkout is all-or-nothing and re-validates current stock. A stale cart
   produces a shortage error and no product is changed.
4. `checkout` always ends the session, as required by the loop rule, even if
   validation fails. `quit` and end-of-input also finish without changing
   stock. These cases are visible in their returned `reason`.
5. Prices are treated as USD amounts with at most two decimal places.
   Calculations convert to integer cents before rounding.
6. Ids are strings in the catalogue, but lookup accepts numeric ids and trims
   whitespace. Quantities cannot be fractional because no partial units are
   sold.
7. The in-memory catalogue is reset whenever the process starts; restart
   persistence and multiple concurrent users are outside the assignment scope.
