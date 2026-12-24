import { shallowRef } from 'vue'
export type Permission = 'mkdir' | 'upload' | 'move' | 'copy' | 'rename' | 'delete'
export type Session = { username: string; permissions: Permission[]; readOnly: boolean; useAuth: boolean }
export const account = shallowRef<Session>()
export function can(op: Permission) {
  return account.value?.permissions.includes(op) ?? false
}
export function identity() {
  return encodeURIComponent('user=' + (account.value?.username ?? ''))
}
export class ApiError extends Error {
  constructor(public status: number) {
    super(String(status))
  }
}
export function fail(status: number) {
  if (status === 401) window.dispatchEvent(new Event('session-expired'))
  return new ApiError(status)
}
export function message(err: unknown) {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400:
        return 'invalid'
      case 401:
        return 'expired'
      case 403:
        return 'denied'
      case 404:
        return 'missing'
      case 409:
        return 'conflict'
      case 413:
        return 'tooLarge'
    }
  }
  return 'failed'
}
export async function request<T = void>(op: string, data?: unknown): Promise<T> {
  const response = await fetch('/api/' + op, {
    method: data === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Sharer-User': identity() },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw op === 'login' ? new ApiError(response.status) : fail(response.status)
  return response.json()
}
export function fileURL(op: 'download' | 'preview' | 'raw', path: string) {
  return '/api/' + op + '?' + new URLSearchParams({ path })
}
export function download(path: string, files: string[]) {
  if (files.length === 1) {
    const link = document.createElement('a')
    link.href = fileURL('download', path + (path === '/' ? '' : '/') + files[0])
    link.download = ''
    link.click()
    return
  }
  // A form keeps the selection out of the URL and streams the ZIP to disk.
  const form = document.createElement('form')
  form.method = 'post'
  form.action = '/api/multidownload'
  const data = document.createElement('input')
  data.type = 'hidden'
  data.name = 'data'
  data.value = JSON.stringify({ path, files })
  form.append(data)
  document.body.append(form)
  form.submit()
  form.remove()
}
