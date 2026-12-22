/**
 * Convert an amount in major currency units to integer cents.
 *
 * Prices are calculated in cents so that sums such as 0.1 + 0.2 do not
 * produce floating-point noise in receipts.
 *
 * @param {number} amount
 * @returns {number}
 */
function toCents (amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    throw new TypeError('Amount must be a finite number.')
  }

  return Math.round(amount * 100)
}

/**
 * @param {number} amount
 * @returns {number}
 */
export function roundMoney (amount) {
  return toCents(amount) / 100
}

/**
 * Accept only a positive, safe whole number, either as a number or as a
 * decimal string. Strings such as "1.5", "1e2", "+1" and "2 pens" are invalid.
 *
 * @param {unknown} value
 * @returns {number|null} The parsed quantity, or null when it is invalid.
 */
export function parseQuantity (value) {
  let quantity

  if (typeof value === 'number') {
    quantity = value
  } else if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    quantity = Number(value.trim())
  } else {
    return null
  }

  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : null
}

/**
 * @param {Array<object>} products
 * @param {string|number} productId
 * @returns {object|undefined}
 */
export function findProduct (products, productId) {
  if (!Array.isArray(products) || productId === null || productId === undefined) {
    return undefined
  }

  const wantedId = String(productId).trim()
  if (wantedId === '') {
    return undefined
  }

  return products.find(product => String(product.id) === wantedId)
}

/**
 * Return the sum of the cart lines. The input is not changed.
 *
 * @param {Array<{totalPrice: number}>} cart
 * @returns {number}
 */
export function calculateCartTotal (cart) {
  if (!Array.isArray(cart)) {
    throw new TypeError('Cart must be an array.')
  }

  const totalInCents = cart.reduce((sum, item) => {
    return sum + toCents(item.totalPrice)
  }, 0)

  return totalInCents / 100
}

/**
 * Add an item to a new copy of the cart.
 *
 * Stock is only reduced by checkout. A repeated add for the same product
 * updates its existing cart line, and the combined quantity must fit within
 * that product's remaining stock.
 *
 * @param {Array<object>} products
 * @param {Array<object>} cart
 * @param {string|number} productId
 * @param {string|number} quantity
 * @returns {object} A success or failure result; failures never mutate input.
 */
export function addToCart (products, cart, productId, quantity) {
  if (!Array.isArray(cart)) {
    throw new TypeError('Cart must be an array.')
  }

  const requestedQuantity = parseQuantity(quantity)
  if (requestedQuantity === null) {
    return {
      ok: false,
      code: 'INVALID_QUANTITY',
      message: 'Quantity must be a positive whole number.'
    }
  }

  const product = findProduct(products, productId)
  if (!product) {
    return {
      ok: false,
      code: 'PRODUCT_NOT_FOUND',
      message: `Product "${String(productId).trim()}" was not found.`
    }
  }

  const existingItem = cart.find(item => {
    return String(item.productId) === String(product.id)
  })
  const quantityAlreadyInCart = existingItem ? existingItem.quantity : 0
  const newQuantity = quantityAlreadyInCart + requestedQuantity
  const availableToAdd = product.quantityAvailable - quantityAlreadyInCart

  if (newQuantity > product.quantityAvailable) {
    const message = availableToAdd <= 0
      ? `No more "${product.name}" can be added: it is out of stock after items already in your cart.`
      : `Only ${availableToAdd} more ${product.name} can be added (${requestedQuantity} requested).`

    return {
      ok: false,
      code: 'INSUFFICIENT_STOCK',
      message,
      productId: product.id,
      requestedQuantity,
      availableQuantity: Math.max(0, availableToAdd)
    }
  }

  const item = {
    productId: product.id,
    quantity: newQuantity,
    totalPrice: roundMoney(product.price * newQuantity)
  }
  const nextCart = existingItem
    ? cart.map(cartItem => {
        return String(cartItem.productId) === String(product.id) ? item : cartItem
      })
    : [...cart, item]

  return {
    ok: true,
    cart: nextCart,
    item,
    product,
    addedQuantity: requestedQuantity,
    total: calculateCartTotal(nextCart)
  }
}
