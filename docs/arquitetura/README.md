# Diagramas de arquitetura (C1–C4)

O arquivo `workspace.dsl` é a fonte do modelo. Para abrir o editor visual, com Docker em execução:

```bash
docker compose up -d
```

Acesse http://localhost:8080, abra **Diagrams** e use o botão de edição para posicionar os elementos. O Structurizr salva o layout em `workspace.json` nesta pasta. Mantenha os dois arquivos juntos; edite o modelo no DSL e recarregue o navegador para ver alterações.

Para encerrar: `docker compose down`.

A extensão de Structurizr no VS Code é opcional e ajuda com sintaxe; o editor visual funciona no navegador, sem extensão.

As imagens exportadas de cada vista estão em `diagramas/`. O código segue estas vistas: cada contêiner do C2 é um pacote em `apps/` e cada grupo de classes do C4 é uma pasta com o mesmo nome.
