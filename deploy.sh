#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# Deploy completo — Audio Recorder (Backend + Frontend)
# Uso: ./deploy.sh <env>
# Exemplo: ./deploy.sh dev
#          ./deploy.sh hml
#          ./deploy.sh prd
# ============================================================

ENV="${1:-}"

if [[ -z "$ENV" || ! "$ENV" =~ ^(dev|hml|prd)$ ]]; then
  echo "Uso: $0 <dev|hml|prd>"
  exit 1
fi

REGION="us-east-1"
PROJECT="AudioRecorder"
STACK_NAME="UNIMED-${PROJECT}-${ENV}"
ARTIFACTS_BUCKET="unimed-audiorecorder-${ENV}-artifacts"
FRONTEND_BUCKET="unimed-audiorecorder-${ENV}-frontend"
GRAVACOES_BUCKET="${GRAVACOES_BUCKET:-gravacoes-tel-recordings-${ENV}}"
PARAMS_FILE="infra/params/${ENV}-params.json"
TEMPLATE_FILE="infra/cloudformation/template.yaml"
PACKAGED_FILE="infra/packaged-template.yaml"

echo ""
echo "=========================================="
echo "  Deploy: ${STACK_NAME}"
echo "  Região: ${REGION}"
echo "  Bucket gravações: ${GRAVACOES_BUCKET}"
echo "=========================================="
echo ""

# ------------------------------------------
# 1. Empacotar Lambdas
# ------------------------------------------
echo "[1/7] Empacotando Lambda Consulta..."
(cd backend/lambda_consulta && zip -r ../../lambda_consulta.zip handler.py athena_service.py validators.py)

echo "[2/7] Empacotando Lambda Download..."
(cd backend/lambda_download && zip -r ../../lambda_download.zip handler.py s3_service.py validators.py)

echo "[2.5/7] Empacotando Lambda Pre-Auth..."
(cd backend/lambda_pre_auth && zip -r ../../lambda_pre_auth.zip handler.py)

echo "[2.6/7] Empacotando Lambda Admin..."
(cd backend/lambda_admin && zip -r ../../lambda_admin.zip handler.py)

# ------------------------------------------
# 2. Upload dos zips para S3
# ------------------------------------------
# Bucket artifacts
if aws s3api head-bucket --bucket "$ARTIFACTS_BUCKET" 2>/dev/null; then
  echo "Bucket $ARTIFACTS_BUCKET já existe."
else
  echo "Criando bucket $ARTIFACTS_BUCKET..."
  aws s3api create-bucket \
    --bucket "$ARTIFACTS_BUCKET" \
    --region "$REGION" 
fi

# Bucket frontend
if aws s3api head-bucket --bucket "$FRONTEND_BUCKET" 2>/dev/null; then
  echo "Bucket $FRONTEND_BUCKET já existe."
else
  echo "Criando bucket $FRONTEND_BUCKET..."
  aws s3api create-bucket \
    --bucket "$FRONTEND_BUCKET" \
    --region "$REGION" 
fi

echo "[3/7] Upload dos artefatos para s3://${ARTIFACTS_BUCKET}/..."
aws s3 cp lambda_consulta.zip "s3://${ARTIFACTS_BUCKET}/lambda_consulta.zip" --region "$REGION"
aws s3 cp lambda_download.zip "s3://${ARTIFACTS_BUCKET}/lambda_download.zip" --region "$REGION"
aws s3 cp lambda_pre_auth.zip "s3://${ARTIFACTS_BUCKET}/lambda_pre_auth.zip" --region "$REGION"
aws s3 cp lambda_admin.zip "s3://${ARTIFACTS_BUCKET}/lambda_admin.zip" --region "$REGION"
rm -f lambda_consulta.zip lambda_download.zip lambda_pre_auth.zip lambda_admin.zip

# ------------------------------------------
# 3. Package do CloudFormation
# ------------------------------------------
echo "[4/7] Gerando packaged template..."

aws cloudformation package \
  --template-file "$TEMPLATE_FILE" \
  --s3-bucket "$ARTIFACTS_BUCKET" \
  --output-template-file "$PACKAGED_FILE" \
  --region "$REGION"

# ------------------------------------------
# 4. Deploy da stack
# ------------------------------------------
echo "[5/7] Executando deploy da stack ${STACK_NAME}..."
aws cloudformation update-stack \
  --stack-name "$STACK_NAME" \
  --template-body file://"$PACKAGED_FILE" \
  --parameters file://"$PARAMS_FILE" \
  --capabilities CAPABILITY_NAMED_IAM \
  --region "$REGION" 2>&1 || true

echo "Aguardando conclusão do update..."
aws cloudformation wait stack-update-complete \
  --stack-name "$STACK_NAME" \
  --region "$REGION"

# ------------------------------------------
# 5. Atualizar código das Lambdas (força refresh)
# ------------------------------------------
echo "[6/7] Atualizando código das Lambdas..."
aws lambda update-function-code \
  --function-name "${PROJECT}-${ENV}-consulta-athena" \
  --s3-bucket "$ARTIFACTS_BUCKET" \
  --s3-key lambda_consulta.zip \
  --region "$REGION" > /dev/null

aws lambda update-function-code \
  --function-name "${PROJECT}-${ENV}-download-gravacao" \
  --s3-bucket "$ARTIFACTS_BUCKET" \
  --s3-key lambda_download.zip \
  --region "$REGION" > /dev/null

aws lambda update-function-code \
  --function-name "${PROJECT}-${ENV}-pre-auth" \
  --s3-bucket "$ARTIFACTS_BUCKET" \
  --s3-key lambda_pre_auth.zip \
  --region "$REGION" > /dev/null

aws lambda update-function-code \
  --function-name "${PROJECT}-${ENV}-admin" \
  --s3-bucket "$ARTIFACTS_BUCKET" \
  --s3-key lambda_admin.zip \
  --region "$REGION" > /dev/null

# ------------------------------------------
# 6. Publicar frontend
# ------------------------------------------
echo "[7/7] Publicando frontend em s3://${FRONTEND_BUCKET}/..."
aws s3 sync frontend/ "s3://${FRONTEND_BUCKET}/" --delete --region "$REGION"

# ------------------------------------------
# 7. Invalidar cache CloudFront (se existir)
# ------------------------------------------
CF_DIST_ID=$(aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --region "$REGION" \
  --query "Stacks[0].Outputs[?OutputKey=='CloudFrontDistributionId'].OutputValue" \
  --output text 2>/dev/null || echo "")

if [[ -n "$CF_DIST_ID" && "$CF_DIST_ID" != "None" ]]; then
  echo "Invalidando cache do CloudFront (${CF_DIST_ID})..."
  aws cloudfront create-invalidation \
    --distribution-id "$CF_DIST_ID" \
    --paths "/*" > /dev/null
fi

# ------------------------------------------
# Resumo
# ------------------------------------------
echo ""
echo "=========================================="
echo "  Deploy concluído com sucesso!"
echo "=========================================="
echo ""

aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --region "$REGION" \
  --query "Stacks[0].Outputs[*].[OutputKey,OutputValue]" \
  --output table

echo ""
