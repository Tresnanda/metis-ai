import json
import os
import shutil
import subprocess
import uuid

PREAMBLE = """
import json as __json, sys as __sys
__payload = __json.loads(__sys.stdin.read())
inputs = __payload['inputs']
secrets = __payload['secrets']
__result = None
def output(val):
    global __result
    __result = val
"""

POSTAMBLE = """
print(__json.dumps({"output": __result, "error": None, "logs": []}))
"""


def run_code(code: str, inputs: dict, secrets: dict) -> dict:
    tmpdir = f"/tmp/metis-{uuid.uuid4()}"
    os.makedirs(tmpdir)
    script_path = os.path.join(tmpdir, "script.py")

    full_code = PREAMBLE + "\n" + code + "\n" + POSTAMBLE

    with open(script_path, "w") as f:
        f.write(full_code)

    payload = json.dumps({"inputs": inputs, "secrets": secrets})

    try:
        result = subprocess.run(
            ["python3", script_path],
            input=payload.encode(),
            capture_output=True,
            timeout=30,
        )

        if result.returncode != 0:
            error_text = result.stderr.decode().strip() or f"Process exited with code {result.returncode}"
            return {"output": None, "error": error_text, "logs": []}

        stdout = result.stdout.decode().strip()
        lines = stdout.split("\n")
        return json.loads(lines[-1])

    except subprocess.TimeoutExpired:
        return {"output": None, "error": "Code step timed out after 30s", "logs": []}
    except json.JSONDecodeError:
        return {"output": None, "error": "Failed to parse code output as JSON", "logs": []}
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)
