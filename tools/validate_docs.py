"""Validate repository documentation, story traceability and draft API contracts.

Run with Python 3. This does not run application acceptance tests or replace a
complete OpenAPI schema validator. --specs-only skips links to the docs branch
before the two independent branches have been merged.
"""

from pathlib import Path
from urllib.parse import unquote, urlparse
import argparse
import json
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
errors = []


def require(condition, message):
    if not condition:
        errors.append(message)


def check_refs(value, root, source):
    if isinstance(value, dict):
        if "$ref" in value:
            ref = value["$ref"]
            require(ref.startswith("#/"), f"{source}: nonlocal schema reference {ref}")
            if ref.startswith("#/"):
                target = root
                try:
                    for part in ref[2:].split("/"):
                        target = target[part.replace("~1", "/").replace("~0", "~")]
                except (KeyError, TypeError):
                    errors.append(f"{source}: unresolved reference {ref}")
        for child in value.values():
            check_refs(child, root, source)
    elif isinstance(value, list):
        for child in value:
            check_refs(child, root, source)


def check_feature(folder):
    required = ["spec.md", "plan.md", "tasks.md", "research.md", "data-model.md",
                "quickstart.md", "contracts/openapi.json", "checklists/requirements.md"]
    for item in required:
        require((folder / item).is_file(), f"{folder.name}: missing {item}")
    if not (folder / "spec.md").exists():
        return 0, 0
    spec = (folder / "spec.md").read_text(encoding="utf-8")
    stories = re.findall(r"^### (US\d+)\b.*?\(Priority: P[123]\)", spec, re.M)
    require(bool(stories), f"{folder.name}: missing prioritized user stories")
    require(len(stories) == len(set(stories)), f"{folder.name}: duplicate story IDs")
    sections = re.split(r"^### (US\d+)\b[^\n]*\n", spec, flags=re.M)
    scenario_count = 0
    for i in range(1, len(sections), 2):
        code, body = sections[i], sections[i + 1].split("\n## ")[0]
        require(bool(re.search(r"As .+?, I want .+?, so that .+?\.", body)),
                f"{folder.name}/{code}: missing actor/want/benefit")
        require("**Independent verification:**" in body,
                f"{folder.name}/{code}: missing independent verification")
        scenarios = re.findall(rf"\*\*({code}-AC\d+):\*\* Given .+?, when .+?, then .+", body)
        scenario_count += len(scenarios)
        require(bool(scenarios), f"{folder.name}/{code}: missing Given/When/Then scenario")
        require(len(scenarios) == len(set(scenarios)),
                f"{folder.name}/{code}: duplicate acceptance IDs")
    tasks_path = folder / "tasks.md"
    if tasks_path.exists():
        tasks = tasks_path.read_text(encoding="utf-8")
        refs = set(re.findall(r"\[(US\d+)\]", tasks))
        require(set(stories) == refs,
                f"{folder.name}: story/task mismatch: {sorted(set(stories) ^ refs)}")
        task_ids = re.findall(r"^- \[ \] (T\d+)\b", tasks, re.M)
        require(len(task_ids) == len(set(task_ids)), f"{folder.name}: duplicate task IDs")
        require("- [x]" not in tasks.lower(), f"{folder.name}: unverified completed task")
    contract = folder / "contracts/openapi.json"
    if contract.exists():
        try:
            api = json.loads(contract.read_text(encoding="utf-8"))
            require(api.get("openapi") == "3.0.3", f"{folder.name}: expected OpenAPI 3.0.3")
            require(bool(api.get("paths")), f"{folder.name}: empty API contract")
            operation_ids = []
            for path, operations in api.get("paths", {}).items():
                params = set(re.findall(r"\{(\w+)\}", path))
                for method, op in operations.items():
                    require(method in {"get", "post", "patch", "delete"},
                            f"{folder.name}: unexpected operation {method}")
                    declared = {p["name"] for p in op.get("parameters", [])
                                if p.get("in") == "path" and p.get("required")}
                    require(params == declared, f"{folder.name}: path parameters differ: {path}")
                    require(bool(op.get("responses")), f"{folder.name}: no responses: {path}")
                    operation_ids.append(op.get("operationId"))
            require(None not in operation_ids and len(operation_ids) == len(set(operation_ids)),
                    f"{folder.name}: missing/duplicate operationId")
            check_refs(api, api, contract.relative_to(ROOT))
        except (ValueError, KeyError, TypeError) as exc:
            errors.append(f"{folder.name}: invalid contract: {exc}")
    return len(stories), scenario_count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--specs-only", action="store_true")
    args = parser.parse_args()
    folders = sorted((ROOT / "specs").glob("[0-9][0-9][0-9]-*"))
    require(len(folders) == 4, "Expected the four planned ViVu features")
    totals = [check_feature(folder) for folder in folders]
    sources = [ROOT / "specs", ROOT / ".specify"]
    if not args.specs_only:
        sources.append(ROOT / "docs")
    markdown = [p for source in sources for p in source.rglob("*.md")]
    if not args.specs_only:
        markdown.extend(ROOT / name for name in ["README.md", "AGENT.md", "AGENTS.md"])
    for path in markdown:
        require(path.exists(), f"Missing {path.relative_to(ROOT)}")
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8-sig")
        require(text.count("```") % 2 == 0, f"{path.relative_to(ROOT)}: unclosed code fence")
        require(not re.search(r"\[\[(IMAGE|TABLE):", text),
                f"{path.relative_to(ROOT)}: unreplaced content marker")
        for link in re.findall(r"!?\[[^\]]*\]\(([^)]+)\)", text):
            link = link.strip("<>")
            if urlparse(link).scheme or link.startswith("#"):
                continue
            target = (path.parent / unquote(link.split("#")[0])).resolve()
            if args.specs_only and not any(target.is_relative_to(p) for p in sources):
                continue
            require(target.exists(), f"{path.relative_to(ROOT)}: broken link {link}")
    if errors:
        print("Documentation checks failed:")
        for error in errors:
            print("-", error)
        return 1
    print(f"PASS: {len(markdown)} Markdown files, {len(folders)} features, "
          f"{sum(t[0] for t in totals)} user stories, {sum(t[1] for t in totals)} "
          "acceptance scenarios, 4 JSON API contracts and story/task traceability.")
    print("These are documentation checks; application tests remain Not Run.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
