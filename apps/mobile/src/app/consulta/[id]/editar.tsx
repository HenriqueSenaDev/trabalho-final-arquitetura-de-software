import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { FormularioConsulta } from '@/components/formulario-consulta';
import { Carregando, FaixaDeErro } from '@/components/ui';
import { espaco } from '@/constants/tema';
import { alterarConsulta, DetalheDaConsulta, detalharConsulta, mensagemDaFalha } from '@/lib/api';
import { diaEHora } from '@/lib/datas';
import { recado } from '@/lib/recado';

/**
 * Corrige ou remarca a consulta (PATCH). A correção mantém a identidade e a
 * data de registro; se o titular não mexer no aviso, a API o mantém, e numa
 * remarcação com a mesma antecedência (nova versão do agendamento, ADR 03).
 */
export default function EditarConsultaScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detalhe, setDetalhe] = useState<DetalheDaConsulta | null>(null);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    detalharConsulta(id)
      .then((consulta) => ativo && setDetalhe(consulta))
      .catch((falha: unknown) => ativo && setErro(mensagemDaFalha(falha)));
    return () => {
      ativo = false;
    };
  }, [id, tentativa]);

  if (!detalhe) {
    return (
      <View style={{ padding: espaco.tela }}>
        {erro ? (
          <FaixaDeErro
            mensagem={erro}
            aoTentarDeNovo={() => {
              setErro('');
              setTentativa((n) => n + 1);
            }}
          />
        ) : (
          <Carregando />
        )}
      </View>
    );
  }

  return (
    <FormularioConsulta
      inicial={detalhe}
      rotuloDoBotao="Salvar alterações"
      aoEnviar={async (valores) => {
        const { avisoAgendadoPara } = await alterarConsulta(id, {
          especialidade: valores.especialidade,
          dataHora: valores.dataHora,
          profissional: valores.profissional,
          local: valores.local,
          motivo: valores.motivo,
          anotacoes: valores.anotacoes,
          retornoEm: valores.retornoEm,
          ...(valores.avisoAlterado
            ? { lembrete: valores.aviso === null ? null : { antecedenciaMinutos: valores.aviso } }
            : {}),
        });
        recado.mostrar(
          'Alterações salvas',
          avisoAgendadoPara ? `Aviso ${diaEHora(avisoAgendadoPara)}.` : 'Consulta sem aviso no celular.',
        );
        router.back();
      }}
    />
  );
}
