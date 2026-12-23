import { apiUrl } from '../utils/baseUrl'

export class ApiError extends Error {
  code?: string
  status: number
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

type ApiResponse<T> = {
  result: 'ok' | 'error'
  data: T & { message?: string; code?: string }
}

const TOKEN_KEY = 'sms_token'
const USER_KEY = 'sms_user'
export const SESSION_EXPIRED_EVENT = 'sms-session-expired'

export type AccessLevel = 'admin' | 'operator'

export type AuthUser = {
  id: number
  username: string
  first_name?: string
  last_name?: string
  full_name: string
  access_level: AccessLevel
}

export type PortalUser = {
  id: number
  username: string
  first_name: string
  last_name: string
  full_name: string
  access_level: AccessLevel
}

export type UserFormPayload = {
  first_name: string
  last_name: string
  username: string
  password: string
  access_level: AccessLevel
}

export type Branding = {
  org_name: string
  org_details: string
  logo_url: string
}

export type SmsSettings = {
  txt_sms_user_name_maktabsoft: string
  txt_sms_password_maktabsoft: string
  txt_sms_source_maktabsoft: string
  txt_sms_url_send_maktabsoft: string
}

export type PortalSettings = {
  institute: Branding
  sms: SmsSettings
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

export function setSession(token: string, user: AuthUser): void {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

async function parseResponse<T>(response: Response): Promise<T> {
  let payload: ApiResponse<T> | null = null
  try {
    payload = (await response.json()) as ApiResponse<T>
  } catch {
    throw new ApiError('پاسخ سرور قابل خواندن نیست.', response.status)
  }

  if (!response.ok || payload.result !== 'ok') {
    const message = payload.data?.message || 'خطایی رخ داد.'
    throw new ApiError(message, response.status, payload.data?.code)
  }
  return payload.data
}

function clientAuditHeaders(): Record<string, string> {
  if (typeof navigator === 'undefined') return {}
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  const screenSize =
    typeof screen !== 'undefined' ? `${screen.width}x${screen.height}` : ''
  return {
    'X-Client-Language': navigator.language || '',
    'X-Client-Timezone': timezone,
    'X-Client-Screen': screenSize,
    'X-Client-Platform': navigator.platform || '',
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  auth = true,
): Promise<T> {
  const headers = new Headers(options.headers)
  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (auth) {
    const token = getToken()
    if (token) headers.set('Authorization', 'Bearer ' + token)
  }
  const auditHeaders = clientAuditHeaders()
  for (const [name, value] of Object.entries(auditHeaders)) {
    if (value && !headers.has(name)) headers.set(name, value)
  }

  let response: Response
  try {
    response = await fetch(apiUrl(path), { ...options, headers })
  } catch {
    throw new ApiError('ارتباط با سرور برقرار نشد.', 0, 'unreachable')
  }

  if (response.status === 401 && auth) {
    clearSession()
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  }

  return parseResponse<T>(response)
}

export function fetchBranding(): Promise<Branding> {
  return apiRequest<Branding>('settings.php?action=branding', { method: 'GET' }, false)
}

export function loginRequest(username: string, password: string) {
  return apiRequest<{ token: string; user: AuthUser }>('login.php', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  }, false)
}

export function logoutRequest() {
  return apiRequest<{ message: string }>('logout.php', { method: 'POST' })
}

export function fetchMe() {
  return apiRequest<{ user: AuthUser; branding: Branding }>('me.php', { method: 'GET' })
}

export function fetchSettings() {
  return apiRequest<PortalSettings>('settings.php', { method: 'GET' })
}

export function saveInstituteSettings(form: FormData) {
  form.set('action', 'save_institute')
  return apiRequest<PortalSettings>('settings.php', { method: 'POST', body: form })
}

export function saveSmsSettings(payload: SmsSettings) {
  return apiRequest<PortalSettings>('settings.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'save_sms', ...payload }),
  })
}

export function fetchUsers() {
  return apiRequest<{ Rows: PortalUser[] }>('users.php?action=list', { method: 'GET' })
}

export function fetchUser(id: number) {
  return apiRequest<{ user: PortalUser }>('users.php?action=get&id=' + id, { method: 'GET' })
}

export function createUser(payload: UserFormPayload) {
  return apiRequest<{ message: string; user: PortalUser }>('users.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'insert', ...payload }),
  })
}

export function updateUser(id: number, payload: UserFormPayload) {
  return apiRequest<{ message: string; user: PortalUser }>('users.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'edit', id, ...payload }),
  })
}

