import { useState } from 'react';
import { useVerification } from '../../hooks/useVerification';
import { VerificationModal } from './VerificationModal';
import styles from './VerificationButton.module.css';

export function VerificationButton() {
  const result = useVerification();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" className={styles.button} onClick={() => setIsOpen(true)}>
        Finalizar selección
      </button>
      {isOpen && <VerificationModal result={result} onClose={() => setIsOpen(false)} />}
    </>
  );
}
