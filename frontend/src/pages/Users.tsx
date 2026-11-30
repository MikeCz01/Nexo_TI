
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  getUsers,
  getClients,
  createUser,
  updateUser,
  updateUserStatus,
  type UserProfile,
  type Client,
} from '../services/api'
import './Users.css'

const roles = [
  { id: 1, name: 'admin', label: 'Administrador' },
  { id: 2, name: 'supervisor', label: 'Supervisor' },
  { id: 3, name: 'technician', label: 'Técnico' },
  { id: 4, name: 'client', label: 'Cliente' },
]

function getRoleName(roleId: number) {
  return roles.find((role) => role.id === roleId)?.label ?? 'Desconocido'
}

export default function Users() {
  const { token, user: currentUser } = useAuth()

  const [users, setUsers] = useState<UserProfile[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [roleId, setRoleId] = useState(3)
  const [clientId, setClientId] = useState('')

  const isAdmin = currentUser?.role_id === 1
  const isSupervisor = currentUser?.role_id === 2

  async function loadData() {
    if (!token) return

    try {
      setLoading(true)
      setError('')

      const [usersData, clientsData] = await Promise.all([
        getUsers(token),
        getClients(token),
      ])

      setUsers(usersData)
      setClients(clientsData)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los usuarios',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [token])

  const filteredUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return users.filter((item) => {
      const clientName =
        clients.find((client) => client.id === item.client_id)?.name ?? ''

      return [
        item.full_name,
        item.email,
        getRoleName(item.role_id),
        clientName,
      ].some((value) => value.toLowerCase().includes(normalizedSearch))
    })
  }, [users, clients, search])

  const activeUsers = users.filter((item) => item.is_active).length
  const inactiveUsers = users.length - activeUsers

  function canManageUser(target: UserProfile) {
    if (isAdmin) return true

    if (isSupervisor) {
      return target.role_id !== 1 && target.role_id !== 2
    }

    return false
  }

  function availableRoles() {
    return isAdmin
      ? roles
      : roles.filter((role) => role.id === 3 || role.id === 4)
  }

  function resetForm() {
    setFullName('')
    setEmail('')
    setPassword('')
    setRoleId(3)
    setClientId('')
    setEditingUser(null)
    setShowForm(false)
    setError('')
  }

  function openCreateForm() {
    resetForm()
    setSuccess('')
    setShowForm(true)
  }

  function openEditForm(target: UserProfile) {
    if (!canManageUser(target)) return

    setEditingUser(target)
    setFullName(target.full_name)
    setEmail(target.email)
    setPassword('')
    setRoleId(target.role_id)
    setClientId(target.client_id?.toString() ?? '')
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!token) return

    if (fullName.trim().length < 2) {
      setError('El nombre debe tener al menos 2 caracteres')
      return
    }

    if (roleId === 4 && !clientId) {
      setError('Debes seleccionar una empresa para el usuario cliente')
      return
    }

    if (!editingUser && password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres')
      return
    }

    try {
      setSaving(true)
      setError('')
      setSuccess('')

      const selectedClientId =
        roleId === 4 ? Number(clientId) : null

      if (editingUser) {
        const data = {
          full_name: fullName.trim(),
          email: email.trim(),
          role_id: roleId,
          client_id: selectedClientId,
        }

        await updateUser(token, editingUser.id, data)
        setSuccess('Usuario actualizado correctamente')
      } else {
        await createUser(token, {
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          role_id: roleId,
          client_id: selectedClientId,
        })

        setSuccess('Usuario creado correctamente')
      }

      resetForm()
      await loadData()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el usuario',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(target: UserProfile) {
    if (!token || !canManageUser(target)) return

    if (target.id === currentUser?.id && target.is_active) {
      setError('No puedes desactivar tu propia cuenta')
      return
    }

    const action = target.is_active ? 'desactivar' : 'activar'

    const confirmed = window.confirm(
      `¿Estás seguro de que deseas ${action} a ${target.full_name}?`,
    )

    if (!confirmed) return

    try {
      setError('')
      setSuccess('')

      const updatedUser = await updateUserStatus(token, target.id)

      setUsers((currentUsers) =>
        currentUsers.map((item) =>
          item.id === target.id ? updatedUser : item,
        ),
      )

      setSuccess(
        `Usuario ${updatedUser.is_active ? 'activado' : 'desactivado'} correctamente`,
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cambiar el estado del usuario',
      )
    }
  }

  return (
    <div className="users-page">
      <div className="users-page-heading">
        <div>
          <h2>Administración de usuarios</h2>
          <p>Administra las cuentas y permisos de Nexo TI.</p>
        </div>

        <button
          className="users-add-button"
          onClick={openCreateForm}
        >
          + Nuevo usuario
        </button>
      </div>

      <div className="users-stats">
        <div className="users-stat-card">
          <span>Total de usuarios</span>
          <strong>{users.length}</strong>
        </div>

        <div className="users-stat-card active">
          <span>Usuarios activos</span>
          <strong>{activeUsers}</strong>
        </div>

        <div className="users-stat-card inactive">
          <span>Usuarios inactivos</span>
          <strong>{inactiveUsers}</strong>
        </div>
      </div>

      {success && (
        <div className="users-success">{success}</div>
      )}

      {showForm && (
        <section className="users-form-card">
          <div className="users-form-heading">
            <h3>
              {editingUser ? 'Editar usuario' : 'Registrar usuario'}
            </h3>
            <p>
              Introduce los datos de la cuenta y asigna su rol.
            </p>
          </div>

          <form className="users-form" onSubmit={handleSubmit}>
            <div className="users-form-grid">
              <div className="users-form-field">
                <label htmlFor="user-name">Nombre completo</label>
                <input
                  id="user-name"
                  type="text"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Nombre del usuario"
                  minLength={2}
                  maxLength={150}
                  required
                />
              </div>

              <div className="users-form-field">
                <label htmlFor="user-email">Correo electrónico</label>
                <input
                  id="user-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="usuario@empresa.com"
                  maxLength={255}
                  required
                />
              </div>

              {!editingUser && (
                <div className="users-form-field">
                  <label htmlFor="user-password">Contraseña</label>
                  <input
                    id="user-password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    minLength={8}
                    maxLength={128}
                    required
                  />
                </div>
              )}

              <div className="users-form-field">
                <label htmlFor="user-role">Rol del usuario</label>
                <select
                  id="user-role"
                  value={roleId}
                  onChange={(event) => {
                    const newRole = Number(event.target.value)
                    setRoleId(newRole)

                    if (newRole !== 4) {
                      setClientId('')
                    }
                  }}
                >
                  {availableRoles().map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </div>

              {roleId === 4 && (
                <div className="users-form-field">
                  <label htmlFor="user-client">Empresa asociada</label>
                  <select
                    id="user-client"
                    value={clientId}
                    onChange={(event) => setClientId(event.target.value)}
                    required
                  >
                    <option value="">Seleccionar empresa</option>
                    {clients
                      .filter((client) => client.is_active)
                      .map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>

            {error && (
              <div className="users-message users-error">
                {error}
              </div>
            )}

            <div className="users-form-actions">
              <button
                className="users-submit-button"
                type="submit"
                disabled={saving}
              >
                {saving
                  ? 'Guardando...'
                  : editingUser
                    ? 'Guardar cambios'
                    : 'Registrar usuario'}
              </button>

              <button
                className="users-cancel-button"
                type="button"
                onClick={resetForm}
                disabled={saving}
              >
                Cancelar
              </button>
            </div>
          </form>
        </section>
      )}

      {error && !showForm && (
        <div className="users-message users-error">
          {error}
        </div>
      )}

      <section className="users-toolbar">
        <div className="users-search">
          <label htmlFor="user-search">Buscar usuarios</label>
          <input
            id="user-search"
            type="search"
            placeholder="Nombre, correo, rol o empresa..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </section>

      <section className="users-list-card">
        <div className="users-list-heading">
          <h3>Usuarios registrados</h3>
          <span>
            Mostrando {filteredUsers.length} de {users.length} usuarios
          </span>
        </div>

        {loading ? (
          <div className="users-message">
            Cargando usuarios...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="users-empty">
            {search
              ? 'No se encontraron usuarios con esa búsqueda.'
              : 'Todavía no hay usuarios registrados.'}
          </div>
        ) : (
          <div className="users-table-container">
            <table className="users-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Usuario</th>
                  <th>Correo electrónico</th>
                  <th>Rol</th>
                  <th>Empresa</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((item) => {
                  const clientName =
                    clients.find(
                      (client) => client.id === item.client_id,
                    )?.name ?? 'No aplica'

                  const manageable = canManageUser(item)

                  return (
                    <tr key={item.id}>
                      <td>#{item.id}</td>

                      <td className="users-name">
                        {item.full_name}
                      </td>

                      <td>{item.email}</td>

                      <td>
                        <span className={`users-role role-${item.role_id}`}>
                          {getRoleName(item.role_id)}
                        </span>
                      </td>

                      <td>{clientName}</td>

                      <td>
                        <span
                          className={`users-status ${
                            item.is_active ? 'active' : 'inactive'
                          }`}
                        >
                          {item.is_active ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>

                      <td>
                        <div className="users-actions">
                          {manageable && (
                            <>
                              <button
                                className="users-edit-button"
                                onClick={() => openEditForm(item)}
                              >
                                Editar
                              </button>

                              <button
                                className={`users-status-button ${
                                  !item.is_active ? 'activate' : ''
                                }`}
                                onClick={() => void handleStatusChange(item)}
                              >
                                {item.is_active ? 'Desactivar' : 'Activar'}
                              </button>
                            </>
                          )}

                          {!manageable && (
                            <span className="users-no-actions">
                              Sin permisos
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
