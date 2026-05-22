import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { getShelters, type Shelter } from '../api/client'
import { Home, Users, Plus, Minus, CheckCircle, Package } from 'lucide-react'

export default function ShelterOperatorPortal() {
  const { id } = useParams<{ id: string }>()
  const [shelter, setShelter] = useState<Shelter | null>(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)

  const commonNeeds = [
    'Drinking Water', 'Blankets', 'First Aid Kits', 'Baby Formula', 'Hot Meals', 'Medicines'
  ]

  useEffect(() => {
    if (id) {
      loadShelter()
    }
  }, [id])

  const loadShelter = async () => {
    try {
      const res = await getShelters()
      const found = res.data.find((s: Shelter) => s.id === id)
      if (found) {
        setShelter(found)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const updateOccupancy = async (delta: number) => {
    if (!shelter) return
    const newOcc = Math.max(0, Math.min(shelter.total_capacity, shelter.current_occupancy + delta))
    setUpdating(true)
    try {
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL || '/api/v1'}/shelters/${shelter.id}/inventory`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_occupancy: newOcc })
      })
      if (res.ok) {
        const updated = await res.json()
        setShelter(updated)
      }
    } catch (err) {
      console.error(err)
      alert("Failed to update occupancy")
    } finally {
      setUpdating(false)
    }
  }

  const toggleNeed = async (need: string) => {
    if (!shelter) return
    const currentNeeds = shelter.urgent_needs || []
    let newNeeds: string[]
    if (currentNeeds.includes(need)) {
      newNeeds = currentNeeds.filter(n => n !== need)
    } else {
      newNeeds = [...currentNeeds, need]
    }
    
    setUpdating(true)
    try {
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL || '/api/v1'}/shelters/${shelter.id}/inventory`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urgent_needs: newNeeds })
      })
      if (res.ok) {
        const updated = await res.json()
        setShelter(updated)
      }
    } catch (err) {
      console.error(err)
      alert("Failed to update needs")
    } finally {
      setUpdating(false)
    }
  }

  if (loading) return <div className="p-8 text-center">Loading Shelter Terminal...</div>
  if (!shelter) return <div className="p-8 text-center text-red-500">Shelter not found or unauthorized.</div>

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans">
      <div className="max-w-md mx-auto space-y-6">
        
        {/* Header */}
        <div className="text-center space-y-2 mb-8">
          <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
            <Home className="w-8 h-8 text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{shelter.name}</h1>
          <p className="text-slate-500 text-sm">Operator Terminal</p>
          {shelter.status === 'pending' && (
            <div className="inline-block px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-bold mt-2">
              ⚠️ Waiting for Authority Approval
            </div>
          )}
        </div>

        {/* Occupancy Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center">
          <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wide flex items-center justify-center gap-2 mb-6">
            <Users className="w-4 h-4" /> Live Occupancy
          </h2>
          
          <div className="flex items-center justify-center gap-6">
            <button 
              onClick={() => updateOccupancy(-1)}
              disabled={updating || shelter.current_occupancy === 0}
              className="w-14 h-14 rounded-full bg-slate-100 hover:bg-slate-200 disabled:opacity-50 flex items-center justify-center transition-colors"
            >
              <Minus className="w-6 h-6 text-slate-600" />
            </button>
            
            <div className="w-32">
              <div className="text-5xl font-black text-slate-900">
                {shelter.current_occupancy}
              </div>
              <div className="text-sm font-medium text-slate-400 mt-1">
                / {shelter.total_capacity} Limit
              </div>
            </div>

            <button 
              onClick={() => updateOccupancy(1)}
              disabled={updating || shelter.current_occupancy >= shelter.total_capacity}
              className="w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center transition-colors shadow-md shadow-blue-200"
            >
              <Plus className="w-6 h-6 text-white" />
            </button>
          </div>
        </div>

        {/* Urgent Supplies Checklist */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wide flex items-center gap-2 mb-4">
            <Package className="w-4 h-4" /> Urgent Supply Requests
          </h2>
          <p className="text-xs text-slate-400 mb-4">Select items you are running out of. The central authority will be notified instantly.</p>
          
          <div className="space-y-3">
            {commonNeeds.map(need => {
              const isSelected = (shelter.urgent_needs || []).includes(need)
              return (
                <button
                  key={need}
                  onClick={() => toggleNeed(need)}
                  disabled={updating}
                  className={`w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all ${
                    isSelected 
                      ? 'border-red-500 bg-red-50' 
                      : 'border-slate-100 bg-white hover:border-slate-200'
                  }`}
                >
                  <span className={`font-semibold ${isSelected ? 'text-red-700' : 'text-slate-700'}`}>
                    {need}
                  </span>
                  {isSelected && <CheckCircle className="w-5 h-5 text-red-500" />}
                </button>
              )
            })}
          </div>
        </div>

      </div>
    </div>
  )
}
