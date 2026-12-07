import { useState, useEffect } from 'react';
import { FiMail, FiMapPin } from 'react-icons/fi';
import { FaWhatsapp, FaTiktok, FaFacebook } from 'react-icons/fa';
import Modal from '../../../components/common/Modal/Modal';
import SEO from '../../../components/common/SEO/SEO';
import type { FooterInfo } from '../../../admin/store/adminStore';
import { getSiteContent } from '../../../services/siteContentService';
import { useSiteContentRefresh } from '../../../hooks/useSiteContentRefresh';

const FOOTER_KEYS = ['footer'] as const;
import { withTimeout } from '../../../utils/withTimeout';
import LiaLoader from '../../../components/common/LiaLoader/LiaLoader';
import DataProtectionNotice from '../../../components/common/DataProtectionNotice/DataProtectionNotice';
import TurnstileWidget from '../../../components/common/Turnstile/TurnstileWidget';
import { useCaptcha, CAPTCHA_REQUIRED_MESSAGE } from '../../../hooks/useCaptcha';
import { sendContactMessage } from '../../../services/contactService';
import { useShippingInfo } from '../../../hooks/useShippingInfo';
import './Contact.css';

interface ContactFormData {
  name: string;
  email: string;
  subject: string;
  message: string;
}

// Mismos topes que el CHECK contact_messages_lengths de la base: si se cambian, cambiar ambos.
const MAX_NAME_LENGTH = 120;
const MAX_EMAIL_LENGTH = 254;
const MAX_MESSAGE_LENGTH = 5000;

