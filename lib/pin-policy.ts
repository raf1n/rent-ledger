export const RECOMMENDED_PIN_LENGTH = 8

export function isWeakPin(pin: string): boolean {
  return pin.length > 0 && pin.length < RECOMMENDED_PIN_LENGTH
}
