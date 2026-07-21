import { useState } from 'react';
import { redirectToLogin } from '../../lib/auth/cognitoAuth';
import styles from './LoginGate.module.css';

export function LoginGate() {
  const [isRedirecting, setIsRedirecting] = useState(false);

  return (
    <div className={styles.wrapper}>
      <h1>Vacantes docentes</h1>
      <p>Ordena tus preferencias para el acto de elección de vacantes. Inicia sesión para continuar.</p>
      <button
        type="button"
        className={styles.button}
        disabled={isRedirecting}
        onClick={() => {
          setIsRedirecting(true);
          void redirectToLogin();
        }}
      >
        {isRedirecting ? 'Redirigiendo…' : 'Iniciar sesión'}
      </button>
      <p className={styles.hint}>El acceso es solo por invitación. Si no tienes cuenta, pide que te inviten.</p>
    </div>
  );
}
