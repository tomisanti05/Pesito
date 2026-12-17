// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminUsuarios from './admin-usuarios';
import { apiGet, apiPatch } from '../services/api';
import { useAuth } from '../context/useAuth';
import type { ListaPaginada, Usuario } from '../types/finanzas';

const navegar = vi.fn();

vi.mock('react-router-dom', () => ({
  Link: (props: { to: string; children: React.ReactNode }) => (
    <a href={props.to}>{props.children}</a>
  ),
  useNavigate: () => navegar,
}));

vi.mock('../services/api', () => ({
  apiGet: vi.fn(),
  apiPatch: vi.fn(),
  apiPost: vi.fn(),
  apiDelete: vi.fn(),
}));

vi.mock('../context/useAuth', () => ({
  useAuth: vi.fn(),
}));

function mockAuth(rol: 'admin' | 'usuario', id: number) {
  vi.mocked(useAuth).mockReturnValue({
    usuario: {
      id,
      nombre: 'Thomas Santiago',
      email: 'thomassantiago005@gmail.com',
      telefono: null,
      rol,
      activo: true,
      verificado: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    cargando: false,
    recargar: vi.fn(),
    cerrarSesion: vi.fn(),
  } as never);
}

const admin: Usuario = {
  id: 1,
  nombre: 'Admin Pesito',
  email: 'admin@pesito.com',
  telefono: null,
  rol: 'admin',
  activo: true,
  verificado: true,
  createdAt: new Date('2026-11-27').toISOString(),
  updatedAt: new Date('2026-11-27').toISOString(),
};

const usuarioComun: Usuario = {
  id: 2,
  nombre: 'Santiago De Dios',
  email: 'santiago@test.com',
  telefono: '2915555555',
  rol: 'usuario',
  activo: true,
  verificado: true,
  createdAt: new Date('2026-11-20').toISOString(),
  updatedAt: new Date('2026-11-20').toISOString(),
};

function respuestas(usuarios: Usuario[]) {
  const lista: ListaPaginada<Usuario> = {
    data: usuarios,
    total: usuarios.length,
    page: 1,
    limit: 10,
  };
  vi.mocked(apiGet).mockResolvedValue(lista as never);
}

describe('AdminUsuarios', () => {
  beforeEach(() => {
    mockAuth('admin', 1);
    vi.mocked(apiPatch).mockImplementation(
      async (_ruta: string, cambios: Record<string, unknown>) =>
        ({ ...usuarioComun, ...cambios }) as never,
    );
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renderiza el panel con los usuarios y el chip de admin', async () => {
    respuestas([admin, usuarioComun]);
    render(<AdminUsuarios />);

    expect(await screen.findByText('Administración de usuarios')).toBeTruthy();
    expect(await screen.findByText('Santiago De Dios')).toBeTruthy();
    expect(screen.getByText('Panel admin')).toBeTruthy();
    expect(screen.getAllByText('Administrador').length).toBeGreaterThan(0);
  });

  it('marca a uno mismo con la etiqueta vos y deshabilita su boton de rol', async () => {
    respuestas([admin]);
    render(<AdminUsuarios />);

    expect(await screen.findByText('vos')).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Quitar admin' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it('cambia el rol de un usuario al apretar Hacer admin', async () => {
    respuestas([admin, usuarioComun]);
    render(<AdminUsuarios />);

    const boton = await screen.findByRole('button', { name: 'Hacer admin' });
    await userEvent.click(boton);

    await waitFor(() => {
      expect(apiPatch).toHaveBeenCalledWith('/api/users/2', { rol: 'admin' });
      expect(
        screen.getByText('Santiago De Dios ahora es administrador.'),
      ).toBeTruthy();
    });
  });

  it('pide confirmacion antes de desactivar una cuenta', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    respuestas([admin, usuarioComun]);
    render(<AdminUsuarios />);

    const botones = await screen.findAllByRole('button', {
      name: 'Desactivar',
    });
    // El segundo boton es el del usuario comun (el primero es el propio admin).
    await userEvent.click(botones[1]);

    expect(confirmar).toHaveBeenCalled();
    expect(apiPatch).not.toHaveBeenCalled();
  });

  it('activa sin confirmacion una cuenta inactiva', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const inactivo = { ...usuarioComun, activo: false };
    respuestas([inactivo]);
    render(<AdminUsuarios />);

    const boton = await screen.findByRole('button', { name: 'Reactivar' });
    await userEvent.click(boton);

    await waitFor(() =>
      expect(apiPatch).toHaveBeenCalledWith('/api/users/2', { activo: true }),
    );
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('busca por nombre con el filtro aplicado', async () => {
    respuestas([admin, usuarioComun]);
    render(<AdminUsuarios />);

    const buscador = screen.getByLabelText('Buscar por nombre o email');
    await userEvent.type(buscador, 'santiago');

    await waitFor(
      () => {
        const ultima = vi.mocked(apiGet).mock.calls.at(-1)?.[0] as string;
        expect(ultima).toContain('search=santiago');
      },
      { timeout: 1500 },
    );
  });
});
