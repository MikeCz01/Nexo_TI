
const API_URL = 'http://127.0.0.1:8000'

export interface LoginResponse {
  access_token: string
  token_type: string
}

export interface UserProfile {
  id: number
  client_id: number | null
  role_id: number
  full_name: string
  email: string
  is_active: boolean
}

export interface TicketStatistics {
  total: number
  open: number
  in_progress: number
  resolved: number
  closed: number
  unassigned: number
  priority: {
    low: number
    medium: number
    high: number
  }
}

export interface Ticket {
  id: number
  client_id: number
  created_by: number
  assigned_to: number | null
  technician_name: string | null
  title: string
  description: string
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  priority: 'low' | 'medium' | 'high'
  created_at: string
  updated_at: string
}

export interface TicketEvent {
  id: number
  ticket_id: number
  actor_id: number
  event_type: string
  old_value: string | null
  new_value: string | null
  created_at: string
}
// Tipos para el historial global de actividades
export interface HistoryEvent {
  id: number
  ticket_id: number
  ticket_title: string
  client_name: string
  actor_id: number
  actor_name: string
  event_type: 'created' | 'assigned' | 'status_changed'
  old_value: string | null
  new_value: string | null
  created_at: string
}

export interface HistoryFilters {
  start_date?: string
  end_date?: string
  event_type?: string
  limit?: number
}
// Tipos para las operaciones de tickets
export type TicketCreate = {
  title: string
  description: string
  priority: Ticket['priority']
}

export type TicketAssignment = {
  technician_id: number
}

export type TicketStatusUpdate = {
  status: Ticket['status']
}

// Iniciar sesión y obtener el token JWT
export async function login(
  email: string,
  password: string,
): Promise<LoginResponse> {
  const formData = new URLSearchParams()

  formData.append('username', email)
  formData.append('password', password)

  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formData,
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo iniciar sesión')
  }

  return response.json()
}

// Obtener el perfil del usuario autenticado
export async function getProfile(
  token: string,
): Promise<UserProfile> {
  const response = await fetch(`${API_URL}/profile/me`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new Error('No se pudo obtener el perfil del usuario')
  }

  return response.json()
}

// Obtener la lista de técnicos activos
export async function getTechnicians(
  token: string,
): Promise<UserProfile[]> {
  const response = await fetch(`${API_URL}/users/technicians`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(
      error.detail || 'No se pudieron obtener los técnicos',
    )
  }

  return response.json()
}

// Obtener estadísticas de tickets del usuario autenticado
export async function getTicketStatistics(
  token: string,
): Promise<TicketStatistics> {
  const response = await fetch(`${API_URL}/tickets/stats/summary`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new Error('No se pudieron obtener las estadísticas de tickets')
  }

  return response.json()
}

// Obtener tickets del usuario autenticado
export async function getTickets(
  token: string,
): Promise<Ticket[]> {
  const response = await fetch(`${API_URL}/tickets/`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new Error('No se pudieron obtener los tickets')
  }

  return response.json()
}

// Obtener los detalles de un ticket específico
export async function getTicketById(
  token: string,
  ticketId: number,
): Promise<Ticket> {
  const response = await fetch(`${API_URL}/tickets/${ticketId}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new Error('No se pudieron obtener los detalles del ticket')
  }

  return response.json()
}

// Obtener el historial de un ticket
export async function getTicketHistory(
  token: string,
  ticketId: number,
): Promise<TicketEvent[]> {
  const response = await fetch(`${API_URL}/tickets/${ticketId}/history`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new Error('No se pudo obtener el historial del ticket')
  }

  return response.json()
}

// Crear un nuevo ticket
export async function createTicket(
  token: string,
  data: TicketCreate,
): Promise<Ticket> {
  const response = await fetch(`${API_URL}/tickets/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo crear el ticket')
  }

  return response.json()
}

// Asignar un técnico a un ticket
export async function assignTicket(
  token: string,
  ticketId: number,
  technicianId: number,
): Promise<Ticket> {
  const response = await fetch(`${API_URL}/tickets/${ticketId}/assign`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      technician_id: technicianId,
    }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo asignar el técnico')
  }

  return response.json()
}

// Actualizar el estado de un ticket
export async function updateTicketStatus(
  token: string,
  ticketId: number,
  status: Ticket['status'],
): Promise<Ticket> {
  const response = await fetch(`${API_URL}/tickets/${ticketId}/status`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo actualizar el estado')
  }

  return response.json()
}

