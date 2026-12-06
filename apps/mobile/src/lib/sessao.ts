import { useSyncExternalStore } from 'react';

export interface SessaoDoAplicativo {
  token: string;
  /** Aparelho da sessão: é por ele que se sai, e é o destino dos avisos. */
  deviceId: string;
  titular: { id: string; nome: string };
}

/**
 * Sessão em memória. O servidor é a cópia de referência (seção 2 do
 * documento): o aplicativo não guarda dados de saúde localmente. As telas
 * acompanham a sessão por `useSessao`; quando ela termina (sair ou 401), as
 * rotas protegidas voltam sozinhas para a tela Entrar.
 */
let atual: SessaoDoAplicativo | null = null;
const ouvintes = new Set<() => void>();

function notificar() {
  ouvintes.forEach((ouvinte) => ouvinte());
}

export const sessao = {
  atual: () => atual,
  iniciar(nova: SessaoDoAplicativo) {
    atual = nova;
    notificar();
  },
  encerrar() {
    if (!atual) return;
    atual = null;
    notificar();
  },
  inscrever(ouvinte: () => void) {
    ouvintes.add(ouvinte);
    return () => {
      ouvintes.delete(ouvinte);
    };
  },
};

export function useSessao(): SessaoDoAplicativo | null {
  return useSyncExternalStore(sessao.inscrever, sessao.atual, sessao.atual);
}
