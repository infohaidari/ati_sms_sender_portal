export function appBaseUrl(): string {
  return import.meta.env.BASE_URL || '/'
}

export function withBase(path: string): string {
  const base = appBaseUrl()
  const clean = path.replace(/^\/+/, '')
  return base + clean
}

export function routerBasename(): string {
  const base = appBaseUrl().replace(/\/+$/, '')
  return base === '' ? '' : base
}

export function apiUrl(path: string): string {
  const clean = path.replace(/^\/+/, '')
  if (import.meta.env.DEV) {
    return '/api/' + clean
  }
  return withBase('api/' + clean)
}
