import { useState, useEffect, useRef } from 'react';
import { Send, ShieldAlert, Phone, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiClient } from './api/client';
import { initAuth, listenForAuthorityResponse } from './services/firebase';
import AlertBanner from './components/AlertBanner';
import SheltersView from './components/SheltersView';
import ProfileForm from './components/ProfileForm';
import AuthModal from './components/AuthModal';
import { MessageSquare, Home, UserCircle, Heart } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import VolunteersView from './components/VolunteersView';

interface Message {
  id: string;
  text: string;
  isUser: boolean;
  severity?: string;
  crisisType?: string;
  emergencyNumbers?: string[];
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [notification, setNotification] = useState<string | null>(null);
  const [userUid, setUserUid] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'chat' | 'shelters' | 'volunteer'>('chat');
  const [citizenProfile, setCitizenProfile] = useState<{name: string, phone: string, email: string, address: string} | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const { user, logout } = useAuth();
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initialize Auth and Listeners with safety
    const startApp = async () => {
      try {
        const user = await initAuth();
        setUserUid(user.uid);
        
        listenForAuthorityResponse(user.uid, (note) => {
          setNotification(note);
          setTimeout(() => setNotification(null), 8000);
        });
      } catch (e) {
        console.error("Auth init failed", e);
        // We can still continue with a mock ID if needed
        setUserUid('anon-' + Math.random().toString(36).substring(7));
      }
    };

    startApp();

