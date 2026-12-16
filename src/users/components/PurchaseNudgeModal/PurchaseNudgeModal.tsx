import type { ReactNode } from 'react';
import MuiThemeScope from '../../../components/common/MuiTheme/MuiThemeScope';
import { Dialog, DialogContent, IconButton, Zoom, Box, Button, useMediaQuery } from '@mui/material';
import { FiAlertTriangle, FiClock, FiInfo, FiX } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import type { NudgeView, TransferNudge } from '../../pages/checkout/hooks/useTransferNudge';
import { formatDeadlineClock, formatTimeLeft } from '../../pages/checkout/transferDeadline';
import { TRANSFER_ALIAS, formatAmount, formatAmountForBank } from '../../pages/checkout/checkoutUtils';
import CopyField from '../../pages/checkout/components/CopyField';

interface PurchaseNudgeModalProps {
  nudge: TransferNudge;
  /** Monto del pedido por transferencia: se repite junto al plazo para que no tenga que volver atrás. */
  transferAmount: number | null;
}

type OptionVariant = 'primary' | 'neutral' | 'danger';

interface NudgeAction {
  label: string;
  variant: OptionVariant;
  onClick: () => void;
  /** Foco inicial de la vista: siempre la opción que NO libera la reserva. */
  autoFocus?: boolean;
}

interface ViewContent {
  icon: ReactNode;
  title: string;
  body: ReactNode;
  details?: ReactNode;
  actions: NudgeAction[];
}

const VARIANT_SX: Record<OptionVariant, object> = {
  primary: { color: '#fff', background: '#10b981', '&:hover': { background: '#059669' } },
  neutral: { color: '#374151', background: '#f3f4f6', '&:hover': { background: '#e5e7eb' } },
  danger: { color: '#b91c1c', background: '#fef2f2', '&:hover': { background: '#fee2e2' } },
};

const ICON_COLOR = { whatsapp: '#25D366', warning: '#d97706', info: '#6b7280' } as const;

const deadlineBody = (secondsLeft: number | null) => {
  const seconds = secondsLeft ?? 0;
  return (
    <>
      Tenés <strong>{formatTimeLeft(seconds)}</strong> (hasta las {formatDeadlineClock(seconds)}) para realizar
      el pago y enviar el comprobante. Si no lo hacés dentro de ese plazo, liberaremos automáticamente tu reserva.
    </>
  );
};

// Después de "Entendido" se vacía el carrito y se pierde el panel del pedido: alias y monto viajan acá.
const transferData = (amount: number | null) => (
  <dl style={{ display: 'grid', gap: 8, width: '100%', margin: 0, textAlign: 'left' }}>
    <CopyField label="Alias" display={TRANSFER_ALIAS} />
    {amount !== null && (
      <CopyField label="Monto a transferir" display={`$${formatAmount(amount)}`} copyValue={formatAmountForBank(amount)} />
    )}
  </dl>
);

const buildViewContent = (
  nudge: TransferNudge,
  iconSize: number,
  transferAmount: number | null,
): Record<NudgeView, ViewContent> => ({
  ask: {
    icon: <FaWhatsapp size={iconSize} color={ICON_COLOR.whatsapp} />,
    title: '¿Pudiste completar tu compra?',
    body: 'Te abrimos WhatsApp con el detalle de tu pedido. Contanos cómo te fue para reservar tu stock o liberarlo si no seguís.',
    actions: [
      { label: 'Sí, ya envié el comprobante', variant: 'primary', onClick: nudge.confirmSent },
      { label: 'Todavía no lo envié', variant: 'neutral', onClick: nudge.notSentYet },
      { label: 'No, cancelar mi pedido', variant: 'danger', onClick: nudge.requestCancel },
    ],
  },
  'confirm-cancel': {
    icon: <FiAlertTriangle size={iconSize} color={ICON_COLOR.warning} aria-hidden="true" />,
    title: '¿Estás seguro de que querés salir?',
    body: 'Si continuás, liberaremos tu reserva y los productos volverán a estar disponibles.',
    actions: [
      { label: 'No, mantener mi reserva', variant: 'neutral', onClick: nudge.keepReservation, autoFocus: true },
      { label: 'Sí, liberar mi reserva', variant: 'danger', onClick: nudge.confirmCancel },
    ],
  },
  deadline: {
    icon: <FiClock size={iconSize} color={ICON_COLOR.whatsapp} aria-hidden="true" />,
    title: 'Tu reserva sigue activa',
    body: deadlineBody(nudge.secondsLeft),
    details: transferData(transferAmount),
    actions: [{ label: 'Entendido', variant: 'primary', onClick: nudge.closeDeadline, autoFocus: true }],
  },
  inactive: {
    icon: <FiInfo size={iconSize} color={ICON_COLOR.info} aria-hidden="true" />,
    title: 'Tu reserva ya no está activa',
    body: 'Venció el plazo o el pedido ya fue procesado. Revisá «Mis compras» o escribinos por WhatsApp si tenés dudas.',
    actions: [{ label: 'Volver a la tienda', variant: 'primary', onClick: nudge.finish, autoFocus: true }],
  },
});

