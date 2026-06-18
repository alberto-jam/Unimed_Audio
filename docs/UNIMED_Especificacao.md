ESPECIFICAÇÃO TÉCNICA – KIRO
Projeto: Consulta e Download de Gravações Telefônicas
1. Objetivo

Desenvolver uma aplicação web simples para consulta e download de gravações telefônicas.

A aplicação deverá:

Permitir informar data inicial e data final (data e hora).
Consultar registros na tabela Athena:
metadata_database.tb_audio_recorder
Retornar os registros para exibição em um grid na página.
Permitir download da gravação associada a cada registro.
2. Arquitetura da solução
Componentes AWS
Frontend
Amazon S3
hospedagem de site estático

Arquivos:

index.html
app.js
style.css

ou alternativamente:

Vite + React + TypeScript
Backend

API baseada em:

Amazon API Gateway (HTTP API)
AWS Lambda (Python 3.13)

Duas funções Lambda:

lambda-consulta-athena
lambda-download-gravacao
Serviços de dados

Amazon Athena

Tabela:

metadata_database.tb_audio_recorder
Storage de arquivos

Bucket:

gravacoes-tel-recordings-dev

Prefixo:

gravacoes/
Observabilidade
Amazon CloudWatch Logs
3. Arquitetura lógica
Browser
   |
   v
S3 Static Website
   |
   v
API Gateway
   |-------------------------|
   v                         v
Lambda Consulta           Lambda Download
   |                         |
   v                         v
Athena                    S3 gravações
metadata_database         gravacoes-tel-recordings-dev
tb_audio_recorder         /gravacoes/*.waf
4. Estrutura da tabela Athena

Tabela:

metadata_database.tb_audio_recorder

Campos utilizados:

Campo	Tipo	Observação
atendente	string	nome do atendente
telefone	string	telefone do cliente
inicio_gravacao	string	data/hora formato legado
fim_gravacao	string	data/hora formato legado
arquivo_gravacao	string	nome do arquivo .nmf
duracao	integer	duração da gravação
5. Formato das datas legado

Os campos:

inicio_gravacao
fim_gravacao

são armazenados como string no formato:

dd-MMM-yy hh:mm:ss AM/PM

Exemplo:

01-Jan-21 12:06:54 AM

Para permitir filtro por data é necessário converter usando:

date_parse(campo, '%d-%b-%y %r')
6. Query Athena

A consulta deverá usar:

try(date_parse(...))

para evitar falha em registros inválidos.

Query final:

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
7. API Backend
Base URL
/api
7.1 Endpoint – Consulta
Método
POST
Endpoint
/api/consultar
Request
{
  "data_inicial": "2026-04-17T08:00:00",
  "data_final": "2026-04-17T18:00:00"
}

Formato esperado:

YYYY-MM-DDTHH:mm:ss
Response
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
Validações obrigatórias

Backend deve validar:

campos obrigatórios
formato ISO da data
data_final >= data_inicial
7.2 Endpoint – Download
Método
GET
Endpoint
/api/download
Query Parameter
arquivo_gravacao

Exemplo:

/api/download?arquivo_gravacao=ABC123.nmf
Comportamento
Receber arquivo_gravacao
Substituir extensão .nmf → .waf
Montar chave S3:
gravacoes/ABC123.waf
Verificar existência no bucket:
gravacoes-tel-recordings-dev
Gerar presigned URL
Retornar URL para frontend
Response
{
  "download_url": "https://signed-url",
  "file_name": "ABC123.waf"
}
8. Lógica Lambda – Consulta Athena

Fluxo:

Receber request
Validar datas
Converter para formato SQL

Exemplo:

2026-04-17T08:00:00
↓
2026-04-17 08:00:00
Montar query Athena
Executar:
StartQueryExecution
Aguardar conclusão
Ler resultados
Converter para JSON
Retornar resposta
9. Lógica Lambda – Download

Fluxo:

Receber arquivo_gravacao
Validar nome do arquivo

Regex permitido:

^[a-zA-Z0-9._-]+$
Substituir extensão
.nmf → .waf
Montar chave S3
gravacoes/<arquivo>.waf
Gerar presigned URL

Validade:

600 segundos
Retornar URL
10. Frontend
Componentes da tela
Filtros

Campos:

Data Inicial
Data Final

Botão:

Pesquisar
Grid de resultados

Colunas:

Atendente
Telefone
Inicio Gravação
Fim Gravação
Arquivo
Duração
Ação
Coluna Ação

Conteúdo:

Download
Comportamento do botão Download

Ao clicar:

GET /api/download?arquivo_gravacao=...

Receber:

download_url

Executar:

window.open(download_url, "_blank");
11. CORS

API Gateway deve permitir:

Methods:

GET
POST
OPTIONS

Headers:

Content-Type

Origin:

*

ou domínio do site.

12. Permissões IAM
Lambda Consulta

Permissões:

athena:StartQueryExecution
athena:GetQueryExecution
athena:GetQueryResults
athena:GetWorkGroup

Glue catalog:

glue:GetDatabase
glue:GetTable

S3 (Athena results):

s3:GetObject
s3:PutObject
Lambda Download

Permissão:

s3:GetObject

Resource:

arn:aws:s3:::gravacoes-tel-recordings-dev/gravacoes/*
13. Estrutura do projeto backend
backend/

lambda_consulta/
    handler.py
    athena_service.py
    validators.py

lambda_download/
    handler.py
    s3_service.py
    validators.py
14. Estrutura do frontend
frontend/

index.html
app.js
style.css
api.js
grid.js
15. Tratamento de erros

Mensagens esperadas:

Consulta:

Erro ao consultar registros

Download:

Arquivo não encontrado
Erro ao gerar download

Validação:

Data inicial obrigatória
Data final obrigatória
Data final deve ser maior que data inicial
16. Critérios de aceite

A solução será considerada pronta quando:

Página abrir corretamente no S3
Datas possam ser informadas
Consulta retornar registros do Athena
Grid apresentar todos os campos
Botão Download funcionar
Arquivo .waf baixar corretamente
Erros sejam tratados
Logs disponíveis no CloudWatch
17. Melhorias futuras (não obrigatórias)
CloudFront na frente do S3
autenticação com Cognito
paginação do grid
criação de view Athena normalizada
caching de consultas