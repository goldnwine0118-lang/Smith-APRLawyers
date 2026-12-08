// A valid JSON document is not necessarily a valid request object.
export async function readJsonObject(req) {
  try {
    const value = await req.json()
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch {
    return null
  }
}
