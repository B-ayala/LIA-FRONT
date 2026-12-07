import { useCallback, useState } from 'react';
import { useAuthStore } from '../store/authStore';

type LogoutContext = 'store' | 'admin';

const LOGOUT_MESSAGES: Record<LogoutContext, string> = {
  store: '¿Querés cerrar tu sesión? Vas a tener que volver a ingresar para comprar o ver tus pedidos.',
  admin: '¿Querés cerrar tu sesión? Vas a tener que volver a ingresar para acceder al panel de administración.',
};

/**
 * Cerrar sesión pide confirmación: un toque accidental (menú mobile, sidebar del admin)
 * no debe sacar al usuario. `dialogProps` va directo a ConfirmationModal.
 */
export const useLogoutConfirmation = (context: LogoutContext = 'store') => {
  const logout = useAuthStore(state => state.logout);
  const [isOpen, setIsOpen] = useState(false);

  const requestLogout = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const confirm = useCallback(() => { void logout(); }, [logout]);

  return {
    requestLogout,
    dialogProps: {
      isOpen,
      onClose: close,
      onActionClick: confirm,
      title: 'Cerrar sesión',
      message: LOGOUT_MESSAGES[context],
      actionButtonText: 'Cerrar sesión',
      cancelButtonText: 'Cancelar',
    },
  };
};
