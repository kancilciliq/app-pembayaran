export function MoneyInput({ value, onChange, placeholder = '0', id, disabled = false }) {
  const display = value === '' || value === null || value === undefined
    ? ''
    : Number(value).toLocaleString('id-ID');

  return (
    <div className="money-input">
      <span>Rp</span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={display}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => {
          const digits = event.target.value.replace(/[^\d]/g, '');
          onChange(digits === '' ? '' : Number(digits));
        }}
      />
    </div>
  );
}
