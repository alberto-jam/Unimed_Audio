import os
import re
import time

import boto3


ATHENA_DATABASE = os.environ.get("ATHENA_DATABASE", "")
ATHENA_TABLE = os.environ.get("ATHENA_TABLE", "")
ATHENA_WORKGROUP = os.environ.get("ATHENA_WORKGROUP", "")
ATHENA_OUTPUT_LOCATION = os.environ.get("ATHENA_OUTPUT_LOCATION", "")

COLUMN_NAMES = [
    "atendente",
    "telefone",
    "inicio_gravacao",
    "fim_gravacao",
    "arquivo_gravacao",
    "duracao",
]

SQL_TEMPLATE = """SELECT
  atendente,
  telefone,
  inicio_gravacao,
  fim_gravacao,
  arquivo_gravacao,
  duracao
FROM "{database}"."{table}"
WHERE try(date_parse(inicio_gravacao, '%d-%b-%y %r'))
      BETWEEN TIMESTAMP '{data_inicial}'
          AND TIMESTAMP '{data_final}'{atendente_filter}
ORDER BY try(date_parse(inicio_gravacao, '%d-%b-%y %r')) DESC"""

# Only allow safe characters in atendente filter to prevent SQL injection
SAFE_ATENDENTE_PATTERN = re.compile(r"^[a-zA-ZÀ-ÿ0-9 ._-]+$")


def iso_to_sql(iso_date: str) -> str:
    """Replace the T separator in an ISO datetime string with a space."""
    return iso_date.replace("T", " ")


def build_atendente_filter(atendente: str | None) -> str:
    """Build the optional atendente LIKE filter clause.
    Returns empty string if atendente is empty/None, or a safe SQL fragment.
    """
    if not atendente or not atendente.strip():
        return ""
    cleaned = atendente.strip()
    if not SAFE_ATENDENTE_PATTERN.match(cleaned):
        return ""
    return f"\n  AND LOWER(atendente) LIKE LOWER('%{cleaned}%')"


def map_results(result_set: dict) -> list[dict]:
    """Map Athena GetQueryResults ResultSet to a list of dicts."""
    rows = result_set.get("Rows", [])
    if len(rows) <= 1:
        return []

    mapped = []
    for row in rows[1:]:
        cells = [col.get("VarCharValue", "") for col in row.get("Data", [])]
        record = {}
        for i, name in enumerate(COLUMN_NAMES):
            value = cells[i] if i < len(cells) else ""
            if name == "duracao":
                try:
                    value = int(value)
                except (ValueError, TypeError):
                    value = 0
            record[name] = value
        mapped.append(record)
    return mapped


def execute_query(data_inicial: str, data_final: str, atendente: str = None) -> list[dict]:
    """Execute an Athena query for recordings between the given ISO dates,
    optionally filtered by atendente name (partial match).
    """
    sql = SQL_TEMPLATE.format(
        database=ATHENA_DATABASE,
        table=ATHENA_TABLE,
        data_inicial=iso_to_sql(data_inicial),
        data_final=iso_to_sql(data_final),
        atendente_filter=build_atendente_filter(atendente),
    )

    client = boto3.client("athena")

    start_response = client.start_query_execution(
        QueryString=sql,
        QueryExecutionContext={"Database": ATHENA_DATABASE},
        WorkGroup=ATHENA_WORKGROUP,
        ResultConfiguration={"OutputLocation": ATHENA_OUTPUT_LOCATION},
    )

    query_execution_id = start_response["QueryExecutionId"]

    while True:
        status_response = client.get_query_execution(
            QueryExecutionId=query_execution_id
        )
        state = status_response["QueryExecution"]["Status"]["State"]

        if state == "SUCCEEDED":
            break
        if state in ("FAILED", "CANCELLED"):
            reason = (
                status_response["QueryExecution"]["Status"]
                .get("StateChangeReason", "Unknown error")
            )
            raise RuntimeError(f"Athena query failed: {reason}")

        time.sleep(1)

    results_response = client.get_query_results(
        QueryExecutionId=query_execution_id
    )

    return map_results(results_response["ResultSet"])
