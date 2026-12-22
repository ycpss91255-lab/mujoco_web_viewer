import argparse
from pathlib import Path
import re
import shlex
import sys

try:
    import yaml
except ImportError:
    print("cannot verify workflow: PyYAML is required", file=sys.stderr)
    sys.exit(2)


ROLLUP = "ci-rollup"
PUBLISHERS = {"call-release", "publish-image"}
GATE_CONFIG = Path(__file__).with_name("release_gate_jobs.yaml")
STATUS = {"always", "cancelled", "failure", "success"}
ROLLUP_SUCCESS = ["needs.ci-rollup.result", "==", "'success'"]
TOKEN = re.compile(r"'(?:[^']|'')*'|&&|\|\||==|!=|[\w.-]+|[^\s']")
REUSABLE_WORKFLOW = re.compile(
    r"\./\.github/workflows/[^/@\s]+\.ya?ml"
    r"|[^/@\s]+/[^/@\s]+/\.github/workflows/[^/@\s]+\.ya?ml@[^\s]+"
)
API_DATA_FLAGS = {"-f", "--field", "--raw-field", "--input"}
API_VALUE_FLAGS = API_DATA_FLAGS | {
    "-x", "--method", "-h", "--header", "-q", "--jq", "-t", "--template",
    "-p", "--cache", "--hostname", "--preview",
}
API_SWITCHES = {"--include", "-i", "--paginate", "--silent", "--slurp", "--verbose"}
READ_METHODS = {"get", "head"}
EXECUTION_ENV = {"BASH_ENV", "ENV", "PATH"}
EXECUTION_ENV_PREFIXES = ("BASH_FUNC_", "GH_", "LD_")


class WorkflowLoader(yaml.SafeLoader):
    yaml_implicit_resolvers = {
        key: [
            (tag, pattern) for tag, pattern in rules
            if tag != "tag:yaml.org,2002:bool"
        ]
        for key, rules in yaml.SafeLoader.yaml_implicit_resolvers.items()
    }

    def construct_mapping(self, node, deep=False):
        result = super().construct_mapping(node, deep=deep)
        if len(result) != len(node.value):
            raise ValueError("duplicate workflow key")
        return result


WorkflowLoader.add_implicit_resolver(
    "tag:yaml.org,2002:bool", re.compile(r"^(?:true|false)$", re.I), list("tTfF")
)


def expression(value):
    text = str(value).strip().casefold()
    if text.startswith("${{") and text.endswith("}}"):
        text = text[3:-2]
    tokens = TOKEN.findall(text)
    if text.count("'") != sum(token.count("'") for token in tokens):
        raise ValueError("unclosed expression string")
    return tokens


def top_level(tokens):
    depth = 0
    for index, token in enumerate(tokens):
        if token == "(":
            depth += 1
        elif token == ")":
            depth -= 1
            if depth < 0:
                raise ValueError("unbalanced expression")
        if depth == 0:
            yield index
    if depth:
        raise ValueError("unbalanced expression")


def ungroup(tokens):
    while tokens[:1] == ["("] and list(top_level(tokens)) == [len(tokens) - 1]:
        tokens = tokens[1:-1]
    return tokens


def conjuncts(tokens):
    tokens = ungroup(tokens)
    operators = list(top_level(tokens))
    if any(tokens[index] == "||" for index in operators):
        return [tokens]
    start = 0
    terms = []
    for end in [index for index in operators if tokens[index] == "&&"] + [len(tokens)]:
        terms.append(ungroup(tokens[start:end]))
        start = end + 1
    return terms


def publisher_is_gated(condition, explicit):
    tokens = expression(condition)
    terms = conjuncts(tokens)
    functions = {
        token for token, following in zip(tokens, tokens[1:])
        if following == "(" and token in STATUS
    }
    if not explicit and not functions:
        return True
    if functions - {"cancelled"}:
        return False
    return ROLLUP_SUCCESS in terms or ["'success'", "==", "needs.ci-rollup.result"] in terms


def needs(job):
    value = job.get("needs", [])
    if isinstance(value, str):
        return [value]
    if not isinstance(value, list) or not all(isinstance(name, str) for name in value):
        raise ValueError("expected needs to be a job name or list of job names")
    return value


def tag_pattern(glob):
    tokens = re.findall(r"\\.|\[[^\]]+\]|\*\*|.", glob)
    wildcards = {"**": ".*", "*": "[^/]*", "?": "?", "+": "+"}
    return "".join(
        token if token.startswith("[") and len(token) > 1
        else wildcards.get(token, re.escape(token.removeprefix("\\") or token))
        for token in tokens
    )


def tag_matches(globs, tag):
    matched = False
    for glob in globs:
        if re.fullmatch(tag_pattern(glob.removeprefix("!")), tag):
            matched = not glob.startswith("!")
    return matched


def gh_api_flags(arguments):
    for argument in arguments:
        if argument == "--":
            break
        if argument.startswith("--"):
            flag, equals, value = argument.partition("=")
            flag = flag.casefold()
            if flag in API_VALUE_FLAGS and not equals:
                value = next(arguments, "")
            yield flag, value
        elif argument.startswith("-"):
            for index, shorthand in enumerate(argument[1:], start=2):
                flag = "-" + shorthand.casefold()
                remainder = argument[index:]
                if flag in API_VALUE_FLAGS:
                    yield flag, remainder.removeprefix("=") if remainder else next(arguments, "")
                    break
                yield flag, ""
                if flag not in API_SWITCHES or remainder.startswith("="):
                    break


