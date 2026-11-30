
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  getHistory,
  type HistoryEvent,
} from '../services/api'
import './History.css'

const eventLabels: Record<string, string> = {
  created: 'Ticket creado',
  assigned: 'Técnico asignado',
  status_changed: 'Estado modificado',
}

const statusLabels: Record<string, string> = {
  open: 'Abierto',
  in_progress: 'En progreso',
  resolved: 'Resuelto',
  closed: 'Cerrado',
}

function formatValue(value: string | null): string {
  if (!value) return '—'

  return statusLabels[value] ?? value
}

function describeEvent(event: HistoryEvent): string {
  switch (event.event_type) {
    case 'created':
      return 'Creó el ticket'

    case 'assigned':
      return event.old_value
        ? `Cambió la asignación del técnico ID ${event.old_value} al técnico ID ${event.new_value}`
        : `Asignó el ticket al técnico ID ${event.new_value}`

    case 'status_changed':
      return `Cambió el estado de ${formatValue(event.old_value)} a ${formatValue(event.new_value)}`

    default:
      return eventLabels[event.event_type] ?? event.event_type
  }
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString('es-HN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function History() {
  const { token } = useAuth()

  const [events, setEvents] = useState<HistoryEvent[]>([])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [eventType, setEventType] = useState('')
  const [limit, setLimit] = useState('100')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadHistory = useCallback(async () => {
    if (!token) return

    setLoading(true)
    setError('')

    try {
      const data = await getHistory(token, {
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        event_type: eventType || undefined,
        limit: Number(limit),
      })

      setEvents(data)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el historial',
      )
    } finally {
      setLoading(false)
    }
  }, [token, startDate, endDate, eventType, limit])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const clearFilters = () => {
    setStartDate('')
    setEndDate('')
    setEventType('')
    setLimit('100')
  }

  return (
    <div className="history-page">
      <div className="history-header">
        <div>
          <h1>Historial de actividades</h1>
          <p>
            Registro de acciones realizadas en los tickets del sistema
          </p>
        </div>

        <div className="history-total">
          <strong>{events.length}</strong>
          <span>Actividades</span>
        </div>
      </div>

      <section className="history-filters">
        <div className="history-filter-field">
          <label htmlFor="history-start-date">Fecha inicial</label>
          <input
            id="history-start-date"
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </div>

        <div className="history-filter-field">
          <label htmlFor="history-end-date">Fecha final</label>
          <input
            id="history-end-date"
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </div>

        <div className="history-filter-field">
          <label htmlFor="history-event-type">Tipo de actividad</label>
          <select
            id="history-event-type"
            value={eventType}
            onChange={(event) => setEventType(event.target.value)}
          >
            <option value="">Todas las actividades</option>
            <option value="created">Ticket creado</option>
            <option value="assigned">Técnico asignado</option>
            <option value="status_changed">Estado modificado</option>
          </select>
        </div>

        <div className="history-filter-field">
          <label htmlFor="history-limit">Registros</label>
          <select
            id="history-limit"
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
          >
            <option value="25">25</option>
            <option value="50">50</option>
            <option value="100">100</option>
            <option value="200">200</option>
          </select>
        </div>

        <button
          type="button"
          className="history-clear-button"
          onClick={clearFilters}
        >
          Limpiar filtros
        </button>
      </section>

      {error && (
        <div className="history-error">
          {error}
        </div>
      )}

      <section className="history-panel">
        <div className="history-panel-header">
          <div>
            <h2>Actividad reciente</h2>
            <p>Eventos registrados en Nexo TI</p>
          </div>

          <button
            type="button"
            className="history-refresh-button"
            onClick={loadHistory}
            disabled={loading}
          >
            {loading ? 'Actualizando...' : 'Actualizar'}
          </button>
        </div>

        {loading ? (
          <div className="history-message">
            Cargando actividades...
          </div>
        ) : events.length === 0 ? (
          <div className="history-message">
            No se encontraron actividades para los filtros seleccionados.
          </div>
        ) : (
          <div className="history-list">
            {events.map((event) => (
              <article className="history-event" key={event.id}>
                <div className={`history-event-icon event-${event.event_type}`}>
                  {event.event_type === 'created'
                    ? '+'
                    : event.event_type === 'assigned'
                      ? '↗'
                      : '↻'}
                </div>

                <div className="history-event-content">
                  <div className="history-event-top">
                    <span className={`history-event-type type-${event.event_type}`}>
                      {eventLabels[event.event_type] ?? event.event_type}
                    </span>

                    <time>{formatDate(event.created_at)}</time>
                  </div>

                  <p className="history-event-description">
                    <strong>{event.actor_name}</strong>{' '}
                    {describeEvent(event).toLowerCase()}
                  </p>

                  <div className="history-event-details">
                    <span>
                      <strong>Ticket #{event.ticket_id}:</strong>{' '}
                      {event.ticket_title}
                    </span>

                    <span>
                      <strong>Empresa:</strong> {event.client_name}
                    </span>
                  </div>

                  {(event.old_value || event.new_value) && (
                    <div className="history-event-values">
                      {event.old_value && (
                        <span>
                          Anterior: {formatValue(event.old_value)}
                        </span>
                      )}

                      {event.new_value && (
                        <span>
                          Nuevo: {formatValue(event.new_value)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default History
