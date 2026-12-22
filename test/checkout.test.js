import { describe, expect, it } from 'vitest'
import { addToCart } from '../src/cart.js'
import { checkout } from '../src/checkout.js'

function makeProducts () {
  return [
    {
      id: 'A1',
      name: 'Notebook',
      description: 'A lined paper notebook.',
      price: 10.25,
      quantityAvailable: 3
    },
    {
      id: 'B2',
      name: 'Pen',
      description: 'A blue ballpoint pen.',
      price: 5.5,
      quantityAvailable: 2
    },
    {
      id: 'C3',
      name: 'Pencil',
      description: 'A graphite pencil.',
      price: 1.25,
      quantityAvailable: 0
    }
  ]
}

describe('checkout', () => {
  it('returns EMPTY_CART and changes nothing when the cart is empty', () => {
    const products = makeProducts()
    const cart = []
    const productsBefore = structuredClone(products)

    const result = checkout(products, cart)

    expect(result).toMatchObject({ ok: false, code: 'EMPTY_CART' })
    expect(result.message).toMatch(/empty/i)
    expect(products).toEqual(productsBefore)
    expect(cart).toEqual([])
  })

  it('decreases stock, clears the cart and returns the amount paid', () => {
    const products = makeProducts()
    const added = addToCart(products, [], 'A1', 2)
    const cartBefore = structuredClone(added.cart)

    const result = checkout(products, added.cart)

    expect(result).toMatchObject({
      ok: true,
      total: 20.5,
      cart: [],
      purchasedItems: [
        { productId: 'A1', quantity: 2, totalPrice: 20.5 }
      ]
    })
    expect(result.products.map(product => product.quantityAvailable)).toEqual([1, 2, 0])
    expect(result.products).not.toBe(products)
    expect(products[0].quantityAvailable).toBe(3)
    expect(added.cart).toEqual(cartBefore)
    expect(result.cart).not.toBe(added.cart)
  })

  it('decreases only the products that were in the cart', () => {
    const products = makeProducts()
    const first = addToCart(products, [], 'A1', 1)
    const second = addToCart(products, first.cart, 'B2', 2)

    const result = checkout(products, second.cart)

    expect(result.ok).toBe(true)
    expect(result.total).toBe(21.25)
    expect(result.products.map(product => product.quantityAvailable)).toEqual([2, 0, 0])
    expect(result.products[2].quantityAvailable).toBe(0)
  })

  it('combines duplicate cart lines for the same product when checking and reducing stock', () => {
    const products = makeProducts()
    const cart = [
      { productId: 'A1', quantity: 2, totalPrice: 20.5 },
      { productId: 'A1', quantity: 1, totalPrice: 10.25 }
    ]

    const result = checkout(products, cart)

    expect(result.ok).toBe(true)
    expect(result.total).toBe(30.75)
    expect(result.products[0].quantityAvailable).toBe(0)
    expect(result.purchasedItems).toEqual(cart)
  })

  it('fails atomically if stock was reduced after an item was added to the cart', () => {
    const products = makeProducts()
    const added = addToCart(products, [], 'A1', 2)
    products[0].quantityAvailable = 1
    const cartBefore = structuredClone(added.cart)

    const result = checkout(products, added.cart)

    expect(result).toMatchObject({
      ok: false,
      code: 'INSUFFICIENT_STOCK',
      productId: 'A1',
      availableQuantity: 1,
      requestedQuantity: 2
    })
    expect(products.map(product => product.quantityAvailable)).toEqual([1, 2, 0])
    expect(added.cart).toEqual(cartBefore)
  })

  it('does not partially reduce stock when one of several cart lines cannot be fulfilled', () => {
    const products = makeProducts()
    const first = addToCart(products, [], 'A1', 1)
    products[1].quantityAvailable = 1
    const second = addToCart(products, first.cart, 'B2', 1)

    // Simulate a stale cart that now asks for two pens while only one is available.
    second.cart[1].quantity = 2
    second.cart[1].totalPrice = 11
    const staleCart = structuredClone(second.cart)

    const result = checkout(products, staleCart)

    expect(result).toMatchObject({
      ok: false,
      code: 'INSUFFICIENT_STOCK',
      productId: 'B2',
      availableQuantity: 1,
      requestedQuantity: 2
    })
    expect(products.map(product => product.quantityAvailable)).toEqual([3, 1, 0])
    expect(staleCart).toEqual([
      { productId: 'A1', quantity: 1, totalPrice: 10.25 },
      { productId: 'B2', quantity: 2, totalPrice: 11 }
    ])
  })

  it('returns PRODUCT_NOT_FOUND and changes no stock for an unknown cart product', () => {
    const products = makeProducts()
    const cart = [{ productId: 'missing', quantity: 1, totalPrice: 1 }]
    const productsBefore = structuredClone(products)

    const result = checkout(products, cart)

    expect(result).toMatchObject({ ok: false, code: 'PRODUCT_NOT_FOUND' })
    expect(result.message).toContain('missing')
    expect(products).toEqual(productsBefore)
    expect(cart).toEqual([
      { productId: 'missing', quantity: 1, totalPrice: 1 }
    ])
  })

  it.each([0, -1, 1.5, null, undefined])(
    'returns INVALID_CART_ITEM and changes no stock for quantity %j',
    (quantity) => {
      const products = makeProducts()
      const cart = [{ productId: 'A1', quantity, totalPrice: 10.25 }]

      const result = checkout(products, cart)

      expect(result).toMatchObject({ ok: false, code: 'INVALID_CART_ITEM' })
      expect(products.map(product => product.quantityAvailable)).toEqual([3, 2, 0])
    }
  )

  it('returns INVALID_CART_ITEM for a missing or malformed cart line', () => {
    const products = makeProducts()

    expect(checkout(products, [null])).toMatchObject({
      ok: false,
      code: 'INVALID_CART_ITEM'
    })
    expect(checkout(products, [{}])).toMatchObject({
      ok: false,
      code: 'INVALID_CART_ITEM'
    })
  })

  it('uses returned stock levels in a later checkout', () => {
    const products = makeProducts()
    const firstCart = addToCart(products, [], 'A1', 2)
    const firstCheckout = checkout(products, firstCart.cart)
    const tooMany = addToCart(firstCheckout.products, [], 'A1', 2)
    const lastOne = addToCart(firstCheckout.products, [], 'A1', 1)
    const secondCheckout = checkout(firstCheckout.products, lastOne.cart)

    expect(firstCheckout.ok).toBe(true)
    expect(firstCheckout.products[0].quantityAvailable).toBe(1)
    expect(tooMany).toMatchObject({
      ok: false,
      code: 'INSUFFICIENT_STOCK',
      availableQuantity: 1
    })
    expect(secondCheckout).toMatchObject({ ok: true, total: 10.25 })
    expect(secondCheckout.products[0].quantityAvailable).toBe(0)
  })

  it('can buy the last available unit on a following checkout', () => {
    const products = makeProducts()
    const firstCart = addToCart(products, [], 'A1', 2)
    const firstCheckout = checkout(products, firstCart.cart)
    const secondCart = addToCart(firstCheckout.products, [], 'A1', 1)

    const secondCheckout = checkout(firstCheckout.products, secondCart.cart)

    expect(secondCheckout).toMatchObject({ ok: true, total: 10.25 })
    expect(secondCheckout.products[0].quantityAvailable).toBe(0)
    expect(secondCheckout.products[1].quantityAvailable).toBe(2)
  })
})
