import { runShoppingCart } from './cli.js'

try {
  await runShoppingCart()
} catch (error) {
  console.error(`Unexpected error: ${error.message}`)
  process.exitCode = 1
}
