import re
from datetime import datetime

FILENAME_PATTERN = re.compile(r"^[a-zA-Z0-9._-]+$")

# Formato legado do campo inicio_gravacao no Athena: "01-Jan-21 12:06:54 AM"
LEGACY_DATE_FORMAT = "%d-%b-%y %I:%M:%S %p"


def validate_filename(filename: str | None) -> str:
    """
    Validates the arquivo_gravacao parameter.
    Returns: validated filename string.
    Raises: ValueError with descriptive error on validation failure.
    """
    if not filename:
        raise ValueError("Parâmetro arquivo_gravacao obrigatório")

    if not FILENAME_PATTERN.match(filename):
        raise ValueError("Nome de arquivo inválido")

    return filename


def validate_data_gravacao(data_gravacao: str | None) -> datetime:
    """
    Validates and parses the data_gravacao parameter.
    Accepts either ISO format (YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS)
    or the legacy Athena format (e.g. '01-Jan-21 12:06:54 AM').

    Returns: datetime object.
    Raises: ValueError with descriptive error on validation failure.
    """
    if not data_gravacao:
        raise ValueError("Parâmetro data_gravacao obrigatório")

    data_gravacao = data_gravacao.strip()

    # Try ISO format first (YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS)
    for fmt in ("%Y-%m-%d", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(data_gravacao, fmt)
        except ValueError:
            continue

    # Try legacy Athena format
    try:
        return datetime.strptime(data_gravacao, LEGACY_DATE_FORMAT)
    except ValueError:
        pass

    raise ValueError("Formato de data_gravacao inválido. Use YYYY-MM-DD ou o formato legado.")
