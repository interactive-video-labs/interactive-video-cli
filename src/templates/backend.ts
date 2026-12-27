import type { FileMap, TemplateScaffoldContext } from "./index";
import { buildFallbackBackendFile } from "../commands/init/template-fallbacks";

const BACKEND_GITIGNORE = [
  "# Python",
  "__pycache__/",
  "*.py[cod]",
  "*.egg-info/",
  ".venv/",
  "venv/",
  "",
  "# Environment & local databases",
  ".env",
  ".env.local",
  "*.db",
  "*.sqlite3",
  "",
].join("\n");

function buildFastApiMain(ctx: TemplateScaffoldContext): string {
  return [
    "import os",
    "from typing import Any",
    "from fastapi import FastAPI",
    "from pydantic import BaseModel",
    "",
    `PROJECT_NAME = "${ctx.projectName}"`,
    `API_BASE_URL = "${ctx.backendUrl}"`,
    "",
    "app = FastAPI(title=PROJECT_NAME)",
    "",
    "class TransitionValidationRequest(BaseModel):",
    "    current_node: str",
    "    choice_id: str",
    "    allowed_choices: list[str] | None = None",
    "    session_id: str | None = None",
    "    project_id: str | None = None",
    "",
    "class DecisionRecordRequest(BaseModel):",
    "    sessionId: str",
    "    projectId: str | None = None",
    "    segmentId: str",
    "    cueId: str",
    "    interactionType: str",
    "    response: Any",
    "    targetSegmentId: str | None = None",
    "    timestampSec: float | None = None",
    "",
    '@app.get("/health")',
    "def health() -> dict[str, str]:",
    '    return {',
    '        "status": "ok",',
    '        "project": PROJECT_NAME,',
    '        "adapter": "fastapi",',
    '        "apiBaseUrl": os.getenv("IVLABS_API_BASE_URL", API_BASE_URL),',
    '    }',
    "",
    '@app.post("/api/v1/transitions/validate")',
    "def validate_transition(payload: TransitionValidationRequest) -> dict[str, Any]:",
    "    allowed = payload.allowed_choices or [payload.choice_id]",
    "    valid = payload.choice_id in allowed",
    "    return {",
    "        \"valid\": valid,",
    "        \"normalized_target_segment_id\": payload.choice_id if valid else None,",
    "    }",
    "",
    '@app.post("/api/v1/decisions")',
    "def record_decision(payload: DecisionRecordRequest) -> dict[str, Any]:",
    '    return {"status": "recorded", "cueId": payload.cueId, "sessionId": payload.sessionId}',
    "",
    '@app.get("/api/v1/sessions/{session_id}")',
    "def get_session_state(session_id: str) -> dict[str, Any]:",
    '    return {"sessionId": session_id, "decisions": []}',
    "",
    '@app.get("/api/v1/projects/{project_id}")',
    "def get_project_bundle(project_id: str) -> dict[str, Any]:",
    '    return {"projectId": project_id, "bundle": None}',
    "",
  ].join("\n");
}

function buildFlaskApp(ctx: TemplateScaffoldContext): string {
  return [
    "import os",
    "from flask import Flask, jsonify, request",
    "",
    `PROJECT_NAME = "${ctx.projectName}"`,
    `API_BASE_URL = "${ctx.backendUrl}"`,
    "",
    "def create_app() -> Flask:",
    "    app = Flask(PROJECT_NAME)",
    "",
    '    @app.get("/health")',
    "    def health():",
    '        return jsonify({',
    '            "status": "ok",',
    '            "project": PROJECT_NAME,',
    '            "adapter": "flask",',
    '            "apiBaseUrl": os.getenv("IVLABS_API_BASE_URL", API_BASE_URL),',
    '        })',
    "",
    '    @app.post("/api/v1/transitions/validate")',
    "    def validate_transition():",
    "        payload = request.get_json(silent=True) or {}",
    '        choice_id = payload.get("choice_id")',
    '        allowed = payload.get("allowed_choices") or ([choice_id] if choice_id else [])',
    "        valid = bool(choice_id and choice_id in allowed)",
    "        return jsonify({",
    '            "valid": valid,',
    '            "normalized_target_segment_id": choice_id if valid else None,',
    "        })",
    "",
    '    @app.post("/api/v1/decisions")',
    "    def record_decision():",
    "        payload = request.get_json(silent=True) or {}",
    "        return jsonify({",
    '            "status": "recorded",',
    '            "cueId": payload.get("cueId"),',
    '            "sessionId": payload.get("sessionId"),',
    "        })",
    "",
    '    @app.get("/api/v1/sessions/<session_id>")',
    "    def get_session_state(session_id: str):",
    '        return jsonify({"sessionId": session_id, "decisions": []})',
    "",
    '    @app.get("/api/v1/projects/<project_id>")',
    "    def get_project_bundle(project_id: str):",
    '        return jsonify({"projectId": project_id, "bundle": None})',
    "",
    "    return app",
    "",
  ].join("\n");
}

export function getBackendFiles(ctx: TemplateScaffoldContext): FileMap {
  if (ctx.backend === "none") {
    return {};
  }

  if (ctx.backend === "fastapi") {
    return {
      ".gitignore": BACKEND_GITIGNORE,
      "app/__init__.py": "",
      "app/main.py": buildFastApiMain(ctx),
    };
  }

  if (ctx.backend === "flask") {
    return {
      ".gitignore": BACKEND_GITIGNORE,
      "app/__init__.py": buildFlaskApp(ctx),
    };
  }

  const fallback = buildFallbackBackendFile(ctx);
  if (!fallback) {
    return {};
  }

  const relPath = fallback.relPath.replace(/^server\//, "");
  return { [relPath]: fallback.content };
}