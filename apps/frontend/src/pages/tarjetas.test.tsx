// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Tarjetas from './tarjetas';
import { apiDelete, apiGet } from '../services/api';
import type { Tarjeta } from '../types/finanzas';

vi.mock('../services/api', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPatch: vi.fn(),
  apiDelete: vi.fn(),
}));

const tarjeta = {
  id: 7,
  idUsuario: 1,
  tipo: 'visa',
  ultimosCuatro: '4242',
  titular: 'Ian Manfredi',
  vencimiento: '12/29',
  activa: true,
} as unknown as Tarjeta;

function respuestas(tarjetas: Tarjeta[]) {
  vi.mocked(apiGet).mockImplementation(async (ruta: string) => {
    if (ruta.includes('/tarjetas')) {
      return { data: tarjetas, total: tarjetas.length, page: 1, limit: 100 };
    }
    return { data: [], total: 0, page: 1, limit: 100 };
  });
}

describe('Tarjetas', () => {
  beforeEach(() => {
    vi.mocked(apiDelete).mockResolvedValue({});
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('pide las tarjetas y las suscripciones al cargar', async () => {
    respuestas([tarjeta]);
    render(<Tarjetas />);

    expect(await screen.findByText('Mis tarjetas')).toBeTruthy();
    await waitFor(() => expect(apiGet).toHaveBeenCalledTimes(2));
    const rutas = vi.mocked(apiGet).mock.calls.map((llamada) => llamada[0]);
    expect(rutas.some((ruta) => ruta.startsWith('/tarjetas'))).toBe(true);
    expect(rutas.some((ruta) => ruta.startsWith('/suscripciones'))).toBe(true);
  });

  it('sin tarjetas muestra el estado vacio', async () => {
    respuestas([]);
    render(<Tarjetas />);

    expect(await screen.findByText('No tenés tarjetas guardadas')).toBeTruthy();
  });

  it('eliminar pide confirmacion en un dialogo y recien ahi llama a la API', async () => {
    const usuario = userEvent.setup();
    respuestas([tarjeta]);
    render(<Tarjetas />);
    await screen.findByText('Mis tarjetas');

    await usuario.click(await screen.findByRole('button', { name: 'Eliminar' }));
    const dialogo = within(await screen.findByRole('dialog'));
    expect(dialogo.getByText('Eliminar tarjeta')).toBeTruthy();
    expect(apiDelete).not.toHaveBeenCalled();

    await usuario.click(dialogo.getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(apiDelete).toHaveBeenCalledWith('/tarjetas/7'));
  });
});