const PurchaseNudgeModalContent = ({ nudge, transferAmount }: PurchaseNudgeModalProps) => {
  const isMobile = useMediaQuery('(max-width:479px)');
  const { nudgeOpen, nudgeBusy, nudgeError, view, dismiss } = nudge;
  const content = buildViewContent(nudge, isMobile ? 40 : 48, transferAmount)[view];

  return (
    <Dialog
      open={nudgeOpen}
      onClose={dismiss}
      maxWidth="xs"
      TransitionComponent={Zoom}
      transitionDuration={350}
      aria-labelledby="nudge-title"
      aria-describedby="nudge-body"
      sx={{
        zIndex: 2100,
        '& .MuiBackdrop-root': { background: 'rgba(0,0,0,0.5)' },
        '& .MuiDialog-paper': {
          borderRadius: '12px',
          maxWidth: isMobile ? '90vw' : '420px',
          width: '100%',
          textAlign: 'center',
          position: 'relative',
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
        },
      }}
    >
      <IconButton
        onClick={dismiss}
        aria-label="Cerrar"
        disabled={nudgeBusy}
        sx={{
          position: 'absolute',
          top: 12,
          right: 12,
          width: 32,
          height: 32,
          color: '#9ca3af',
          borderRadius: '6px',
          zIndex: 1,
          '&:hover': { background: '#f3f4f6', color: '#1f2937' },
        }}
      >
        <FiX size={20} />
      </IconButton>

      <DialogContent
        aria-live="polite"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '14px',
          p: isMobile ? '30px 20px' : '40px 30px',
        }}
      >
        <Box sx={{ display: 'flex' }}>{content.icon}</Box>
        <h3 id="nudge-title" style={{ fontSize: isMobile ? 18 : 20, fontWeight: 600, color: '#1f2937', margin: 0, lineHeight: 1.3 }}>
          {content.title}
        </h3>
        <p id="nudge-body" style={{ fontSize: isMobile ? 13 : 14, color: '#6b7280', margin: 0, lineHeight: 1.6 }}>
          {content.body}
        </p>
        {content.details}

        {nudgeError && (
          <p role="alert" style={{ fontSize: 13, color: '#b91c1c', margin: 0 }}>
            {nudgeError}
          </p>
        )}

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, width: '100%', mt: 1 }}>
          {content.actions.map((action) => (
            <Button
              key={`${view}-${action.label}`}
              onClick={action.onClick}
              disabled={nudgeBusy}
              autoFocus={action.autoFocus}
              fullWidth
              sx={{
                py: 1.25,
                minHeight: 44,
                borderRadius: '8px',
                fontSize: 14,
                fontWeight: 600,
                textTransform: 'none',
                ...VARIANT_SX[action.variant],
                '&.Mui-disabled': { opacity: 0.6 },
              }}
            >
              {action.label}
            </Button>
          ))}
        </Box>
      </DialogContent>
    </Dialog>
  );
};

// Monta el theme de MUI en su propio chunk (ver MuiThemeScope): este
// componente solo se carga con lazy(), asi MUI no entra al bundle critico.
const PurchaseNudgeModal = (props: PurchaseNudgeModalProps) => (
  <MuiThemeScope>
    <PurchaseNudgeModalContent {...props} />
  </MuiThemeScope>
);

export default PurchaseNudgeModal;
