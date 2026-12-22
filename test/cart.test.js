import { describe, expect, it } from 'vitest'
import {
  addToCart,
  calculateCartTotal,
  findProduct,
  parseQuantity
} from '../src/cart.js'
import { createProducts } from '../src/products.js'

function makeProduct (overrides = {}) {
  return {
    id: 'A1',
    name: 'Notebook',
    description: 'A lined paper notebook.',
    price: 10.25,
    quantityAvailable: 3,
    ...overrides
  }
}

function makeProducts () {
  return [
    makeProduct(),
    makeProduct({
      id: 'B2',
      name: 'Pen',
      description: 'A blue ballpoint pen.',
      price: 5.5,
      quantityAvailable: 2
    }),
    makeProduct({
      id: 'C3',
      name: 'Pencil',
      description: 'A graphite pencil.',
      price: 1.25,
      quantityAvailable: 0
    })
  ]
}

describe('createProducts', () => {
  it('creates a non-empty catalogue with all required product fields', () => {
    const products = createProducts()

    expect(products.length).toBeGreaterThan(0)
    for (const product of products) {
      expect(product).toEqual({
        id: expect.any(String),
        name: expect.any(String),
        description: expect.any(String),
        price: expect.any(Number),
        quantityAvailable: expect.any(Number)
      })
      expect(product.name.length).toBeGreaterThan(0)
      expect(product.description.length).toBeGreaterThan(0)
      expect(product.price).toBeGreaterThan(0)
      expect(Number.isInteger(product.quantityAvailable)).toBe(true)
      expect(product.quantityAvailable).toBeGreaterThanOrEqual(0)
    }
  })

  it('uses unique product ids and includes both in-stock and out-of-stock products', () => {
    const products = createProducts()

    expect(new Set(products.map(product => product.id)).size).toBe(products.length)
    expect(products.some(product => product.quantityAvailable > 0)).toBe(true)
    expect(products.some(product => product.quantityAvailable === 0)).toBe(true)
  })

  it('returns a fresh catalogue that callers can change without affecting later calls', () => {
    const first = createProducts()
    first[0].quantityAvailable = 0
    first.push(makeProduct({ id: 'EXTRA' }))

    const second = createProducts()

    expect(second).not.toBe(first)
    expect(second[0]).not.toBe(first[0])
    expect(second.some(product => product.id === 'EXTRA')).toBe(false)
    expect(second[0].quantityAvailable).toBeGreaterThan(0)
  })
})

describe('findProduct', () => {
  it('finds a product by string id, numeric id or an id with surrounding whitespace', () => {
    const products = makeProducts()

    expect(findProduct(products, 'A1')).toBe(products[0])
    expect(findProduct(products, ' B2 ')).toBe(products[1])

    const numericIdProducts = [makeProduct({ id: 7 })]
    expect(findProduct(numericIdProducts, 7)).toBe(numericIdProducts[0])
    expect(findProduct(numericIdProducts, '7')).toBe(numericIdProducts[0])
  })

  it('returns undefined for an unknown, empty or missing product id', () => {
    const products = makeProducts()

    expect(findProduct(products, 'missing')).toBeUndefined()
    expect(findProduct(products, '   ')).toBeUndefined()
    expect(findProduct(products, '')).toBeUndefined()
    expect(findProduct(products)).toBeUndefined()
  })
})

describe('parseQuantity', () => {
  it.each([
    [1, 1],
    [3, 3],
    ['2', 2],
    [' 12 ', 12],
    ['0004', 4]
  ])('parses the positive whole-number quantity %j as %i', (input, expected) => {
    expect(parseQuantity(input)).toBe(expected)
  })

  it.each([
    0,
    '0',
    -1,
    '-2',
    1.5,
    '1.5',
    '1e2',
    '2abc',
    'two',
    '',
    '   ',
    null,
    undefined,
    true,
    false,
    {},
    [],
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
    '9007199254740993'
  ])('rejects the invalid quantity %j with null', (input) => {
    expect(parseQuantity(input)).toBeNull()
  })
})

