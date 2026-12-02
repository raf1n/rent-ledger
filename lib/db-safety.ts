export function seedRefusalReason(url: string): string | null {
  if (url.startsWith('file:') || url === ':memory:') return null
  return 'Refusing to seed a non-local database. Pass --force if you really mean it.'
}
