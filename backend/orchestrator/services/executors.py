"""
Executor abstraction for orchestrator task execution.

BaseExecutor defines the contract.
PythonSubprocessExecutor runs Python scripts from a jailed directory.
MockExecutor is kept for testing.
"""

import subprocess
import sys
import os
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

# Maximum bytes captured per stream (stdout/stderr)
MAX_OUTPUT_BYTES = 102400  # 100KB

# Default timeout in seconds
DEFAULT_TIMEOUT = 10

# Controlled jobs directory (inside container: /app/jobs)
JOBS_DIR = Path(os.environ.get("JOBS_DIR", "/app/jobs"))

# Allowlisted binaries
ALLOWED_INTERPRETERS = {"python", "python3", sys.executable}


@dataclass
class ExecutionResult:
    """Structured result from executor."""
    exit_code: int
    stdout: str = ""
    stderr: str = ""
    failure_reason: Optional[str] = None


class BaseExecutor(ABC):
    """Abstract contract for executing an orchestrator TaskRun."""

    @abstractmethod
    def execute(self, task_run) -> ExecutionResult:
        """
        Executes the logic for the given TaskRun.
        Returns an ExecutionResult with exit_code, stdout, stderr, failure_reason.
        Must NOT raise exceptions — all failures are captured in the result.
        """
        pass


class MockExecutor(BaseExecutor):
    """Simulates task execution for testing. Always succeeds."""

    def execute(self, task_run) -> ExecutionResult:
        import time
        time.sleep(1)
        return ExecutionResult(
            exit_code=0,
            stdout="Mock execution completed successfully.",
            stderr="",
            failure_reason=None,
        )


class PythonSubprocessExecutor(BaseExecutor):
    """
    Executes Python scripts from a controlled directory with:
    - Path jail: scripts must resolve inside JOBS_DIR
    - shell=False: no shell injection
    - Timeout enforcement
    - stdout/stderr truncation at 100KB
    """

    def execute(self, task_run) -> ExecutionResult:
        params = task_run.task_definition.parameters or {}
        script_name = params.get("script")

        if not script_name:
            return ExecutionResult(
                exit_code=-1,
                stdout="",
                stderr="",
                failure_reason="no_script: 'script' key missing from task parameters",
            )

        # --- Path policy ---
        try:
            candidate = (JOBS_DIR / script_name)
            # Resolve to absolute, strict=True ensures the file exists
            resolved = candidate.resolve(strict=True)
        except (FileNotFoundError, OSError) as e:
            return ExecutionResult(
                exit_code=-1,
                stdout="",
                stderr=str(e),
                failure_reason=f"path_error: script '{script_name}' not found or inaccessible",
            )

        # Jail check: resolved path must be under JOBS_DIR
        jobs_dir_resolved = JOBS_DIR.resolve()
        try:
            resolved.relative_to(jobs_dir_resolved)
        except ValueError:
            return ExecutionResult(
                exit_code=-1,
                stdout="",
                stderr=f"Resolved path {resolved} escapes jobs directory {jobs_dir_resolved}",
                failure_reason=f"path_traversal: script '{script_name}' escapes jobs directory",
            )

        # Ensure it's a .py file
        if resolved.suffix != ".py":
            return ExecutionResult(
                exit_code=-1,
                stdout="",
                stderr=f"Script must be a .py file, got: {resolved.suffix}",
                failure_reason=f"invalid_extension: {resolved.suffix}",
            )

        # --- Timeout ---
        timeout = params.get("timeout", DEFAULT_TIMEOUT)
        if not isinstance(timeout, (int, float)) or timeout <= 0:
            timeout = DEFAULT_TIMEOUT

        # --- Execute ---
        cmd = [sys.executable, str(resolved)]

        # --- Environment Variables ---
        import json
        env = os.environ.copy()
        
        # Inject workspace context
        workflow = task_run.workflow_run.workflow
        if not workflow.workspace_id:
            return ExecutionResult(
                exit_code=-1,
                stdout="",
                stderr="Workflow is not bound to a workspace. Cannot execute isolated jobs safely.",
                failure_reason="missing_workspace: workflow has no attached workspace_id",
            )
        
        env["WORKSPACE_ID"] = str(workflow.workspace_id)
        env["TASK_RUN_ID"] = str(task_run.id)
        env["WORKFLOW_RUN_ID"] = str(task_run.workflow_run.id)
        
        # Inject source metadata if present
        source_type = params.get("source_type")
        source_config = params.get("source_config")
        if source_type:
            env["SOURCE_TYPE"] = str(source_type)
        if source_config:
            env["SOURCE_CONFIG"] = json.dumps(source_config)
            
        # Ensure database connection variables are passed through to the subprocess
        for db_env_var in ['DB_NAME', 'DB_USER', 'DB_PASSWORD', 'DB_HOST', 'DB_PORT']:
            if db_env_var in os.environ:
                env[db_env_var] = os.environ[db_env_var]
                
        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                timeout=timeout,
                shell=False,
                cwd=str(jobs_dir_resolved),
                env=env,
            )

            stdout = proc.stdout.decode("utf-8", errors="replace")[:MAX_OUTPUT_BYTES]
            stderr = proc.stderr.decode("utf-8", errors="replace")[:MAX_OUTPUT_BYTES]

            if proc.returncode != 0:
                return ExecutionResult(
                    exit_code=proc.returncode,
                    stdout=stdout,
                    stderr=stderr,
                    failure_reason=f"non_zero_exit: process exited with code {proc.returncode}",
                )

            return ExecutionResult(
                exit_code=0,
                stdout=stdout,
                stderr=stderr,
                failure_reason=None,
            )

        except subprocess.TimeoutExpired as e:
            stdout = (e.stdout or b"").decode("utf-8", errors="replace")[:MAX_OUTPUT_BYTES]
            stderr = (e.stderr or b"").decode("utf-8", errors="replace")[:MAX_OUTPUT_BYTES]
            return ExecutionResult(
                exit_code=-1,
                stdout=stdout,
                stderr=stderr,
                failure_reason=f"timeout: exceeded {timeout}s limit",
            )

        except Exception as e:
            return ExecutionResult(
                exit_code=-1,
                stdout="",
                stderr=str(e),
                failure_reason=f"execution_error: {type(e).__name__}: {e}",
            )
