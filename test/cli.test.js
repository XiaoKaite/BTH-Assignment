import { PassThrough } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { InputClosedError } from '../src/askQuestion.js'
import { runShoppingCart } from '../src/cli.js'

function makeProducts () {
  return [
    {
      id: '1',
      name: 'Apple',
      description: 'A crisp apple.',
      price: 1.5,
      quantityAvailable: 3
    },
    {
      id: '2',
      name: 'Banana',
      description: 'A ripe banana.',
      price: 2.25,
      quantityAvailable: 2
    }
  ]
}

function makeCollector () {
  let text = ''
  return {
    output: {
      write (chunk) {
        text += chunk
        return true
      }
    },
    text: () => text
  }
}

function scriptedPrompter (answers) {
  return {
    position: 0,
    asked: [],
    closed: false,
    async ask (query) {
      this.asked.push(query)
      if (this.position >= answers.length) {
        throw new InputClosedError()
      }
      return answers[this.position++]
    },
    close () {
      this.closed = true
    }
  }
}

describe('runShoppingCart', () => {
  it('loops through several adds, then checks out and updates stock', async () => {
    const products = makeProducts()
    const { output, text } = makeCollector()
    const prompter = scriptedPrompter(['1', '2', '2', '1', 'cart', 'checkout'])

    const result = await runShoppingCart({ products, output, prompter })

    expect(result).toMatchObject({
      reason: 'checkout',
      total: 5.25,
      cart: [],
      products: [
        { id: '1', quantityAvailable: 1 },
        { id: '2', quantityAvailable: 1 }
      ]
    })
    expect(prompter.asked.length).toBe(6)
    expect(prompter.closed).toBe(true)
    expect(text()).toContain('Available products:')
    expect(text()).toContain('Added Apple x 2 ($3.00).')
    expect(text()).toContain('[1] Apple x 2: $3.00')
    expect(text()).toContain('[2] Banana x 1: $2.25')
    expect(text()).toContain('Checkout complete. Receipt:')
    expect(text()).toContain('Cart total: $5.25')
    expect(text()).toContain('[1] Apple - $1.50 - 1 in stock')
  })

  it('reports an unknown product and then continues to a successful quit', async () => {
    const products = makeProducts()
    const { output, text } = makeCollector()
    const prompter = scriptedPrompter(['missing', '1', '1', '1', 'quit'])

    const result = await runShoppingCart({ products, output, prompter })

    expect(result).toMatchObject({
      reason: 'quit',
      total: 1.5,
      cart: [{ productId: '1', quantity: 1, totalPrice: 1.5 }]
    })
    expect(result.products.map(product => product.quantityAvailable)).toEqual([3, 2])
    expect(text()).toContain('Could not add item: Product "missing" was not found.')
    expect(text()).toContain('Goodbye! Your cart was not checked out.')
  })

  it('reports an invalid quantity and an over-stock quantity without changing the cart', async () => {
    const products = makeProducts()
    const { output, text } = makeCollector()
    const prompter = scriptedPrompter([
      '1', '0',
      '1', '2',
      '1', '2',
      'quit'
    ])

    const result = await runShoppingCart({ products, output, prompter })

    expect(result.total).toBe(3)
    expect(result.cart).toEqual([
      { productId: '1', quantity: 2, totalPrice: 3 }
    ])
    expect(result.products[0].quantityAvailable).toBe(3)
    expect(text()).toContain('Quantity must be a positive whole number.')
    expect(text()).toContain('Only 1 more Apple can be added')
  })

  it('returns after attempting to check out an empty cart, without changing stock', async () => {
    const products = makeProducts()
    const { output, text } = makeCollector()
    const prompter = scriptedPrompter(['checkout'])

    const result = await runShoppingCart({ products, output, prompter })

    expect(result).toMatchObject({
      reason: 'checkout-failed',
      code: 'EMPTY_CART',
      cart: [],
      total: 0
    })
    expect(result.products.map(product => product.quantityAvailable)).toEqual([3, 2])
    expect(text()).toContain('Checkout failed: Your cart is empty')
    expect(prompter.position).toBe(1)
  })

  it('supports help and cart commands, ignores a blank entry, and loops after each', async () => {
    const products = makeProducts()
    const { output, text } = makeCollector()
    const prompter = scriptedPrompter([
      'help', '', 'cart', '1', '1', 'cart', 'quit'
    ])

    const result = await runShoppingCart({ products, output, prompter })

    expect(result.reason).toBe('quit')
    expect(result.total).toBe(1.5)
    expect(text()).toContain('Commands:')
    expect(text()).toContain('Please enter a product id or command.')
    expect(text()).toContain('Your cart is empty.')
    expect(text()).toContain('[1] Apple x 1: $1.50')
  })

  it('treats command names case-insensitively and trims whitespace', async () => {
    const products = makeProducts()
    const { output } = makeCollector()
    const prompter = scriptedPrompter(['  HeLp  ', '  QuIt '])

    const result = await runShoppingCart({ products, output, prompter })

    expect(result.reason).toBe('quit')
    expect(prompter.position).toBe(2)
  })

  it('returns an input-ended result when the prompter reports end of input', async () => {
    const products = makeProducts()
    const { output, text } = makeCollector()
    const prompter = scriptedPrompter([])

    const result = await runShoppingCart({ products, output, prompter })

    expect(result).toMatchObject({
      reason: 'input-ended',
      cart: [],
      total: 0
    })
    expect(result.products.map(product => product.quantityAvailable)).toEqual([3, 2])
    expect(text()).toContain('Input ended before checkout.')
  })

  it('works with a real readline interface and buffered stdin lines', async () => {
    const input = new PassThrough()
    const output = new PassThrough()
    let text = ''
    output.on('data', chunk => {
      text += chunk.toString()
    })

    const running = runShoppingCart({ input, output, products: makeProducts() })
    input.end('1\n2\n2\n1\ncheckout\n')
    const result = await running

    expect(result).toMatchObject({ reason: 'checkout', total: 5.25 })
    expect(result.products.map(product => product.quantityAvailable)).toEqual([1, 1])
    expect(text).toContain('Available products:')
    expect(text).toContain('Checkout complete. Receipt:')
    expect(text).toContain('Cart total: $5.25')
  })

  it('handles a real readline interface closing before the first answer', async () => {
    const input = new PassThrough()
    const output = new PassThrough()
    let text = ''
    output.on('data', chunk => {
      text += chunk.toString()
    })

    const running = runShoppingCart({ input, output, products: makeProducts() })
    input.end()
    const result = await running

    expect(result.reason).toBe('input-ended')
    expect(text).toContain('Input ended before checkout.')
  })
})
