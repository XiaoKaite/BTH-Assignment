# Command Line Shopping Cart

BTH012 Assignment 1 — a text-based shopping cart written with standard
JavaScript, Node.js built-in modules and Vitest. The application has no runtime
dependencies.

## Run locally

Node.js 20 or newer is required.

```bash
npm ci
npm start
```

The application lists its products, asks for a product id, then asks for a
quantity. After a successful add it returns to the product prompt so more
items can be added.

```text
Enter product id or command: 1
Quantity for product "1": 2
Added Mechanical Keyboard x 2 ($179.98).
Cart total: $179.98

Enter product id or command: cart
Your cart:
[1] Mechanical Keyboard x 2: $179.98
Cart total: $179.98

Enter product id or command: checkout
Checkout complete. Receipt:
...
```

### Commands

| Input | Effect |
| --- | --- |
| A product id | Ask for a positive whole-number quantity and add it to the cart. |
| `cart` | Show every cart line and the current total, then continue shopping. |
| `checkout` | Validate the whole cart, show a receipt, reduce stock and finish. |
| `help` | Show the command list, then continue shopping. |
| `quit` | Finish without checking out. No stock is changed. |

An unknown product, invalid quantity or quantity above the remaining stock
prints a message and returns to the product prompt. An empty checkout prints an
error and leaves stock unchanged. End-of-input and Ctrl+C also exit without
checking out.

## Tests and linting

```bash
npm test          # 87 tests, one run
npm run tests     # alias used in the assignment instructions
npm run test:watch
npm run lint
```

The tests use only Vitest and Node built-ins. They cover the catalogue,
quantity parsing, product lookup, adding items, errors, repeated additions,
monetary rounding, checkout stock changes and atomicity, formatting, the CLI
loop, quitting, empty checkout, end-of-input and real `readline` streams.
Tests were written first and initially failed because the implementation did
not exist yet.

## Docker

The image copies this submitted checkout and its lockfile; it does not clone
the course template or require GitHub access during a build. It uses the
template's Node.js 23 base image and installs no runtime dependencies.

```bash
docker build --no-cache -t assignment1 .
docker run --rm -it assignment1
```

The image includes an interactive CLI, so use `-it`. Node 20+ is sufficient
outside Docker.

## Project layout

| File | Responsibility |
| --- | --- |
| `src/products.js` | Creates a fresh catalogue from the initial product data. |
| `src/cart.js` | Pure product lookup, quantity parsing, cart addition and total calculation. |
| `src/checkout.js` | Validates and completes checkout atomically; returns updated stock. |
| `src/format.js` | Formats money, products and cart summaries for display. |
| `src/askQuestion.js` | Promise-based `readline` wrapper with a buffered-answer queue. |
| `src/cli.js` | Injectable command loop that connects input, domain functions and output. |
| `src/index.js` | Process entry point. |
| `test/*.test.js` | Unit and CLI tests, grouped by responsibility. |

## Design and assumptions

The detailed test specification and function design are in
[`DESIGN.md`](./DESIGN.md). The main assumptions are:

- A cart line is `{ productId, quantity, totalPrice }`; adding the same
  product again updates that line's quantity and line total.
- Quantities are positive, safe whole numbers. Zero, negatives, fractions and
  non-numeric input are rejected. An id may be a string or number and surrounding
  whitespace is ignored.
- Stock is a reservation-free availability count. Adding to the cart does not
  reduce it; checkout re-checks every line because stock can change while the
  cart is open.
- Successful checkout is all-or-nothing: every line is checked first, then each
  purchased product is reduced by the total quantity in the cart and the cart
  is cleared.
- The `checkout` command ends the session even when it fails. The failure is
  reported and no state is changed. `quit` and end-of-input also end the
  session without changing stock.
- Money uses US dollars with two decimal places. Totals are calculated in
  integer cents so values such as `0.10 + 0.20` are displayed as `$0.30`.
- Domain functions return new objects/arrays instead of changing their inputs.
  This makes failed operations and checkout easy to test for atomicity.
- The catalogue is in memory only; restarting the program restores its initial
  stock. This is appropriate for the assignment's single-session CLI.

## Publishing to your own GitHub repository

The original template remote should not be used for submission. After creating
your own public repository, connect it and push the local commits:

```bash
git remote add origin <your-public-repository-url>
git push -u origin main
```

No personal repository URL is assumed by this project or by its Dockerfile.
