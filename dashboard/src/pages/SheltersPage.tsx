import { useState, useEffect } from 'react'
import { getShelters, approveShelter, createShelter, updateShelterCapacity, type Shelter } from '../api/client'
import { Home, Users, MapPin, Plus, X } from 'lucide-react'

export default function SheltersPage() {
  const [shelters, setShelters] = useState<Shelter[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [activeTab, setActiveTab] = useState<'active' | 'pending'>('active')
  const [form, setForm] = useState({
    name: '', type: 'general', address: '', district: '', state: '',
    latitude: 0, longitude: 0, total_capacity: 100, current_occupancy: 0,
    contact_person: '', contact_phone: '', facilities: ''
  })

  useEffect(() => { loadShelters() }, [])

  const loadShelters = async () => {
    try {
      const res = await getShelters()
      setShelters(res.data)
    } catch (err) { console.error(err) }
    finally { setLoading(false) }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createShelter({
        ...form,
        status: 'open',
        facilities: form.facilities.split(',').map(f => f.trim()).filter(Boolean),
        available_capacity: form.total_capacity - form.current_occupancy,
      })
      setShowForm(false)
      setForm({ name: '', type: 'general', address: '', district: '', state: '', latitude: 0, longitude: 0, total_capacity: 100, current_occupancy: 0, contact_person: '', contact_phone: '', facilities: '' })
      loadShelters()
    } catch (err) {
      console.error('Failed to create shelter', err)
      alert('Failed to create shelter.')
    }
  }

  const handleUpdateOccupancy = async (id: string, current: number) => {
    const val = prompt('Enter new occupancy count:', current.toString())
    if (val && !isNaN(parseInt(val))) {
      try {
        await updateShelterCapacity(id, parseInt(val))
        loadShelters()
      } catch (err) { console.error('Failed to update', err) }
    }
  }

  const handleApprove = async (id: string) => {
    try {
      await approveShelter(id)
      loadShelters()
    } catch (err) {
      console.error(err)
      alert("Failed to approve shelter")
    }
  }

  const filteredShelters = shelters.filter(s => activeTab === 'active' ? s.status === 'open' : s.status === 'pending')

  return (
    <div className="p-8 w-full max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Home className="w-8 h-8 text-blue-600" /> Shelter Management
          </h1>
          <p className="text-slate-500 mt-1">Monitor capacity and status of active emergency shelters</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-md transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" /> Register Shelter
        </button>
      </div>

      <div className="flex gap-4 border-b border-slate-200">
        <button
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${activeTab === 'active' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
          onClick={() => setActiveTab('active')}
        >
          Active Shelters
        </button>
        <button
          className={`px-4 py-2 font-medium border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'pending' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
          onClick={() => setActiveTab('pending')}
        >
          Pending Verifications
          {shelters.filter(s => s.status === 'pending').length > 0 && (
            <span className="bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full">
              {shelters.filter(s => s.status === 'pending').length}
            </span>
          )}
        </button>
      </div>

      {/* Registration Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-slate-900">Register New Shelter</h2>
              <button onClick={() => setShowForm(false)} className="p-1 hover:bg-slate-100 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input required placeholder="Shelter Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              <select value={form.type} onChange={e => setForm({...form, type: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                <option value="general">General</option>
                <option value="flood">Flood Shelter</option>
                <option value="medical">Medical Camp</option>
                <option value="earthquake">Earthquake Relief</option>
              </select>
              <input required placeholder="Address" value={form.address} onChange={e => setForm({...form, address: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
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
              <div className="grid grid-cols-2 gap-3">
                <input type="number" placeholder="Total Capacity" value={form.total_capacity} onChange={e => setForm({...form, total_capacity: parseInt(e.target.value) || 0})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                <input type="number" placeholder="Current Occupancy" value={form.current_occupancy} onChange={e => setForm({...form, current_occupancy: parseInt(e.target.value) || 0})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Contact Person" value={form.contact_person} onChange={e => setForm({...form, contact_person: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                <input required placeholder="Contact Phone" value={form.contact_phone} onChange={e => setForm({...form, contact_phone: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>
              <input placeholder="Facilities (comma separated: water, food, medical)" value={form.facilities} onChange={e => setForm({...form, facilities: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition-all active:scale-95">
                Register Shelter
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading shelters...</div>
        ) : filteredShelters.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No shelters found for this category.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-slate-600">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4">Shelter</th>
                  <th className="px-6 py-4">Location</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Capacity (Used/Total)</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredShelters.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">
                      <div>{s.name}</div>
                      <div className="text-xs text-slate-500 font-normal">{s.contact_person} ({s.contact_phone})</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1"><MapPin className="w-3 h-3"/> {s.district}, {s.state}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-semibold capitalize">
                        {s.type}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-slate-400" />
                        <span className="font-semibold">{s.current_occupancy}</span> / {s.total_capacity}
                        <span className="text-xs text-emerald-600 ml-2">({s.available_capacity} free)</span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2">
                        <div
                          className={`h-1.5 rounded-full ${s.current_occupancy / s.total_capacity > 0.9 ? 'bg-red-500' : 'bg-emerald-500'}`}
                          style={{ width: `${Math.min(100, (s.current_occupancy / s.total_capacity) * 100)}%` }}
                        ></div>
                      </div>
                      {s.urgent_needs && s.urgent_needs.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {s.urgent_needs.map((need, idx) => (
                            <span key={idx} className="bg-red-100 text-red-700 text-[10px] font-bold px-2 py-0.5 rounded">
                              🚨 Need {need}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      {activeTab === 'pending' ? (
                        <button
                          onClick={() => handleApprove(s.id)}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-sm transition-colors"
                        >
                          Approve
                        </button>
                      ) : (
                        <button
                          onClick={() => handleUpdateOccupancy(s.id, s.current_occupancy)}
                          className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                        >
                          Update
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
