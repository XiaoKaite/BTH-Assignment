import { addToCart, calculateCartTotal } from './cart.js'
import { checkout } from './checkout.js'
import { createPrompter, InputClosedError } from './askQuestion.js'
import { formatCart, formatMoney, formatProducts } from './format.js'
import { createProducts } from './products.js'

export const HELP_TEXT = [
  'Commands:',
  '  <product id>  add that product (you will then be asked for a quantity)',
  '  cart          show the current cart and total',
  '  checkout      pay for the cart, reduce stock, and finish',
  '  help          show these commands',
  '  quit          leave without checking out'
].join('\n')

function isInputClosed (error) {
  return error instanceof InputClosedError || error?.code === 'INPUT_CLOSED'
}

/**
 * Run the interactive shopping cart until checkout, quit, or end of input.
 *
 * All dependencies are injectable so that tests can script answers and capture
 * output without starting a real terminal.
 *
 * @param {object} options
 * @param {NodeJS.ReadableStream} [options.input]
 * @param {NodeJS.WritableStream} [options.output]
 * @param {Array<object>} [options.products]
 * @param {{ask: Function, close: Function}} [options.prompter]
 * @returns {Promise<object>} The final cart, stock levels, total and exit reason.
 */
export async function runShoppingCart ({
  input = process.stdin,
  output = process.stdout,
  products = createProducts(),
  prompter
} = {}) {
  let activeProducts = products
  let cart = []
  const io = prompter || createPrompter({ input, output })
  const write = message => output.write(`${message}\n`)

  write(formatProducts(activeProducts))
  write('')
  write(HELP_TEXT)

  try {
    while (true) {
      const answer = await io.ask('\nEnter product id or command: ')
      const command = answer.trim()
      const normalizedCommand = command.toLowerCase()

      if (command === '') {
        write('Please enter a product id or command.')
        continue
      }

      if (normalizedCommand === 'quit') {
        write('Goodbye! Your cart was not checked out.')
        return {
          reason: 'quit',
          cart,
          products: activeProducts,
          total: calculateCartTotal(cart)
        }
      }

      if (normalizedCommand === 'help') {
        write(HELP_TEXT)
        continue
      }

      if (normalizedCommand === 'cart') {
        write(formatCart(activeProducts, cart))
        continue
      }

      if (normalizedCommand === 'checkout') {
        const checkoutProducts = activeProducts
        const result = checkout(activeProducts, cart)

        if (!result.ok) {
          write(`Checkout failed: ${result.message}`)
          return {
            reason: 'checkout-failed',
            code: result.code,
            message: result.message,
            cart,
            products: activeProducts,
            total: calculateCartTotal(cart)
          }
        }

        write('Checkout complete. Receipt:')
        write(formatCart(checkoutProducts, result.purchasedItems))

        activeProducts = result.products
        cart = result.cart

        write('Updated stock:')
        write(formatProducts(activeProducts))
        return {
          reason: 'checkout',
          cart,
          products: activeProducts,
          total: result.total
        }
      }

      const quantityAnswer = await io.ask(`Quantity for product "${command}": `)
      const result = addToCart(activeProducts, cart, command, quantityAnswer)

      if (!result.ok) {
        write(`Could not add item: ${result.message}`)
        continue
      }

      cart = result.cart
      write(
        `Added ${result.product.name} x ${result.addedQuantity} (${formatMoney(result.item.totalPrice)}).`
      )
      write(`Cart total: ${formatMoney(result.total)}`)
    }
  } catch (error) {
    if (!isInputClosed(error)) {
      throw error
    }

    write('\nInput ended before checkout. Your cart was not checked out.')
    return {
      reason: 'input-ended',
      cart,
      products: activeProducts,
      total: calculateCartTotal(cart)
    }
  } finally {
    io.close()
  }
}
