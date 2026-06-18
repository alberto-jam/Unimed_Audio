# DEPLOY.md

## Deploy operacional — Audio Recorder

Este documento descreve a sequência recomendada para empacotar, publicar e implantar a solução **Audio Recorder** na AWS.

A solução contempla:
- frontend estático em S3
- API Gateway
- Lambda de consulta Athena
- Lambda de download com presigned URL para S3
- CloudFormation para provisionamento

---

## 1. Premissas

Estrutura esperada do projeto:

```text
kiro_audio_project/
  infra/
    template.yaml
    packaged-template.yaml   # será gerado no package
    params/
      dev-params.json
      hml-params.json
      prd-params.json
  backend/
    lambda_consulta/
      handler.py
      athena_service.py
      validators.py
    lambda_download/
      handler.py
      s3_service.py
      validators.py
  frontend/
    index.html
    app.js
    style.css
    api.js
    grid.js
```

Premissas operacionais:
- região AWS: `us-east-1`
- AWS CLI configurado
- permissões adequadas para CloudFormation, Lambda, API Gateway, IAM, Athena e S3
- bucket de artefatos existente para cada ambiente
- arquivo de parâmetros já preparado em `infra/params/`

---

## 2. Convenções adotadas

### Stack names
- `UNIMED-AudioRecorder-dev`
- `UNIMED-AudioRecorder-hml`
- `UNIMED-AudioRecorder-prd`

### Buckets sugeridos

#### DEV
- frontend: `unimed-audiorecorder-dev-frontend`
- artifacts: `unimed-audiorecorder-dev-artifacts`
- athena results: `unimed-audiorecorder-dev-athena-results`

#### HML
- frontend: `unimed-audiorecorder-hml-frontend`
- artifacts: `unimed-audiorecorder-hml-artifacts`
- athena results: `unimed-audiorecorder-hml-athena-results`

#### PRD
- frontend: `unimed-audiorecorder-prd-frontend`
- artifacts: `unimed-audiorecorder-prd-artifacts`
- athena results: `unimed-audiorecorder-prd-athena-results`

---

## 3. Fluxo recomendado de deploy

A ordem recomendada é:

1. entrar na pasta do projeto
2. gerar os ZIPs das Lambdas
3. validar o template CloudFormation
4. executar `cloudformation package`
5. executar `cloudformation deploy`
6. publicar frontend no bucket S3
7. validar outputs e endpoints

---

## 4. Comandos — ambiente DEV

### 4.1 Entrar na pasta do projeto

```bash
cd kiro_audio_project
```

### 4.2 Gerar ZIPs das Lambdas

```bash
rm -f backend/lambda_consulta.zip
rm -f backend/lambda_download.zip

cd backend/lambda_consulta
zip -r ../lambda_consulta.zip .
cd ../lambda_download
zip -r ../lambda_download.zip .
cd ../..
```
aws s3 cp ./backend/lambda_consulta.zip s3://unimed-audiorecorder-dev-artifacts/lambda_consulta.zip

aws s3 cp ./backend/lambda_download.zip s3://unimed-audiorecorder-dev-artifacts/lambda_download.zip

### 4.3 Validar template CloudFormation

```bash
aws cloudformation validate-template \
  --template-body file://infra/cloudformation/template.yaml \
  --region us-east-1
```

### 4.4 Package do template
### Corrigir para esse correto
# Reempacotar lambda_consulta (deve conter handler.py, athena_service.py, validators.py)
cd backend/lambda_consulta
zip -r ../../lambda_consulta.zip handler.py athena_service.py validators.py
cd ../..

# Reempacotar lambda_download (deve conter handler.py, s3_service.py, validators.py)
cd backend/lambda_download
zip -r ../../lambda_download.zip handler.py s3_service.py validators.py
cd ../..

# Upload
aws s3 cp lambda_consulta.zip s3://unimed-audiorecorder-dev-artifacts/lambda_consulta.zip
aws s3 cp lambda_download.zip s3://unimed-audiorecorder-dev-artifacts/lambda_download.zip

# Forçar update das Lambdas (o CloudFormation não detecta mudança no zip se a key é a mesma)
aws lambda update-function-code \
  --function-name AudioRecorder-dev-consulta-athena \
  --s3-bucket unimed-audiorecorder-dev-artifacts \
  --s3-key lambda_consulta.zip \
  --region us-east-1

