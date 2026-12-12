import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runAuthRequest } from '../src/auth-feedback.js'

const unavailable = 'Layanan akun Smith belum dapat dihubungi. Coba lagi beberapa saat.'

test('handles Safari and other browser transport errors', async () => {
  for (const message of ['Load failed', 'Failed to fetch', 'NetworkError when attempting to fetch resource.']) {
    assert.equal(await runAuthRequest(async () => { throw new TypeError(message) }), unavailable)
  }
})

test('handles SDK retryable and gateway failures returned as errors', async () => {
  for (const error of [{ name: 'AuthRetryableFetchError' }, { status: 502 }, { status: 503 }, { status: 504 }]) {
    assert.equal(await runAuthRequest(async () => ({ error })), unavailable)
  }
})

test('keeps credential rejection distinct from unavailability', async () => {
  const error = { status: 400, code: 'invalid_credentials', message: 'Invalid login credentials' }
  assert.equal(await runAuthRequest(async () => ({ error })), error.message)
})

test('does not expose unexpected thrown implementation details', async () => {
  assert.equal(await runAuthRequest(() => { throw new Error('internal detail') }), 'Permintaan akun tidak berhasil. Coba lagi.')
})

test('does not turn successful requests into failures', async () => {
  assert.equal(await runAuthRequest(async () => ({ error: null })), null)
})
