import { useState, useEffect } from 'react';
import { MapPin, Users, Navigation } from 'lucide-react';
import { apiClient } from '../api/client';

export default function SheltersView({ location }: { location: { lat: number, lng: number } | null }) {
  const [shelters, setShelters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!location) {
      setLoading(false);
      return;
    }

    const fetchNearby = async () => {
      try {
        const data = await apiClient.fetchNearbyShelters(location.lat, location.lng);
        setShelters(data);
      } catch (err) {
        console.error('Failed to fetch shelters', err);
      } finally {
        setLoading(false);
      }
    };

    fetchNearby();
  }, [location]);

  if (!location) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
        <MapPin size={48} style={{ margin: '0 auto 1rem auto', opacity: 0.5 }} />
        <h3>Location Access Required</h3>
        <p>Please enable location services to find emergency shelters near you.</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '1rem', height: '100%', overflowY: 'auto', backgroundColor: '#f8fafc' }}>
      <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Navigation size={20} color="#2563eb" /> Nearby Safe Shelters
      </h2>
      
      {loading ? (
        <p style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>Scanning area for shelters...</p>
      ) : shelters.length === 0 ? (
        <p style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>No open shelters found within 15km.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {shelters.map(s => {
            const isFull = s.current_occupancy >= s.total_capacity;
            return (
              <div key={s.id} style={{
                backgroundColor: 'white',
                borderRadius: '0.75rem',
                padding: '1rem',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 'bold', color: '#0f172a' }}>{s.name}</h3>
                  <span style={{ 
                    fontSize: '0.7rem', 
                    padding: '0.2rem 0.5rem', 
                    borderRadius: '1rem', 
                    backgroundColor: isFull ? '#fee2e2' : '#dcfce7',
                    color: isFull ? '#ef4444' : '#16a34a',
                    fontWeight: 'bold',
                    textTransform: 'uppercase'
                  }}>
                    {isFull ? 'FULL' : 'OPEN'}
                  </span>
                </div>
                
                <p style={{ fontSize: '0.875rem', color: '#64748b', margin: '0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <MapPin size={14} /> {s.address}, {s.district}
                </p>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.75rem', fontSize: '0.875rem', color: '#334155' }}>
                  <Users size={16} color="#64748b" />
                  <span><strong>{s.available_capacity}</strong> spots available (Total: {s.total_capacity})</span>
                </div>
                
                <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Contact: {s.contact_person}</span>
                  <a href={`tel:${s.contact_phone}`} style={{
                    fontSize: '0.875rem',
                    color: '#2563eb',
                    textDecoration: 'none',
                    fontWeight: 'bold'
                  }}>
                    Call
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
