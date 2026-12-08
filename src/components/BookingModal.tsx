import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Calendar, User, Phone, Sparkles, CheckCircle2 } from 'lucide-react';
import { Room, BookingSubmission } from '../types';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedRoom: Room | null;
  rooms: Room[];
  onBookingSuccess: (newBooking: BookingSubmission) => void;
}

export default function BookingModal({
  isOpen,
  onClose,
  selectedRoom,
  rooms,
  onBookingSuccess
}: BookingModalProps) {
  const [activeRoom, setActiveRoom] = useState<Room | null>(selectedRoom);
  const [guestName, setGuestName] = useState('');
  const [contactValue, setContactValue] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guestsCount, setGuestsCount] = useState(2);
  const [message, setMessage] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Keep selected room synced whenever modal opens, selectedRoom changes, or room prices update
  React.useEffect(() => {
    if (selectedRoom) {
      setActiveRoom(selectedRoom);
    } else if (isOpen) {
      setActiveRoom(rooms.length > 0 ? rooms[0] : null);
    }
  }, [isOpen, selectedRoom]);

  React.useEffect(() => {
    if (!isOpen || selectedRoom || rooms.length === 0) return;
    if (!activeRoom || !rooms.some(r => r.id === activeRoom.id)) {
      setActiveRoom(rooms[0]);
    }
  }, [isOpen, selectedRoom, rooms, activeRoom]);

  const resolvedRoom =
    rooms.find(r => r.id === activeRoom?.id) ||
    (selectedRoom ? rooms.find(r => r.id === selectedRoom.id) || selectedRoom : null) ||
    (rooms.length > 0 ? rooms[0] : null);

  const calculateDays = () => {
    if (!checkIn || !checkOut) return 1;
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    if (end <= start) return 1;
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 1;
  };

  const currentPrice = resolvedRoom ? Number(resolvedRoom.priceNpr) || 0 : 0;
  const numDays = calculateDays();
  const totalPricing = currentPrice * numDays;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName || !contactValue || !checkIn || !checkOut) {
      setErrorMsg('Please complete all reservation fields.');
      return;
    }

    if (new Date(checkIn) >= new Date(checkOut)) {
      setErrorMsg('Check-out must be after check-in.');
      return;
    }

    const newBooking: BookingSubmission = {
      id: 'RES-' + Math.floor(100000 + Math.random() * 900000),
      guestName,
      contactMethod: contactValue.includes('@') ? 'email' : 'phone',
      contactValue,
      checkIn,
      checkOut,
      guestsCount,
      roomId: resolvedRoom?.id || 'unknown',
      roomName: resolvedRoom?.name || 'Room',
      status: 'pending',
      pricingNpr: totalPricing,
      message: message.trim() || undefined
    };

    const existingBookings = JSON.parse(localStorage.getItem('safari_bookings') || '[]');
    existingBookings.push(newBooking);
    localStorage.setItem('safari_bookings', JSON.stringify(existingBookings));

    // Send booking email to info@safariwildlifecamp.com.np via server endpoint
    fetch('./api.php?action=send_booking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingId: newBooking.id,
        guestName,
        contactValue,
        checkIn,
        checkOut,
        guestsCount: guestsCount.toString(),
        roomName: resolvedRoom?.name || 'Room',
        totalPricing: totalPricing + ' NPR',
        message: message.trim(),
        to: 'info@safariwildlifecamp.com.np'
      })
    }).catch(() => {});

    // Submit natively via the hidden form in index.html for Bisup / cPanel form scraping scripts
    try {
      const nativeForm = document.getElementById('bisup-booking-form') as HTMLFormElement | null;
      if (nativeForm) {
        const inputs = {
          recipientEmail: 'info@safariwildlifecamp.com.np',
          guestName,
          contactValue,
          checkIn,
          checkOut,
          guestsCount: guestsCount.toString(),
          roomName: resolvedRoom?.name || 'Room',
          totalPricing: totalPricing + ' NPR',
          message
        };

        Object.entries(inputs).forEach(([key, val]) => {
          const inputEl = nativeForm.querySelector(`input[name="${key}"]`) as HTMLInputElement | null;
          if (inputEl) {
            inputEl.value = val;
            inputEl.dispatchEvent(new Event('input', { bubbles: true }));
            inputEl.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });

        const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
        nativeForm.dispatchEvent(submitEvent);

        if (typeof nativeForm.requestSubmit === 'function') {
          nativeForm.requestSubmit();
        } else {
          nativeForm.submit();
        }
      }
    } catch (err) {
      console.warn('Native form submit failed, fallback to local record:', err);
    }

    onBookingSuccess(newBooking);
    setIsSubmitted(true);
    setErrorMsg('');
  };

  const resetForm = () => {
    setGuestName('');
    setContactValue('');
    setCheckIn('');
    setCheckOut('');
    setGuestsCount(2);
    setMessage('');
    setErrorMsg('');
    setIsSubmitted(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={resetForm}
            className="absolute inset-0 bg-teal-dark/80 backdrop-blur-md"
            id="modal-backdrop"
          />

          {/* Form container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative w-full max-w-md bg-warm-white rounded-2xl shadow-xl overflow-hidden border border-brass/35 z-10 p-6 sm:p-7 max-h-[92vh] overflow-y-auto"
          >
            {/* Close Button */}
            <button
              onClick={resetForm}
              className="absolute top-4 right-4 text-teal-dark/70 hover:text-brass transition-colors p-1.5 rounded-full hover:bg-teal-dark/5 cursor-pointer"
              id="close-booking-modal"
              aria-label="Close booking modal"
            >
              <X className="w-5 h-5" />
            </button>

            {!isSubmitted ? (
              <form
                onSubmit={handleSubmit}
                className="space-y-4"
                name="booking-form"
                data-bisup-form="true"
              >
                <input type="hidden" name="form-name" value="booking-form" />
                <div className="space-y-1 pr-6">
                  <div className="flex items-center gap-1.5 text-brass">
                    <Sparkles className="w-4 h-4" />
                    <span className="text-[10px] uppercase tracking-widest font-mono font-bold">Room Reservation</span>
                  </div>
                  <h3 className="font-serif text-2xl text-teal-dark font-bold">
                    Book Your Stay
                  </h3>
                </div>

                {errorMsg && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs py-2 px-3 rounded-lg font-medium">
                    {errorMsg}
                  </div>
                )}

                {/* Room Selection */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-teal-dark/65 font-bold font-mono">
                    Select Room
                  </label>
                  <select
                    value={resolvedRoom?.id || ''}
                    onChange={(e) => {
                      const next = rooms.find(r => r.id === e.target.value);
                      if (next) setActiveRoom(next);
                    }}
                    className="w-full bg-warm-cream border border-brass/35 text-teal-dark rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-brass"
                  >
                    {rooms.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.name} — Rs {r.priceNpr.toLocaleString('en-NP')} / Night
                      </option>
                    ))}
                  </select>
                </div>

                {/* Live Pricing Box matching Room Card */}
                <div className="bg-warm-cream border border-brass/30 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-[9px] font-mono uppercase tracking-wider text-teal-dark/60 font-bold">
                      Room Price
                    </span>
                    <span className="font-serif text-sm font-bold text-teal-dark">
                      Rs {currentPrice.toLocaleString('en-NP')} <span className="text-[10px] font-mono font-normal text-teal-dark/65">/ Night</span>
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[9px] font-mono uppercase tracking-wider text-teal-dark/60 font-bold">
                      Total ({numDays} {numDays === 1 ? 'Night' : 'Nights'})
                    </span>
                    <span className="font-serif text-base font-bold text-brass-dark">
                      Rs {totalPricing.toLocaleString('en-NP')}
                    </span>
                  </div>
                </div>

                {/* Full Name */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-teal-dark/65 font-bold font-mono flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-brass" /> Guest Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Abhishek Shrestha"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="w-full bg-warm-cream border border-brass/35 text-teal-dark rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-brass placeholder:text-teal-dark/35"
                  />
                </div>

                {/* Contact */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-teal-dark/65 font-bold font-mono flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-brass" /> Phone or Email
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="yourname@domain.com or +977 9XXXXXXXXX"
                    value={contactValue}
                    onChange={(e) => setContactValue(e.target.value)}
                    className="w-full bg-warm-cream border border-brass/35 text-teal-dark rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-brass placeholder:text-teal-dark/35"
                  />
                </div>

                {/* Dates */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider text-teal-dark/65 font-bold font-mono flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-brass" /> Check-in
                    </label>
                    <input
                      type="date"
                      required
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="w-full bg-warm-cream border border-brass/35 text-teal-dark rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-brass"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider text-teal-dark/65 font-bold font-mono flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-brass" /> Check-out
                    </label>
                    <input
                      type="date"
                      required
                      value={checkOut}
                      disabled={!checkIn}
                      min={checkIn}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="w-full bg-warm-cream border border-brass/35 text-teal-dark rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-brass disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Guest Capacity Selection */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-teal-dark/65 font-bold font-mono block">
                    No. of Guests
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(Number(e.target.value))}
                    className="w-full bg-warm-cream border border-brass/35 text-teal-dark rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-brass font-mono"
                  />
                </div>

                {/* Special Requests */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-teal-dark/65 font-bold font-mono block">
                    Message (Optional)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Any special requests or notes..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full bg-warm-cream border border-brass/35 text-teal-dark rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-brass placeholder:text-teal-dark/35 resize-none"
                  />
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-teal-dark hover:bg-teal-light text-warm-white font-serif font-bold text-sm uppercase tracking-widest rounded-xl transition-all shadow-md active:scale-[0.98] cursor-pointer text-brass-light"
                    id="confirm-booking-btn"
                  >
                    Reserve Room
                  </button>
                </div>
              </form>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center py-8 text-center space-y-5"
              >
                <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h4 className="font-serif text-2xl text-teal-dark font-bold">
                  Booking Reserved
                </h4>
                <button
                  type="button"
                  onClick={resetForm}
                  className="w-full py-2.5 bg-teal-dark text-warm-white font-serif text-sm font-bold uppercase tracking-widest rounded-xl hover:bg-teal-light transition-colors cursor-pointer"
                >
                  Close
                </button>
              </motion.div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
