import json
import logging
import traceback
import base64

from validators import validate_consulta_params
from athena_service import execute_query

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

    Parses JSON body for data_inicial and data_final, validates inputs,
    executes an Athena query, and returns the results.
    """
    try:
        raw_body = event.get("body", "{}")
        if event.get("isBase64Encoded") and raw_body:
            raw_body = base64.b64decode(raw_body).decode("utf-8")

        body = json.loads(raw_body) if raw_body else {}

        logger.info("Received parameters: data_inicial=%s, data_final=%s, atendente=%s",
                     body.get("data_inicial"), body.get("data_final"), body.get("atendente"))

        data_inicial, data_final = validate_consulta_params(body)
        atendente = body.get("atendente", "")

        items = execute_query(data_inicial, data_final, atendente)

        return {
            "statusCode": 200,
            "headers": CORS_HEADERS,
            "body": json.dumps({"items": items}),
        }

    except ValueError as exc:
        logger.error("Validation error: %s", str(exc))
        return {
            "statusCode": 400,
            "headers": CORS_HEADERS,
            "body": json.dumps({"error": str(exc)}),
        }

    except Exception:
        logger.error("Unexpected error:\n%s", traceback.format_exc())
        return {
            "statusCode": 500,
            "headers": CORS_HEADERS,
            "body": json.dumps({"error": "Erro ao consultar registros"}),
        }
