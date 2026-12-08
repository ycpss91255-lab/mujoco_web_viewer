import argparse
from pathlib import Path
import re
import sys

try:
    import yaml
except ImportError:
    print("cannot verify workflow: PyYAML is required", file=sys.stderr)
    sys.exit(2)


CHECKS = {
    "ATTRIBUTION": "commit-attribution",
    "DOCKER_BUILD": "call-docker-build",
    "CHROMIUM": "chromium-e2e",
    "BOOT": "runtime-boot",
    "TAG": "verify-tag-on-main",
}
ROLLUP = "ci-rollup"
PICTURE = "chromium-e2e"
PUBLISHERS = {"call-release", "publish-image"}
STATUS = {"always", "cancelled", "failure", "success"}
ROLLUP_SUCCESS = ["needs.ci-rollup.result", "==", "'success'"]
TOKEN = re.compile(r"'(?:[^']|'')*'|&&|\|\||==|!=|[\w.-]+|[^\s']")
PUBLISH_COMMAND = re.compile(
    r"\b(?:docker\s+(?:image\s+)?push|docker\s+buildx\s+build\b[^\n]*--push"
    r"|gh\s+release\s+(?:create|upload|edit)|git\s+push|npm\s+publish)\b",
    re.I,
)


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


def steps(job):
    return job.get("steps", [])


def publishes(workflow, job):
    permissions = job.get("permissions", workflow.get("permissions", {}))
    if permissions == "write-all" or (
        isinstance(permissions, dict)
        and any(permissions.get(scope) == "write" for scope in ("contents", "packages"))
    ):
        return True
    for part in [job, *steps(job)]:
        action = part.get("uses", "").split("@")[0].casefold()
        if action.endswith(("/release-worker.yaml", "/publish-worker.yaml")) or action in {
            "softprops/action-gh-release", "actions/create-release", "actions/upload-release-asset",
        }:
            return True
        push = part.get("with", {}).get("push", False)
        if push is not False and str(push).casefold() != "false":
            return True
        command = part.get("run", "").replace("\\\n", "")
        if PUBLISH_COMMAND.search(command):
            return True
    return False


def needs(job):
    value = job.get("needs", [])
    return [value] if isinstance(value, str) else value


def check_driver(job, command, expected_env, shell):
    driver = command.split()[1]
    matches = [step for step in steps(job) if driver in step.get("run", "")]
    if len(matches) != 1:
        return False
    step = matches[0]
    return (
        step["run"].strip() == command
        and "if" not in step
        and step.get("shell") == shell
        and "working-directory" not in step
        and step.get("env", {}) == expected_env
    )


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


def violations(workflow, jobs):
    publishers = PUBLISHERS | {name for name, job in jobs.items() if publishes(workflow, job)}
    required = set(CHECKS.values()) | publishers | {ROLLUP}
    for name in sorted(required - jobs.keys()):
        yield "missing-job", name

    for name in sorted(required & jobs.keys()):
        job = jobs[name]
        for part in [job, *steps(job)]:
            if part.get("continue-on-error", False) is not False:
                yield "continue-on-error", name
            if re.search(r"\|\|\s*(?:true\b|:\s*(?:$|[;\n]))", part.get("run", "")):
                yield "shell-mask", name

        if name in publishers:
            if ROLLUP not in needs(job):
                yield "publisher-needs", name
            if not publisher_is_gated(job.get("if", ""), name == "publish-image"):
                yield "publisher-if", name
        if name in CHECKS.values() and "if" in job:
            yield "gate-if", name

    rollup = jobs.get(ROLLUP, {})
    if not set(CHECKS.values()) <= set(needs(rollup)):
        yield "rollup-needs", ROLLUP
    if ungroup(expression(rollup.get("if", ""))) != ["always", "(", ")"]:
        yield "rollup-if", ROLLUP

    rollup_env = {key: "${{ needs." + name + ".result }}" for key, name in CHECKS.items()}
    rollup_command = "bash script/ci/rollup.sh " + " ".join(f'"${key}"' for key in CHECKS)
    picture_command = (
        'bash script/ci/real-stream-container.sh mujoco-stream:viewer-ci '
        '2>&1 | tee "$RUNNER_TEMP/viewer-e2e.log"'
    )
    drivers = (
        (ROLLUP, rollup_command, rollup_env, None),
        (PICTURE, picture_command, {"MJ_REAL_PICTURE": "${{ runner.temp }}/mujoco-scene.png"}, "bash"),
    )
    for name, command, env, shell in drivers:
        job = jobs.get(name, {})
        if (
            any("run" in level.get("defaults", {}) or level.get("env") for level in (workflow, job))
            or not check_driver(job, command, env, shell)
        ):
            yield "driver", name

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
        errors = list(violations(workflow, jobs))
    except (OSError, ValueError, yaml.YAMLError, KeyError, TypeError, AttributeError, re.error) as error:
        print(f"{path}: cannot verify workflow: {error}", file=sys.stderr)
        return 2
    for rule, message in errors:
        print(f"{path}: [{rule}] {message}", file=sys.stderr)
    return int(bool(errors))


if __name__ == "__main__":
    sys.exit(main())
