import { useState } from 'react';
import { redirectToLogin } from '../../lib/auth/cognitoAuth';
import styles from './LoginGate.module.css';

export function LoginGate() {
  const [isRedirecting, setIsRedirecting] = useState(false);

  return (
    <div className={styles.wrapper}>
      <h1>Vacantes docentes</h1>
      <p>Ordena tus preferencias para el acto de elección de vacantes. Inicia sesión o regístrate para continuar.</p>
      <button
        type="button"
        className={styles.button}
        disabled={isRedirecting}
        onClick={() => {
          setIsRedirecting(true);
          void redirectToLogin();
        }}
      >
        {isRedirecting ? 'Redirigiendo…' : 'Iniciar sesión / Registrarme'}
      </button>
      <p className={styles.hint}>El registro es gratuito, solo hace falta un email.</p>
    </div>
  );
}
