import { describe, expect, it } from 'vitest'
import { formatCart, formatMoney, formatProducts } from '../src/format.js'

const products = [
  {
    id: '1',
    name: 'Keyboard',
    description: 'A compact keyboard.',
    price: 89.99,
    quantityAvailable: 5
  },
  {
    id: '2',
    name: 'Mouse',
    description: 'A wireless mouse.',
    price: 29.5,
    quantityAvailable: 0
  }
]

describe('formatMoney', () => {
  it.each([
    [0, '$0.00'],
    [3, '$3.00'],
    [29.5, '$29.50'],
    [89.99, '$89.99'],
    [1234.567, '$1234.57']
  ])('formats %j as %s', (amount, expected) => {
    expect(formatMoney(amount)).toBe(expected)
  })
})

describe('formatProducts', () => {
  it('shows each product id, name, description, price and stock level', () => {
    const text = formatProducts(products)

    expect(text).toContain('Available products:')
    expect(text).toContain('[1] Keyboard - $89.99 - 5 in stock')
    expect(text).toContain('    A compact keyboard.')
    expect(text).toContain('[2] Mouse - $29.50 - out of stock')
    expect(text).toContain('    A wireless mouse.')
  })
})

describe('formatCart', () => {
  it('explains when the cart is empty', () => {
    expect(formatCart(products, [])).toBe('Your cart is empty.')
  })

  it('shows the quantity and line total for each item and the overall total', () => {
    const cart = [
      { productId: '1', quantity: 2, totalPrice: 179.98 },
      { productId: '2', quantity: 1, totalPrice: 29.5 }
    ]

    const text = formatCart(products, cart)

    expect(text).toContain('Your cart:')
    expect(text).toContain('[1] Keyboard x 2: $179.98')
    expect(text).toContain('[2] Mouse x 1: $29.50')
    expect(text).toContain('Cart total: $209.48')
  })

  it('falls back to the product id if a cart line has no matching product', () => {
    const cart = [{ productId: 'removed', quantity: 1, totalPrice: 1 }]

    const text = formatCart(products, cart)

    expect(text).toContain('[removed] Product removed x 1: $1.00')
    expect(text).toContain('Cart total: $1.00')
  })
})
