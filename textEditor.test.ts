import { expect, test, mock } from 'bun:test'
import { account } from './src/api'
import { useTextEditor, textLimit } from './src/hooks/textEditor'

mock.module('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
const bytes = (s: string) => new TextEncoder().encode(s).buffer
const user = { username: '', useAuth: false }

test('only complete UTF-8 text with write access can be edited', () => {
  const editor = useTextEditor(() => {})
  account.value = { ...user, readOnly: true, permissions: [] }
  editor.decode(bytes('hello'), true)
  expect(editor.editable.value).toBe(false)
  account.value = { ...user, readOnly: false, permissions: ['upload'] }
  expect(editor.decode(bytes(''), true)).toBe(true)
  expect(editor.decode(bytes('a\0b'), true)).toBe(false)
  expect(editor.decode(new Uint8Array([255]).buffer, true)).toBe(false)
  expect(editor.decode(bytes('partial'), false)).toBe(false)
  expect(editor.editable.value).toBe(false)
})

test('save preserves BOM and CRLF and keeps the draft on conflict', async () => {
  account.value = { ...user, readOnly: false, permissions: ['upload'] }
  const originalFetch = globalThis.fetch
  const original = '\uFEFF中文\r\n'
  const saved = mock(() => {})
  const editor = useTextEditor(saved)
  const calls = []
  try {
    globalThis.fetch = async (_, init) => {
      calls.push(JSON.parse(String(init?.body)))
      return Response.json({}, { status: calls.length === 1 ? 409 : 200 })
    }
    editor.decode(bytes(original), true)
    editor.edit()
    expect(editor.dirty.value).toBe(false)
    editor.draft.value = '汉'.repeat(textLimit / 2)
    await editor.save('/a')
    expect(calls.length).toBe(0)
    editor.draft.value = '改\n'
    await editor.save('/a')
    expect(editor.error.value).toBe('textChanged')
    expect(editor.dirty.value).toBe(true)
    await editor.save('/a')
    expect(calls[1]).toEqual({ path: '/a', original, content: '\uFEFF改\r\n' })
    expect(saved).toHaveBeenCalledTimes(1)
    expect(editor.editing.value).toBe(false)
  } finally {
    globalThis.fetch = originalFetch
  }
})
