import { calculateCartTotal } from './cart.js'

/**
 * @param {number} amount
 * @returns {string}
 */
export function formatMoney (amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
    throw new TypeError('Amount must be a non-negative finite number.')
  }

  return `$${amount.toFixed(2)}`
}

/**
 * @param {Array<object>} products
 * @returns {string}
 */
export function formatProducts (products) {
  if (!Array.isArray(products) || products.length === 0) {
    return 'No products are available.'
  }

  const lines = ['Available products:']
  for (const product of products) {
    const stock = product.quantityAvailable > 0
      ? `${product.quantityAvailable} in stock`
      : 'out of stock'

    lines.push(
      `[${product.id}] ${product.name} - ${formatMoney(product.price)} - ${stock}`,
      `    ${product.description}`
    )
  }

  return lines.join('\n')
}

/**
 * @param {Array<object>} products
 * @param {Array<object>} cart
 * @returns {string}
 */
export function formatCart (products, cart) {
  if (!Array.isArray(cart) || cart.length === 0) {
    return 'Your cart is empty.'
  }

  const lines = ['Your cart:']
  for (const item of cart) {
    const product = products.find(candidate => {
      return String(candidate.id) === String(item.productId)
    })
    const name = product ? product.name : `Product ${item.productId}`

    lines.push(
      `[${item.productId}] ${name} x ${item.quantity}: ${formatMoney(item.totalPrice)}`
    )
  }

  lines.push(`Cart total: ${formatMoney(calculateCartTotal(cart))}`)
  return lines.join('\n')
}
