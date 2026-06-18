import os
from datetime import datetime

import boto3
from botocore.exceptions import ClientError


RECORDINGS_BUCKET = os.environ.get("RECORDINGS_BUCKET", "")
RECORDINGS_PREFIX = os.environ.get("RECORDINGS_PREFIX", "raw-files")
PRESIGNED_EXPIRATION_SECONDS = int(
    os.environ.get("PRESIGNED_EXPIRATION_SECONDS", "600")
)


def convert_filename(filename: str) -> str:
    """Convert a .nmf filename to .wav extension."""
    if filename.endswith(".nmf"):
        return filename[:-4] + ".wav"
    return filename


def build_s3_key(wav_filename: str, data_gravacao: datetime) -> str:
    """Build the full S3 object key using partitioned path: raw-files/YYYY/M/D/arquivo.wav

    Month and day are without leading zeros.
    """
    year = str(data_gravacao.year)
    month = str(data_gravacao.month)
    day = str(data_gravacao.day)
    return f"{RECORDINGS_PREFIX}/{year}/{month}/{day}/{wav_filename}"


def generate_download_url(arquivo_gravacao: str, data_gravacao: datetime) -> tuple[str, str]:
    """Convert .nmf filename to .wav, verify existence, and generate presigned URL.

    Args:
        arquivo_gravacao: Original filename (e.g. ABC123.nmf)
        data_gravacao: Date of the recording to build the partitioned S3 path.

    Returns:
        (presigned_url, wav_filename) tuple.

    Raises:
        FileNotFoundError: If the .wav object does not exist in S3.
    """
    wav_filename = convert_filename(arquivo_gravacao)
    s3_key = build_s3_key(wav_filename, data_gravacao)

    client = boto3.client("s3")

    try:
        client.head_object(Bucket=RECORDINGS_BUCKET, Key=s3_key)
    except ClientError as e:
        if e.response["Error"]["Code"] == "404":
            raise FileNotFoundError(f"Arquivo não encontrado: {s3_key}")
        raise

    presigned_url = client.generate_presigned_url(
        ClientMethod="get_object",
        Params={"Bucket": RECORDINGS_BUCKET, "Key": s3_key},
        ExpiresIn=PRESIGNED_EXPIRATION_SECONDS,
    )

    return presigned_url, wav_filename
