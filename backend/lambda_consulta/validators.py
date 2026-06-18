from datetime import datetime

DATE_FORMAT = "%Y-%m-%dT%H:%M:%S"


def validate_consulta_params(body: dict) -> tuple:
    """
    Validates and extracts date parameters from request body.
    Returns: (data_inicial, data_final) as validated ISO strings.
    Raises: ValueError with Portuguese error message on validation failure.
    """
    data_inicial = body.get("data_inicial") if body else None
    if not data_inicial:
        raise ValueError("Data inicial obrigatória")

    data_final = body.get("data_final") if body else None
    if not data_final:
        raise ValueError("Data final obrigatória")

    try:
        dt_inicial = datetime.strptime(data_inicial, DATE_FORMAT)
    except (ValueError, TypeError):
        raise ValueError("Formato de data inicial inválido. Use YYYY-MM-DDTHH:mm:ss")

    try:
        dt_final = datetime.strptime(data_final, DATE_FORMAT)
    except (ValueError, TypeError):
        raise ValueError("Formato de data final inválido. Use YYYY-MM-DDTHH:mm:ss")

    if dt_final < dt_inicial:
        raise ValueError("Data final deve ser maior que data inicial")

    return (data_inicial, data_final)
