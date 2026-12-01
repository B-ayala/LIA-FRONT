import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowLeft, Monitor, Save, Smartphone } from 'lucide-react';
import PendulumSlide from '../../../components/common/PendulumSlide/PendulumSlide';
import LiaLoader from '../../../components/common/LiaLoader/LiaLoader';
import CloudinaryImagePicker from '../CloudinaryImagePicker/CloudinaryImagePicker';
import NavbarColorControl from '../NavbarColor/NavbarColorControl';
import NavbarPreviewBar from '../NavbarColor/NavbarPreviewBar';
import { usePendulumBackdrop } from '../NavbarColor/usePendulumBackdrop';
import { pickReadableTextColor } from '../../../utils/navbarColor';
import { DEFAULT_NAVBAR_STYLE } from '../../../services/siteContentService';
import { isSafeImageUrl, type BannerDevice } from '../../../utils/carouselBanner';
import { findPendulumProblem, type PendulumDesign } from '../../../utils/carouselPendulum';
import { ToggleField } from '../BannerEditor/controls';
import { MotionSection, PairsSection, ScreenTimeSection, TextStyleSection, TileSection, type PatchPendulum } from './PendulumPanels';
import '../BannerEditor/BannerEditor.css';
import './PendulumEditor.css';

const ConfirmationModal = lazy(() => import('../../../components/common/Modal/ConfirmationModal'));

interface PendulumEditorProps {
  device: BannerDevice;
  initialDesign: PendulumDesign;
  initialNavbarColor: string | null;
  // Uno recién creado ya trae textos de ejemplo: se puede guardar sin tocarlo.
  isNew: boolean;
  onSave: (design: PendulumDesign, navbarColor: string | null) => Promise<void>;
  onClose: () => void;
}

const CANVAS_ASPECT: Record<BannerDevice, number> = { desktop: 16 / 9, mobile: 1 / 2 };
const DEVICE_LABEL: Record<BannerDevice, string> = { desktop: 'Desktop', mobile: 'Mobile' };
const SAVE_ERROR = 'No pudimos guardar el slide. Revisá tu conexión y reintentá.';

// Bloquea el scroll de la página de fondo y avisa antes de cerrar la pestaña con cambios.
function useEditorShell(isDirty: boolean) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    if (!isDirty) return undefined;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [isDirty]);
}

const PendulumEditor = ({ device, initialDesign, initialNavbarColor, isNew, onSave, onClose }: PendulumEditorProps) => {
  const [design, setDesign] = useState(initialDesign);
  const [initialJson] = useState(() => JSON.stringify(initialDesign));
  const [navbarColor, setNavbarColor] = useState<string | null>(initialNavbarColor);
  const [showNavbarPreview, setShowNavbarPreview] = useState(true);
  const [pickingLogo, setPickingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const backdrop = usePendulumBackdrop(design);
  const isDirty = useMemo(
    () => JSON.stringify(design) !== initialJson || navbarColor !== initialNavbarColor,
    [design, initialJson, navbarColor, initialNavbarColor],
  );
  useEditorShell(isDirty);

  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  const patch: PatchPendulum = useCallback((changes) => {
    setDesign((current) => ({ ...current, ...changes }));
    setError(null);
  }, []);

  const requestClose = useCallback(() => {
    if (saving) return;
    if (isDirty) setConfirmDiscard(true);
    else onClose();
  }, [saving, isDirty, onClose]);

  const handlePickedLogo = (urls: string[]) => {
    const url = urls[0];
    if (!url || !isSafeImageUrl(url)) {
      setError('No se pudo usar esa imagen. Probá con otra.');
      return;
    }
    patch({ logoUrl: url });
  };

  const handleSave = async () => {
    const problem = findPendulumProblem(design);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(design, navbarColor);
    } catch (saveError) {
      setError(saveError instanceof Error && saveError.message ? saveError.message : SAVE_ERROR);
      setSaving(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && !pickingLogo && !confirmDiscard) requestClose();
  };

  const DeviceIcon = device === 'desktop' ? Monitor : Smartphone;

  return (
    <div
      ref={rootRef}
      className="banner-editor"
      role="dialog"
      aria-modal="true"
      aria-label={`Editor del slide péndulo para ${DEVICE_LABEL[device]}`}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <header className="be-bar">
        <button type="button" className="be-btn be-btn--ghost" onClick={requestClose} disabled={saving}>
          <ArrowLeft size={18} /> Volver
        </button>
        <h2 className="be-bar__title">
          Slide péndulo <span className="be-badge"><DeviceIcon size={14} /> {DEVICE_LABEL[device]}</span>
        </h2>
        <div className="be-bar__actions">
          <button type="button" className="be-btn be-btn--primary" onClick={handleSave} disabled={saving || (!isNew && !isDirty)}>
            {saving ? <LiaLoader size="sm" /> : <Save size={16} />} {saving ? 'Guardando…' : 'Guardar slide'}
          </button>
        </div>
      </header>

      {error && <p className="be-error" role="alert">{error}</p>}

      <div className="be-body pe-body">
        <main className="be-stage">
          <div className="be-frame" style={{ aspectRatio: CANVAS_ASPECT[device], ['--be-ratio' as string]: CANVAS_ASPECT[device] }}>
            <PendulumSlide design={design} />
            {showNavbarPreview && (
              <div className="be-navbar-overlay">
                <NavbarPreviewBar color={navbarColor ?? DEFAULT_NAVBAR_STYLE.overlayTextColor} />
              </div>
            )}
          </div>
          <p className="be-stage__hint">
            Vista previa en vivo: probá arrastrar la ficha y soltarla. Con "reducir movimiento" activado en el dispositivo se ve quieta.
          </p>
        </main>

        <aside className="be-panel" aria-label="Propiedades del slide">
          <PairsSection design={design} onPatch={patch} />
          <TileSection design={design} onPatch={patch} onPickLogo={() => setPickingLogo(true)} />
          <TextStyleSection design={design} onPatch={patch} />
          <MotionSection design={design} onPatch={patch} />
          <ScreenTimeSection design={design} onPatch={patch} />
          <section className="be-panel__section be-panel__section--divided" aria-labelledby="pe-menu-title">
            <div className="be-panel__heading"><h3 id="pe-menu-title">Menú de la tienda</h3></div>
            <NavbarColorControl
              value={navbarColor}
              onChange={setNavbarColor}
              backdrop={backdrop}
              onAutoPick={() => backdrop.rgb && setNavbarColor(pickReadableTextColor(backdrop.rgb))}
            />
            <ToggleField label="Mostrar el menú sobre la vista previa" checked={showNavbarPreview} onChange={setShowNavbarPreview} />
          </section>
        </aside>
      </div>

      <CloudinaryImagePicker open={pickingLogo} single onClose={() => setPickingLogo(false)} onSelect={handlePickedLogo} />

      <Suspense fallback={null}>
        {confirmDiscard && (
          <ConfirmationModal
            isOpen
            status="info"
            title="¿Salir sin guardar?"
            message="Los cambios de este slide se van a perder."
            actionButtonText="Salir sin guardar"
            cancelButtonText="Seguir editando"
            onActionClick={onClose}
            onClose={() => setConfirmDiscard(false)}
          />
        )}
      </Suspense>
    </div>
  );
};

export default PendulumEditor;
