import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Platform } from 'react-native';

import { FormularioConsulta } from '@/components/formulario-consulta';
import { registrarConsulta } from '@/lib/api';
import { diaEHora, novoIdentificador } from '@/lib/datas';
import { recado } from '@/lib/recado';

/**
 * Passo 2 do fluxo: o titular registra a consulta. As regras (retorno
 * posterior, aviso no futuro) são da API; a tela só fecha depois da
 * confirmação do servidor.
 */
export default function NovaConsultaScreen() {
  const router = useRouter();
  // Um id por formulário: tocar em "Registrar" de novo depois de uma falha
  // de conexão não duplica a consulta nem o aviso.
  const [id] = useState(novoIdentificador);

  return (
    <>
      <StatusBar style={Platform.OS === 'ios' ? 'light' : 'dark'} />
      <FormularioConsulta
        rotuloDoBotao="Registrar consulta"
        aoEnviar={async (valores) => {
          const { avisoAgendadoPara } = await registrarConsulta({
            id,
            especialidade: valores.especialidade,
            dataHora: valores.dataHora,
            profissional: valores.profissional ?? undefined,
            local: valores.local ?? undefined,
            motivo: valores.motivo ?? undefined,
            anotacoes: valores.anotacoes ?? undefined,
            retornoEm: valores.retornoEm ?? undefined,
            lembrete: valores.aviso === null ? undefined : { antecedenciaMinutos: valores.aviso },
          });
          recado.mostrar(
            'Consulta registrada',
            avisoAgendadoPara ? `Aviso ${diaEHora(avisoAgendadoPara)}.` : 'Sem aviso no celular.',
          );
          router.back();
        }}
      />
    </>
  );
}
