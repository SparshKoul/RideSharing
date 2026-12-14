import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Mail, Lock, User, Phone, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useRide } from '../hooks/useRide';

/** Sign in / Sign up panel opened from the navbar. */
export default function AuthModal({ isOpen, onClose, initialMode = 'login' }) {
  const { login, register } = useAuth();
  const { loadCatalog, loadRides, loadState, addToast } = useRide();

  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState('rider');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError('');
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const switchMode = (next) => {
    setMode(next);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password, role);
        addToast(`Welcome back, ${email}`, 'success');
      } else {
        await register({ fullName, email, phone, password, role });
        addToast(`${role === 'driver' ? 'Driver' : 'Rider'} account created. Welcome to RideEzz!`, 'success');
      }
      await Promise.all([loadCatalog(), loadRides(), loadState()]);
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const fillDemo = () => {
    setMode('login');
    setEmail(role === 'driver' ? 'demo.driver@rideezz.demo' : 'demo.rider@rideezz.demo');
    setPassword('demo1234');
    setError('');
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] overflow-y-auto">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close authentication panel"
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm cursor-default"
      />

      <div className="relative flex min-h-full items-center justify-center px-4 py-8">
        <div className="relative w-full max-w-md bg-white text-[#000000] rounded-3xl p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        {/* Brand */}
        <div className="mb-5">
          <div className="text-2xl font-bold tracking-tight leading-none">RideEzz</div>
          <div className="mt-1.5 text-xs text-neutral-500">Sign in or create an account</div>
        </div>

        {/* Role selector */}
        <div className="mb-4">
          <span className="block font-neo-mono text-[10px] font-bold normal-case text-neutral-600 mb-1.5">
            Continue as
          </span>
          <div className="flex gap-1 p-1 rounded-xl bg-[#F5F5F5]">
            {['rider', 'driver'].map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => { setRole(option); setError(''); }}
                className={`flex-1 py-2 rounded-lg font-neo-heading text-xs font-bold capitalize transition-colors cursor-pointer ${
                  role === option
                    ? 'bg-[#000000] text-white'
                    : 'text-neutral-500 hover:text-[#000000]'
                }`}
              >
                {option === 'rider' ? 'Rider' : 'Driver'}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 rounded-xl bg-[#F5F5F5] mb-5">
          {['login', 'register'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => switchMode(tab)}
              className={`flex-1 py-2.5 rounded-lg font-neo-heading text-xs font-bold capitalize transition-colors cursor-pointer ${
                mode === tab
                  ? 'bg-[#000000] text-white'
                  : 'text-neutral-500 hover:text-[#000000]'
              }`}
            >
              {tab === 'login' ? 'Sign In' : 'Sign Up'}
            </button>
          ))}
        </div>

        <h2 className="font-neo-heading text-2xl font-bold normal-case tracking-tight mb-1">
          {mode === 'login' ? 'Welcome back' : 'Create account'}
        </h2>
        <p className="font-neo-grotesk text-xs text-neutral-600 mb-4">
          {mode === 'login'
            ? 'Sign in to book rides and track your trips.'
            : 'Join RideEzz in a few seconds.'}
        </p>

        {error && (
          <div className="flex items-center gap-2 mb-4 px-3 py-2 rounded-lg bg-red-50 border border-red-300 text-red-700 font-neo-grotesk text-xs font-semibold">
            <AlertCircle size={14} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <>
              <Field icon={User} label="Full name" value={fullName} onChange={setFullName} placeholder="Aryan Mehra" required />
              <Field icon={Phone} label="Phone" value={phone} onChange={setPhone} placeholder="+91 99887 66554" />
            </>
          )}

          <Field
            icon={Mail}
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="you@example.com"
            required
          />
          <Field
            icon={Lock}
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            placeholder="At least 6 characters"
            required
          />

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-2 py-3.5 px-4 rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <span>{isSubmitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            <ArrowRight size={15} strokeWidth={3} />
          </button>
        </form>

        {mode === 'login' && (
          <button
            type="button"
            onClick={fillDemo}
            className="w-full mt-3 py-2.5 rounded-xl bg-[#efefef] text-black text-xs font-medium hover:bg-[#e2e2e2] cursor-pointer"
          >
            Use demo credentials
          </button>
        )}
        </div>
      </div>
    </div>,
    document.body
  );
}

function Field({ icon: Icon, label, value, onChange, type = 'text', placeholder, required }) {
  return (
    <div>
      <label className="block font-neo-mono text-[10px] font-bold normal-case text-neutral-600 mb-1">
        {label}
      </label>
      <div className="relative">
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-neutral-200 bg-[#F8F8F8] text-sm font-medium text-[#000000] focus:outline-none focus:border-black"
        />
        <Icon size={15} className="absolute left-3.5 top-3.5 text-neutral-400" />
      </div>
    </div>
  );
}
