import React, { useState } from 'react';
import { RotateCcw, Star, Award, Hash } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useRide } from '../../hooks/useRide';
import ConfirmModal from '../../components/ConfirmModal';

export default function RiderProfilePage() {
  const { currentUser, role, updateRiderProfile } = useAuth();
  const { resetAllRideData, addToast } = useRide();
  const isDriver = role === 'driver';
  const roleLabel = isDriver ? 'Driver' : 'Rider';

  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    updateRiderProfile({ name: name.trim(), email: email.trim(), phone: phone.trim() });
    addToast('Profile changes saved', 'success');
  };

  // Reload trips and the booking draft from the database; the session stays signed in.
  const handleReset = () => {
    resetAllRideData();
    setIsResetModalOpen(false);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold sm:text-4xl">Account</h1>
        <p className="mt-2 text-base text-[#5e5e5e]">
          {isDriver ? 'Manage your driver details.' : 'Manage your personal info and rider details.'}
        </p>
      </div>

      <section className="flex flex-col items-center gap-5 rounded-2xl bg-[#f6f6f6] p-6 sm:flex-row sm:p-8">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-black text-3xl font-bold text-white" aria-hidden="true">
          {(currentUser?.name || roleLabel).charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 text-center sm:text-left">
          <h2 className="text-2xl font-bold">{currentUser?.name}</h2>
          <p className="mt-1 break-all text-sm text-[#5e5e5e]">
            {[currentUser?.email, currentUser?.phone].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="uber-chip bg-white">
              <Star size={14} aria-hidden="true" />
              {currentUser?.rating || 4.96} {roleLabel.toLowerCase()} rating
            </span>
            <span className="uber-chip bg-white">
              <Hash size={14} aria-hidden="true" />
              {roleLabel} ID: {currentUser?.id || '—'}
            </span>
            {!isDriver && (
              <span className="uber-chip bg-white">
                <Award size={14} aria-hidden="true" />
                Gold tier
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#e2e2e2] p-6 sm:p-8">
        <h2 className="text-xl font-bold">Personal info</h2>
        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div>
            <label htmlFor="profile-name" className="uber-label">Full name</label>
            <input
              id="profile-name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="uber-input"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-email" className="uber-label">Email</label>
              <input
                id="profile-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="uber-input"
              />
            </div>
            <div>
              <label htmlFor="profile-phone" className="uber-label">Phone number</label>
              <input
                id="profile-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="uber-input"
              />
            </div>
          </div>
          <button type="submit" className="uber-btn uber-btn-primary">Save changes</button>
        </form>
      </section>

      <section className="rounded-2xl border border-[#e2e2e2] p-6 sm:p-8">
        <h2 className="text-xl font-bold">Sync data</h2>
        <p className="mt-2 text-base text-[#5e5e5e]">
          Reload your trips and saved booking from the server. Use this if something looks out of date.
        </p>
        <button type="button" onClick={() => setIsResetModalOpen(true)} className="uber-btn uber-btn-ghost mt-4">
          <RotateCcw size={16} aria-hidden="true" />
          Reload my data
        </button>
      </section>

      <ConfirmModal
        isOpen={isResetModalOpen}
        title="Reload your data?"
        description="Your trips and booking draft will be reloaded from the server. You stay signed in."
        confirmLabel="Reload"
        cancelLabel="Cancel"
        isDanger={false}
        onConfirm={handleReset}
        onClose={() => setIsResetModalOpen(false)}
      />
    </div>
  );
}
