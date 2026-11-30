
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  getReportsSummary,
  type ReportsSummary,
} from '../services/api'
import './Reports.css'

const statusLabels: Record<string, string> = {
  open: 'Abiertos',
  in_progress: 'En progreso',
  resolved: 'Resueltos',
  closed: 'Cerrados',
}

const priorityLabels: Record<string, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
}

function Reports() {
  const { token } = useAuth()

  const [reports, setReports] = useState<ReportsSummary | null>(null)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReports = useCallback(async () => {
    if (!token) return

    setLoading(true)
    setError('')

    try {
      const data = await getReportsSummary(token, {
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      })

      setReports(data)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los reportes',
      )
    } finally {
      setLoading(false)
    }
  }, [token, startDate, endDate])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  const getMax = (values: number[]) => Math.max(...values, 1)

  const statusData = Object.entries(reports?.by_status ?? {})
  const priorityData = Object.entries(reports?.by_priority ?? {})

  const technicianMax = getMax(
    reports?.by_technician.map((item) => item.total) ?? [],
  )

  const clientMax = getMax(
    reports?.by_client.map((item) => item.total) ?? [],
  )

  const dailyMax = getMax(
    reports?.by_day.map((item) => item.total) ?? [],
  )

  if (loading && !reports) {
    return (
      <div className="reports-page">
        <div className="reports-loading">Cargando reportes...</div>
      </div>
    )
  }

  return (
    <div className="reports-page">
      <div className="reports-header">
        <div>
          <h1>Reportes</h1>
          <p>Estadísticas y rendimiento del soporte técnico</p>
        </div>
      </div>

      <section className="reports-filters">
        <div className="reports-filter-field">
          <label htmlFor="report-start-date">Fecha inicial</label>
          <input
            id="report-start-date"
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </div>

        <div className="reports-filter-field">
          <label htmlFor="report-end-date">Fecha final</label>
          <input
            id="report-end-date"
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </div>

        <button
          type="button"
          className="reports-clear-button"
          onClick={() => {
            setStartDate('')
            setEndDate('')
          }}
        >
          Limpiar filtros
        </button>
      </section>

      {error && <div className="reports-error">{error}</div>}

      {loading && reports && (
        <p className="reports-refreshing">Actualizando reportes...</p>
      )}

      {reports && (
        <>
          <section className="reports-stat-grid">
            <article className="report-stat-card">
              <span className="report-stat-label">Total de tickets</span>
              <strong>{reports.total}</strong>
              <span className="report-stat-detail">Registrados</span>
            </article>

            <article className="report-stat-card">
              <span className="report-stat-label">Abiertos</span>
              <strong>{reports.by_status.open ?? 0}</strong>
              <span className="report-stat-detail">Pendientes de atención</span>
            </article>

            <article className="report-stat-card">
              <span className="report-stat-label">En progreso</span>
              <strong>{reports.by_status.in_progress ?? 0}</strong>
              <span className="report-stat-detail">En atención</span>
            </article>

            <article className="report-stat-card">
              <span className="report-stat-label">Resueltos</span>
              <strong>{reports.by_status.resolved ?? 0}</strong>
              <span className="report-stat-detail">Solucionados</span>
            </article>

            <article className="report-stat-card">
              <span className="report-stat-label">Cerrados</span>
              <strong>{reports.by_status.closed ?? 0}</strong>
              <span className="report-stat-detail">Finalizados</span>
            </article>
          </section>

          <section className="reports-chart-grid">
            <article className="reports-panel">
              <div className="reports-panel-header">
                <h2>Tickets por estado</h2>
              </div>

              {statusData.length === 0 ? (
                <p className="reports-empty">No hay datos disponibles</p>
              ) : (
                <div className="reports-bars">
                  {statusData.map(([status, total]) => (
                    <div className="reports-bar-item" key={status}>
                      <div className="reports-bar-info">
                        <span>{statusLabels[status] ?? status}</span>
                        <strong>{total}</strong>
                      </div>
                      <div className="reports-bar-track">
                        <div
                          className={`reports-bar-fill status-${status}`}
                          style={{
                            width: `${(total / reports.total) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="reports-panel">
              <div className="reports-panel-header">
                <h2>Tickets por prioridad</h2>
              </div>

              {priorityData.length === 0 ? (
                <p className="reports-empty">No hay datos disponibles</p>
              ) : (
                <div className="reports-bars">
                  {priorityData.map(([priority, total]) => (
                    <div className="reports-bar-item" key={priority}>
                      <div className="reports-bar-info">
                        <span>{priorityLabels[priority] ?? priority}</span>
                        <strong>{total}</strong>
                      </div>
                      <div className="reports-bar-track">
                        <div
                          className={`reports-bar-fill priority-${priority}`}
                          style={{
                            width: `${(total / reports.total) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </section>

          <section className="reports-chart-grid">
            <article className="reports-panel">
              <div className="reports-panel-header">
                <h2>Tickets por técnico</h2>
              </div>

              {reports.by_technician.length === 0 ? (
                <p className="reports-empty">No hay datos disponibles</p>
              ) : (
                <div className="reports-bars">
                  {reports.by_technician.map((item) => (
                    <div
                      className="reports-bar-item"
                      key={item.technician_id ?? 'unassigned'}
                    >
                      <div className="reports-bar-info">
                        <span>{item.technician_name}</span>
                        <strong>{item.total}</strong>
                      </div>
                      <div className="reports-bar-track">
                        <div
                          className="reports-bar-fill technician-fill"
                          style={{
                            width: `${(item.total / technicianMax) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="reports-panel">
              <div className="reports-panel-header">
                <h2>Tickets por empresa</h2>
              </div>

              {reports.by_client.length === 0 ? (
                <p className="reports-empty">No hay datos disponibles</p>
              ) : (
                <div className="reports-bars">
                  {reports.by_client.map((item) => (
                    <div className="reports-bar-item" key={item.client_id}>
                      <div className="reports-bar-info">
                        <span>{item.client_name}</span>
                        <strong>{item.total}</strong>
                      </div>
                      <div className="reports-bar-track">
                        <div
                          className="reports-bar-fill client-fill"
                          style={{
                            width: `${(item.total / clientMax) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </section>

          <section className="reports-panel reports-daily-panel">
            <div className="reports-panel-header">
              <h2>Evolución diaria de tickets</h2>
              <span>{reports.by_day.length} días con actividad</span>
            </div>

            {reports.by_day.length === 0 ? (
              <p className="reports-empty">No hay actividad en este período</p>
            ) : (
              <div className="reports-daily-list">
                {reports.by_day.map((item) => (
                  <div className="reports-daily-item" key={item.date}>
                    <span>
                      {new Date(`${item.date}T00:00:00`).toLocaleDateString(
                        'es-HN',
                        {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        },
                      )}
                    </span>
                    <div className="reports-bar-track">
                      <div
                        className="reports-bar-fill daily-fill"
                        style={{
                          width: `${(item.total / dailyMax) * 100}%`,
                        }}
                      />
                    </div>
                    <strong>{item.total}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default Reports
