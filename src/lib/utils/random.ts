export function randomInt(min: number, max: number): number {
  const low = Math.ceil(min)
  const high = Math.floor(max)

  return Math.floor(Math.random() * (high - low + 1)) + low
}

export function sample<T>(values: T[]): T {
  const index = randomInt(0, values.length - 1)

  return values[index]
}
