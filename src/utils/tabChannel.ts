/**
 * Mensajes entre pestañas del mismo navegador vía BroadcastChannel. Si el navegador no lo soporta
 * devuelve un canal inerte: la app sigue funcionando, solo que cada pestaña se entera por su cuenta.
 * Solo se entregan los mensajes que pasan `isMessage`; los de otras pestañas no son de confianza.
 */

export interface TabChannel<T> {
  post: (message: T) => void;
  close: () => void;
}

const noopChannel = <T>(): TabChannel<T> => ({ post: () => undefined, close: () => undefined });

export function openTabChannel<T>(
  name: string,
  isMessage: (data: unknown) => data is T,
  onMessage: (message: T) => void,
): TabChannel<T> {
  if (typeof BroadcastChannel === 'undefined') return noopChannel<T>();
  const channel = new BroadcastChannel(name);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (isMessage(event.data)) onMessage(event.data);
  };
  return { post: (message) => channel.postMessage(message), close: () => channel.close() };
}
