import { calculateCartTotal, findProduct } from './cart.js'

function failure (code, message, details = {}) {
  return { ok: false, code, message, ...details }
}

/**
 * Validate and complete a checkout without mutating its inputs.
 *
 * All cart lines are checked before any stock is changed. The returned
 * products array and the returned cart can be used for the next transaction.
 *
 * @param {Array<object>} products
 * @param {Array<object>} cart
 * @returns {object} A success result with updated products, or a failure result.
 */
export function checkout (products, cart) {
  if (!Array.isArray(cart) || cart.length === 0) {
    return failure(
      'EMPTY_CART',
      'Your cart is empty. Add a product before checking out.'
    )
  }

  /** @type {Map<string, number>} */
  const requestedByProduct = new Map()

  for (const item of cart) {
    if (
      !item ||
      typeof item !== 'object' ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity <= 0 ||
      typeof item.totalPrice !== 'number' ||
      !Number.isFinite(item.totalPrice) ||
      item.totalPrice < 0
    ) {
      return failure(
        'INVALID_CART_ITEM',
        'Every cart line needs a positive whole-number quantity and a valid totalPrice.'
      )
    }

    const product = findProduct(products, item.productId)
    if (!product) {
      return failure(
        'PRODUCT_NOT_FOUND',
        `Product "${String(item.productId).trim()}" in the cart was not found.`
      )
    }

    const key = String(product.id)
    const requestedQuantity = (requestedByProduct.get(key) || 0) + item.quantity
    requestedByProduct.set(key, requestedQuantity)

    if (requestedQuantity > product.quantityAvailable) {
      return failure(
        'INSUFFICIENT_STOCK',
        `Not enough ${product.name} in stock: ${requestedQuantity} requested, ${product.quantityAvailable} available.`,
        {
          productId: product.id,
          requestedQuantity,
          availableQuantity: product.quantityAvailable
        }
      )
    }
  }

  const total = calculateCartTotal(cart)
  const purchasedItems = cart.map(item => ({ ...item }))
  const updatedProducts = products.map(product => {
    const soldQuantity = requestedByProduct.get(String(product.id)) || 0
    return {
      ...product,
      quantityAvailable: product.quantityAvailable - soldQuantity
    }
  })

  return {
    ok: true,
    message: 'Checkout complete.',
    products: updatedProducts,
    cart: [],
    total,
    purchasedItems
  }
}
