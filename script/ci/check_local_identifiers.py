import os
import re
import subprocess
import sys
from pathlib import Path

PLACEHOLDERS = {b"user", b"alice", b"bob", b"runner", b"root"}
IMAGE_NAMESPACES = {
    b"local", b"ycpss91255-lab", b"library", b"osrf", b"jrottenberg",
    b"claude-r4verify", b"claude-verify", b"codex-r5", b"codex-r5sim-679669",
    b"parity-codex-679669", b"parity-rv-codex",
}
NAME = rb"[a-zA-Z0-9_][a-zA-Z0-9_.-]*"
SCRATCH = re.compile(rb"/tmp/" rb"claude")
HOME = re.compile(rb"/home/(" + NAME + rb")")
LOCAL_HOST = re.compile(rb"(?<![\w.-])(core\.)?" + NAME + rb"-nuc-00[1-4](?![\w.-])")
ACCOUNT_CONTEXTS = (
    re.compile(rb"(?<![\w~])~(" + NAME + rb")/"),
    re.compile(rb"\bssh\b[^\r\n`]*?\s(" + NAME + rb")@" + NAME),
    re.compile(rb"(?<![\w.-])(" + NAME + rb")@core\." + NAME + rb"-nuc-00[1-4]\b"),
    re.compile(rb"^\s*[bcdlps-][rwxstST-]{9}[.+@]?\s+\d+\s+(" + NAME +
               rb")\s+(" + NAME + rb")\s+\d+\s"),
    re.compile(rb"^\s*(" + NAME + rb")\s+\d+\s+(?:\d+\s+\d+\s+\S+\s+\S+\s+\d+:\d+|"
               rb"\d+\.\d+\s+\d+\.\d+\s+\d+\s+\d+)"),
)
LOGIN = re.compile(
    rb"(?:\bUSER=(" + NAME + rb")\s+\(|\buser\s*:\s*(" + NAME + rb")\s+\(uid="
    rb"|\bgroup=(" + NAME + rb")\s+\(gid=|\$\{USER_(?:NAME|GROUP)\}\s*=\s*(" + NAME + rb"))"
)
REGISTRY_IMAGE = re.compile(rb"(?<![\w.-])(?:docker\.io|ghcr\.io)/(" + NAME + rb")/" + NAME)
LOG_IMAGE = re.compile(rb"\bimage / tag\s*:\s*(" + NAME + rb")/" + NAME)
TAGGED_IMAGE = re.compile(
    rb"(?<![\w./$-])(" + NAME + rb")/(" + NAME + rb"):(" + NAME + rb")"
)
BOOT_IMAGE = re.compile(rb"(?<![\w./$-])(" + NAME + rb")/mj-boot-[a-z0-9]+(?![\w./-])")
FILE_LINE_REFERENCE = re.compile(rb"\.(?:sh|py|mjs|js|md|log|txt|json|yaml|run)(?:\.example)?$")
LINE_NUMBER = re.compile(rb"\d+(?:-\d+)?\.?$")
PROJECT_PREFIX = re.compile(
    rb"(?:\bdocker compose\s+(?:-p|--project-name)\s+|\bContainer\s+)"
    rb"([a-z0-9_]+)-[a-z0-9_-]+"
)
PROJECT_NAME = re.compile(rb"(?<![\w./<-])([a-z0-9_]+)-(?:mujoco|gazebo)-[a-z0-9_-]+(?![\w/-])")
PROJECT_PREFIXES = PLACEHOLDERS | {b"mj", b"mujoco", b"gazebo", b"demo", b"local"}


def violations(line, text):
    if SCRATCH.search(line):
        yield "scratch path"
    if any(match[1].rstrip(b".") not in PLACEHOLDERS for match in HOME.finditer(line)):
        yield "home path"
    if any(next(filter(None, match.groups())) not in PLACEHOLDERS for match in LOGIN.finditer(line)):
        yield "login or group"
    if text and any(account not in PLACEHOLDERS and not account.isdigit()
           for pattern in ACCOUNT_CONTEXTS for match in pattern.finditer(line) for account in match.groups()):
        yield "account in path, SSH target, or owner column"
    if any(match[1] is None for match in LOCAL_HOST.finditer(line)):
        yield "abbreviated local host"
    if any(match[1] not in PROJECT_PREFIXES
           for pattern in (PROJECT_PREFIX, PROJECT_NAME) for match in pattern.finditer(line)):
        yield "compose project or container prefix"
    for pattern in (REGISTRY_IMAGE, LOG_IMAGE, TAGGED_IMAGE, BOOT_IMAGE):
        for match in pattern.finditer(line):
            if match[1] in IMAGE_NAMESPACES:
                continue
            if pattern is TAGGED_IMAGE and match.groups()[:2] == (b"my", b"viewer") and match[3].rstrip(b".") == b"local":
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
            text = b"\0" not in data
            for number, line in enumerate(data.split(b"\n"), 1):
                for category in violations(line, text):
                    print(f"{relative}:{number}: {category}", file=sys.stderr)
                    found = True
        return int(found)
    except (OSError, subprocess.CalledProcessError) as error:
        print(f"Local identifier scan failed: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
