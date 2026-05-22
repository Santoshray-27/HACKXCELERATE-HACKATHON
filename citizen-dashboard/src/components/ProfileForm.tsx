import React, { useState } from 'react';
import { User, Phone, Mail, MapPin, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

interface CitizenProfile {
  name: string;
  phone: string;
  email: string;
  address: string;
}

interface ProfileFormProps {
  onComplete: (profile: CitizenProfile) => void;
}

export default function ProfileForm({ onComplete }: ProfileFormProps) {
  const [formData, setFormData] = useState<CitizenProfile>({
    name: '',
    phone: '',
    email: '',
    address: ''
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.phone || !formData.email || !formData.address) return;
    onComplete(formData);
  };

  return (
    <div className="profile-container">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="profile-card"
      >
        <div className="profile-header">
          <div className="profile-icon">
            <User size={32} />
          </div>
          <h2 className="profile-title">Complete Profile</h2>
          <p className="profile-subtitle">
            Please provide your details before accessing emergency services. This helps authorities locate and contact you faster.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="profile-form">
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <div className="input-wrapper">
              <User className="input-icon" size={20} />
              <input 
                type="text" 
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="John Doe"
                className="form-input"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <div className="input-wrapper">
              <Phone className="input-icon" size={20} />
              <input 
                type="tel" 
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                required
                placeholder="+91 9876543210"
                className="form-input"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div className="input-wrapper">
              <Mail className="input-icon" size={20} />
              <input 
                type="email" 
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="john@example.com"
                className="form-input"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Current Address</label>
            <div className="input-wrapper">
              <MapPin className="input-icon" size={20} style={{ top: '12px' }} />
              <textarea 
                name="address"
                value={formData.address}
                onChange={handleChange}
                required
                rows={3}
                placeholder="123 Main St, Apartment 4B, City"
                className="form-textarea"
                style={{ paddingLeft: '2.75rem', paddingTop: '0.75rem' }}
              />
            </div>
          </div>

          <button 
            type="submit"
            className="submit-btn"
          >
            Continue to Chat <ArrowRight size={20} />
          </button>
        </form>
      </motion.div>
    </div>
  );
}
