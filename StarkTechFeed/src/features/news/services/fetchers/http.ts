const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504])

const delay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

export const fetchWithTimeout = async (
  url: string,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<Response> => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      ...init,
      signal: init.signal ?? controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

export const fetchTextWithRetry = async (
  url: string,
  attempts = 3,
): Promise<string> => {
  let lastError: unknown = null
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetchWithTimeout(url, {
        headers: { Accept: 'application/rss+xml, application/xml, text/xml, */*' },
      })
      if (!response.ok) {
        if (RETRYABLE_STATUS.has(response.status) && attempt < attempts) {
          await delay(500 * 2 ** (attempt - 1))
          continue
        }
        throw new Error(`Request failed with status ${response.status}`)
      }
      return await response.text()
    } catch (error) {
      lastError = error
      if (attempt < attempts) {
        await delay(500 * 2 ** (attempt - 1))
        continue
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(`Could not fetch ${url}`)
}

export const fetchJsonWithRetry = async (url: string): Promise<unknown> => {
  const text = await fetchTextWithRetry(url)
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new Error(`The response from ${new URL(url).hostname} is not JSON`)
  }
}
