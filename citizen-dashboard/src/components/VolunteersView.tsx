import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, MapPin, CheckCircle, ShieldAlert, Loader, Clipboard, Users, ShieldCheck, LogOut } from 'lucide-react';
import { apiClient, Volunteer, VolunteerTask } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface VolunteersViewProps {
  coords: { lat: number; lng: number } | null;
  citizenProfile: { name: string; phone: string; email: string; address: string } | null;
}

const AVAILABLE_SKILLS = [
  'First Aid / Medical',
  'Search & Rescue',
  'Logistics & Transport',
  'Food & Water Distribution',
  'Shelter Management',
  'Debris Clearance',
  'Language Translation'
];

export default function VolunteersView({ coords, citizenProfile }: VolunteersViewProps) {
  const { user } = useAuth();
  const [isRegistered, setIsRegistered] = useState<boolean>(false);
  const [volunteerProfile, setVolunteerProfile] = useState<Volunteer | null>(null);
  const [nearbyTasks, setNearbyTasks] = useState<VolunteerTask[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form state for registration
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [district, setDistrict] = useState<string>('Central');
  const [stateName, setStateName] = useState<string>('Delhi');

  useEffect(() => {
    checkVolunteerStatus();
  }, [user]);

  useEffect(() => {
    if (isRegistered && coords) {
      fetchTasks();
    }
  }, [isRegistered, coords]);

  const checkVolunteerStatus = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const list = await apiClient.listVolunteers();
      const currentVolunteer = list.find((v: Volunteer) => v.id === user.uid);
      if (currentVolunteer) {
        setIsRegistered(true);
        setVolunteerProfile(currentVolunteer);
      } else {
        setIsRegistered(false);
        setVolunteerProfile(null);
      }
    } catch (err: any) {
      console.error('Error checking volunteer status:', err);
      setError('Could not retrieve volunteer status.');
    } finally {
      setLoading(false);
    }
  };

  const fetchTasks = async () => {
    if (!coords) return;
    try {
      setError(null);
      const tasks = await apiClient.fetchNearbyTasks(coords.lat, coords.lng, 10.0); // 10 km radius
      setNearbyTasks(tasks);
    } catch (err: any) {
      console.error('Error fetching nearby tasks:', err);
      setError('Failed to fetch nearby volunteer tasks.');
    }
  };

  const handleSkillToggle = (skill: string) => {
    setSelectedSkills(prev => 
      prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill]
    );
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !citizenProfile || !coords) return;

    try {
      setLoading(true);
      setError(null);
      const payload: Volunteer = {
        id: user.uid,
        name: citizenProfile.name,
        phone: citizenProfile.phone,
        email: citizenProfile.email || user.email || '',
        skills: selectedSkills,
        district: district,
        state: stateName,
        latitude: coords.lat,
        longitude: coords.lng,
        status: 'available'
      };

      const result = await apiClient.registerVolunteer(payload);
      setIsRegistered(true);
      setVolunteerProfile(result);
    } catch (err: any) {
      console.error('Registration failed:', err);
      setError('Failed to register as a volunteer. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeregister = async () => {
    if (!user) return;
    if (!window.confirm('Are you sure you want to opt-out of the volunteer network?')) return;

    try {
      setLoading(true);
      setError(null);
      await apiClient.deregisterVolunteer(user.uid);
      setIsRegistered(false);
      setVolunteerProfile(null);
      setSelectedSkills([]);
    } catch (err: any) {
      console.error('Opt-out failed:', err);
      setError('Failed to opt-out. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptTask = async (taskId: string) => {
    if (!user) return;
    try {
      setActionLoading(taskId);
      setError(null);
      await apiClient.updateTaskStatus(taskId, 'accept', user.uid);
      await fetchTasks();
    } catch (err: any) {
      console.error('Failed to accept task:', err);
      setError('Could not accept the task.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCompleteTask = async (taskId: string) => {
    if (!user) return;
    try {
      setActionLoading(taskId);
      setError(null);
      await apiClient.updateTaskStatus(taskId, 'complete', user.uid);
      await fetchTasks();
    } catch (err: any) {
      console.error('Failed to complete task:', err);
      setError('Could not mark task as completed.');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: '1rem' }}>
        <Loader className="animate-spin" size={40} style={{ color: '#D32F2F', animation: 'spin 1.5s linear infinite' }} />
        <p style={{ color: '#B0B0B0' }}>Loading volunteer details...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Header Info */}
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
        <Heart size={44} style={{ color: '#D32F2F' }} />
        <h2 style={{ fontSize: '2rem', fontWeight: 800 }}>Volunteer Command Network</h2>
        <p style={{ color: '#B0B0B0', maxWidth: '600px' }}>
          Coordinate with local response teams, support shelters, and accept geofenced relief tasks nearby during emergencies.
        </p>
      </div>

      {error && (
        <div style={{ background: 'rgba(211, 47, 47, 0.1)', border: '1px solid #D32F2F', padding: '1rem', borderRadius: '0.75rem', display: 'flex', alignItems: 'center', gap: '1rem', color: '#FF5252' }}>
          <ShieldAlert size={24} />
          <span>{error}</span>
        </div>
      )}

      {!isRegistered ? (
        /* Registration Form */
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ background: '#1E1E1E', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '1.5rem', padding: '2rem' }}
        >
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldCheck size={24} style={{ color: '#4CAF50' }} />
            Join the Network
          </h3>
          
          <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: '#B0B0B0', fontWeight: 600 }}>District</label>
                <input 
                  type="text" 
                  value={district} 
                  onChange={e => setDistrict(e.target.value)} 
                  required
                  style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '0.75rem', padding: '0.75rem', color: 'white', fontSize: '1rem' }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: '#B0B0B0', fontWeight: 600 }}>State</label>
                <input 
                  type="text" 
                  value={stateName} 
                  onChange={e => setStateName(e.target.value)} 
                  required
                  style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '0.75rem', padding: '0.75rem', color: 'white', fontSize: '1rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <label style={{ fontSize: '0.85rem', color: '#B0B0B0', fontWeight: 600 }}>Select Skills / Support Areas</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.75rem' }}>
                {AVAILABLE_SKILLS.map(skill => {
                  const checked = selectedSkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => handleSkillToggle(skill)}
                      style={{
                        background: checked ? 'rgba(211, 47, 47, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                        border: checked ? '1px solid #D32F2F' : '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '0.75rem',
                        padding: '0.75rem 1rem',
                        color: checked ? '#FFFFFF' : '#B0B0B0',
                        cursor: 'pointer',
                        textAlign: 'left',
                        fontSize: '0.9rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        transition: 'all 0.2s'
                      }}
                    >
                      <span>{skill}</span>
                      {checked && <CheckCircle size={16} style={{ color: '#D32F2F' }} />}
                    </button>
                  );
                })}
              </div>
            </div>

            {!coords && (
              <p style={{ color: '#FFD740', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShieldAlert size={16} /> Please enable browser location access to complete volunteer geofencing.
              </p>
            )}

            <button
              type="submit"
              disabled={!coords}
              style={{
                background: '#D32F2F',
                color: 'white',
                border: 'none',
                borderRadius: '0.75rem',
                padding: '1rem',
                fontSize: '1rem',
                fontWeight: 700,
                cursor: !coords ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                opacity: !coords ? 0.5 : 1,
                transition: 'all 0.2s'
              }}
            >
              <Heart size={20} /> Register & Join Network
            </button>
          </form>
        </motion.div>
      ) : (
        /* Volunteer Active Hub */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* Volunteer Status Card */}
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ background: '#1E1E1E', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '1.5rem', padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ background: 'rgba(76, 175, 80, 0.1)', width: '3.5rem', height: '3.5rem', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyItems: 'center', color: '#4CAF50', justifyContent: 'center' }}>
                <ShieldCheck size={28} />
              </div>
              <div>
                <h4 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Active Volunteer Node</h4>
                <p style={{ color: '#B0B0B0', fontSize: '0.85rem' }}>
                  {volunteerProfile?.skills.length || 0} skills active | {volunteerProfile?.district}, {volunteerProfile?.state}
                </p>
              </div>
            </div>
            
            <button
              onClick={handleDeregister}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '0.75rem',
                padding: '0.6rem 1rem',
                color: '#FF5252',
                cursor: 'pointer',
                fontSize: '0.9rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                transition: 'all 0.2s'
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255, 82, 82, 0.1)'}
              onMouseLeave={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'}
            >
              <LogOut size={16} /> Opt-out
            </button>
          </motion.div>

          {/* Micro-Tasks Container */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Clipboard size={22} style={{ color: '#D32F2F' }} />
                Nearby Micro-Tasks (10km)
              </h3>
              <button 
                onClick={fetchTasks} 
                style={{ background: 'none', border: 'none', color: '#2196F3', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 }}
              >
                Refresh Tasks
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <AnimatePresence mode="popLayout">
                {nearbyTasks.length === 0 ? (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px dashed rgba(255, 255, 255, 0.1)', borderRadius: '1rem', padding: '3rem', textAlign: 'center', color: '#B0B0B0' }}
                  >
                    <Clipboard size={32} style={{ margin: '0 auto 0.75rem', opacity: 0.4 }} />
                    <p style={{ fontWeight: 600 }}>No active relief tasks near you right now.</p>
                    <p style={{ fontSize: '0.85rem', color: '#808080' }}>Refresh again or check back later. Central Command will dispatch tasks during crisis events.</p>
                  </motion.div>
                ) : (
                  nearbyTasks.map(task => {
                    const isAssignedToMe = task.assigned_volunteers.includes(user?.uid || '');
                    const isCompleted = task.status === 'completed';
                    
                    return (
                      <motion.div
                        key={task.id}
                        layout
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        style={{
                          background: isCompleted ? 'rgba(76, 175, 80, 0.03)' : '#1E1E1E',
                          border: isAssignedToMe 
                            ? '1px solid #4CAF50' 
                            : isCompleted 
                              ? '1px solid rgba(76, 175, 80, 0.2)' 
                              : '1px solid rgba(255, 255, 255, 0.1)',
                          borderRadius: '1rem',
                          padding: '1.25rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1rem',
                          transition: 'border-color 0.3s'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div>
                            <h4 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'white', marginBottom: '0.25rem' }}>{task.title}</h4>
                            <p style={{ color: '#B0B0B0', fontSize: '0.9rem' }}>{task.description}</p>
                          </div>
                          <span style={{
                            background: isCompleted 
                              ? 'rgba(76, 175, 80, 0.15)' 
                              : isAssignedToMe 
                                ? 'rgba(33, 150, 243, 0.15)' 
                                : 'rgba(255, 255, 255, 0.05)',
                            color: isCompleted ? '#4CAF50' : isAssignedToMe ? '#2196F3' : '#B0B0B0',
                            padding: '0.25rem 0.5rem',
                            borderRadius: '0.5rem',
                            fontSize: '0.75rem',
                            fontWeight: 'bold',
                            textTransform: 'uppercase'
                          }}>
                            {isCompleted ? 'Completed' : isAssignedToMe ? 'My Task' : 'Open'}
                          </span>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '0.75rem' }}>
                          <div style={{ display: 'flex', gap: '1rem', color: '#B0B0B0', fontSize: '0.85rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <Users size={16} />
                              <span>Volunteers Needed: {task.assigned_volunteers.length} / {task.required_volunteers}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <MapPin size={16} />
                              <span>Coordinates: {task.latitude.toFixed(4)}, {task.longitude.toFixed(4)}</span>
                            </div>
                          </div>

                          {!isCompleted && (
                            <div>
                              {isAssignedToMe ? (
                                <button
                                  onClick={() => handleCompleteTask(task.id)}
                                  disabled={actionLoading === task.id}
                                  style={{
                                    background: '#4CAF50',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '0.5rem',
                                    padding: '0.5rem 1rem',
                                    fontSize: '0.85rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                    transition: 'all 0.2s'
                                  }}
                                >
                                  {actionLoading === task.id ? <Loader size={16} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} /> : <CheckCircle size={16} />}
                                  Mark Completed
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleAcceptTask(task.id)}
                                  disabled={actionLoading === task.id}
                                  style={{
                                    background: '#2196F3',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '0.5rem',
                                    padding: '0.5rem 1rem',
                                    fontSize: '0.85rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                    transition: 'all 0.2s'
                                  }}
                                >
                                  {actionLoading === task.id ? <Loader size={16} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} /> : <Heart size={16} />}
                                  Accept Task
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
