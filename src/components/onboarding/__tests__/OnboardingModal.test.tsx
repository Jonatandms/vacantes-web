import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { OnboardingModal } from '../OnboardingModal';

const STORAGE_KEY = 'vacantes-web:onboarding-dismissed';

beforeEach(() => {
  localStorage.clear();
});

describe('OnboardingModal', () => {
  it('se muestra la primera vez (sin flag en localStorage)', () => {
    render(<OnboardingModal />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('no se muestra si ya se marcó como visto', () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    render(<OnboardingModal />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('al cerrar con "no volver a mostrar" marcado (por defecto), guarda el flag', () => {
    render(<OnboardingModal />);
    fireEvent.click(screen.getByRole('button', { name: 'Entendido, empezar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('true');
  });

  it('al desmarcar "no volver a mostrar" y cerrar, no guarda el flag', () => {
    render(<OnboardingModal />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'No volver a mostrar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Entendido, empezar' }));
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
