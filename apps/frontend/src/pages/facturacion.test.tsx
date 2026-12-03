// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Facturacion from './facturacion';
import { apiDelete, apiGet, apiPatch } from '../services/api';
import type { Boleta } from '../types/boleta';

vi.mock('../services/api', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPatch: vi.fn(),
  apiDelete: vi.fn(),
}));

const boletas: Boleta[] = [
  {
    idBoleta: 1,
    idUsuario: 1,
    tipoServicio: 'luz',
    monto: '1000.00',
    fechaVencimiento: '2026-12-10',
    pagada: false,
    fechaPago: null,
  },
  {
    idBoleta: 2,
    idUsuario: 1,
    tipoServicio: 'gas',
    monto: '500.00',
    fechaVencimiento: '2026-12-15',
    pagada: false,
    fechaPago: null,
  },
  {
    idBoleta: 3,
    idUsuario: 1,
    tipoServicio: 'agua',
    monto: '300.00',
    fechaVencimiento: '2026-11-20',
    pagada: true,
    fechaPago: '2026-11-18',
  },
];

function seccionBoletas() {
  const titulo = screen.getByRole('heading', { name: 'Boletas' });
  return within(titulo.closest('section') as HTMLElement);
}

describe('Facturacion', () => {
  beforeEach(() => {
    vi.mocked(apiGet).mockResolvedValue(boletas);
    vi.mocked(apiPatch).mockResolvedValue({});
    vi.mocked(apiDelete).mockResolvedValue({});
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('muestra las boletas de la API y calcula el total pendiente', async () => {
    render(<Facturacion />);

    expect(await screen.findByText('Total pendiente')).toBeTruthy();
    expect(screen.getByText('2 de 3')).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith('/boletas');
  });

  it('marcar como pagado envia la actualizacion de esa boleta', async () => {
    const usuario = userEvent.setup();
    render(<Facturacion />);
    await screen.findByText('Total pendiente');

    const botones = screen.getAllByRole('button', { name: 'Marcar pagado' });
    await usuario.click(botones[0]);

    await waitFor(() => expect(apiPatch).toHaveBeenCalledTimes(1));
    const [ruta, cuerpo] = vi.mocked(apiPatch).mock.calls[0];
    expect(ruta).toMatch(/^\/boletas\/\d+$/);
    expect(cuerpo).toMatchObject({ pagada: true });
  });

  it('si se cancela la confirmacion no elimina la boleta', async () => {
    const usuario = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<Facturacion />);
    await screen.findByText('Total pendiente');

    await usuario.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);

    expect(window.confirm).toHaveBeenCalledTimes(1);
    expect(apiDelete).not.toHaveBeenCalled();
  });

  it('el buscador filtra la lista pero los totales siguen siendo globales', async () => {
    const usuario = userEvent.setup();
    render(<Facturacion />);
    await screen.findByText('Total pendiente');
    expect(seccionBoletas().getAllByRole('button', { name: 'Eliminar' })).toHaveLength(3);

    await usuario.type(screen.getByPlaceholderText(/buscar por servicio/i), 'gas');

    await waitFor(() =>
      expect(seccionBoletas().getAllByRole('button', { name: 'Eliminar' })).toHaveLength(1),
    );
    expect(screen.getByText('2 de 3')).toBeTruthy();
  });
});
