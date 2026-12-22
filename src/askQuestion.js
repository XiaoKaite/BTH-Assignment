import readline from 'node:readline'

export class InputClosedError extends Error {
  constructor () {
    super('Input closed before an answer was received.')
    this.name = 'InputClosedError'
    this.code = 'INPUT_CLOSED'
  }
}

/**
 * Wrap Node's readline module in a small promise-based interface.
 *
 * Answers are kept in a queue rather than read with rl.question(). This is
 * important when input is piped: readline may emit every line before the next
 * question is asked, while rl.question() would only listen for the next line.
 * End-of-input rejects a pending question instead of leaving the CLI waiting
 * forever.
 *
 * @param {{input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream}} streams
 * @returns {{ask: (query: string) => Promise<string>, close: () => void}}
 */
export function createPrompter ({
  input = process.stdin,
  output = process.stdout
} = {}) {
  const rl = readline.createInterface({ input, output })
  const answers = []
  const waiting = []
  let closed = false

  rl.on('line', line => {
    const pending = waiting.shift()
    if (pending) {
      pending.resolve(line)
    } else {
      answers.push(line)
    }
  })

  rl.on('SIGINT', () => {
    rl.close()
  })

  rl.once('close', () => {
    closed = true
    while (waiting.length > 0) {
      waiting.shift().reject(new InputClosedError())
    }
  })

  return {
    ask (query) {
      output.write(query)

      if (answers.length > 0) {
        return Promise.resolve(answers.shift())
      }

      if (closed) {
        return Promise.reject(new InputClosedError())
      }

      return new Promise((resolve, reject) => {
        waiting.push({ resolve, reject })
      })
    },

    close () {
      if (!closed) {
        rl.close()
      }
    }
  }
}
