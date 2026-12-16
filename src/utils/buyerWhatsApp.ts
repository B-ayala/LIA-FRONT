const ARGENTINA_PREFIX = '54';
// wa.me pide el número internacional: celulares de Argentina van como 54 9 + área + número.
const ARGENTINA_MOBILE_PREFIX = '549';

/** Link de WhatsApp a partir de lo que cargó el comprador ("11 2345-6789", "+54 9 11…"). */
export const buildBuyerWhatsAppUrl = (phone: string): string => {
  const digits = phone.replace(/\D/g, '');
  const international = digits.startsWith(ARGENTINA_PREFIX)
    ? digits
    : `${ARGENTINA_MOBILE_PREFIX}${digits.replace(/^0/, '')}`;
  return `https://wa.me/${international}`;
};
