// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Login from './login';
import { login, reenviarCodigo } from '../services/auth';

const navegar = vi.fn();
const recargar = vi.fn();

vi.mock('react-router-dom', () => ({
  Link: (props: { to: string; children: React.ReactNode }) => (
    <a href={props.to}>{props.children}</a>
  ),
  useNavigate: () => navegar,
}));

vi.mock('../context/useAuth', () => ({
  useAuth: () => ({
    recargar,
    usuario: null,
    cargando: false,
    cerrarSesion: vi.fn(),
  }),
}));

vi.mock('../services/auth', () => ({
  login: vi.fn(),
  reenviarCodigo: vi.fn(),
}));

vi.mock('../utils/recaptcha', () => ({
  ejecutarRecaptcha: vi.fn().mockResolvedValue(null),
}));

describe('Login', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('loguea, recarga la sesion y navega a inicio', async () => {
    vi.mocked(login).mockResolvedValue({} as never);

    const pantalla = render(<Login />);
    await userEvent.type(pantalla.getByLabelText('Email'), 'santiago@test.com');
    await userEvent.type(
      pantalla.getByLabelText('Contraseña'),
      'NuevaClave99',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith(
        'santiago@test.com',
        'NuevaClave99',
        undefined,
      );
      expect(recargar).toHaveBeenCalled();
      expect(navegar).toHaveBeenCalledWith('/inicio', { replace: true });
    });
  });

  it('muestra el error cuando las credenciales son invalidas', async () => {
    vi.mocked(login).mockRejectedValue(
      new Error('Email o contraseña incorrectos.'),
    );

    const pantalla = render(<Login />);
    await userEvent.type(pantalla.getByLabelText('Email'), 'santiago@test.com');
    await userEvent.type(pantalla.getByLabelText('Contraseña'), 'Incorrecta1');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(
      await screen.findByText('Email o contraseña incorrectos.'),
    ).toBeTruthy();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('ofrece reenviar el codigo cuando la cuenta no esta verificada', async () => {
    vi.mocked(login).mockRejectedValue(
      new Error('Tu cuenta no está verificada. Revisá tu email o pedí un código nuevo.'),
    );
    vi.mocked(reenviarCodigo).mockResolvedValue({
      mensaje: 'Si la cuenta existe y está pendiente de verificación, te enviamos un código nuevo.',
    });

    const pantalla = render(<Login />);
    await userEvent.type(pantalla.getByLabelText('Email'), 'santiago@test.com');
    await userEvent.type(pantalla.getByLabelText('Contraseña'), 'NuevaClave99');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    const boton = await screen.findByRole('button', {
      name: 'Reenviar código de verificación a mi email',
    });
    await userEvent.click(boton);

    expect(
      await screen.findByText(
        'Si la cuenta existe y está pendiente de verificación, te enviamos un código nuevo.',
      ),
    ).toBeTruthy();
    expect(reenviarCodigo).toHaveBeenCalledWith('santiago@test.com');
  });
});
