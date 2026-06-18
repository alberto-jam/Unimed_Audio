import json
import logging
import traceback

from validators import validate_filename, validate_data_gravacao
from s3_service import generate_download_url

logger = logging.getLogger()
logger.setLevel(logging.INFO)

CORS_HEADERS = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
}


def handler(event, context):
    """API Gateway AWS_PROXY handler (payload format 2.0).

    Reads arquivo_gravacao and data_gravacao from queryStringParameters,
    validates inputs, generates a presigned S3 download URL, and returns it.

    The S3 path is partitioned: raw-files/YYYY/M/D/arquivo.wav
    """
    try:
        params = event.get("queryStringParameters", {}) or {}
        arquivo_gravacao = params.get("arquivo_gravacao")
        data_gravacao_str = params.get("data_gravacao")

        logger.info("Download requested for filename: %s, data_gravacao: %s",
                    arquivo_gravacao, data_gravacao_str)

        validated_filename = validate_filename(arquivo_gravacao)
        data_gravacao = validate_data_gravacao(data_gravacao_str)

        presigned_url, wav_filename = generate_download_url(validated_filename, data_gravacao)

        return {
            "statusCode": 200,
            "headers": CORS_HEADERS,
            "body": json.dumps({
                "download_url": presigned_url,
                "file_name": wav_filename,
            }),
        }

    except ValueError as exc:
        logger.error("Validation error: %s", str(exc))
        return {
            "statusCode": 400,
            "headers": CORS_HEADERS,
            "body": json.dumps({"error": str(exc)}),
        }

    except FileNotFoundError as exc:
        logger.error("File not found: %s", str(exc))
        return {
            "statusCode": 404,
            "headers": CORS_HEADERS,
            "body": json.dumps({"error": str(exc)}),
        }

    except Exception:
        logger.error("Unexpected error:\n%s", traceback.format_exc())
        return {
            "statusCode": 500,
            "headers": CORS_HEADERS,
            "body": json.dumps({"error": "Erro ao gerar download"}),
        }