def gh_api_method(command):
    try:
        tokens = shlex.split(command)
    except ValueError:
        return None
    if [token.casefold() for token in tokens[:2]] != ["gh", "api"]:
        return None

    method = None
    has_data = False
    has_unknown_option = False
    for flag, value in gh_api_flags(iter(tokens[2:])):
        if flag in API_VALUE_FLAGS:
            if flag in {"-x", "--method"}:
                method = value.casefold()
            has_data |= flag in API_DATA_FLAGS
        elif flag not in API_SWITCHES:
            has_unknown_option = True
    if method in READ_METHODS and has_unknown_option:
        return "unknown"
    if method:
        return method
    if has_data:
        return "post"
    return "unknown" if has_unknown_option else "get"


def write_permissions(permissions):
    if isinstance(permissions, dict):
        return "write" in permissions.values()
    return permissions == "write-all"


def has_execution_override(part):
    return any(
        key.upper() in EXECUTION_ENV
        or key.upper().startswith(EXECUTION_ENV_PREFIXES)
        or re.search(r"\${{[^}]*\bsecrets\b", str(value), re.IGNORECASE)
        for key, value in part.get("env", {}).items()
    )


def is_publisher(name, job, workflow, gates):
    if name in PUBLISHERS:
        return True

    permissions = job.get("permissions", workflow.get("permissions"))
    uses = job.get("uses", "")
    if REUSABLE_WORKFLOW.fullmatch(uses):
        return bool(
            job.get("secrets") or write_permissions(permissions)
            or re.search(r"/release-worker\.ya?ml(?:@|$)", uses)
        )

    steps = job.get("steps", [])
    scripts = [step.get("run", "").replace("\\\n", "") for step in steps]
    commands = [line for script in scripts for line in script.splitlines() if line.strip()]
    methods = [gh_api_method(command) for command in commands]
    if any(method and method not in READ_METHODS for method in methods):
        return True
    if name in gates:
        return False

    return (
        write_permissions(permissions)
        or "container" in job
        or bool(job.get("services"))
        or any(has_execution_override(part) for part in (workflow, job, *steps))
        or not methods
        or any(method not in READ_METHODS for method in methods)
        or any(re.search(r"[#;&|<>()`$]", command) for command in commands)
        or any("uses" in step or "shell" in step for step in steps)
        or any("shell" in part.get("defaults", {}).get("run", {}) for part in (workflow, job))
    )


def violations(workflow, jobs, gates):
    for name in sorted((gates.keys() | PUBLISHERS) - jobs.keys()):
        yield "missing-job", name

    for name, job in jobs.items():
        if any(
            part.get("continue-on-error", False) is not False
            for part in [job, *job.get("steps", [])]
        ):
            yield "continue-on-error", name

        if is_publisher(name, job, workflow, gates):
            if ROLLUP not in needs(job):
                yield "publisher-needs", name
            if not publisher_is_gated(job.get("if", ""), name == "publish-image"):
                yield "publisher-if", name
        if name not in gates:
            continue

        if "if" in job and name != ROLLUP:
            yield "gate-if", name
        expected = gates[name]
        if job.get("steps") != expected.get("steps"):
            yield "gate-steps", name
        ignored = {"steps", "if", "needs"} if name == ROLLUP else {"steps", "if"}
        if {key: value for key, value in job.items() if key not in ignored} != {
            key: value for key, value in expected.items() if key != "steps"
        }:
            yield "gate-job", name

    rollup = jobs.get(ROLLUP, {})
    if not (gates.keys() - {ROLLUP}) <= set(needs(rollup)):
        yield "rollup-needs", ROLLUP
    if ungroup(expression(rollup.get("if", ""))) != ["always", "(", ")"]:
        yield "rollup-if", ROLLUP

    if workflow.get("env") or "run" in workflow.get("defaults", {}):
        yield "driver", "workflow-level env and run defaults can alter gate steps"

    push = workflow.get("on", {}).get("push") or {}
    globs = push.get("tags", [])
    if not all(tag_matches(globs, tag) for tag in ("v1.2.3", "v1.2.3-rc1")):
        yield "tag-globs", "push tags must admit v1.2.3 and v1.2.3-rc1"


def main():
    parser = argparse.ArgumentParser(description="Check the release gates in a GitHub Actions workflow")
    parser.add_argument("workflow", type=Path, nargs="?", default=Path(".github/workflows/main.yaml"))
    path = parser.parse_args().workflow
    try:
        workflow = yaml.load(path.read_text(encoding="utf-8"), Loader=WorkflowLoader)
        jobs = workflow["jobs"]
        if not isinstance(jobs, dict) or not jobs:
            raise ValueError("expected a nonempty jobs mapping")
        gates = yaml.load(GATE_CONFIG.read_text(encoding="utf-8"), Loader=WorkflowLoader)
        errors = list(violations(workflow, jobs, gates))
    except (OSError, ValueError, yaml.YAMLError, KeyError, TypeError, AttributeError, re.error) as error:
        print(f"{path}: cannot verify workflow: {error}", file=sys.stderr)
        return 2
    for rule, message in errors:
        print(f"{path}: [{rule}] {message}", file=sys.stderr)
    return int(bool(errors))


if __name__ == "__main__":
    sys.exit(main())
