import { useState, type ChangeEvent } from 'react';
import PillInput from './PillInput';
import {
  DELIVERY_MAX_LENGTH,
  type DeliveryContact,
  type DeliveryContactErrors,
  type DeliveryContactField,
} from '../deliveryContact';
import './DeliveryContactFields.css';

interface DeliveryContactFieldsProps {
  value: DeliveryContact;
  errors: DeliveryContactErrors;
  onChange: (next: DeliveryContact) => void;
}

const NOTES_ID = 'delivery-notes';
const NOTES_HINT_ID = `${NOTES_ID}-hint`;

/** Datos para coordinar el envío. Los errores aparecen al salir de cada campo, no mientras se escribe. */
const DeliveryContactFields = ({ value, errors, onChange }: DeliveryContactFieldsProps) => {
  const [touched, setTouched] = useState<Partial<Record<DeliveryContactField, boolean>>>({});

  const bind = (name: DeliveryContactField) => ({
    value: value[name],
    maxLength: DELIVERY_MAX_LENGTH[name],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange({ ...value, [name]: event.target.value }),
    onBlur: () => setTouched((prev) => ({ ...prev, [name]: true })),
  });
  const visibleError = (name: DeliveryContactField) => (touched[name] ? errors[name] : undefined);

  return (
    <fieldset className="delivery-contact">
      <legend className="delivery-contact__legend">Datos para coordinar el envío</legend>
      <p className="delivery-contact__intro">
        Te escribimos por WhatsApp para acordar cómo y cuándo te llega el pedido.
      </p>
      <PillInput
        id="delivery-phone"
        label="WhatsApp"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required
        placeholder="Ej: 11 2345 6789"
        hint="Con código de área, sin el 0 ni el 15."
        error={visibleError('phone')}
        {...bind('phone')}
      />
      <PillInput
        id="delivery-locality"
        label="Localidad o barrio"
        autoComplete="address-level2"
        required
        placeholder="Ej: Ramos Mejía"
        error={visibleError('locality')}
        {...bind('locality')}
      />
      <PillInput
        id="delivery-address"
        label="Dirección (opcional)"
        autoComplete="street-address"
        placeholder="Calle, número, piso y depto"
        hint="Sumala si querés que te lo lleven a tu casa."
        {...bind('address')}
      />
      <div className="pill-input">
        <label className="pill-input__label" htmlFor={NOTES_ID}>Aclaraciones (opcional)</label>
        <textarea
          id={NOTES_ID}
          className="pill-input__field delivery-contact__notes"
          rows={3}
          placeholder="Ej: horarios en que estás, entre qué calles, punto de encuentro"
          aria-describedby={NOTES_HINT_ID}
          {...bind('notes')}
        />
        <p id={NOTES_HINT_ID} className="pill-input__hint delivery-contact__counter">
          {value.notes.length}/{DELIVERY_MAX_LENGTH.notes}
        </p>
      </div>
    </fieldset>
  );
};

export default DeliveryContactFields;
