
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  getClients,
  createClient,
  updateClient,
  updateClientStatus,
  type Client,
} from '../services/api'
import './Clients.css'

export default function Clients() {
  const { token } = useAuth()

  const [clients, setClients] = useState<Client[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')

  async function loadClients() {
    if (!token) return

    try {
      setLoading(true)
      setError('')
      const data = await getClients(token)
      setClients(data)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las empresas',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadClients()
  }, [token])

  const filteredClients = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return clients.filter((client) =>
      [
        client.name,
        client.email ?? '',
        client.phone ?? '',
      ].some((value) => value.toLowerCase().includes(normalizedSearch)),
    )
  }, [clients, search])

  const activeClients = clients.filter((client) => client.is_active).length
  const inactiveClients = clients.length - activeClients

  function resetForm() {
    setName('')
    setEmail('')
    setPhone('')
    setEditingClient(null)
    setShowForm(false)
    setError('')
  }

  function openCreateForm() {
    resetForm()
    setShowForm(true)
  }

  function openEditForm(client: Client) {
    setEditingClient(client)
    setName(client.name)
    setEmail(client.email ?? '')
    setPhone(client.phone ?? '')
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!token) return

    if (!name.trim()) {
      setError('El nombre de la empresa es obligatorio')
      return
    }

    try {
      setSaving(true)
      setError('')
      setSuccess('')

      const data = {
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
      }

      if (editingClient) {
        await updateClient(token, editingClient.id, data)
        setSuccess('Empresa actualizada correctamente')
      } else {
        await createClient(token, data)
        setSuccess('Empresa registrada correctamente')
      }

      resetForm()
      await loadClients()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la empresa',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(client: Client) {
    if (!token) return

    const action = client.is_active ? 'desactivar' : 'activar'

    const confirmed = window.confirm(
      `¿Estás seguro de que deseas ${action} a ${client.name}?`,
    )

    if (!confirmed) return

    try {
      setError('')
      setSuccess('')

      const updatedClient = await updateClientStatus(token, client.id)

      setClients((currentClients) =>
        currentClients.map((item) =>
          item.id === client.id ? updatedClient : item,
        ),
      )

      setSuccess(
        `Empresa ${updatedClient.is_active ? 'activada' : 'desactivada'} correctamente`,
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cambiar el estado de la empresa',
      )
    }
  }

  return (
    <div className="clients-page">
      <div className="clients-page-heading">
        <div>
          <h2>Gestión de clientes</h2>
          <p>Administra las empresas registradas en Nexo TI.</p>
        </div>

        <button
          className="clients-add-button"
          onClick={openCreateForm}
        >
          + Nueva empresa
        </button>
      </div>

      <div className="clients-stats">
        <div className="clients-stat-card">
          <span>Total de empresas</span>
          <strong>{clients.length}</strong>
        </div>

        <div className="clients-stat-card active">
          <span>Empresas activas</span>
          <strong>{activeClients}</strong>
        </div>

        <div className="clients-stat-card inactive">
          <span>Empresas inactivas</span>
          <strong>{inactiveClients}</strong>
        </div>
      </div>

      {success && (
        <div className="clients-success">{success}</div>
      )}

      {showForm && (
        <section className="clients-form-card">
          <div className="clients-form-heading">
            <h3>
              {editingClient ? 'Editar empresa' : 'Registrar empresa'}
            </h3>
            <p>
              Introduce la información de la empresa.
            </p>
          </div>

          <form className="clients-form" onSubmit={handleSubmit}>
            <div className="clients-form-grid">
              <div className="clients-form-field">
                <label htmlFor="client-name">Nombre de la empresa</label>
                <input
                  id="client-name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ej. Empresa ABC"
                  minLength={2}
                  maxLength={150}
                  required
                />
              </div>

              <div className="clients-form-field">
                <label htmlFor="client-email">Correo electrónico</label>
                <input
                  id="client-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="contacto@empresa.com"
                  maxLength={255}
                />
              </div>

              <div className="clients-form-field">
                <label htmlFor="client-phone">Teléfono</label>
                <input
                  id="client-phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="99999999"
                  maxLength={30}
                />
              </div>
            </div>

            {error && (
              <div className="clients-message clients-error">
                {error}
              </div>
            )}

            <div className="clients-form-actions">
              <button
                className="clients-submit-button"
                type="submit"
                disabled={saving}
              >
                {saving
                  ? 'Guardando...'
                  : editingClient
                    ? 'Guardar cambios'
                    : 'Registrar empresa'}
              </button>

              <button
                className="clients-cancel-button"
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
        <div className="clients-message clients-error">
          {error}
        </div>
      )}

      <section className="clients-toolbar">
        <div className="clients-search">
          <label htmlFor="client-search">Buscar empresas</label>
          <input
            id="client-search"
            type="search"
            placeholder="Nombre, correo o teléfono..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </section>

      <section className="clients-list-card">
        <div className="clients-list-heading">
          <h3>Empresas registradas</h3>
          <span>
            Mostrando {filteredClients.length} de {clients.length} empresas
          </span>
        </div>

        {loading ? (
          <div className="clients-message">
            Cargando empresas...
          </div>
        ) : filteredClients.length === 0 ? (
          <div className="clients-empty">
            {search
              ? 'No se encontraron empresas con esa búsqueda.'
              : 'Todavía no hay empresas registradas.'}
          </div>
        ) : (
          <div className="clients-table-container">
            <table className="clients-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Empresa</th>
                  <th>Correo electrónico</th>
                  <th>Teléfono</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {filteredClients.map((client) => (
                  <tr key={client.id}>
                    <td>#{client.id}</td>

                    <td className="clients-name">
                      {client.name}
                    </td>

                    <td>{client.email || 'No registrado'}</td>

                    <td>{client.phone || 'No registrado'}</td>

                    <td>
                      <span
                        className={`clients-status ${
                          client.is_active ? 'active' : 'inactive'
                        }`}
                      >
                        {client.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>

                    <td>
                      <div className="clients-actions">
                        <button
                          className="clients-edit-button"
                          onClick={() => openEditForm(client)}
                        >
                          Editar
                        </button>

                        <button
                          className={`clients-status-button ${
                            !client.is_active ? 'activate' : ''
                          }`}
                          onClick={() => void handleStatusChange(client)}
                        >
                          {client.is_active ? 'Desactivar' : 'Activar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
