// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Register from './register';
import { register } from '../services/auth';

const navegar = vi.fn();

vi.mock('react-router-dom', () => ({
  Link: (props: { to: string; children: React.ReactNode }) => (
    <a href={props.to}>{props.children}</a>
  ),
  useNavigate: () => navegar,
}));

vi.mock('../services/auth', () => ({
  register: vi.fn(),
}));

vi.mock('../utils/recaptcha', () => ({
  ejecutarRecaptcha: vi.fn().mockResolvedValue('token-captcha'),
}));

async function completarFormulario() {
  await userEvent.type(screen.getByLabelText('Nombre y apellido'), 'Ana Perez');
  await userEvent.type(screen.getByLabelText('Email'), 'ana@mail.com');
  await userEvent.type(screen.getByLabelText('Contraseña', { exact: true }), 'Secreta123');
  await userEvent.type(screen.getByLabelText('Repetir contraseña'), 'Secreta123');
  await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
}

describe('Register', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('registra y redirige a la pantalla de verificacion con el email', async () => {
    vi.mocked(register).mockResolvedValue({
      mensaje: 'Registro exitoso. Te enviamos un código de 6 dígitos a tu email para verificar tu cuenta.',
      email: 'ana@mail.com',
    });

    render(<Register />);
    await completarFormulario();

    await waitFor(() => {
      expect(register).toHaveBeenCalledWith(
        'Ana Perez',
        'ana@mail.com',
        'Secreta123',
        '',
        'token-captcha',
      );
      expect(navegar).toHaveBeenCalledWith('/verify?email=ana%40mail.com', {
        replace: true,
      });
    });
  });

  it('no envia nada si las contrasenas no coinciden', async () => {
    render(<Register />);
    await userEvent.type(screen.getByLabelText('Nombre y apellido'), 'Ana Perez');
    await userEvent.type(screen.getByLabelText('Email'), 'ana@mail.com');
    await userEvent.type(screen.getByLabelText('Contraseña', { exact: true }), 'Secreta123');
    await userEvent.type(screen.getByLabelText('Repetir contraseña'), 'Distinta999');
    await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(
      await screen.findByText('Las contraseñas no coinciden.'),
    ).toBeTruthy();
    expect(register).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('muestra el error del backend cuando el email ya existe', async () => {
    vi.mocked(register).mockRejectedValue(
      new Error('Ya existe un usuario con ese email.'),
    );

    render(<Register />);
    await completarFormulario();

    expect(
      await screen.findByText('Ya existe un usuario con ese email.'),
    ).toBeTruthy();
    expect(navegar).not.toHaveBeenCalled();
  });
});
