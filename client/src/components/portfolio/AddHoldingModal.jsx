import { useState } from 'react';
import Modal from '../common/Modal';
import StockAutocomplete from '../common/StockAutocomplete';
import { useAddHolding } from '../../hooks/usePortfolio';

const ASSET_CLASSES = ['equity', 'mutual_fund', 'gold', 'fd', 'crypto'];
const TODAY = new Date().toISOString().slice(0, 10);

export default function AddHoldingModal({ onClose }) {
  const addHolding = useAddHolding();
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({
    quantity: '', avgBuyPrice: '', sector: '', assetClass: 'equity', date: TODAY,
    schemeCode: '', schemeName: '',
  });
  const [error, setError] = useState(null);
  const isMutualFund = form.assetClass === 'mutual_fund';

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    // Switching asset class also clears whichever identification fields
    // belong to the OTHER mode — otherwise a leftover Yahoo selection or
    // scheme code from before the switch could silently ride along into
    // the submit for the wrong pricing path.
    if (name === 'assetClass') {
      setSelected(null);
      setForm((prev) => ({ ...prev, assetClass: value, schemeCode: '', schemeName: '' }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    // Mutual fund holdings are priced via AMFI's daily NAV file, which is keyed
    // by numeric scheme code, not a Yahoo Finance ticker — the Stock search
    // above only ever searches Yahoo, so it can't be used to identify a fund.
    // A holding created with a Yahoo ticker here would silently price itself
    // at avgBuyPrice forever (the AMFI lookup would just never match), so this
    // path collects the scheme code/name directly instead.
    const identity = isMutualFund
      ? { ticker: form.schemeCode.trim(), exchange: 'NSE', name: form.schemeName.trim() || form.schemeCode.trim() }
      : selected && { ticker: selected.ticker, exchange: selected.exchange, name: selected.name };

    if (!identity || (isMutualFund && !form.schemeCode.trim())) {
      setError(isMutualFund ? 'Enter the fund’s AMFI scheme code first.' : 'Search and select a stock first.');
      return;
    }
    try {
      await addHolding.mutateAsync({
        ...identity,
        sector: form.sector || undefined,
        quantity: parseFloat(form.quantity),
        avgBuyPrice: parseFloat(form.avgBuyPrice),
        assetClass: form.assetClass,
        date: new Date(form.date).toISOString(),
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to add holding.');
    }
  };

  return (
    <Modal title="Add Holding" onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {isMutualFund ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="schemeCode" className="mb-1 block text-sm font-medium text-text-secondary">AMFI Scheme Code</label>
              <input
                id="schemeCode" name="schemeCode" type="text" inputMode="numeric" required
                value={form.schemeCode} onChange={handleFormChange}
                className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
              />
              <p className="mt-1 text-xs text-text-tertiary">Look this up on amfiindia.com — search isn't available for funds yet.</p>
            </div>
            <div>
              <label htmlFor="schemeName" className="mb-1 block text-sm font-medium text-text-secondary">Scheme Name</label>
              <input
                id="schemeName" name="schemeName" type="text" required
                value={form.schemeName} onChange={handleFormChange}
                className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        ) : (
          <StockAutocomplete selected={selected} onSelect={setSelected} />
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="quantity" className="mb-1 block text-sm font-medium text-text-secondary">Quantity</label>
            <input
              id="quantity" name="quantity" type="number" min="0.0001" step="any" required
              value={form.quantity} onChange={handleFormChange}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="avgBuyPrice" className="mb-1 block text-sm font-medium text-text-secondary">Avg. Buy Price (₹)</label>
            <input
              id="avgBuyPrice" name="avgBuyPrice" type="number" min="0.01" step="0.01" required
              value={form.avgBuyPrice} onChange={handleFormChange}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sector" className="mb-1 block text-sm font-medium text-text-secondary">Sector (optional)</label>
            <input
              id="sector" name="sector" type="text"
              value={form.sector} onChange={handleFormChange}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="assetClass" className="mb-1 block text-sm font-medium text-text-secondary">Asset Class</label>
            <select
              id="assetClass" name="assetClass" value={form.assetClass} onChange={handleFormChange}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            >
              {ASSET_CLASSES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="date" className="mb-1 block text-sm font-medium text-text-secondary">Purchase Date</label>
          <input
            id="date" name="date" type="date" required value={form.date} onChange={handleFormChange}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={addHolding.isPending}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {addHolding.isPending ? 'Adding…' : 'Add Holding'}
        </button>
      </form>
    </Modal>
  );
}
