const productCatalog = [
  {
    id: '1',
    name: 'Mechanical Keyboard',
    description: 'A compact keyboard with quiet tactile switches.',
    price: 89.99,
    quantityAvailable: 5
  },
  {
    id: '2',
    name: 'Wireless Mouse',
    description: 'An ergonomic mouse with a rechargeable battery.',
    price: 29.5,
    quantityAvailable: 8
  },
  {
    id: '3',
    name: 'USB-C Hub',
    description: 'A seven-port hub with HDMI and USB-C pass-through.',
    price: 39.99,
    quantityAvailable: 3
  },
  {
    id: '4',
    name: 'Laptop Stand',
    description: 'An adjustable aluminium stand for laptops up to 16 inches.',
    price: 24.75,
    quantityAvailable: 0
  }
]

/**
 * Return a new, mutable catalogue so each run and each test starts with the
 * same stock levels.
 *
 * @returns {Array<object>}
 */
export function createProducts () {
  return productCatalog.map(product => ({ ...product }))
}
