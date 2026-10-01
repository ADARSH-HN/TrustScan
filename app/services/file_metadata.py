import json
import asyncio
import tempfile
from pathlib import Path
from typing import Any, Optional

import exiftool

from app import config


def _json_safe(value: Any) -> Any:
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, dict):
        return {str(key): _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    return str(value)


def _suffix_for_mime(mime: Optional[str]) -> str:
    return {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "audio/mpeg": ".mp3",
        "audio/mp3": ".mp3",
        "audio/wav": ".wav",
        "audio/ogg": ".ogg",
        "audio/mp4": ".m4a",
    }.get(mime or "", ".bin")


def _extract_metadata_sync(file_bytes: bytes, mime: Optional[str]) -> dict[str, Any]:
    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=_suffix_for_mime(mime), delete=False) as temporary_file:
            temporary_path = temporary_file.name
            temporary_file.write(file_bytes)
            temporary_file.flush()

        helper_kwargs = {}
        if config.EXIFTOOL_PATH:
            helper_kwargs["executable"] = config.EXIFTOOL_PATH
        with exiftool.ExifToolHelper(**helper_kwargs) as helper:
            records = helper.get_metadata(temporary_path)

        metadata = records[0] if records else {}
        metadata.pop("SourceFile", None)
        return _json_safe(metadata)
    finally:
        if temporary_path:
            Path(temporary_path).unlink(missing_ok=True)


async def extract_metadata(file_bytes: bytes, mime: Optional[str]) -> dict[str, Any]:
    try:
        return await asyncio.to_thread(_extract_metadata_sync, file_bytes, mime)
    except FileNotFoundError as error:
        executable = Path(config.EXIFTOOL_PATH or "exiftool").name
        return {"_error": f"ExifTool executable not found: {executable}"}
    except OSError as error:
        if getattr(error, "winerror", None) == 193:
            return {"_error": "EXIFTOOL_PATH points to a Perl/source launcher, not a Windows executable. Set it to exiftool.exe."}
        return {"_error": f"ExifTool could not start: {error}"}
    except Exception as error:
        return {"_error": f"ExifTool metadata extraction failed: {error}"}


def metadata_for_prompt(metadata: dict[str, Any]) -> str:
    return json.dumps(metadata, ensure_ascii=True, sort_keys=True)
