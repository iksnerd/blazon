export class InvalidValue extends Error {}

export function fail(message: string): never {
  throw new InvalidValue(message);
}