    // Capture Location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => console.warn("Location access denied", err)
      );
    }
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: input.trim(),
      isUser: true,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    setStreamingText('');
    setError(null);

    const request = {
      session_id: userUid || 'anon',
      query: userMessage.text,
      mode: 'online' as const,
      location: location || { lat: null, lng: null },
      conversation_state: 'INTAKE' as const,
      citizen_profile: citizenProfile || undefined
    };

    try {
      let fullResponse = '';
      const stream = apiClient.streamChat(request);
      
      for await (const chunk of stream) {
        fullResponse += chunk;
        setStreamingText(fullResponse);
      }

      if (!fullResponse) throw new Error("Empty response");

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          text: fullResponse,
          isUser: false,
        },
      ]);
      setStreamingText('');
    } catch (e) {
      console.error("Chat error", e);
      // Fallback
      try {
        const response = await apiClient.sendChat(request);
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            text: response.response,
            isUser: false,
            severity: response.severity,
            crisisType: response.crisis_type,
            emergencyNumbers: response.emergency_numbers,
          },
        ]);
      } catch (err) {
        setError("Connection lost. Please try again or call 112.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!citizenProfile) {
    return <ProfileForm onComplete={setCitizenProfile} />;
  }

  return (
    <div className="dashboard-container">
      <AnimatePresence>
        {notification && (
          <motion.div 
            initial={{ y: -100 }} 
            animate={{ y: 0 }} 
            exit={{ y: -100 }}
            className="notification-banner"
          >
            <CheckCircle size={24} />
            <div>
              <p style={{ fontWeight: 'bold' }}>Authority Update</p>
              <p style={{ fontSize: '0.875rem' }}>{notification}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AlertBanner />

      <header style={{ paddingTop: '3.5rem' }}>
        <div className="logo">
          <ShieldAlert size={32} />
          <span>CrisisAI</span>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          {user ? (
            <button 
              onClick={logout}
              style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: 'white', padding: '0.5rem 1rem', borderRadius: '0.5rem', cursor: 'pointer' }}
            >
              Sign Out
            </button>
          ) : (
            <button 
              onClick={() => setShowAuthModal(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#3b82f6', color: 'white', padding: '0.5rem 1rem', borderRadius: '0.5rem', cursor: 'pointer', border: 'none', fontWeight: 'bold' }}
            >
              <UserCircle size={16} />
              Sign In
            </button>
          )}
          <a href="tel:112" className="emergency-btn">
            <Phone size={16} />
            CALL 112
          </a>
        </div>
      </header>

      {activeTab === 'chat' ? (
      <main className="chat-area">
        {messages.length === 0 && (
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center', 
            height: '100%', 
            textAlign: 'center', 
            opacity: 0.5 
          }}>
            <ShieldAlert size={64} style={{ marginBottom: '1rem' }} />
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Emergency Assistance Ready</h2>
            <p style={{ maxWidth: '400px' }}>Describe your situation. Our AI will provide immediate guidance and notify the authorities.</p>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className={`message ${msg.isUser ? 'user' : 'bot'}`}>
            {msg.severity && (
              <span className={`severity-badge severity-${msg.severity}`}>
                {msg.severity}
              </span>
            )}
            <p style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</p>
            {msg.emergencyNumbers && msg.emergencyNumbers.length > 0 && (
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                {msg.emergencyNumbers.map(num => (
                  <a key={num} href={`tel:${num}`} className="emergency-btn" style={{ fontSize: '0.75rem', padding: '0.25rem 0.75rem' }}>
                    <Phone size={12} /> {num}
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}

        {streamingText && (
          <div className="message bot">
            <p style={{ whiteSpace: 'pre-wrap' }}>{streamingText}▌</p>
          </div>
        )}

        {isLoading && !streamingText && (
          <div className="message bot" style={{ opacity: 0.5 }}>
            <p>Processing...</p>
          </div>
        )}

        {error && (
          <div style={{ color: '#FF5252', textAlign: 'center', padding: '1rem', fontSize: '0.875rem' }}>
            {error}
          </div>
        )}
        <div ref={chatEndRef} />
      </main>
      ) : activeTab === 'shelters' ? (
        <div style={{ flex: 1, overflow: 'hidden' }}>
          <SheltersView location={location} />
        </div>
      ) : (
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <VolunteersView coords={location} citizenProfile={citizenProfile} />
        </div>
      )}

      {activeTab === 'chat' && (
      <footer className="input-area">
        <textarea
          placeholder="Describe your emergency..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          rows={1}
          disabled={isLoading}
        />
        <button 
          className="send-btn" 
          onClick={handleSend}
          disabled={isLoading || !input.trim()}
        >
          <Send size={24} />
        </button>
      </footer>
      )}

      {/* BOTTOM NAVIGATION */}
      <nav style={{
        display: 'flex',
        backgroundColor: '#ffffff',
        borderTop: '1px solid #e2e8f0',
        padding: '0.5rem 0',
        position: 'sticky',
        bottom: 0,
        zIndex: 50
      }}>
        <button 
          onClick={() => setActiveTab('chat')}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.25rem',
            background: 'none',
            border: 'none',
            color: activeTab === 'chat' ? '#2563eb' : '#64748b',
            fontWeight: activeTab === 'chat' ? 'bold' : 'normal',
            cursor: 'pointer'
          }}
        >
          <MessageSquare size={20} />
          <span style={{ fontSize: '0.75rem' }}>AI Chat</span>
        </button>
        <button 
          onClick={() => setActiveTab('shelters')}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.25rem',
            background: 'none',
            border: 'none',
            color: activeTab === 'shelters' ? '#2563eb' : '#64748b',
            fontWeight: activeTab === 'shelters' ? 'bold' : 'normal',
            cursor: 'pointer'
          }}
        >
          <Home size={20} />
          <span style={{ fontSize: '0.75rem' }}>Shelters</span>
        </button>
        <button 
          onClick={() => setActiveTab('volunteer')}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.25rem',
            background: 'none',
            border: 'none',
            color: activeTab === 'volunteer' ? '#D32F2F' : '#64748b',
            fontWeight: activeTab === 'volunteer' ? 'bold' : 'normal',
            cursor: 'pointer'
          }}
        >
          <Heart size={20} style={{ color: activeTab === 'volunteer' ? '#D32F2F' : '#64748b' }} />
          <span style={{ fontSize: '0.75rem' }}>Volunteer</span>
        </button>
      </nav>
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </div>
  );
}

