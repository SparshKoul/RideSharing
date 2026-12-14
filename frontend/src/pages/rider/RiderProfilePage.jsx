import React, { useState } from 'react';
import { RotateCcw, Star, Hash } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useRide } from '../../hooks/useRide';
import ConfirmModal from '../../components/ConfirmModal';
import { RIDE_CATEGORIES } from '../../data/rideCategories';

function VehicleForm({ vehicle, onSave }) {
  const [form, setForm] = useState({
    category: vehicle?.category || '',
    model: vehicle?.model || '',
    plateNumber: vehicle?.plateNumber || '',
    color: vehicle?.color || '',
  });
  const [saving, setSaving] = useState(false);
  const field = (key) => ({
    id: `vehicle-${key}`,
    value: form[key],
    onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })),
    className: 'uber-input',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave({
      vehicle: {
        category: form.category,
        model: form.model.trim(),
        plateNumber: form.plateNumber.trim().toUpperCase(),
        color: form.color.trim(),
      },
    });
    setSaving(false);
  };

  return (
    <section className="rounded-2xl border border-[#e2e2e2] p-6 sm:p-8" aria-labelledby="vehicle-title">
      <h2 id="vehicle-title" className="text-xl font-bold">Vehicle</h2>
      <p className="mt-1 text-sm text-[#5e5e5e]">You get ride requests for this category only.</p>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="vehicle-category" className="uber-label">Ride category</label>
          <select required {...field('category')}>
            <option value="" disabled>Choose a category</option>
            {RIDE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.name} · up to {c.capacity} seat{c.capacity > 1 ? 's' : ''}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="vehicle-model" className="uber-label">Make and model</label>
            <input type="text" required placeholder="e.g. Maruti Suzuki Dzire" {...field('model')} />
          </div>
          <div>
            <label htmlFor="vehicle-plateNumber" className="uber-label">Plate number</label>
            <input type="text" required autoCapitalize="characters" placeholder="e.g. PB 65 AB 1234" {...field('plateNumber')} />
          </div>
          <div>
            <label htmlFor="vehicle-color" className="uber-label">Colour</label>
            <input type="text" required placeholder="e.g. White" {...field('color')} />
          </div>
        </div>
        <button type="submit" disabled={saving} aria-busy={saving} className="uber-btn uber-btn-primary">
          {saving ? 'Saving…' : 'Save vehicle'}
        </button>
      </form>
    </section>
  );
}

export default function RiderProfilePage() {
  const { currentUser, role, updateRiderProfile } = useAuth();
  const { resetAllRideData, addToast, driverProfile, saveDriverProfile } = useRide();
  const isDriver = role === 'driver';
  const roleLabel = isDriver ? 'Driver' : 'Rider';

  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    updateRiderProfile({ name: name.trim(), email: email.trim(), phone: phone.trim() });
    // Riders see the driver's name and phone from the driver profile, so keep it in sync
    if (isDriver) saveDriverProfile({ name: name.trim(), phone: phone.trim() });
    else addToast('Profile changes saved', 'success');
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
            {(isDriver ? driverProfile?.rating : currentUser?.rating) != null && (
              <span className="uber-chip bg-white">
                <Star size={14} aria-hidden="true" />
                {isDriver ? driverProfile.rating : currentUser.rating} {roleLabel.toLowerCase()} rating
              </span>
            )}
            <span className="uber-chip bg-white">
              <Hash size={14} aria-hidden="true" />
              {roleLabel} ID: {currentUser?.id || '—'}
            </span>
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

      {isDriver && (
        // Remount once the profile loads so the form starts from the saved vehicle
        <VehicleForm key={driverProfile ? 'loaded' : 'empty'} vehicle={driverProfile?.vehicle} onSave={saveDriverProfile} />
      )}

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