aws lambda update-function-code \
  --function-name AudioRecorder-dev-download-gravacao \
  --s3-bucket unimed-audiorecorder-dev-artifacts \
  --s3-key lambda_download.zip \
  --region us-east-1

# Limpar
rm lambda_consulta.zip lambda_download.zip
# ----------------------------------------

Esse comando envia os artefatos locais para o bucket S3 de artifacts e gera o template empacotado.

```bash
aws cloudformation package \
  --template-file infra/cloudformation/template.yaml \
  --s3-bucket unimed-audiorecorder-dev-artifacts \
  --output-template-file infra/packaged-template.yaml \
  --region us-east-1
```

### 4.5 Deploy da stack

```bash
aws cloudformation deploy \
  --stack-name UNIMED-AudioRecorder-dev \
  --template-file infra/packaged-template.yaml \
  --parameter-overrides file://infra/params/dev-params.json \
  --capabilities CAPABILITY_NAMED_IAM \
  --region us-east-1
```

### 4.6 Publicar frontend no S3

```bash
aws s3 sync frontend/ s3://unimed-audiorecorder-dev-frontend/ --delete
```

### 4.7 Consultar outputs da stack

```bash
aws cloudformation describe-stacks \
  --stack-name UNIMED-AudioRecorder-dev \
  --region us-east-1
```

### 4.8 Consultar eventos da stack

```bash
aws cloudformation describe-stacks \
  --stack-name UNIMED-AudioRecorder-dev \
  --region us-east-1```

---

## 5. Sequência completa — DEV

```bash
cd kiro_audio_project

rm -f backend/lambda_consulta.zip
rm -f backend/lambda_download.zip

cd backend/lambda_consulta
zip -r ../lambda_consulta.zip .
cd ../lambda_download
zip -r ../lambda_download.zip .
cd ../..

aws cloudformation validate-template \
  --template-body file://infra/cloudformation/template.yaml \
  --region us-east-1

aws cloudformation package \
  --template-file infra/cloudformation/template.yaml \
  --s3-bucket unimed-audiorecorder-dev-artifacts \
  --output-template-file infra/packaged-template.yaml \
  --region us-east-1

aws cloudformation deploy \
  --stack-name UNIMED-AudioRecorder-dev \
  --template-file infra/packaged-template.yaml \
  --parameter-overrides file://infra/params/dev-params.json \
  --capabilities CAPABILITY_NAMED_IAM \
  --region us-east-1

aws s3 sync frontend/ s3://unimed-audiorecorder-dev-frontend/ --delete

aws cloudformation describe-stacks \
  --stack-name UNIMED-AudioRecorder-dev \
  --region us-east-1
```

---

## 6. Comandos — ambiente HML

### Package

```bash
aws cloudformation package \
  --template-file infra/cloudformation/template.yaml \
  --s3-bucket unimed-audiorecorder-hml-artifacts \
  --output-template-file infra/packaged-template.yaml \
  --region us-east-1
```

### Deploy

```bash
aws cloudformation deploy \
  --stack-name UNIMED-AudioRecorder-hml \
  --template-file infra/packaged-template.yaml \
  --parameter-overrides file://infra/params/hml-params.json \
  --capabilities CAPABILITY_NAMED_IAM \
  --region us-east-1
```

### Publicar frontend

```bash
aws s3 sync frontend/ s3://unimed-audiorecorder-hml-frontend/ --delete
```

---

## 7. Comandos — ambiente PRD

### Package

```bash
aws cloudformation package \
  --template-file infra/cloudformation/template.yaml \
  --s3-bucket unimed-audiorecorder-prd-artifacts \
  --output-template-file infra/packaged-template.yaml \
  --region us-east-1
```

### Deploy

```bash
aws cloudformation deploy \
  --stack-name UNIMED-AudioRecorder-prd \
  --template-file infra/packaged-template.yaml \
  --parameter-overrides file://infra/params/prd-params.json \
  --capabilities CAPABILITY_NAMED_IAM \
  --region us-east-1
```

### Publicar frontend

```bash
aws s3 sync frontend/ s3://unimed-audiorecorder-prd-frontend/ --delete
```

---

## 8. Observação importante sobre parâmetros

O comando abaixo:

```bash
--parameter-overrides file://infra/params/dev-params.json
```

funciona somente se o arquivo estiver compatível com `aws cloudformation deploy`.

Se o seu `params.json` estiver no formato clássico de CloudFormation, por exemplo:

```json
[
  {
    "ParameterKey": "Client",
    "ParameterValue": "UNIMED"
  }
]
```

