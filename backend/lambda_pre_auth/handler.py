import logging
import traceback

import boto3

logger = logging.getLogger()
logger.setLevel(logging.INFO)

iam_client = boto3.client("iam")


def handler(event, context):
    """Cognito Pre-Authentication trigger handler.

    Validates that the authenticating username corresponds to an existing
    IAM user. Returns the event unchanged on success; raises an exception
    to block authentication on failure.
    """
    username = event["userName"]
    logger.info("Pre-auth validation for user: %s", username)

    try:
        iam_client.get_user(UserName=username)
        logger.info("IAM user '%s' validated successfully", username)
        return event
    except iam_client.exceptions.NoSuchEntityException:
        logger.warning("IAM user '%s' not found", username)
        raise Exception("Usuário não autorizado")
    except Exception as e:
        logger.error("IAM API error for user '%s':\n%s", username, traceback.format_exc())
        raise Exception("Erro na validação do usuário")
