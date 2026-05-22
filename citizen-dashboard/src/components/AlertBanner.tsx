import { useState, useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { apiClient } from '../api/client';
import { motion, AnimatePresence } from 'framer-motion';

export default function AlertBanner() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const activeAlerts = await apiClient.fetchActiveAlerts();
        setAlerts(activeAlerts);
      } catch (err) {
        console.error('Failed to fetch alerts', err);
      }
    };

    fetchAlerts();
    // Poll every 10 seconds for new alerts (or could use WS, but polling is safe fallback)
    const interval = setInterval(fetchAlerts, 10000);
    return () => clearInterval(interval);
  }, []);

  const visibleAlerts = alerts.filter(a => !dismissed.has(a.id));

  if (visibleAlerts.length === 0) return null;

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000, padding: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <AnimatePresence>
        {visibleAlerts.map(alert => (
          <motion.div
            key={alert.id}
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            style={{
              backgroundColor: alert.severity === 'CRITICAL' ? '#fee2e2' : '#fef3c7',
              border: `1px solid ${alert.severity === 'CRITICAL' ? '#ef4444' : '#f59e0b'}`,
              color: '#1e293b',
              padding: '1rem',
              borderRadius: '0.5rem',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start'
            }}
          >
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
              <AlertTriangle size={24} color={alert.severity === 'CRITICAL' ? '#ef4444' : '#f59e0b'} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <h4 style={{ margin: 0, fontWeight: 'bold', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {alert.title}
                  <span style={{ 
                    fontSize: '0.65rem', 
                    padding: '0.1rem 0.4rem', 
                    borderRadius: '1rem', 
                    backgroundColor: alert.severity === 'CRITICAL' ? '#ef4444' : '#f59e0b',
                    color: 'white',
                    textTransform: 'uppercase'
                  }}>
                    {alert.severity}
                  </span>
                </h4>
                <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.875rem' }}>{alert.message}</p>
                
                {alert.languages && alert.languages.hi && (
                  <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.875rem', color: '#475569' }}>
                    <strong>हिंदी:</strong> {alert.languages.hi}
                  </p>
                )}
              </div>
            </div>
            <button 
              onClick={() => setDismissed(prev => new Set(prev).add(alert.id))}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem', color: '#64748b' }}
            >
              <X size={16} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
