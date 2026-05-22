import { useState } from 'react'
import { dispatchTask, type VolunteerTask } from '../api/client'
import { Megaphone, MapPin, Users, Send } from 'lucide-react'

export default function BroadcastCenter() {
  const [task, setTask] = useState<Partial<VolunteerTask>>({
    title: '',
    description: '',
    latitude: 19.0760,
    longitude: 72.8777,
    required_volunteers: 5,
  })
  const [loading, setLoading] = useState(false)

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await dispatchTask(task)
      alert('Task dispatched successfully to local volunteers!')
      setTask({ title: '', description: '', latitude: 19.0760, longitude: 72.8777, required_volunteers: 5 })
    } catch (err) {
      console.error(err)
      alert('Failed to dispatch task.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-8 w-full max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Megaphone className="w-8 h-8 text-red-600" /> Broadcast Center
        </h1>
        <p className="text-slate-500 mt-1">Dispatch localized micro-tasks to registered volunteers.</p>
      </div>

      <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-8">
        <form onSubmit={handleDispatch} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="font-bold text-lg text-slate-800">Task Details</h3>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Task Title</label>
                <input
                  required
                  placeholder="e.g. Deliver First Aid Kits"
                  value={task.title}
                  onChange={e => setTask({ ...task, title: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Instructions / Description</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Describe what needs to be done..."
                  value={task.description}
                  onChange={e => setTask({ ...task, description: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Required Volunteers</label>
                <div className="flex items-center gap-4">
                  <Users className="text-slate-400" />
                  <input
                    type="number"
                    min="1"
                    value={task.required_volunteers}
                    onChange={e => setTask({ ...task, required_volunteers: parseInt(e.target.value) || 1 })}
                    className="w-32 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg text-slate-800">Geofence Target</h3>
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-4">
                <p className="text-sm text-slate-600">
                  Volunteers within a 2km radius of these coordinates will receive a push notification.
                </p>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Latitude</label>
                  <div className="flex items-center gap-2">
                    <MapPin className="text-slate-400 w-4 h-4" />
                    <input
                      type="number"
                      step="any"
                      required
                      value={task.latitude}
                      onChange={e => setTask({ ...task, latitude: parseFloat(e.target.value) || 0 })}
                      className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Longitude</label>
                  <div className="flex items-center gap-2">
                    <MapPin className="text-slate-400 w-4 h-4" />
                    <input
                      type="number"
                      step="any"
                      required
                      value={task.longitude}
                      onChange={e => setTask({ ...task, longitude: parseFloat(e.target.value) || 0 })}
                      className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200">
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-4 bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white font-bold rounded-xl transition-all active:scale-[0.99] shadow-lg shadow-red-200"
            >
              <Send className="w-5 h-5" />
              {loading ? 'Dispatching...' : 'Dispatch Geofenced Alert'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
