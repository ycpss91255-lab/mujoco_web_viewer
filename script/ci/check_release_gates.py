import argparse
from pathlib import Path
import re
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


def violations(workflow, jobs, gates):
    publishers = jobs.keys() - gates.keys()
    for name in sorted((gates.keys() | PUBLISHERS) - jobs.keys()):
        yield "missing-job", name

    for name, job in jobs.items():
        if any(
            part.get("continue-on-error", False) is not False
            for part in [job, *job.get("steps", [])]
        ):
            yield "continue-on-error", name

        if name in publishers:
            if ROLLUP not in needs(job):
                yield "publisher-needs", name
            if not publisher_is_gated(job.get("if", ""), name == "publish-image"):
                yield "publisher-if", name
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