// Tipos para la administración de clientes
export interface Client {
  id: number
  name: string
  email: string | null
  phone: string | null
  is_active: boolean
  created_at: string
}

export type ClientCreate = {
  name: string
  email: string | null
  phone: string | null
}

export type ClientUpdate = {
  name?: string
  email?: string | null
  phone?: string | null
}

// Obtener todos los clientes
export async function getClients(token: string): Promise<Client[]> {
  const response = await fetch(`${API_URL}/clients/`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudieron obtener los clientes')
  }

  return response.json()
}

// Crear un cliente
export async function createClient(
  token: string,
  data: ClientCreate,
): Promise<Client> {
  const response = await fetch(`${API_URL}/clients/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo crear el cliente')
  }

  return response.json()
}

// Actualizar un cliente
export async function updateClient(
  token: string,
  clientId: number,
  data: ClientUpdate,
): Promise<Client> {
  const response = await fetch(`${API_URL}/clients/${clientId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo actualizar el cliente')
  }

  return response.json()
}

// Activar o desactivar un cliente
export async function updateClientStatus(
  token: string,
  clientId: number,
): Promise<Client> {
  const response = await fetch(
    `${API_URL}/clients/${clientId}/status`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  )

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo cambiar el estado del cliente')
  }

  return response.json()
}


// Tipos para la administración de usuarios
export type ManagedUser = UserProfile

export type UserAdminCreate = {
  full_name: string
  email: string
  password: string
  role_id: number
  client_id: number | null
}

export type UserAdminUpdate = {
  full_name?: string
  email?: string
  role_id?: number
  client_id?: number | null
}

// Obtener todos los usuarios
export async function getUsers(
  token: string,
): Promise<ManagedUser[]> {
  const response = await fetch(`${API_URL}/users/`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudieron obtener los usuarios')
  }

  return response.json()
}

// Crear un usuario
export async function createUser(
  token: string,
  data: UserAdminCreate,
): Promise<ManagedUser> {
  const response = await fetch(`${API_URL}/users/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo crear el usuario')
  }

  return response.json()
}

// Editar un usuario
export async function updateUser(
  token: string,
  userId: number,
  data: UserAdminUpdate,
): Promise<ManagedUser> {
  const response = await fetch(`${API_URL}/users/${userId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo actualizar el usuario')
  }

  return response.json()
}

// Activar o desactivar un usuario
export async function updateUserStatus(
  token: string,
  userId: number,
): Promise<ManagedUser> {
  const response = await fetch(`${API_URL}/users/${userId}/status`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo cambiar el estado del usuario')
  }

  return response.json()
}

// Tipos para el módulo de reportes
export interface ReportsSummary {
  total: number
  by_status: Record<string, number>
  by_priority: Record<string, number>
  by_technician: {
    technician_id: number | null
    technician_name: string
    total: number
  }[]
  by_client: {
    client_id: number
    client_name: string
    total: number
  }[]
  by_day: {
    date: string
    total: number
  }[]
  filters: {
    start_date: string | null
    end_date: string | null
  }
}

// Filtros para consultar reportes
export interface ReportsFilters {
  start_date?: string
  end_date?: string
}

// Obtener estadísticas generales de reportes
export async function getReportsSummary(
  token: string,
  filters: ReportsFilters = {},
): Promise<ReportsSummary> {
  const params = new URLSearchParams()

  if (filters.start_date) {
    params.append('start_date', filters.start_date)
  }

  if (filters.end_date) {
    params.append('end_date', filters.end_date)
  }

  const queryString = params.toString()
  const url = `${API_URL}/reports/summary${queryString ? `?${queryString}` : ''}`

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudieron obtener los reportes')
  }

  return response.json()
}

// Obtener el historial global de actividades
export async function getHistory(
  token: string,
  filters: HistoryFilters = {},
): Promise<HistoryEvent[]> {
  const params = new URLSearchParams()

  if (filters.start_date) {
    params.append('start_date', filters.start_date)
  }

  if (filters.end_date) {
    params.append('end_date', filters.end_date)
  }

  if (filters.event_type) {
    params.append('event_type', filters.event_type)
  }

  if (filters.limit !== undefined) {
    params.append('limit', String(filters.limit))
  }

  const queryString = params.toString()
  const url = `${API_URL}/history/${queryString ? `?${queryString}` : ''}`

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'No se pudo obtener el historial')
  }

  return response.json()
}
