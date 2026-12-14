import { useState } from 'react';
import Modal from './Modal';
import { api } from '../api';
import { fmtDateTime, money } from '../utils';

const METHODS = [
  { id: 'upi', label: 'UPI', hint: 'GPay, PhonePe, Paytm' },
  { id: 'card', label: 'Card', hint: 'Credit or debit' },
  { id: 'netbanking', label: 'Net banking', hint: 'Major banks' },
  { id: 'wallet', label: 'Wallet', hint: 'Paytm, Amazon Pay' },
];
const BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra Bank'];
const WALLETS = ['Paytm', 'Amazon Pay', 'PhonePe'];

/** Returns an error message for the chosen method's details, or '' when they look valid. */
function validatePayment(method, d) {
  if (method === 'upi') return /^[\w.-]{2,}@[a-z]{2,}$/i.test(d.upi.trim()) ? '' : 'Enter a valid UPI ID, e.g. name@okbank';
  if (method === 'card') {
    if (!/^\d{16}$/.test(d.card.replace(/\s/g, ''))) return 'Card number must be 16 digits';
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(d.expiry)) return 'Expiry must be MM/YY';
    if (!/^\d{3}$/.test(d.cvv)) return 'CVV must be 3 digits';
    return '';
  }
  if (method === 'netbanking') return d.bank ? '' : 'Choose your bank';
  return d.wallet ? '' : 'Choose a wallet';
}

/**
 * Two-step checkout: 1) choose ticket count, 2) choose a payment method and pay.
 * The gateway is SIMULATED (test mode): payment details stay in the browser and only the
 * method name is sent to the API. The booking itself is still the atomic, seat-safe request.
 */
export default function BookModal({ event, onClose, onDone }) {
  const [step, setStep] = useState('tickets');
  const [tickets, setTickets] = useState(1);
  const [method, setMethod] = useState('upi');
  const [details, setDetails] = useState({ upi: '', card: '', expiry: '', cvv: '', bank: '', wallet: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const max = event.seatsAvailable;
  const total = event.price * tickets;
  const setD = (k, fmt = (v) => v) => (e) => setDetails({ ...details, [k]: fmt(e.target.value) });

  const pay = async () => {
    const problem = validatePayment(method, details);
    if (problem) return setError(problem);
    setBusy(true); setError('');
    try {
      await new Promise((r) => setTimeout(r, 1200)); // simulated gateway latency
      await api.book(event.id, tickets, method);
      onDone(`Payment of ${money(total)} successful · ${tickets} ticket${tickets > 1 ? 's' : ''} booked for ${event.name}`);
    } catch (err) { setError(err.message); setBusy(false); } // e.g. seats sold out in the meantime
  };

  return (
    <Modal title={step === 'tickets' ? 'Confirm your booking' : 'Payment'} onClose={onClose}>
      <div className="mb-5 rounded-2xl bg-slate-50 p-4">
        <p className="font-display text-lg font-extrabold">{event.name}</p>
        <p className="text-sm text-slate-600">{event.venue} · {fmtDateTime(event.dateTime)}</p>
        <p className="mt-1 text-sm font-bold text-violet">{money(event.price)} per ticket</p>
      </div>

      {step === 'tickets' ? (
        <>
          <label className="label" htmlFor="tickets">Number of tickets</label>
          <div className="flex items-center gap-3">
            <button className="btn-ghost !h-10 !w-10 !p-0" aria-label="Fewer tickets" disabled={tickets <= 1} onClick={() => setTickets(tickets - 1)}>−</button>
            <input id="tickets" type="number" min={1} max={max} value={tickets} className="field w-20 text-center"
                   onChange={(e) => setTickets(Math.floor(Number(e.target.value)) || 1)} />
            <button className="btn-ghost !h-10 !w-10 !p-0" aria-label="More tickets" disabled={tickets >= max} onClick={() => setTickets(tickets + 1)}>+</button>
            <span className="text-xs text-slate-500">{max} available</span>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-dashed border-slate-200 pt-4">
            <span className="text-sm text-slate-600">Total</span><span className="font-display text-2xl font-extrabold">{money(total)}</span>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={onClose}>Not now</button>
            <button className="btn-primary" disabled={tickets < 1 || tickets > max} onClick={() => setStep('payment')}>Continue to payment</button>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment method">
            {METHODS.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={method === m.id}
                      onClick={() => { setMethod(m.id); setError(''); }}
                      className={`rounded-2xl border p-3 text-left transition ${method === m.id ? 'border-violet bg-violet/10 ring-2 ring-violet/30' : 'border-slate-200 hover:border-violet'}`}>
                <span className="block text-sm font-bold">{m.label}</span>
                <span className="text-xs text-slate-500">{m.hint}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3">
            {method === 'upi' && (<div><label className="label" htmlFor="upi">UPI ID</label>
              <input id="upi" className="field" placeholder="name@okbank" value={details.upi} onChange={setD('upi')} /></div>)}
            {method === 'card' && (<>
              <div><label className="label" htmlFor="card">Card number</label>
                <input id="card" inputMode="numeric" autoComplete="off" className="field" placeholder="1234 5678 9012 3456" value={details.card}
                       onChange={setD('card', (v) => v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim())} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label" htmlFor="expiry">Expiry</label>
                  <input id="expiry" className="field" placeholder="MM/YY" value={details.expiry}
                         onChange={setD('expiry', (v) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; })} /></div>
                <div><label className="label" htmlFor="cvv">CVV</label>
                  <input id="cvv" type="password" inputMode="numeric" autoComplete="off" className="field" placeholder="•••" value={details.cvv}
                         onChange={setD('cvv', (v) => v.replace(/\D/g, '').slice(0, 3))} /></div>
              </div></>)}
            {method === 'netbanking' && (<div><label className="label" htmlFor="bank">Bank</label>
              <select id="bank" className="field" value={details.bank} onChange={setD('bank')}>
                <option value="">Select your bank</option>{BANKS.map((b) => <option key={b}>{b}</option>)}</select></div>)}
            {method === 'wallet' && (<div><label className="label" htmlFor="wallet">Wallet</label>
              <select id="wallet" className="field" value={details.wallet} onChange={setD('wallet')}>
                <option value="">Select a wallet</option>{WALLETS.map((w) => <option key={w}>{w}</option>)}</select></div>)}
          </div>

          <p className="mt-3 text-xs text-slate-500">Test mode: no real money is charged and payment details are never stored or sent to the server.</p>
          {error && <p role="alert" className="alert-error mt-3">{error}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" disabled={busy} onClick={() => { setStep('tickets'); setError(''); }}>Back</button>
            <button className="btn-primary" disabled={busy} onClick={pay}>{busy ? 'Processing…' : `Pay ${money(total)}`}</button>
          </div>
        </>
      )}
    </Modal>
  );
}