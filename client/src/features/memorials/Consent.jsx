// Records how the user is authorised. This is a self-declaration, not identity verification.
export default function Consent({ value, onChange, scope }) {
  return (
    <fieldset className="space-y-3 rounded-xl bg-white/5 p-4 text-sm text-violet-100">
      <legend className="sr-only">{scope} authorisation</legend>
      <label className="block font-medium">
        How are you authorised?
        <select className="mt-1 w-full rounded-lg border border-violet-300/20 bg-night p-2"
          value={value.evidenceType} onChange={(e) => onChange({ ...value, evidenceType: e.target.value })}>
          <option value="own-material">These are my own memories and material</option>
          <option value="family-consent">The family has given consent</option>
          <option value="legal-representative">I am the legal representative</option>
        </select>
      </label>
      <label className="flex gap-2">
        <input type="checkbox" checked={value.confirmed} onChange={(e) => onChange({ ...value, confirmed: e.target.checked })} />
        <span>I confirm I am authorised to use {scope === 'voice' ? 'voice recordings and voice features' : 'this information'} for this memorial.</span>
      </label>
    </fieldset>
  );
}

export const emptyConsent = { evidenceType: 'own-material', confirmed: false };
