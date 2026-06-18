# Projeto Consulta e Download de Gravações

Este pacote contém os artefatos base para acelerar a implementação pelo Kiro:

- `KIRO_PROMPT.md`: prompt operacional para orientar a geração de código
- `infra/template.yaml`: CloudFormation da arquitetura
- `backend/lambda_consulta/`: Lambda de consulta no Athena
- `backend/lambda_download/`: Lambda de geração de presigned URL para download
- `frontend/`: site estático simples

## Arquitetura
- S3: hospedagem do frontend
- API Gateway HTTP API: exposição dos endpoints
- Lambda Python 3.13: backend
- Athena: consulta da tabela `metadata_database.tb_audio_recorder`
- S3: download dos arquivos em `s3://gravacoes-tel-recordings-dev/gravacoes/`

## Endpoints
- `POST /api/consultar`
- `GET /api/download?arquivo_gravacao=<nome>.nmf`

## Observação importante
Os campos `inicio_gravacao` e `fim_gravacao` no Athena estão como string legado no formato `01-Jan-21 12:06:54 AM`.
A Lambda de consulta usa `try(date_parse(..., '%d-%b-%y %r'))` para filtragem.

## Deploy sugerido
1. Empacotar cada Lambda em zip.
2. Fazer upload dos zips para um bucket de artefatos.
3. Ajustar os parâmetros do CloudFormation.
4. Fazer deploy do stack.
5. Publicar o conteúdo de `frontend/` no bucket do site estático.
6. Configurar `API_BASE_URL` no frontend com a URL da API.

## Melhorias futuras
- CloudFront na frente do S3
- Cognito para autenticação
- paginação da consulta
- view Athena normalizada
