import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Inbox, Mail, RefreshCw } from 'lucide-react';
import { Box, Pagination } from '@mui/material';
import LiaLoader from '../../../components/common/LiaLoader/LiaLoader';
import { ADMIN_PAGE_SIZE, getTotalPages } from '../../../utils/serverPagination';
import { CONTACT_SUBJECT_LABEL, getContactMessages, type ContactMessage } from '../../../services/contactService';
import './ContactMessages.css';

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Argentina/Buenos_Aires',
});

const formatDate = (value: string | null): string => (value ? dateFormatter.format(new Date(value)) : 'Sin fecha');

const MessageCard = ({ message }: { message: ContactMessage }) => (
  <article className="admin-card contact-message-card">
    <header className="contact-message-head">
      <div>
        <h2 className="contact-message-subject">{CONTACT_SUBJECT_LABEL[message.subject] ?? message.subject}</h2>
        <p className="contact-message-from">
          {message.name} · <a href={`mailto:${message.email}`}>{message.email}</a>
        </p>
      </div>
      <time className="contact-message-date" dateTime={message.created_at ?? undefined}>{formatDate(message.created_at)}</time>
    </header>
    <p className="contact-message-body">{message.message}</p>
    <a className="admin-btn-secondary admin-flex-center gap-2 contact-message-reply" href={`mailto:${message.email}`}>
      <Mail size={16} aria-hidden="true" /> Responder por mail
    </a>
  </article>
);

/** Mensajes del formulario de Contacto (antes solo quedaban en la base, sin pantalla). */
const ContactMessages = () => {
  const [rows, setRows] = useState<ContactMessage[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const requestIdRef = useRef(0);
  const totalPages = getTotalPages(total);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setFailed(false);
    try {
      const result = await getContactMessages({ limit: ADMIN_PAGE_SIZE, offset: (page - 1) * ADMIN_PAGE_SIZE });
      if (requestId !== requestIdRef.current) return;
      setRows(result.rows);
      setTotal(result.total);
    } catch {
      if (requestId === requestIdRef.current) setFailed(true);
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const renderBody = () => {
    if (loading) {
      return (
        <div className="admin-card sales-empty-state" aria-busy="true">
          <LiaLoader size="md" />
          <p className="sales-empty-subtitle">Cargando mensajes…</p>
        </div>
      );
    }
    if (failed) {
      return (
        <div className="admin-card sales-empty-state" role="alert">
          <AlertTriangle size={48} className="sales-empty-icon" />
          <p className="sales-empty-title">No pudimos cargar los mensajes</p>
          <p className="sales-empty-subtitle">Revisá tu conexión e intentá de nuevo.</p>
          <button className="admin-btn-secondary admin-flex-center gap-2" onClick={() => void load()}>
            <RefreshCw size={16} /> Reintentar
          </button>
        </div>
      );
    }
    if (rows.length === 0) {
      return (
        <div className="admin-card sales-empty-state">
          <Inbox size={48} className="sales-empty-icon" />
          <p className="sales-empty-title">Todavía no hay mensajes</p>
          <p className="sales-empty-subtitle">Cuando alguien escriba desde la página de Contacto, el mensaje aparece acá.</p>
        </div>
      );
    }
    return (
      <>
        <div className="contact-messages-list">
          {rows.map((message) => <MessageCard key={message.id} message={message} />)}
        </div>
        {totalPages > 1 && (
          <Box display="flex" justifyContent="center" pt={1} pb={0.5}>
            <Pagination count={totalPages} page={page} onChange={(_, next) => setPage(next)} size="small" color="primary" />
          </Box>
        )}
      </>
    );
  };

  return (
    <div className="admin-contact-messages-page">
      <div className="admin-page-header admin-flex-between">
        <div>
          <h1 className="admin-page-title">Mensajes</h1>
          <p className="admin-page-subtitle">Consultas enviadas desde la página de Contacto. También te llega un aviso por mail.</p>
        </div>
        <button className="admin-btn-secondary admin-flex-center gap-2" onClick={() => void load()}>
          <RefreshCw size={16} /> Actualizar
        </button>
      </div>
      {renderBody()}
    </div>
  );
};

export default ContactMessages;
