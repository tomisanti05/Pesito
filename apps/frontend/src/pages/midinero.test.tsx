// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import MiDinero from './midinero';
import { apiDelete, apiGet, apiPost } from '../services/api';
import type { Billetera } from '../types/finanzas';

vi.mock('../services/api', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPatch: vi.fn(),
  apiDelete: vi.fn(),
}));
vi.mock('../components/GraficoTorta', () => ({ default: () => <div>grafico</div> }));
vi.mock('../components/SelectorPeriodo', () => ({ default: () => <div>selector</div> }));

const cuentas: Billetera[] = [
  {
    idBilletera: 1,
    idUsuario: 1,
    nombre: 'Caja chica',
    saldo: '1000.00',
    tipo: 'cash',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    idBilletera: 2,
    idUsuario: 1,
    nombre: 'Banco Nacion',
    saldo: '2500.50',
    tipo: 'bank',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

function pantalla() {
  return render(
    <MemoryRouter>
      <MiDinero />
    </MemoryRouter>,
  );
}

function seccionCuentas() {
  const titulo = screen.getByRole('heading', { name: 'Mis cuentas' });
  return within(titulo.closest('section') as HTMLElement);
}

describe('Mi dinero', () => {
  beforeEach(() => {
    vi.mocked(apiGet).mockImplementation(async (ruta: string) => {
      if (ruta.includes('/billeteras')) {
        return { data: cuentas, total: 2, page: 1, limit: 100 };
      }
      return [];
    });
    vi.mocked(apiPost).mockResolvedValue({});
    vi.mocked(apiDelete).mockResolvedValue({});
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('lista las cuentas que devuelve la API', async () => {
    pantalla();

    expect(await screen.findByText('Caja chica')).toBeTruthy();
    expect(screen.getByText('Banco Nacion')).toBeTruthy();
    expect(seccionCuentas().getAllByRole('button', { name: 'Eliminar' })).toHaveLength(2);
  });

  it('crea una cuenta nueva enviando el nombre al back', async () => {
    const usuario = userEvent.setup();
    pantalla();
    await screen.findByText('Caja chica');

    await usuario.click(screen.getByRole('button', { name: '+ Nueva cuenta' }));
    const modal = within(screen.getByRole('dialog'));
    await usuario.type(modal.getByRole('textbox'), 'Ahorros');
    await usuario.click(modal.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(1));
    const [ruta, cuerpo] = vi.mocked(apiPost).mock.calls[0];
    expect(ruta).toBe('/billeteras');
    expect(cuerpo).toMatchObject({ nombre: 'Ahorros' });
  });

  it('elimina una cuenta solo si se confirma', async () => {
    const usuario = userEvent.setup();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    pantalla();
    await screen.findByText('Caja chica');

    const botones = seccionCuentas().getAllByRole('button', { name: 'Eliminar' });
    await usuario.click(botones[0]);
    expect(apiDelete).not.toHaveBeenCalled();

    confirmar.mockReturnValue(true);
    await usuario.click(botones[0]);
    await waitFor(() => expect(apiDelete).toHaveBeenCalledWith('/billeteras/1'));
  });
});
