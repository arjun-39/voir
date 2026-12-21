#!/usr/bin/env python3
"""Validate a GLB plus FORM/VOIR companion manifest using only Python stdlib."""

from __future__ import annotations

import json
import math
import struct
import sys
from pathlib import Path
from typing import Any

GLB_MAGIC = 0x46546C67
JSON_CHUNK = 0x4E4F534A
SOUND_KEYS = {"engine", "water", "heartbeat", "reactor", "servo", "ambient"}
PART_FIELDS = {"id", "mesh_name", "summary", "explode_vector", "anchor_local", "role", "specs", "sound_key"}


def fail(message: str) -> None:
    raise ValueError(message)


def read_glb(path: Path) -> dict[str, Any]:
    data = path.read_bytes()
    if len(data) < 20:
        fail("GLB is too small to contain a header and JSON chunk.")
    magic, version, length = struct.unpack_from("<III", data, 0)
    if magic != GLB_MAGIC:
        fail("File does not have a glTF binary (GLB) header.")
    if version != 2:
        fail(f"Expected GLB version 2; found version {version}.")
    if length != len(data):
        fail(f"Header length {length} does not match file size {len(data)}.")
    chunk_length, chunk_type = struct.unpack_from("<II", data, 12)
    if chunk_type != JSON_CHUNK or 20 + chunk_length > len(data):
        fail("First GLB chunk is not a valid JSON chunk.")
    try:
        return json.loads(data[20 : 20 + chunk_length].decode("utf-8").rstrip(" \t\r\n\0"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        fail(f"Could not parse GLB JSON chunk: {error}")


def vector(value: object, label: str) -> None:
    if not isinstance(value, list) or len(value) != 3:
        fail(f"{label} must be a 3-number array.")
    if not all(isinstance(number, (int, float)) and math.isfinite(number) for number in value):
        fail(f"{label} contains a non-finite or non-numeric value.")


def main() -> int:
    if len(sys.argv) != 3:
        print("Usage: python3 tools/validate_asset_contract.py model.glb object.manifest.json", file=sys.stderr)
        return 2
    glb_path, manifest_path = map(Path, sys.argv[1:])
    try:
        gltf = read_glb(glb_path)
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if gltf.get("asset", {}).get("version") != "2.0":
            fail("The GLB asset version must be 2.0.")
        nodes = gltf.get("nodes", [])
        named_nodes = {node.get("name") for node in nodes if node.get("name")}
        if not named_nodes:
            fail("GLB has no named nodes.")
        if manifest.get("schema") != "voir.object-manifest/v1":
            fail("Manifest schema must be voir.object-manifest/v1.")
        if not isinstance(manifest.get("object"), dict):
            fail("Manifest needs an object record.")
        parts = manifest.get("parts")
        if not isinstance(parts, list) or not parts:
            fail("Manifest must contain at least one part.")
        ids: set[str] = set()
        missing_meshes: list[str] = []
        for index, part in enumerate(parts):
            if not isinstance(part, dict):
                fail(f"parts[{index}] must be an object.")
            missing = PART_FIELDS - part.keys()
            if missing:
                fail(f"parts[{index}] is missing: {', '.join(sorted(missing))}.")
            if not isinstance(part["id"], str) or not part["id"] or part["id"] in ids:
                fail(f"parts[{index}] has an empty or duplicate id.")
            ids.add(part["id"])
            if not isinstance(part["mesh_name"], str) or not part["mesh_name"]:
                fail(f"parts[{index}].mesh_name must be a non-empty string.")
            if part["mesh_name"] not in named_nodes:
                missing_meshes.append(part["mesh_name"])
            vector(part["explode_vector"], f"parts[{index}].explode_vector")
            vector(part["anchor_local"], f"parts[{index}].anchor_local")
            if part["sound_key"] not in SOUND_KEYS:
                fail(f"parts[{index}].sound_key is not supported.")
        if missing_meshes:
            fail("Manifest mesh names were not found in GLB nodes: " + ", ".join(missing_meshes))
    except (OSError, json.JSONDecodeError, ValueError) as error:
        print(f"Asset contract invalid: {error}", file=sys.stderr)
        return 1
    print(f"Asset contract valid: {len(parts)} named manifest parts match the GLB.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
