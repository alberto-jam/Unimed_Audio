# Prompt para o Kiro — Projeto Consulta e Download de Gravações

Implemente integralmente a solução descrita abaixo, sem simplificar requisitos funcionais e sem alterar contratos de API.

## Objetivo
Criar uma aplicação web simples com frontend estático e backend serverless AWS para:
1. Consultar gravações telefônicas por intervalo de data/hora.
2. Exibir resultados em grid.
3. Permitir download da gravação associada a cada linha.

## Arquitetura alvo
- Frontend: site estático hospedado em Amazon S3
- API: Amazon API Gateway HTTP API
- Backend: AWS Lambda Python 3.13
- Consulta: Amazon Athena
- Arquivos: Amazon S3
- Logs: Amazon CloudWatch Logs

## Tabela Athena
Tabela: `metadata_database.tb_audio_recorder`

Campos usados:
- `atendente` (string)
- `telefone` (string)
- `inicio_gravacao` (string legado, exemplo `01-Jan-21 12:06:54 AM`)
- `fim_gravacao` (string legado, exemplo `01-Jan-21 12:10:20 AM`)
- `arquivo_gravacao` (string, ex.: `ABC123.nmf`)
- `duracao` (numérico)

## Regra crítica de datas
Os campos `inicio_gravacao` e `fim_gravacao` são strings legado e devem ser convertidos via Athena usando:
`try(date_parse(campo, '%d-%b-%y %r'))`

A consulta deve filtrar por `inicio_gravacao` convertido.

## Query obrigatória
```sql
SELECT
  atendente,
  telefone,
  inicio_gravacao,
  fim_gravacao,
  arquivo_gravacao,
  duracao
FROM "metadata_database"."tb_audio_recorder"
WHERE try(date_parse(inicio_gravacao, '%d-%b-%y %r'))
      BETWEEN TIMESTAMP '{data_inicial}'
          AND TIMESTAMP '{data_final}'
ORDER BY try(date_parse(inicio_gravacao, '%d-%b-%y %r')) DESC
```

## Contratos de API
### POST /api/consultar
Request JSON:
```json
{
  "data_inicial": "2026-04-17T08:00:00",
  "data_final": "2026-04-17T18:00:00"
}
```

Response 200:
```json
{
  "items": [
    {
      "atendente": "Maria Silva",
      "telefone": "31999999999",
      "inicio_gravacao": "01-Jan-21 12:06:54 AM",
      "fim_gravacao": "01-Jan-21 12:10:20 AM",
      "arquivo_gravacao": "ABC123.nmf",
      "duracao": 210
    }
  ]
}
```

### GET /api/download?arquivo_gravacao=ABC123.nmf
Comportamento:
- validar nome do arquivo com regex `^[a-zA-Z0-9._-]+$`
- trocar extensão `.nmf` para `.waf`
- localizar arquivo no bucket `gravacoes-tel-recordings-dev` no prefixo `gravacoes/`
- gerar presigned URL com validade de 600 segundos

Response 200:
```json
{
  "download_url": "https://signed-url",
  "file_name": "ABC123.waf"
}
```

## Frontend
Construir uma tela simples com:
- campo Data Inicial (datetime-local)
- campo Data Final (datetime-local)
- botão Pesquisar
- grid com colunas:
  - Atendente
  - Telefone
  - Início Gravação
  - Fim Gravação
  - Arquivo
  - Duração
  - Ação

Na coluna Ação, renderizar link/botão `Download`.
Ao clicar, chamar `/api/download?arquivo_gravacao=...` e abrir `download_url` retornada.

## Regras de implementação
- Não usar SQL livre do frontend.
- Validar datas no backend.
- Validar `data_final >= data_inicial`.
- Backend deve devolver JSON padronizado em erros.
- Lambda de consulta deve aguardar conclusão da query Athena.
- Usar variáveis de ambiente para configurações.
- Implementar CORS.
- Adicionar logs claros no CloudWatch.

## Estrutura esperada
- `infra/` com template CloudFormation
- `backend/lambda_consulta/`
- `backend/lambda_download/`
- `frontend/`
- `README.md`

## Qualidade esperada
- Código limpo e modular.
- Python com funções auxiliares para validação e integração AWS.
- Frontend sem dependências desnecessárias.
- Comentários apenas onde agregam valor.
- Não alterar nomes dos endpoints e parâmetros.
