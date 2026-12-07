import { useSyncExternalStore } from 'react';

export interface Recado {
  id: number;
  texto: string;
  detalhe?: string;
}

let atual: Recado | null = null;
let contador = 0;
const ouvintes = new Set<() => void>();

function notificar() {
  ouvintes.forEach((ouvinte) => ouvinte());
}

/**
 * Confirmação curta depois de uma operação que o servidor aceitou
 * ("Consulta registrada"). Sobrevive à troca de tela, então a tela pode
 * voltar logo depois de salvar.
 */
export const recado = {
  mostrar(texto: string, detalhe?: string) {
    contador += 1;
    atual = { id: contador, texto, detalhe };
    notificar();
  },
  dispensar(id: number) {
    if (atual?.id !== id) return;
    atual = null;
    notificar();
  },
  inscrever(ouvinte: () => void) {
    ouvintes.add(ouvinte);
    return () => {
      ouvintes.delete(ouvinte);
    };
  },
  atual: () => atual,
};

export function useRecado(): Recado | null {
  return useSyncExternalStore(recado.inscrever, recado.atual, recado.atual);
}
