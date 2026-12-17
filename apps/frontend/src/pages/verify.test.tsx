// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Verify from './verify';
import { verificarEmail } from '../services/auth';

const navegar = vi.fn();

vi.mock('react-router-dom', () => ({
  Link: (props: { to: string; children: React.ReactNode }) => (
    <a href={props.to}>{props.children}</a>
  ),
  useNavigate: () => navegar,
  useSearchParams: () => [new URLSearchParams('email=ana@mail.com')],
}));

vi.mock('../services/auth', () => ({
  verificarEmail: vi.fn(),
}));

describe('Verify', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it('verifica el codigo y redirige al login', async () => {
    vi.mocked(verificarEmail).mockResolvedValue({
      mensaje: 'Cuenta verificada. Ya podés iniciar sesión.',
    });

    const pantalla = render(<Verify />);
    await userEvent.type(
      pantalla.getByLabelText('Código de verificación'),
      '741292',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Verificar cuenta' }),
    );

    expect(
      await screen.findByText('Cuenta verificada. Ya podés iniciar sesión.'),
    ).toBeTruthy();
    await waitFor(
      () => expect(navegar).toHaveBeenCalledWith('/login', { replace: true }),
      { timeout: 2500 },
    );
    expect(verificarEmail).toHaveBeenCalledWith('ana@mail.com', '741292');
  });

  it('muestra el error con un codigo invalido', async () => {
    vi.mocked(verificarEmail).mockRejectedValue(
      new Error('El código es inválido o expiró. Pedí uno nuevo.'),
    );

    const pantalla = render(<Verify />);
    await userEvent.type(
      pantalla.getByLabelText('Código de verificación'),
      '000000',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Verificar cuenta' }),
    );

    expect(
      await screen.findByText('El código es inválido o expiró. Pedí uno nuevo.'),
    ).toBeTruthy();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('solo deja tipear digitos numericos', async () => {
    render(<Verify />);

    const input = screen.getByLabelText('Código de verificación') as HTMLInputElement;
    await userEvent.type(input, '12ab34');

    expect(input.value).toBe('1234');
  });
});
