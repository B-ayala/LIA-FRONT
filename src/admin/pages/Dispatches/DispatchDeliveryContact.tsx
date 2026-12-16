import { MapPin, MessageCircle } from 'lucide-react';
import { buildBuyerWhatsAppUrl } from '../../../utils/buyerWhatsApp';

export interface DeliveryContactColumns {
    delivery_phone?: string | null;
    delivery_locality?: string | null;
    delivery_address?: string | null;
    delivery_notes?: string | null;
}

/** Datos que dejó el comprador para coordinar el envío. Sin teléfono (otras entregas) no muestra nada. */
const DispatchDeliveryContact = ({ row }: { row: DeliveryContactColumns }) => {
    if (!row.delivery_phone) return null;
    const place = [row.delivery_locality, row.delivery_address].filter(Boolean).join(' · ');

    return (
        <div className="dispatch-delivery">
            <a
                className="dispatch-delivery__phone"
                href={buildBuyerWhatsAppUrl(row.delivery_phone)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Escribir por WhatsApp al ${row.delivery_phone} (se abre en otra pestaña)`}
            >
                <MessageCircle size={13} aria-hidden="true" />
                {row.delivery_phone}
            </a>
            {place && (
                <span className="dispatch-delivery__place">
                    <MapPin size={13} aria-hidden="true" />
                    {place}
                </span>
            )}
            {row.delivery_notes && <span className="dispatch-delivery__notes">“{row.delivery_notes}”</span>}
        </div>
    );
};

export default DispatchDeliveryContact;
