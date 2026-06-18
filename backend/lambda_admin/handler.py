import json
import logging
import traceback
import os
import base64

import boto3

logger = logging.getLogger()
logger.setLevel(logging.INFO)

COGNITO_USER_POOL_ID = os.environ.get("COGNITO_USER_POOL_ID", "")
ADMIN_USERNAME = os.environ.get("ADMIN_USERNAME", "unimed_admin")

CORS_HEADERS = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
}

cognito_client = boto3.client("cognito-idp")


def get_username_from_token(event):
    """Extract username from JWT token claims (API Gateway payload 2.0)."""
    claims = event.get("requestContext", {}).get("authorizer", {}).get("jwt", {}).get("claims", {})
    return claims.get("username") or claims.get("cognito:username", "")


def handler(event, context):
    try:
        username = get_username_from_token(event)
        logger.info("Admin request from user: %s", username)

        if username != ADMIN_USERNAME:
            return {
                "statusCode": 403,
                "headers": CORS_HEADERS,
                "body": json.dumps({"error": "Acesso negado"}),
            }

        method = event.get("requestContext", {}).get("http", {}).get("method", "")

        # GET — list users
        if method == "GET":
            response = cognito_client.list_users(UserPoolId=COGNITO_USER_POOL_ID)
            users = []
            for user in response.get("Users", []):
                users.append({
                    "username": user["Username"],
                    "status": user["UserStatus"],
                })
            return {
                "statusCode": 200,
                "headers": CORS_HEADERS,
                "body": json.dumps({"users": users}),
            }

        # POST — create, delete, change_password
        raw_body = event.get("body", "{}")
        if event.get("isBase64Encoded") and raw_body:
            raw_body = base64.b64decode(raw_body).decode("utf-8")
        body = json.loads(raw_body) if raw_body else {}

        action = body.get("action", "")
        target_username = body.get("username", "").strip()
        password = body.get("password", "")

        if not target_username:
            return {
                "statusCode": 400,
                "headers": CORS_HEADERS,
                "body": json.dumps({"error": "Username obrigatório"}),
            }

        if action == "create":
            if not password:
                return {
                    "statusCode": 400,
                    "headers": CORS_HEADERS,
                    "body": json.dumps({"error": "Senha obrigatória"}),
                }
            cognito_client.admin_create_user(
                UserPoolId=COGNITO_USER_POOL_ID,
                Username=target_username,
                TemporaryPassword=password,
                MessageAction="SUPPRESS",
            )
            cognito_client.admin_set_user_password(
                UserPoolId=COGNITO_USER_POOL_ID,
                Username=target_username,
                Password=password,
                Permanent=True,
            )
            logger.info("User '%s' created", target_username)
            return {
                "statusCode": 200,
                "headers": CORS_HEADERS,
                "body": json.dumps({"message": f"Usuário '{target_username}' criado com sucesso"}),
            }

        elif action == "delete":
            cognito_client.admin_delete_user(
                UserPoolId=COGNITO_USER_POOL_ID,
                Username=target_username,
            )
            logger.info("User '%s' deleted", target_username)
            return {
                "statusCode": 200,
                "headers": CORS_HEADERS,
                "body": json.dumps({"message": f"Usuário '{target_username}' excluído"}),
            }

        elif action == "change_password":
            if not password:
                return {
                    "statusCode": 400,
                    "headers": CORS_HEADERS,
                    "body": json.dumps({"error": "Nova senha obrigatória"}),
                }
            cognito_client.admin_set_user_password(
                UserPoolId=COGNITO_USER_POOL_ID,
                Username=target_username,
                Password=password,
                Permanent=True,
            )
            logger.info("Password changed for user '%s'", target_username)
            return {
                "statusCode": 200,
                "headers": CORS_HEADERS,
                "body": json.dumps({"message": f"Senha alterada para '{target_username}'"}),
            }

        else:
            return {
                "statusCode": 400,
                "headers": CORS_HEADERS,
                "body": json.dumps({"error": f"Ação inválida: {action}"}),
            }

    except cognito_client.exceptions.UsernameExistsException:
        return {
            "statusCode": 400,
            "headers": CORS_HEADERS,
            "body": json.dumps({"error": "Usuário já existe"}),
        }
    except cognito_client.exceptions.UserNotFoundException:
        return {
            "statusCode": 404,
            "headers": CORS_HEADERS,
            "body": json.dumps({"error": "Usuário não encontrado"}),
        }
    except cognito_client.exceptions.InvalidPasswordException as e:
        return {
            "statusCode": 400,
            "headers": CORS_HEADERS,
            "body": json.dumps({"error": "Senha inválida. Mínimo 8 caracteres, maiúscula, minúscula e número."}),
        }
    except Exception:
        logger.error("Unexpected error:\n%s", traceback.format_exc())
        return {
            "statusCode": 500,
            "headers": CORS_HEADERS,
            "body": json.dumps({"error": "Erro interno"}),
        }
