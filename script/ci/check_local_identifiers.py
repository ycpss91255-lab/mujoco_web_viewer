import os
import re
import subprocess
import sys
from pathlib import Path

PLACEHOLDERS = {b"user", b"alice", b"bob", b"runner", b"root"}
SYSTEM_ACCOUNTS = PLACEHOLDERS | {
    b"adm", b"audio", b"bin", b"cdrom", b"daemon", b"dialout", b"dip", b"disk", b"docker",
    b"floppy", b"input", b"kmem", b"kvm", b"lp", b"lpadmin", b"lxd", b"mail", b"man", b"messagebus",
    b"netdev", b"news", b"nogroup", b"nobody", b"ollama", b"operator", b"plugdev", b"proxy",
    b"render", b"sambashare", b"sasl", b"shadow", b"src", b"staff", b"sudo", b"sys", b"systemd-journal",
    b"tape", b"tty", b"users", b"utmp", b"uucp", b"video", b"wheel", b"www-data",
}
IMAGE_NAMESPACES = {
    b"local", b"ycpss91255-lab", b"library", b"osrf", b"jrottenberg", b"nvidia",
    b"bitnami", b"continuumio", b"grafana", b"mcr.microsoft.com",
    b"dotnet", b"prometheus", b"distroless", b"ubuntu", b"pytorch", b"selenium",
    b"claude-r4verify", b"claude-verify", b"codex-r5", b"codex-r5sim-679669",
    b"parity-codex-679669", b"parity-rv-codex",
}
NAME = rb"[a-zA-Z0-9_][a-zA-Z0-9_.-]*"
SCRATCH = re.compile(rb"/tmp/" rb"claude")
HOME = re.compile(rb"/home/(" + NAME + rb")")
MAC_HOME = re.compile(rb"/Users/(" + NAME + rb")")
WINDOWS_PROFILES = {b"public", b"default", b"default user", b"all users"}
WINDOWS_HOME = re.compile(rb"(?i:\b[A-Z]:\\+Users\\+(Default User\b|All Users\b|" + NAME + rb"))")
LOCAL_HOST = re.compile(rb"(?<![\w.-])(core\.)?" + NAME + rb"-nuc-00[1-4](?![\w.-])")
ARGUMENT = rb"""(?:"[^"]*"|'[^']*'|[^\s;"'\x60])+"""
OWNER_PAIR = rb"(?:" + NAME + rb")?:(?:" + NAME + rb")?"
OWNER_SPEC = rb"(" + NAME + rb"|" + OWNER_PAIR + rb")"
LEGACY_OWNER = re.compile(rb"([a-zA-Z0-9_][a-zA-Z0-9_-]*)\.(" + NAME + rb")")
ACCOUNT_CONTEXTS = (
    re.compile(rb"(?<![\w~])~(" + NAME + rb")/"),
    re.compile(rb"\bssh\b[^\r\n`]*?\s(" + NAME + rb")@" + NAME),
    re.compile(rb"(?<![\w.-])(" + NAME + rb")@core\." + NAME + rb"-nuc-00[1-4]\b"),
    re.compile(rb"^\s*(" + NAME + rb")\s+\d+\s+(?:\d+\s+\d+\s+\S+\s+\S+\s+\d+:\d+|"
               rb"\d+\.\d+\s+\d+\.\d+\s+\d+\s+\d+)"),
)
OWNER_CONTEXTS = (
    re.compile(rb"^\s*[bcdlps-][rwxstST-]{9}[.+@]?\s+\d+\s+(" + NAME +
               rb")(?:\s+|:)(" + NAME + rb")\s+\d+(?:,\s*\d+|(?:\.\d+)?[KMGTPEZY]?)\s"),
)
CHOWN_CONTEXTS = (
    re.compile(rb"\bchown\s+(?:(?!--reference(?:[=\s]))--?[\w-]+(?:=" + ARGUMENT +
               rb")?\s+)*[\"']?(?=" + OWNER_PAIR + rb"|" + NAME +
               rb"[\"']?\s+[^\s|;\x60])" + OWNER_SPEC + rb"(?=[\"'\s\x60]|$)"),
    re.compile(rb"(?<![\w-])--chown=[\"']?" + OWNER_SPEC + rb"(?=[\"'\s\x60]|$)"),
)
ID_ACCOUNT = re.compile(
    rb"\b(?:uid|gid|groups)=\d+\(" + NAME + rb"\)(?:,\d+\(" + NAME + rb"\))*"
)
ID_NAME = re.compile(rb"\d+\((" + NAME + rb")\)")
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
DOCKER_OPTION = (
    rb"(?>--?[\w-]+=" + ARGUMENT +
    rb"|(?:--(?:add-host|annotation|attach|blkio-weight|cap-add|cap-drop|cgroup-parent|"
    rb"cgroupns|cidfile|cpu-period|cpu-quota|cpu-rt-period|cpu-rt-runtime|cpu-shares|"
    rb"cpus|cpuset-cpus|cpuset-mems|detach-keys|device|device-cgroup-rule|device-read-bps|"
    rb"device-read-iops|device-write-bps|device-write-iops|dns|dns-option|dns-search|"
    rb"domainname|entrypoint|env|env-file|expose|filter|format|gpus|group-add|health-cmd|"
    rb"health-interval|health-retries|health-start-interval|health-start-period|health-timeout|"
    rb"hostname|ip|ip6|ipc|isolation|kernel-memory|label|label-file|link|link-local-ip|log-driver|log-opt|"
    rb"mac-address|memory|memory-reservation|memory-swap|memory-swappiness|mount|name|"
    rb"net|network|network-alias|oom-score-adj|output|pid|pids-limit|platform|publish|"
    rb"pull|restart|runtime|security-opt|shm-size|stop-signal|stop-timeout|storage-opt|"
    rb"sysctl|tmpfs|ulimit|user|userns|uts|volume|volume-driver|volumes-from|workdir)|"
    rb"-[acehlmopuvw])\s+" + ARGUMENT + rb"|--?[\w-]+|--)"
)
UNTAGGED_REF = (
    rb"[\"']?(" + NAME + rb"(?::\d+)?(?:/" + NAME + rb")+)(?:@sha256:[a-fA-F0-9]+)?(?=[\"'\s\],;\x60]|$)"
)
DOCKER_TAG = rb"\bdocker\s+(?:image\s+)?tag\s+"
UNTAGGED_IMAGES = (
    re.compile(rb"\bdocker\s+(?:compose\s+run|(?:container\s+)?(?:run|create)|pull|push|history|inspect|rmi|save|"
               rb"image\s+(?:history|inspect|ls|pull|push|rm|save))\s+"
               rb"(?:" + DOCKER_OPTION + rb"\s+)*" + UNTAGGED_REF),
    re.compile(DOCKER_TAG + UNTAGGED_REF),
    re.compile(DOCKER_TAG + ARGUMENT + rb"\s+" + UNTAGGED_REF),
    re.compile(rb"\bdocker\s+(?:image\s+|buildx\s+)?build\s+(?:" + ARGUMENT + rb"\s+)*?"
               rb"(?:-t(?:\s+|=)?|--tag(?:\s+|=))" + UNTAGGED_REF),
    re.compile(rb"(?:(?:^\s*|\x60)(?i:FROM)\s+(?:--platform=\S+\s+)?"
               rb"|\b(?i:COPY)\s+(?:--[\w-]+=\S+\s+)*?--from="
               rb"|(?<![\w/-])image:\s*)" + UNTAGGED_REF),
)
FILE_LINE_REFERENCE = re.compile(rb"\.(?:sh|py|mjs|js|md|log|txt|json|yaml|run)(?:\.example)?$")
LINE_NUMBER = re.compile(rb"\d+(?:-\d+)?\.?$")
PROJECT_PREFIX = re.compile(
    rb"(?:\bdocker compose\s+(?:-p|--project-name)\s+|\bContainer\s+)"
    rb"([a-z0-9_]+)-[a-z0-9_-]+"
)
PROJECT_NAME = re.compile(rb"(?<![\w./<-])([a-z0-9_]+)-(?:mujoco|gazebo)-[a-z0-9_-]+(?![\w/-])")
PROJECT_PREFIXES = PLACEHOLDERS | {b"mj", b"mujoco", b"gazebo", b"demo", b"local"}


