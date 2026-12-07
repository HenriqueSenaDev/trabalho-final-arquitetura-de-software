import { useLocalSearchParams, useRouter } from 'expo-router';

import { FormularioTratamento } from '@/components/formulario-tratamento';
import { revisarTratamento } from '@/lib/api';
import { recado } from '@/lib/recado';

/**
 * Revisar tratamento: a API recebe o tratamento inteiro (PUT) e troca os
 * avisos de dose por uma versão nova. A Core API não expõe a leitura de um
 * tratamento, então só o nome vem preenchido; o resto se informa de novo.
 */
export default function RevisarTratamentoScreen() {
  const router = useRouter();
  const { id, nome } = useLocalSearchParams<{ id: string; nome?: string }>();
  return (
    <FormularioTratamento
      inicial={{ nome }}
      rotuloDoBotao="Salvar revisão"
      aoEnviar={async (dados) => {
        await revisarTratamento(id, dados);
        recado.mostrar('Tratamento revisado', 'Os avisos de dose foram reagendados.');
        router.back();
      }}
    />
  );
}
