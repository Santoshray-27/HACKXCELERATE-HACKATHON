import { useState, useEffect } from 'react'
import { fetchVolunteers, registerVolunteer, assignVolunteer, type Volunteer } from '../api/client'
import { Users, Phone, Mail, Award, MapPin, Plus, X } from 'lucide-react'

export default function VolunteersPage() {
  const [volunteers, setVolunteers] = useState<Volunteer[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    name: '', phone: '', email: '', district: '', state: '',
    latitude: 0, longitude: 0, skills: ''
  })

  useEffect(() => { loadVolunteers() }, [])

  const loadVolunteers = async () => {
    try {
      const res = await fetchVolunteers()
      setVolunteers(res.data)
    } catch (err) { console.error(err) }
    finally { setLoading(false) }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await registerVolunteer({
        ...form,
        status: 'available',
        skills: form.skills.split(',').map(s => s.trim()).filter(Boolean),
      })
      setShowForm(false)
      setForm({ name: '', phone: '', email: '', district: '', state: '', latitude: 0, longitude: 0, skills: '' })
      loadVolunteers()
    } catch (err) {
      console.error('Failed to register volunteer', err)
      alert('Failed to register volunteer.')
    }
  }

  const handleAssign = async (id: string) => {
    const incidentId = prompt('Enter Incident ID to assign to:')
    if (!incidentId) return
    try {
      await assignVolunteer(id, incidentId)
      loadVolunteers()
    } catch (err) {
      console.error('Failed to assign volunteer', err)
      alert('Failed to assign volunteer.')
    }
  }

  return (
    <div className="p-8 w-full max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-8 h-8 text-blue-600" /> Volunteer Coordination
          </h1>
          <p className="text-slate-500 mt-1">Manage and assign registered volunteers to active incidents</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-md transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" /> Register Volunteer
        </button>
      </div>

      {/* Registration Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-slate-900">Register New Volunteer</h2>
              <button onClick={() => setShowForm(false)} className="p-1 hover:bg-slate-100 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRegister} className="space-y-3">
              <input required placeholder="Full Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Phone" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                <input required type="email" placeholder="Email" value={form.email} onChange={e => setForm({...form, email: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="District" value={form.district} onChange={e => setForm({...form, district: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                <input required placeholder="State" value={form.state} onChange={e => setForm({...form, state: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="number" step="any" placeholder="Latitude" value={form.latitude || ''} onChange={e => setForm({...form, latitude: parseFloat(e.target.value) || 0})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                <input type="number" step="any" placeholder="Longitude" value={form.longitude || ''} onChange={e => setForm({...form, longitude: parseFloat(e.target.value) || 0})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>
              <input required placeholder="Skills (comma separated: first-aid, rescue, driving)" value={form.skills} onChange={e => setForm({...form, skills: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition-all active:scale-95">
                Register Volunteer
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading volunteers...</div>
        ) : volunteers.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No volunteers registered yet. Click "Register Volunteer" above to add one.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-slate-600">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4">Volunteer</th>
                  <th className="px-6 py-4">Contact</th>
                  <th className="px-6 py-4">Location</th>
                  <th className="px-6 py-4">Skills</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {volunteers.map((v) => (
                  <tr key={v.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">{v.name}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1 text-xs text-slate-500">
                        <span className="flex items-center gap-1"><Phone className="w-3 h-3"/> {v.phone}</span>
                        <span className="flex items-center gap-1"><Mail className="w-3 h-3"/> {v.email}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1"><MapPin className="w-3 h-3"/> {v.district}, {v.state}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {v.skills.map(s => (
                          <span key={s} className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md text-[10px] font-semibold flex items-center gap-1">
                            <Award className="w-3 h-3"/> {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {v.status === 'available' ? (
                        <span className="px-2.5 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-semibold capitalize">Available</span>
                      ) : (
                        <span className="px-2.5 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-semibold capitalize">
                          Assigned
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {v.status === 'available' && (
                        <button
                          onClick={() => handleAssign(v.id)}
                          className="px-3 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 font-medium text-sm rounded-lg transition-colors"
                        >
                          Assign
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
