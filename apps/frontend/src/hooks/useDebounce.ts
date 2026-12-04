import { useEffect, useState } from 'react';

export function useDebounce<T>(valor: T, demora: number): T {
  const [demorado, setDemorado] = useState(valor);

  useEffect(() => {
    const temporizador = window.setTimeout(() => setDemorado(valor), demora);
    return () => window.clearTimeout(temporizador);
  }, [valor, demora]);

  return demorado;
}
