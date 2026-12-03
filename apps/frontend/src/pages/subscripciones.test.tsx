// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Subscripciones from './subscripciones';
import { apiDelete, apiGet } from '../services/api';
import type { Suscripcion } from '../types/finanzas';

vi.mock('../services/api', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPatch: vi.fn(),
  apiDelete: vi.fn(),
}));

const suscripciones: Suscripcion[] = [
  {
    idSuscripcion: 1,
    idUsuario: 1,
    idTarjeta: null,
    proveedor: 'Netflix',
    plan: 'Estandar',
    monto: '9000.00',
    diaCobro: 12,
    activa: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    idSuscripcion: 2,
    idUsuario: 1,
    idTarjeta: null,
    proveedor: 'Spotify',
    plan: 'Premium',
    monto: '4000.00',
    diaCobro: 10,
    activa: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

describe('Subscripciones', () => {
  beforeEach(() => {
    vi.mocked(apiGet).mockImplementation(async () => ({
      data: suscripciones,
      total: 2,
      page: 1,
      limit: 5,
    }));
    vi.mocked(apiDelete).mockResolvedValue({});
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('lista las suscripciones que devuelve la API', async () => {
    render(<Subscripciones />);

    expect((await screen.findAllByText(/Netflix/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Spotify/).length).toBeGreaterThan(0);
  });

  it('la busqueda espera el debounce y recien ahi consulta con search', async () => {
    const usuario = userEvent.setup();
    render(<Subscripciones />);
    await screen.findAllByText(/Netflix/);
    vi.mocked(apiGet).mockClear();

    await usuario.type(screen.getByPlaceholderText(/buscar por proveedor/i), 'net');
    expect(vi.mocked(apiGet).mock.calls.some((llamada) => llamada[0].includes('search='))).toBe(false);

    await waitFor(() =>
      expect(vi.mocked(apiGet).mock.calls.some((llamada) => llamada[0].includes('search=net'))).toBe(true),
    );
  });

  it('eliminar pide confirmacion antes de llamar a la API', async () => {
    const usuario = userEvent.setup();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<Subscripciones />);
    await screen.findAllByText(/Netflix/);

    const botones = screen.getAllByRole('button', { name: /eliminar/i });
    await usuario.click(botones[0]);
    expect(apiDelete).not.toHaveBeenCalled();

    confirmar.mockReturnValue(true);
    await usuario.click(botones[0]);
    await waitFor(() => expect(apiDelete).toHaveBeenCalledTimes(1));
  });
});
