from uuid import uuid4

import boto3

from app.core.config import get_settings


def upload_intake_photo(user_id: str, intake_id: str, content: bytes, content_type: str) -> str:
    settings = get_settings()
    if not settings.supabase_s3_endpoint:
        return f"local://{user_id}/{intake_id}.jpg"

    client = boto3.client(
        "s3",
        endpoint_url=settings.supabase_s3_endpoint,
        aws_access_key_id=settings.supabase_s3_access_key,
        aws_secret_access_key=settings.supabase_s3_secret_key,
    )
    key = f"{user_id}/intakes/{intake_id}-{uuid4()}.jpg"
    client.put_object(Bucket=settings.supabase_storage_bucket, Key=key, Body=content, ContentType=content_type)
    return f"{settings.supabase_s3_endpoint}/{settings.supabase_storage_bucket}/{key}"
