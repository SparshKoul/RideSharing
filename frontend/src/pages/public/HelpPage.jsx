import React, { useState } from 'react';
import {
  Phone,
  Mail,
  AtSign,
  Check,
  Copy,
  ExternalLink,
  Shield,
  ChevronDown,
  Search,
  CheckCircle2,
} from 'lucide-react';
import { useRide } from '../../hooks/useRide';

const CONTACT_CHANNELS = [
  {
    id: 'phone',
    icon: Phone,
    title: 'Call support',
    value: '+91 1800 202 2026',
    detail: 'Toll-free, 24/7 for active ride help',
    href: 'tel:+9118002022026',
    action: 'Call now',
    copyLabel: 'phone number',
  },
  {
    id: 'email',
    icon: Mail,
    title: 'Email us',
    value: 'support@rideezz.com',
    detail: 'Billing, receipts and feedback. Replies in under 15 minutes.',
    href: 'mailto:support@rideezz.com?subject=RideEzz%20Support%20Inquiry',
    action: 'Send email',
    copyLabel: 'email address',
  },
  {
    id: 'insta',
    icon: AtSign,
    title: 'Instagram',
    value: '@rideezz.mobility',
    detail: 'Updates and direct message support',
    href: 'https://instagram.com/rideezz.mobility',
    action: 'Open Instagram',
    external: true,
    copyLabel: 'Instagram handle',
  },
];

const FAQS = [
  {
    category: 'Booking & fares',
    question: 'How do I book a ride on RideEzz?',
    answer: 'Search for your pickup and destination (or use your current location), choose a ride option, check the upfront fare and request it. Your trip goes straight to online drivers with the right vehicle type.',
  },
  {
    category: 'Booking & fares',
    question: 'How are estimated fares calculated?',
    answer: 'Fare = base fare + (distance in km × rate per km) + (duration in minutes × rate per minute). Each route uses precomputed metrics, so there are no hidden multipliers or surge pricing.',
  },
  {
    category: 'Booking & fares',
    question: 'How does ride cancellation work?',
    answer: 'While your ride is searching, assigned or the driver is arriving, tap "Cancel ride", choose a reason and confirm. There is no cancellation fee.',
  },
  {
    category: 'Support',
    question: 'What is the fastest way to reach support?',
    answer: 'During an active ride, call the 24/7 helpline at +91 1800 202 2026. For billing, lost items or feedback, email support@rideezz.com or message @rideezz.mobility on Instagram.',
  },
  {
    category: 'Drivers',
    question: 'How do drivers accept or reject requests?',
    answer: 'When a driver is online, incoming requests appear in their request feed. Tapping "Accept" assigns the trip to that driver and starts navigation and OTP verification.',
  },
  {
    category: 'Drivers',
    question: 'What are the trip steps for a driver?',
    answer: 'Driver assigned → "Mark as arriving", then driver arriving → "Start trip" (with the rider’s 4-digit OTP), then in progress → "Complete trip". The driver’s 82% share is credited on completion.',
  },
  {
    category: 'Platform',
    question: 'How is my data stored?',
    answer: 'Accounts, trips, booking drafts and profile details are stored securely in our database. Online payments are processed by Razorpay; we never see your card or UPI details. Your driver’s location is shared with you only during your trip.',
  },
  {
    category: 'Safety',
    question: 'What safety features does RideEzz have?',
    answer: 'Every trip needs a 4-digit OTP before it can start. Active rides include live route tracking, one-tap SOS, verified driver details and digital receipts.',
  },
];

const CATEGORIES = ['All', ...new Set(FAQS.map((f) => f.category))];

const INQUIRY_TYPES = [
  'Ride assistance / fare dispute',
  'Billing, refunds & receipts',
  'Lost property',
  'Driver onboarding',
  'Business accounts',
  'Safety & feedback',
];

const EMPTY_FORM = { name: '', email: '', phone: '', category: INQUIRY_TYPES[0], message: '' };

