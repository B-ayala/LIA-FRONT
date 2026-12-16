import './DataProtectionNotice.css';

/**
 * Aviso informativo de la Resolución AAIP 14/2018 (Ley 25.326; reemplazó a la Disp. DNPDP 10/2008):
 * tiene que verse de forma clara y visible en cada formulario ANTES de recolectar datos personales.
 * No se puede quitar del checkout por haber aceptado los Términos al registrarse (confirmado por
 * el abogado, 2026-12-08).
 */
const DataProtectionNotice = () => (
  <p className="data-protection-notice">
    El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a los mismos en forma
    gratuita a intervalos no inferiores a seis meses, salvo que se acredite un interés legítimo al efecto conforme lo
    establecido en el artículo 14, inciso 3 de la Ley N° 25.326. La Agencia de Acceso a la Información Pública, en su
    carácter de Órgano de Control de la Ley N° 25.326, tiene la atribución de atender las denuncias y reclamos que
    interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de
    protección de datos personales.
  </p>
);

export default DataProtectionNotice;
