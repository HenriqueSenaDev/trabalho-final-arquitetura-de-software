import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';

import { FormularioConsulta } from '@/components/formulario-consulta';
import { registrarConsulta } from '@/lib/api';
import { diaEHora } from '@/lib/datas';
import { recado } from '@/lib/recado';

/**
 * Passo 2 do fluxo: o titular registra a consulta. As regras (retorno
 * posterior, aviso no futuro) são da API; a tela só fecha depois da
 * confirmação do servidor.
 */
export default function NovaConsultaScreen() {
  const router = useRouter();

  return (
    <>
      <StatusBar style={Platform.OS === 'ios' ? 'light' : 'dark'} />
      <FormularioConsulta
        rotuloDoBotao="Registrar consulta"
        aoEnviar={async (valores) => {
          const { avisoAgendadoPara } = await registrarConsulta({
            especialidade: valores.especialidade,
            dataHora: valores.dataHora,
            profissional: valores.profissional ?? undefined,
            local: valores.local ?? undefined,
            anotacoes: valores.anotacoes ?? undefined,
            retornoEm: valores.retornoEm ?? undefined,
            avisoMinutosAntes: valores.aviso ?? undefined,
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