export default function HelpPage() {
  const { addToast } = useRide();
  const [copiedField, setCopiedField] = useState(null);

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState(null);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [openQuestion, setOpenQuestion] = useState(FAQS[0].question);

  const updateField = (field) => (e) => setFormData((prev) => ({ ...prev, [field]: e.target.value }));

  const handleCopy = async (text, fieldName, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      addToast?.(`Copied ${label}`, 'success');
      setTimeout(() => setCopiedField(null), 2200);
    } catch {
      addToast?.(`Could not copy ${label}`, 'error');
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      addToast?.('Please fill in your name, email and message.', 'error');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      const ticketId = `RR-${Math.floor(100000 + Math.random() * 900000)}`;
      setIsSubmitting(false);
      setSubmittedTicket({ id: ticketId, category: formData.category });
      addToast?.(`Ticket ${ticketId} submitted. We'll follow up soon.`, 'success');
      setFormData(EMPTY_FORM);
    }, 700);
  };

  const query = search.trim().toLowerCase();
  const filteredFaqs = FAQS.filter((faq) => {
    const matchesCategory = selectedCategory === 'All' || faq.category === selectedCategory;
    const matchesSearch =
      !query ||
      faq.question.toLowerCase().includes(query) ||
      faq.answer.toLowerCase().includes(query) ||
      faq.category.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-16">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-bold sm:text-4xl">Help center</h1>
        <p className="mt-3 text-base text-[#5e5e5e]">
          Get help with a ride, billing, safety or driving with RideEzz. Search the FAQ or contact us directly.
        </p>
      </header>

      {/* Contact channels */}
      <section className="mt-10" aria-labelledby="contact-heading">
        <h2 id="contact-heading" className="text-2xl font-bold">Contact us</h2>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {CONTACT_CHANNELS.map((ch) => {
            const Icon = ch.icon;
            return (
              <div key={ch.id} className="flex flex-col rounded-2xl bg-[#f6f6f6] p-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#efefef]">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-sm text-[#5e5e5e]">{ch.title}</h3>
                <p className="mt-1 break-all text-xl font-bold">{ch.value}</p>
                <p className="mt-1 flex-1 text-sm text-[#5e5e5e]">{ch.detail}</p>
                <div className="mt-5 flex gap-2">
                  <a
                    href={ch.href}
                    {...(ch.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className="uber-btn uber-btn-primary uber-btn-sm flex-1"
                  >
                    {ch.action}
                    {ch.external && <ExternalLink size={14} aria-hidden="true" />}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(ch.value, ch.id, ch.copyLabel)}
                    className="uber-btn uber-btn-ghost uber-btn-sm"
                    aria-label={`Copy ${ch.copyLabel}`}
                  >
                    {copiedField === ch.id ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    {copiedField === ch.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-14 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Contact form */}
        <div className="rounded-2xl border border-[#e2e2e2] p-6 sm:p-8 lg:col-span-8">
          <h2 className="text-2xl font-bold">Send us a message</h2>
          <p className="mt-2 text-base text-[#5e5e5e]">We'll create a support ticket and reply by email.</p>

          {submittedTicket ? (
            <div className="mt-6 rounded-2xl bg-[#f6f6f6] p-6 text-center" role="status">
              <CheckCircle2 size={40} className="mx-auto text-[#05944f]" aria-hidden="true" />
              <h3 className="mt-3 text-xl font-bold">Message sent</h3>
              <p className="mt-1 text-sm text-[#5e5e5e]">Ticket reference: {submittedTicket.id}</p>
              <p className="mx-auto mt-3 max-w-md text-base text-[#5e5e5e]">
                Thanks for contacting RideEzz. We've received your request about{' '}
                <span className="font-medium text-black">{submittedTicket.category}</span>.
              </p>
              <button type="button" onClick={() => setSubmittedTicket(null)} className="uber-btn uber-btn-ghost mt-5">
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleFormSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="help-name" className="uber-label">Name *</label>
                  <input id="help-name" type="text" required autoComplete="name" value={formData.name} onChange={updateField('name')} className="uber-input" />
                </div>
                <div>
                  <label htmlFor="help-email" className="uber-label">Email *</label>
                  <input id="help-email" type="email" required autoComplete="email" value={formData.email} onChange={updateField('email')} className="uber-input" />
                </div>
                <div>
                  <label htmlFor="help-phone" className="uber-label">Phone (optional)</label>
                  <input id="help-phone" type="tel" autoComplete="tel" value={formData.phone} onChange={updateField('phone')} className="uber-input" />
                </div>
                <div>
                  <label htmlFor="help-category" className="uber-label">Topic</label>
                  <select id="help-category" value={formData.category} onChange={updateField('category')} className="uber-input">
                    {INQUIRY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="help-message" className="uber-label">Message *</label>
                <textarea
                  id="help-message"
                  required
                  rows={4}
                  value={formData.message}
                  onChange={updateField('message')}
                  placeholder="Include your trip ID if this is about a ride"
                  className="uber-input resize-none"
                />
              </div>
              <button type="submit" disabled={isSubmitting} className="uber-btn uber-btn-primary w-full sm:w-auto">
                {isSubmitting ? 'Sending…' : 'Send message'}
              </button>
            </form>
          )}
        </div>

        {/* Emergency */}
        <div className="rounded-2xl bg-[#f6f6f6] p-6 lg:col-span-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#efefef]">
            <Shield size={20} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-bold">Emergency during a trip?</h2>
          <p className="mt-2 text-base text-[#5e5e5e]">
            If you feel unsafe, use the SOS button in your active ride or call emergency services.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <a href="tel:112" className="uber-btn uber-btn-danger uber-btn-sm">
              <Phone size={14} aria-hidden="true" />
              Dial 112
            </a>
            <a href="tel:+9118002022026" className="uber-btn uber-btn-ghost uber-btn-sm">Call safety line</a>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mt-14 border-t border-[#e2e2e2] pt-10" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="text-2xl font-bold">Frequently asked questions</h2>

        <div className="relative mt-5 max-w-xl">
          <label htmlFor="faq-search" className="sr-only">Search questions</label>
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#757575]" aria-hidden="true" />
          <input
            id="faq-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search fares, cancellations, OTP…"
            className="uber-input pl-11"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              aria-pressed={selectedCategory === cat}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                selectedCategory === cat ? 'bg-black text-white' : 'bg-[#efefef] hover:bg-[#e2e2e2]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {filteredFaqs.length > 0 ? (
          <ul className="mt-6 max-w-3xl divide-y divide-[#e2e2e2] border-y border-[#e2e2e2]">
            {filteredFaqs.map((faq, i) => {
              const isOpen = openQuestion === faq.question;
              const panelId = `faq-panel-${i}`;
              return (
                <li key={faq.question}>
                  <button
                    type="button"
                    onClick={() => setOpenQuestion(isOpen ? null : faq.question)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-black"
                  >
                    <span>
                      <span className="block text-sm text-[#757575]">{faq.category}</span>
                      <span className="mt-1 block text-lg font-medium">{faq.question}</span>
                    </span>
                    <ChevronDown
                      size={20}
                      className={`shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <p id={panelId} className="pb-5 text-base leading-relaxed text-[#5e5e5e]">
                      {faq.answer}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-6 max-w-3xl rounded-2xl bg-[#f6f6f6] p-6 text-center text-base text-[#5e5e5e]">
            No questions match your search.
          </p>
        )}
      </section>
    </div>
  );
}