const Contact = () => {
  const { contactNote, shippingSummary } = useShippingInfo();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [footerInfo, setFooterInfo] = useState<FooterInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Formulario
  const [formData, setFormData] = useState<ContactFormData>({
    name: '',
    email: '',
    subject: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [submitError, setSubmitError] = useState<string>('');

  const captcha = useCaptcha();
  const refreshTick = useSiteContentRefresh(FOOTER_KEYS);

  // Cargar datos del footer desde Supabase
  useEffect(() => {
    let cancelled = false;

    const loadFooter = async () => {
      try {
        const data = await withTimeout(getSiteContent<FooterInfo>('footer'));

        if (!cancelled && data) {
          setFooterInfo(data);
        }
      } catch {
        // Sin footer la página igual ofrece el formulario; los datos de contacto quedan ocultos.
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadFooter();

    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.currentTarget;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.email || !formData.subject || !formData.message) {
      setSubmitError('Completá todos los campos.');
      setSubmitStatus('error');
      return;
    }
    if (captcha.isCaptchaMissing) {
      setSubmitError(CAPTCHA_REQUIRED_MESSAGE);
      setSubmitStatus('error');
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus('idle');
    setSubmitError('');

    try {
      await sendContactMessage({
        name: formData.name.trim(),
        email: formData.email.trim(),
        subject: formData.subject,
        message: formData.message.trim(),
        captchaToken: captcha.captchaToken,
      });

      setSubmitStatus('success');
      setFormData({ name: '', email: '', subject: '', message: '' });

      // Cerrar modal después de 2 segundos
      setTimeout(() => {
        setIsModalOpen(false);
        setSubmitStatus('idle');
      }, 2000);
    } catch (err) {
      setSubmitError(err instanceof Error && !(err instanceof TypeError)
        ? err.message
        : 'No pudimos enviar el mensaje. Revisá tu conexión e intentá de nuevo.');
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
      // El token de Turnstile es de un solo uso.
      captcha.resetCaptcha();
    }
  };

  if (isLoading) {
    return (
      <div className="contact-page">
        <div className="contact-header">
          <h1>Siempre cerca tuyo</h1>
          <LiaLoader size="md" variant="section" label="Cargando información de contacto..." />
        </div>
      </div>
    );
  }

  return (
    <div className="contact-page">
      <SEO
        title="Contacto"
        description={`Contactanos por WhatsApp, redes sociales o email. Estamos para ayudarte con tus compras, consultas y entregas (${shippingSummary}).`}
        path="/contact"
      />
      <div className="contact-header">
        <h1>Siempre cerca tuyo</h1>
        <p>¿Tenés alguna duda, sugerencia o simplemente querés saludarnos? ¡Nos encantaría escucharte!</p>
      </div>

      <div className="contact-container">
        <div className="contact-options">

          <div className="contact-card">
            <div className="contact-icon-wrapper contact-icon-wrapper--whatsapp">
              <FaWhatsapp className="contact-icon" />
            </div>
            <h3>WhatsApp</h3>
            <p>Escribinos para ayudarte con tus compras o consultas.</p>
            {footerInfo?.whatsapp && (
              <a
                href={`https://wa.me/${footerInfo.whatsapp.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="contact-btn"
                style={{ display: 'inline-block', textDecoration: 'none', textAlign: 'center' }}
              >
                Iniciar Chat
              </a>
            )}
          </div>

          <div className="contact-card">
            <div className="contact-icon-wrapper contact-icon-wrapper--social">
              {footerInfo?.tiktokUrl && <FaTiktok className="contact-icon contact-icon--tiktok" />}
              {footerInfo?.facebookUrl && <FaFacebook className="contact-icon contact-icon--facebook" />}
            </div>
            <h3>Redes Sociales</h3>
            <p>Sumate a nuestra comunidad, seguinos y compartí tus looks.</p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              {footerInfo?.tiktokUrl && (
                <a href={footerInfo.tiktokUrl} target="_blank" rel="noopener noreferrer" className="contact-link">
                  TikTok
                </a>
              )}
              {footerInfo?.facebookUrl && (
                <a href={footerInfo.facebookUrl} target="_blank" rel="noopener noreferrer" className="contact-link">
                  Facebook
                </a>
              )}
            </div>
          </div>

          <div className="contact-card">
            <div className="contact-icon-wrapper">
              <FiMail className="contact-icon" />
            </div>
            <h3>Correo Electrónico</h3>
            <p>Escribinos directamente y te respondemos a la brevedad.</p>
            {footerInfo?.email && (
              <>
                <a href={`mailto:${footerInfo.email}`} className="contact-link" style={{ marginBottom: '10px', display: 'block' }}>
                  {footerInfo.email}
                </a>
                <button
                  className="contact-btn"
                  onClick={() => {
                    setSubmitStatus('idle');
                    setSubmitError('');
                    setIsModalOpen(true);
                  }}
                >
                  Envianos un mensaje
                </button>
              </>
            )}
          </div>

        </div>

        <div className="contact-footer-note" style={{ display: 'flex', flexDirection: 'column', gap: '5px', textAlign: 'center' }}>
          {footerInfo?.address && (
            <div>
              <FiMapPin className="inline-icon" style={{ marginRight: '5px' }} />
              <span>{footerInfo.address}</span>
            </div>
          )}
          <p>{contactNote}</p>
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          if (!isSubmitting) {
            setIsModalOpen(false);
            setSubmitStatus('idle');
            setSubmitError('');
          }
        }}
        title="Envianos un mensaje"
      >
        <div className="contact-form-container">
          {submitStatus === 'success' ? (
            <div style={{ textAlign: 'center', padding: '20px', color: '#2c5f2d' }}>
              <p style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '10px' }}>
                ¡Mensaje enviado con éxito!
              </p>
              <p>Te contactaremos pronto. Gracias por elegirnos.</p>
            </div>
          ) : (
            <>
              <p className="form-intro">Completá el siguiente formulario y nos pondremos en contacto con vos lo antes posible. ¡Gracias por elegirnos!</p>

              {submitStatus === 'error' && (
                <div role="alert" style={{
                  backgroundColor: '#fee',
                  color: '#c33',
                  padding: '12px',
                  borderRadius: '4px',
                  marginBottom: '15px',
                  fontSize: '14px'
                }}>
                  {submitError}
                </div>
              )}

              <form className="contact-form" onSubmit={handleSubmit}>
                <div className="form-group">
                  <label htmlFor="name">Nombre</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    placeholder="Tu nombre"
                    maxLength={MAX_NAME_LENGTH}
                    value={formData.name}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="email">Correo electrónico</label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    placeholder="tu@email.com"
                    maxLength={MAX_EMAIL_LENGTH}
                    value={formData.email}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="subject">Asunto</label>
                  <select
                    id="subject"
                    name="subject"
                    value={formData.subject}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                    required
                  >
                    <option value="">Seleccioná una opción</option>
                    <option value="consulta">Consulta sobre producto</option>
                    <option value="envio">Estado de envío</option>
                    <option value="devolucion">Cambio o Devolución</option>
                    <option value="otro">Otro</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="message">Mensaje</label>
                  <textarea
                    id="message"
                    name="message"
                    rows={4}
                    placeholder="¿En qué podemos ayudarte?"
                    maxLength={MAX_MESSAGE_LENGTH}
                    aria-describedby="message-counter"
                    value={formData.message}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                    required
                  />
                  <span id="message-counter" className="form-char-counter">
                    {formData.message.length} / {MAX_MESSAGE_LENGTH}
                  </span>
                </div>

                <DataProtectionNotice />

                <TurnstileWidget {...captcha.widgetProps} />

                <button
                  type="submit"
                  className="submit-btn"
                  disabled={isSubmitting}
                  style={{
                    opacity: isSubmitting ? 0.7 : 1,
                    cursor: isSubmitting ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                  }}
                >
                  {isSubmitting && <LiaLoader size="xs" />}
                  {isSubmitting ? 'Enviando...' : 'Enviar Mensaje'}
                </button>
              </form>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default Contact;