use `create-stack` ou `update-stack` com `--parameters`.

### Exemplo — create-stack

```bash
aws cloudformation create-stack \
  --stack-name UNIMED-AudioRecorder-dev \
  --template-body file://infra/packaged-template.yaml \
  --parameters file://infra/params/dev-params.json \
  --capabilities CAPABILITY_NAMED_IAM \
  --region us-east-1
```

### Exemplo — update-stack

```bash
aws cloudformation update-stack \
  --stack-name UNIMED-AudioRecorder-dev \
  --template-body file://infra/packaged-template.yaml \
  --parameters file://infra/params/dev-params.json \
  --capabilities CAPABILITY_NAMED_IAM \
  --region us-east-1
```

---

## 9. Script operacional pronto — DEV

Crie um arquivo `deploy-dev.sh` com o conteúdo abaixo:

```bash
#!/usr/bin/env bash
set -e

PROJECT_DIR="kiro_audio_project"
REGION="us-east-1"
STACK_NAME="UNIMED-AudioRecorder-dev"
ARTIFACTS_BUCKET="unimed-audiorecorder-dev-artifacts"
FRONTEND_BUCKET="unimed-audiorecorder-dev-frontend"
PARAMS_FILE="infra/params/dev-params.json"

cd "$PROJECT_DIR"

echo "Empacotando Lambdas..."
rm -f backend/lambda_consulta.zip
rm -f backend/lambda_download.zip

cd backend/lambda_consulta
zip -r ../lambda_consulta.zip .
cd ../lambda_download
zip -r ../lambda_download.zip .
cd ../..

echo "Validando template..."
aws cloudformation validate-template \
  --template-body file://infra/cloudformation/template.yaml \
  --region "$REGION"

echo "Gerando packaged template..."
aws cloudformation package \
  --template-file infra/cloudformation/template.yaml \
  --s3-bucket "$ARTIFACTS_BUCKET" \
  --output-template-file infra/packaged-template.yaml \
  --region "$REGION"

echo "Executando deploy..."
aws cloudformation deploy \
  --stack-name "$STACK_NAME" \
  --template-file infra/packaged-template.yaml \
  --parameter-overrides file://"$PARAMS_FILE" \
  --capabilities CAPABILITY_NAMED_IAM \
  --region "$REGION"

echo "Publicando frontend..."
aws s3 sync frontend/ s3://"$FRONTEND_BUCKET"/ --delete

echo "Consultando outputs..."
aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --region "$REGION"
```

Dar permissão de execução:

```bash
chmod +x deploy-dev.sh
```

Executar:

```bash
./deploy-dev.sh
```

---

## 10. Testes rápidos após deploy

### 10.1 Consultar outputs

```bash
aws cloudformation describe-stacks \
  --stack-name UNIMED-AudioRecorder-dev \
  --region us-east-1
```

### 10.2 Testar endpoint de consulta

```bash
curl -X POST "<URL_DA_API>/api/consultar" \
  -H "Content-Type: application/json" \
  -d '{"data_inicial":"2026-04-17T08:00:00","data_final":"2026-04-17T18:00:00"}'
```

### 10.3 Testar endpoint de download

```bash
curl "<URL_DA_API>/api/download?arquivo_gravacao=ABC123.nmf"
```

### 10.4 Testar publicação do frontend

Após o sync, acessar a URL do site estático no bucket S3 ou a distribuição CloudFront, se existir.

---

## 11. Checklist de troubleshooting

### Erro no `cloudformation deploy` com parâmetros
- verificar se o formato do JSON é compatível com `--parameter-overrides`
- se não for, usar `create-stack`/`update-stack` com `--parameters`

### Erro no `package`
- confirmar existência do bucket de artifacts
- confirmar permissão de `s3:PutObject`

### Erro na Lambda de consulta
- confirmar permissões Athena
- confirmar bucket de resultados do Athena
- confirmar acesso Glue Catalog

### Erro na Lambda de download
- confirmar permissão `s3:GetObject`
- confirmar bucket e prefixo do arquivo `.waf`

### Frontend sem resposta da API
- validar CORS no API Gateway
- validar URL base do frontend
- validar deployment/stage da API

---

## 12. Recomendação final

Para evitar erros e retrabalho, usar sempre este fluxo:

1. validar template
2. package
3. deploy
4. consultar outputs
5. sync frontend
6. testar API
7. testar tela

Esse fluxo é o mais seguro para garantir consistência entre infraestrutura, backend e frontend.
