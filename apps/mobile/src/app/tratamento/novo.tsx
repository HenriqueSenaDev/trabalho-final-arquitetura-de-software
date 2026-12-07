import { useRouter } from 'expo-router';

import { FormularioTratamento } from '@/components/formulario-tratamento';
import { registrarTratamento } from '@/lib/api';
import { diaEHora } from '@/lib/datas';
import { recado } from '@/lib/recado';

export default function NovoTratamentoScreen() {
  const router = useRouter();
  return (
    <FormularioTratamento
      rotuloDoBotao="Registrar tratamento"
      aoEnviar={async (dados) => {
        const { proximoAviso } = await registrarTratamento(dados);
        recado.mostrar('Tratamento registrado', proximoAviso ? `Primeiro aviso ${diaEHora(proximoAviso)}.` : undefined);
        router.back();
      }}
    />
  );
}
