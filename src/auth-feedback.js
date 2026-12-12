const unavailable = 'Layanan akun Smith belum dapat dihubungi. Coba lagi beberapa saat.'
const failed = 'Permintaan akun tidak berhasil. Coba lagi.'

export function authErrorMessage(error) {
  const message = typeof error?.message === 'string' ? error.message.trim() : ''
  if (error?.name === 'AuthRetryableFetchError' ||
      [502, 503, 504].includes(error?.status) ||
      /^(?:load failed|failed to fetch|fetch failed|network request failed|networkerror when attempting to fetch resource\.?)$/i.test(message)) {
    return unavailable
  }
  return message || failed
}

export async function runAuthRequest(request) {
  let result
  try {
    result = await request()
  } catch (error) {
    const message = authErrorMessage(error)
    return message === unavailable ? message : failed
  }
  return result?.error ? authErrorMessage(result.error) : null
}