describe('addToCart', () => {
  it('adds a new product as a cart line with productId, quantity and totalPrice', () => {
    const products = makeProducts()
    const cart = []

    const result = addToCart(products, cart, 'A1', 2)

    expect(result).toMatchObject({
      ok: true,
      addedQuantity: 2,
      total: 20.5,
      item: {
        productId: 'A1',
        quantity: 2,
        totalPrice: 20.5
      }
    })
    expect(result.cart).toEqual([
      { productId: 'A1', quantity: 2, totalPrice: 20.5 }
    ])
    expect(result.cart).not.toBe(cart)
    expect(cart).toEqual([])
    expect(products[0].quantityAvailable).toBe(3)
  })

  it('adds several different products and reports the combined cart total', () => {
    const products = makeProducts()

    const first = addToCart(products, [], 'A1', 1)
    const second = addToCart(products, first.cart, 'B2', 2)

    expect(second.ok).toBe(true)
    expect(second.cart).toEqual([
      { productId: 'A1', quantity: 1, totalPrice: 10.25 },
      { productId: 'B2', quantity: 2, totalPrice: 11 }
    ])
    expect(second.total).toBe(21.25)
    expect(first.cart).toEqual([
      { productId: 'A1', quantity: 1, totalPrice: 10.25 }
    ])
    expect(products[0].quantityAvailable).toBe(3)
    expect(products[1].quantityAvailable).toBe(2)
  })

  it('merges repeated additions of the same product into one cart line', () => {
    const products = makeProducts()
    const first = addToCart(products, [], 'A1', 1)

    const second = addToCart(products, first.cart, 'A1', 2)

    expect(second.ok).toBe(true)
    expect(second.cart).toHaveLength(1)
    expect(second.cart[0]).toEqual({
      productId: 'A1',
      quantity: 3,
      totalPrice: 30.75
    })
    expect(second.addedQuantity).toBe(2)
    expect(second.total).toBe(30.75)
    expect(first.cart[0].quantity).toBe(1)
    expect(products[0].quantityAvailable).toBe(3)
  })

  it('returns PRODUCT_NOT_FOUND and leaves the cart untouched for an unknown id', () => {
    const products = makeProducts()
    const cart = [{ productId: 'B2', quantity: 1, totalPrice: 5.5 }]
    const cartBefore = structuredClone(cart)

    const result = addToCart(products, cart, 'missing', 1)

    expect(result).toMatchObject({ ok: false, code: 'PRODUCT_NOT_FOUND' })
    expect(result.message).toContain('missing')
    expect(cart).toEqual(cartBefore)
    expect(cart).toBe(cart)
  })

  it('returns INSUFFICIENT_STOCK when the requested quantity exceeds availability', () => {
    const products = makeProducts()
    const cart = []

    const result = addToCart(products, cart, 'A1', 4)

    expect(result).toMatchObject({
      ok: false,
      code: 'INSUFFICIENT_STOCK',
      availableQuantity: 3,
      productId: 'A1'
    })
    expect(result.message).toContain('3')
    expect(cart).toEqual([])
    expect(products[0].quantityAvailable).toBe(3)
  })

  it('counts quantities already in the cart when checking stock', () => {
    const products = makeProducts()
    const first = addToCart(products, [], 'A1', 2)
    const cartBefore = structuredClone(first.cart)

    const result = addToCart(products, first.cart, 'A1', 2)

    expect(result).toMatchObject({
      ok: false,
      code: 'INSUFFICIENT_STOCK',
      availableQuantity: 1,
      productId: 'A1'
    })
    expect(first.cart).toEqual(cartBefore)
  })

  it('returns INSUFFICIENT_STOCK for an out-of-stock product', () => {
    const products = makeProducts()

    const result = addToCart(products, [], 'C3', 1)

    expect(result).toMatchObject({
      ok: false,
      code: 'INSUFFICIENT_STOCK',
      availableQuantity: 0,
      productId: 'C3'
    })
    expect(result.message).toMatch(/out of stock/i)
  })

  it('allows adding exactly all remaining stock and then refuses another unit', () => {
    const products = makeProducts()
    const accepted = addToCart(products, [], 'A1', 3)

    const rejected = addToCart(products, accepted.cart, 'A1', 1)

    expect(accepted.ok).toBe(true)
    expect(accepted.cart[0].quantity).toBe(3)
    expect(rejected).toMatchObject({
      ok: false,
      code: 'INSUFFICIENT_STOCK',
      availableQuantity: 0
    })
    expect(accepted.cart[0].quantity).toBe(3)
  })

  it.each([0, -1, 1.5, '1.5', 'abc', '', null, undefined, true])(
    'returns INVALID_QUANTITY without changing the cart for %j',
    (quantity) => {
      const products = makeProducts()
      const cart = [{ productId: 'B2', quantity: 1, totalPrice: 5.5 }]

      const result = addToCart(products, cart, 'A1', quantity)

      expect(result).toMatchObject({ ok: false, code: 'INVALID_QUANTITY' })
      expect(cart).toEqual([
        { productId: 'B2', quantity: 1, totalPrice: 5.5 }
      ])
      expect(products[0].quantityAvailable).toBe(3)
    }
  )

  it('calculates line totals in cents rather than accumulating floating-point noise', () => {
    const products = [makeProduct({ price: 19.99, quantityAvailable: 10 })]

    const result = addToCart(products, [], 'A1', 3)

    expect(result.ok).toBe(true)
    expect(result.item.totalPrice).toBe(59.97)
    expect(result.total).toBe(59.97)
  })

  it('normalises a numeric or padded id and stores the catalogue id in the cart', () => {
    const products = [makeProduct({ id: '7' })]

    const result = addToCart(products, [], 7, '2')

    expect(result.ok).toBe(true)
    expect(result.cart).toEqual([
      { productId: '7', quantity: 2, totalPrice: 20.5 }
    ])
  })
})

describe('calculateCartTotal', () => {
  it('returns zero for an empty cart', () => {
    expect(calculateCartTotal([])).toBe(0)
  })

  it('adds the totalPrice of every cart line', () => {
    const cart = [
      { productId: 'A1', quantity: 1, totalPrice: 10.25 },
      { productId: 'B2', quantity: 2, totalPrice: 11 }
    ]

    expect(calculateCartTotal(cart)).toBe(21.25)
  })

  it('rounds the sum to cents and does not mutate the cart', () => {
    const cart = [
      { productId: 'A1', quantity: 1, totalPrice: 0.1 },
      { productId: 'B2', quantity: 1, totalPrice: 0.2 }
    ]
    const cartBefore = structuredClone(cart)

    const total = calculateCartTotal(cart)

    expect(total).toBe(0.3)
    expect(cart).toEqual(cartBefore)
  })

  it('throws a TypeError when the cart is not an array', () => {
    expect(() => calculateCartTotal(null)).toThrow(TypeError)
  })
})
