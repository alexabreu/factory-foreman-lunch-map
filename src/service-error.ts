/** Travel-mode lookup wraps the SDK request error inside another error. */
export function httpStatus(error: unknown): number | undefined {
  type Details = { httpStatus?: number; raw?: { code?: number }; error?: { details?: Details } }
  const outer = (error as { details?: Details } | null)?.details
  const details = outer?.error?.details ?? outer
  return details?.raw?.code ?? details?.httpStatus
}

export function serviceError(error: unknown): Error {
  const status = httpStatus(error)
  if (status === 401 || status === 498 || status === 499) {
    return new Error('Your ArcGIS sign-in has expired or isn’t valid. Sign out and sign in again.')
  }
  if (error instanceof Error) return error
  const message = (error as { message?: unknown } | null)?.message
  return new Error(typeof message === 'string' ? message : String(error))
}