def owner_names(match):
    if match.re in OWNER_CONTEXTS:
        return match.groups()
    owner = match[1]
    legacy = LEGACY_OWNER.fullmatch(owner)
    return legacy.groups() if legacy else filter(None, owner.split(b":"))


def private_namespace(reference):
    parts = reference.split(b"/")
    host = parts[0]
    if b"." in host or b":" in host or host == b"localhost":
        parts = parts[1:]
    return len(parts) > 1 and parts[0] not in IMAGE_NAMESPACES | PLACEHOLDERS


def violations(line, text, prefix=b""):
    if SCRATCH.search(line):
        yield "scratch path"
    if any(match[1].rstrip(b".") not in PLACEHOLDERS for match in HOME.finditer(line)):
        yield "home path"
    if (any(match[1].rstrip(b".") not in PLACEHOLDERS | {b"Shared"} for match in MAC_HOME.finditer(line))
            or any(match[1].rstrip(b".").lower() not in PLACEHOLDERS | WINDOWS_PROFILES
                   for match in WINDOWS_HOME.finditer(line))):
        yield "home path"
    if any(next(filter(None, match.groups())) not in PLACEHOLDERS for match in LOGIN.finditer(line)):
        yield "login or group"
    if any(name not in SYSTEM_ACCOUNTS
           for match in ID_ACCOUNT.finditer(line) for name in ID_NAME.findall(match[0])):
        yield "login or group"
    if text and any(account not in PLACEHOLDERS and not account.isdigit()
           for pattern in ACCOUNT_CONTEXTS for match in pattern.finditer(line) for account in match.groups()):
        yield "account in path, SSH target, or owner column"
    if text and any(account not in SYSTEM_ACCOUNTS and not account.isdigit()
                    for pattern in OWNER_CONTEXTS + CHOWN_CONTEXTS
                    for match in pattern.finditer(line) for account in owner_names(match)):
        yield "account in path, SSH target, or owner column"
    if any(match[1] is None for match in LOCAL_HOST.finditer(line)):
        yield "abbreviated local host"
    if any(match[1] not in PROJECT_PREFIXES
           for pattern in (PROJECT_PREFIX, PROJECT_NAME) for match in pattern.finditer(line)):
        yield "compose project or container prefix"
    if any(private_namespace(match[1])
           for pattern in UNTAGGED_IMAGES for match in pattern.finditer(prefix + line)
           if match.end() > len(prefix)):
        yield "image namespace"
        return
    for pattern in (REGISTRY_IMAGE, LOG_IMAGE, TAGGED_IMAGE, BOOT_IMAGE):
        for match in pattern.finditer(line):
            if match[1] in IMAGE_NAMESPACES or (pattern is REGISTRY_IMAGE and match[1] in PLACEHOLDERS):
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
            prefix = b""
            for number, line in enumerate(data.split(b"\n"), 1):
                for category in violations(line, text, prefix):
                    print(f"{relative}:{number}: {category}", file=sys.stderr)
                    found = True
                line = line.rstrip(b"\r")
                prefix = prefix + line[:-1] if text and line.endswith(b"\\") else b""
        return int(found)
    except (OSError, subprocess.CalledProcessError) as error:
        print(f"Local identifier scan failed: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
