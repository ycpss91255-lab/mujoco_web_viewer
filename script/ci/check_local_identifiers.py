import os
import re
import subprocess
import sys
from pathlib import Path

PLACEHOLDERS = {b"user", b"alice", b"bob", b"runner", b"root"}
IMAGE_NAMESPACES = {
    b"local", b"ycpss91255-lab", b"library", b"osrf", b"jrottenberg", b"my",
    b"claude-r4verify", b"claude-verify", b"codex-r5", b"codex-r5sim-679669",
    b"parity-codex-679669", b"parity-rv-codex",
}
NAME = rb"[a-zA-Z0-9_][a-zA-Z0-9_.-]*"
SCRATCH = re.compile(rb"/tmp/claude-[0-9]")
HOME = re.compile(rb"/home/(" + NAME + rb")")
LOGIN = re.compile(
    rb"(?:\bUSER=(" + NAME + rb")\s+\(|\buser\s*:\s*(" + NAME + rb")\s+\(uid="
    rb"|\bgroup=(" + NAME + rb")\s+\(gid=|\$\{USER_(?:NAME|GROUP)\}\s*=\s*(" + NAME + rb"))"
)
REGISTRY_IMAGE = re.compile(rb"(?<![\w.-])(?:docker\.io|ghcr\.io)/(" + NAME + rb")/" + NAME)
LOG_IMAGE = re.compile(rb"\bimage / tag\s*:\s*(" + NAME + rb")/" + NAME)
TAGGED_IMAGE = re.compile(
    rb"(?<![\w./$-])(" + NAME + rb")/(" + NAME + rb"):(" + NAME + rb")"
)
FILE_LINE_REFERENCE = re.compile(rb"\.(?:sh|py|mjs|js|md|log|txt|json|yaml|run)(?:\.example)?$")
LINE_NUMBER = re.compile(rb"\d+(?:-\d+)?\.?$")
PROJECT_PREFIX = re.compile(
    rb"(?:\bdocker compose\s+(?:-p|--project-name)\s+|\bContainer\s+)"
    rb"([a-z0-9_]+)-[a-z0-9_-]+"
)
PROJECT_PREFIXES = PLACEHOLDERS | {b"mj", b"mujoco", b"gazebo"}


def violations(line):
    if SCRATCH.search(line):
        yield "scratch path"
    if any(match[1].rstrip(b".") not in PLACEHOLDERS for match in HOME.finditer(line)):
        yield "home path"
    if any(next(filter(None, match.groups())) not in PLACEHOLDERS for match in LOGIN.finditer(line)):
        yield "login or group"
    if any(match[1] not in PROJECT_PREFIXES for match in PROJECT_PREFIX.finditer(line)):
        yield "compose project or container prefix"
    for pattern in (REGISTRY_IMAGE, LOG_IMAGE, TAGGED_IMAGE):
        for match in pattern.finditer(line):
            if match[1] in IMAGE_NAMESPACES:
                continue
            if pattern is TAGGED_IMAGE and FILE_LINE_REFERENCE.search(match[2]) and LINE_NUMBER.fullmatch(match[3]):
                continue
            yield "image namespace"
            return


def main():
    try:
        root = Path(os.fsdecode(subprocess.check_output(
            ["git", "rev-parse", "--show-toplevel"]
        ).rstrip(b"\n")))
        tracked = subprocess.check_output(
            ["git", "ls-files", "-z", "--cached", "--", ".", ":!.base"], cwd=root
        )
        found = False
        for name in filter(None, tracked.split(b"\0")):
            relative = os.fsdecode(name)
            path = root / relative
            if path.is_symlink():
                data = os.readlink(os.fsencode(path))
            else:
                data = path.read_bytes()
            for number, line in enumerate(data.split(b"\n"), 1):
                for category in violations(line):
                    print(f"{relative}:{number}: {category}", file=sys.stderr)
                    found = True
        return int(found)
    except (OSError, subprocess.CalledProcessError) as error:
        print(f"Local identifier scan failed: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
