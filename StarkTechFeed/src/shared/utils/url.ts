const TRACKING_PARAMETERS =
  /^(utm_|fbclid$|gclid$|dclid$|mc_cid$|mc_eid$|ref$|ref_src$)/i

export const normalizeArticleUrl = (value: string): string | null => {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null

    url.protocol = 'https:'
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, '')
    url.port = ''
    url.hash = ''
    url.pathname = url.pathname.replace(/\/+$/, '') || '/'

    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_PARAMETERS.test(key)) url.searchParams.delete(key)
    }

    url.searchParams.sort()
    return url.toString()
  } catch {
    return null
  }
}

export const isHttpUrl = (value: string | null | undefined): value is string => {
  if (!value) return false
  try {
    const url = new URL(value.trim())
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}
