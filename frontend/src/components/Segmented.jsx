/** Gruppo di pulsanti a scelta singola. `options`: [{ value, label, title? }] */
export default function Segmented({ options, value, onChange, label }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="seg-btn"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          title={o.title}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