export function deleteUsers(ids: number[]) {
  return apiRequest<{ message: string; deleted: number[] }>('users.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'delete', ids }),
  })
}

export type ContactGroup = {
  id: number
  name: string
  contact_count?: number
}

export type PhoneContact = {
  id: number
  group_id: number
  name: string
  phone: string
  title?: string
  description?: string
  group_name?: string
}

export type ContactPayload = {
  group_id: number
  name: string
  phone: string
  title?: string
  description?: string
}

export type SendSinglePayload = {
  recipient_name: string
  group_id: number
  recipient_phone: string
  message: string
}

export type SendSingleResult = {
  message: string
  provider_id: string
  recipient_name: string
  recipient_phone: string
  group_id: number
  group_name: string
  contact_exists: boolean
}

export function fetchContactGroups() {
  return apiRequest<{ groups: ContactGroup[] }>('contacts.php?action=groups', { method: 'GET' })
}

export function fetchContacts(groupId: number) {
  return apiRequest<{ group: ContactGroup; contacts: PhoneContact[] }>(
    'contacts.php?action=list&group_id=' + groupId,
    { method: 'GET' },
  )
}

export function createContactGroup(name: string) {
  return apiRequest<{ message: string; group: ContactGroup; groups: ContactGroup[] }>('contacts.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'insert_group', name }),
  })
}

export function renameContactGroup(id: number, name: string) {
  return apiRequest<{ message: string; group: ContactGroup; groups: ContactGroup[] }>('contacts.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'rename_group', id, name }),
  })
}

export function deleteContactGroup(id: number) {
  return apiRequest<{ message: string; groups: ContactGroup[] }>('contacts.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'delete_group', id }),
  })
}

export function createContact(payload: ContactPayload) {
  return apiRequest<{ message: string; contact: PhoneContact }>('contacts.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'insert', ...payload }),
  })
}

export function updateContact(id: number, payload: ContactPayload) {
  return apiRequest<{ message: string; contact: PhoneContact }>('contacts.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'edit', id, ...payload }),
  })
}

export function deleteContact(id: number) {
  return apiRequest<{ message: string; deleted: number }>('contacts.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'delete', id }),
  })
}

export function sendSingleSms(payload: SendSinglePayload) {
  return apiRequest<SendSingleResult>('sms.php', {
    method: 'POST',
    body: JSON.stringify({ action: 'send_single', ...payload }),
  })
}

export type SmsLog = {
  id: number
  recipient_name: string
  recipient_phone: string
  group_id: number | null
  group_name: string
  message: string
  status: 'sent' | 'failed' | string
  provider_id: string
  error_message: string
  sender_name: string
  created_at: string
}

export function fetchSmsLogs() {
  return apiRequest<{ logs: SmsLog[] }>('sms.php?action=list', { method: 'GET' })
}

export type ActivityUserAgentInfo = {
  raw?: string
  browser?: { name?: string; version?: string }
  os?: { name?: string; version?: string }
  device?: { type?: string }
  accept_language?: string
  client_hints?: { ua?: string; platform?: string; mobile?: string }
  client?: {
    language?: string
    timezone?: string
    screen?: string
    platform?: string
  }
}

export type ActivityLog = {
  id: number
  user_id: number | null
  username: string
  full_name: string
  action: string
  action_label: string
  entity_type: string
  entity_id: number | null
  description: string
  ip_address: string
  user_agent_info?: ActivityUserAgentInfo
  user_agent_raw?: string
  browser_name?: string
  browser_version?: string
  os_name?: string
  os_version?: string
  device_type?: string
  accept_language?: string
  client_language?: string
  client_timezone?: string
  client_screen?: string
  client_platform?: string
  created_at: string
}

export function fetchActivityLogs() {
  return apiRequest<{ logs: ActivityLog[] }>('activity.php?action=list', { method: 'GET' })
}

export function accessLevelLabel(level: AccessLevel | string | undefined): string {
  return level === 'admin' ? 'مدیر' : 'اپراتور'
}

export function isAdminUser(user: AuthUser | null | undefined): boolean {
  return user?.access_level === 'admin'
}
