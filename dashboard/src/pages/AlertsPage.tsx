import { useState, useEffect } from 'react'
import { fetchActiveAlerts, broadcastAlert, type Alert } from '../api/client'
import { Megaphone, Send, AlertTriangle, ShieldAlert } from 'lucide-react'

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [loading, setLoading] = useState(true)

  // Form State
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [severity, setSeverity] = useState('HIGH')
  const [disasterType, setDisasterType] = useState('general')

  useEffect(() => {
    loadAlerts()
  }, [])

  const loadAlerts = async () => {
    try {
      const res = await fetchActiveAlerts()
      setAlerts(res.data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title || !message) return

    try {
      await broadcastAlert({
        title,
        message,
        severity,
        disaster_type: disasterType,
        broadcast_by: 'AuthorityHQ',
      })
      setTitle('')
      setMessage('')
      loadAlerts()
      alert('Alert Broadcasted Successfully! Translated versions are being generated and sent.')
    } catch (err) {
      console.error('Failed to broadcast', err)
      alert('Failed to broadcast alert.')
    }
  }

  return (
    <div className="p-8 w-full max-w-7xl mx-auto space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Megaphone className="w-8 h-8 text-red-600" /> Emergency Alerts
          </h1>
          <p className="text-slate-500 mt-1">Broadcast real-time multilingual alerts to citizens</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Composer */}
        <div className="lg:col-span-1 bg-white border border-slate-200 shadow-sm rounded-xl p-6">
          <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
            <Send className="w-5 h-5 text-blue-600"/> Compose Alert
          </h2>
          <form onSubmit={handleBroadcast} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Alert Title</label>
              <input 
                required
                type="text" 
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., Immediate Flood Warning"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Disaster Type</label>
                <select 
                  value={disasterType}
                  onChange={e => setDisasterType(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="flood">Flood</option>
                  <option value="earthquake">Earthquake</option>
                  <option value="fire">Fire</option>
                  <option value="general">General</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Severity</label>
                <select 
                  value={severity}
                  onChange={e => setSeverity(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Message (English)</label>
              <textarea 
                required
                value={message}
                onChange={e => setMessage(e.target.value)}
                rows={4}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                placeholder="Type your message. AI will auto-translate to Hindi and Hinglish."
              ></textarea>
              <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
                <ShieldAlert className="w-3 h-3"/> Multilingual translation via Gemini
              </p>
            </div>

            <button 
              type="submit"
              className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg shadow-md transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <Megaphone className="w-5 h-5"/> Broadcast Alert
            </button>
          </form>
        </div>

        {/* Active Alerts */}
        <div className="lg:col-span-2 bg-white border border-slate-200 shadow-sm rounded-xl p-6">
          <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500"/> Active Broadcasts
          </h2>
          
          {loading ? (
            <div className="text-center text-slate-500 py-8">Loading alerts...</div>
          ) : alerts.length === 0 ? (
            <div className="text-center text-slate-500 py-8">No active alerts.</div>
          ) : (
            <div className="space-y-4">
              {alerts.map((alert) => (
                <div key={alert.id} className={`p-4 rounded-xl border-l-4 ${alert.severity === 'CRITICAL' ? 'bg-red-50 border-red-600' : 'bg-amber-50 border-amber-500'}`}>
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                        {alert.title}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold text-white ${alert.severity === 'CRITICAL' ? 'bg-red-600' : 'bg-amber-500'}`}>
                          {alert.severity}
                        </span>
                      </h3>
                      <p className="text-sm text-slate-700 mt-2 font-medium">{alert.message}</p>
                      
                      <div className="mt-3 space-y-1">
                        {Object.entries(alert.languages || {}).map(([lang, text]) => (
                          lang !== 'en' && (
                            <div key={lang} className="text-xs text-slate-600">
                              <span className="font-bold uppercase text-slate-400 mr-2">{lang}:</span> 
                              {text}
                            </div>
                          )
                        ))}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-500 font-medium">Broadcasted:</div>
                      <div className="text-xs text-slate-700">{new Date(alert.broadcast_at).toLocaleString()}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
