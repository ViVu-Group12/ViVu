"""Validate repository documentation, story traceability and draft API contracts.

Run with Python 3. This does not run application acceptance tests or replace a
complete OpenAPI schema validator. --specs-only checks the specification tree
without checking repository entry points.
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


def check_story(folder, status="active"):
    required = ["spec.md", "plan.md", "tasks.md", "checklists/requirements.md"]
    for item in required:
        require((folder / item).is_file(), f"{folder.name}: missing {item}")
    if not (folder / "spec.md").exists():
        return 0, 0
    spec = (folder / "spec.md").read_text(encoding="utf-8")
    if status != "active":
        require(bool(re.search(rf"^Status: {status.upper()}\b", spec, re.M)),
                f"{folder.name}: inactive story must explicitly state {status.upper()}")
    stories = re.findall(r"^### (US\d+)\b.*?\(Priority: P[123]\)", spec, re.M)
    require(len(stories) == 1, f"{folder.name}: expected exactly one prioritized user story")
    if stories:
        expected = re.match(r"us-(\d{3})-", folder.name)
        require(bool(expected) and stories[0] == "US" + expected.group(1),
                f"{folder.name}: folder and story ID differ")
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
        labels = re.findall(rf"\*\*({code}-AC\d+):\*\*", body)
        require(labels == scenarios,
                f"{folder.name}/{code}: each acceptance criterion needs explicit Given/when/then")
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
        task_ids = re.findall(r"^- \[[ xX]\] (T\d+)\b", tasks, re.M)
        require(len(task_ids) == len(set(task_ids)), f"{folder.name}: duplicate task IDs")
        if "- [x]" in tasks.lower():
            link = re.search(r"^Acceptance evidence: \[[^\]]+\]\(([^)]+)\)", tasks, re.M)
            evidence = (folder / link.group(1)).resolve() if link else None
            valid_path = evidence and evidence.is_relative_to(folder.parent.resolve()) and evidence.is_file()
            require(valid_path, f"{folder.name}: completed task needs feature-local acceptance evidence")
            if valid_path:
                report = evidence.read_text(encoding="utf-8")
                require(bool(re.search(r"Source build SHA-256: `[a-f0-9]{64}`", report)),
                        f"{folder.name}: evidence needs an identified source build")
                require("Exit0" in report, f"{folder.name}: evidence needs actual successful command outcomes")
                for label in re.findall(r"\*\*(US\d+-AC\d+):\*\*", spec):
                    require(bool(re.search(rf"\| {label} \| Pass\b", report)),
                            f"{folder.name}: completed tasks lack actual {label} outcome")
    return len(stories), scenario_count


def check_contract(folder, status="active"):
    contract = folder / "contracts/openapi.json"
    if contract.exists():
        try:
            api = json.loads(contract.read_text(encoding="utf-8"))
            require(api.get("openapi") == "3.0.3", f"{folder.name}: expected OpenAPI 3.0.3")
            if status == "active":
                require(bool(api.get("paths")), f"{folder.name}: empty active API contract")
                require(api.get("x-scope-status") == "active",
                        f"{folder.name}: missing active contract disposition")
                for path in api.get("paths", {}):
                    require(not re.search(r"/(provider|bookings|slots)(/|$)", path, re.I),
                            f"{folder.name}: removed operation remains active: {path}")
                schemas = api.get("components", {}).get("schemas", {})
                for name in schemas:
                    require(name not in {"Booking", "AvailabilitySlot", "Service", "IdempotencyRecord"},
                            f"{folder.name}: removed schema remains active: {name}")
                def check_enums(node):
                    if isinstance(node, dict):
                        require("PROVIDER" not in node.get("enum", []),
                                f"{folder.name}: removed Provider role remains in an active enum")
                        for child in node.values():
                            check_enums(child)
                    elif isinstance(node, list):
                        for child in node:
                            check_enums(child)
                check_enums(schemas)
                if folder.name == "user-management":
                    registration = schemas.get("Registration", {})
                    require("role" not in registration.get("properties", {}),
                            "Public registration must assign Traveler server-side, not accept a role")
                    require(registration.get("additionalProperties") is False,
                            "Registration must reject unknown fields including role injection")
            else:
                require(api.get("x-scope-status") == status and not api.get("paths"),
                        f"{folder.name}: inactive contract must expose no active paths")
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



def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--specs-only", action="store_true")
    args = parser.parse_args()
    inventory_path = ROOT / "specs/inventory.json"
    try:
        inventory = json.loads(inventory_path.read_text(encoding="utf-8"))
        records = inventory["stories"]
    except (OSError, ValueError, KeyError) as exc:
        print(f"Invalid story inventory: {exc}")
        return 1
    by_path = {item["path"]: item for item in records}
    retired = inventory.get("retiredStories", [])
    retired_ids = {item["id"] for item in retired}
    require(inventory.get("schemaVersion") == 2, "Expected inventory schema version 2")
    require(len(retired_ids) == len(retired), "Duplicate retired story IDs")
    require(not retired_ids.intersection(item["id"] for item in records),
            "Retired IDs cannot be reused by active stories")
    require(all(item.get("status") == "withdrawn" and item.get("historyCommit")
                and item.get("formerPath") and item.get("reason") for item in retired),
            "Retired tombstones need disposition, reason and historical location")
    require(len(by_path) == len(records), "Duplicate story paths in inventory")
    require(len({item["id"] for item in records}) == len(records), "Duplicate inventory story IDs")
    require(all(item["status"] == "active" for item in records),
            "Only active stories belong in the current tree; retire removed IDs separately")
    features = sorted(p for p in (ROOT / "specs").iterdir()
                      if p.is_dir() and p.name != "_shared" and any(p.iterdir()))
    require(bool(features), "No business feature folders found")
    folders = []
    story_ids = []
    for feature in features:
        for name in ["README.md", "data-model.md", "research.md", "contracts/openapi.json"]:
            require((feature / name).is_file(), f"{feature.name}: missing shared {name}")
        require(not (feature / "spec.md").exists(),
                f"{feature.name}: combined feature spec remains; use a us-xxx child")
        children = sorted(feature.glob("us-[0-9][0-9][0-9]-*"))
        require(bool(children), f"{feature.name}: no user story folders")
        index = feature / "README.md"
        for child in children:
            require(child.is_dir(), f"{child}: expected a story directory")
            story_ids.append(child.name.split("-")[1])
            require(index.exists() and f"{child.name}/spec.md" in index.read_text(encoding="utf-8"),
                    f"{feature.name}: story is missing from the feature index")
        folders.extend(children)
        feature_records = [item for item in records if item["feature"] == feature.name]
        require(bool(feature_records), f"{feature.name}: feature absent from inventory")
        statuses = {item["status"] for item in feature_records}
        require(len(statuses) == 1, f"{feature.name}: mixed feature contract disposition needs explicit design")
        if statuses:
            check_contract(feature, next(iter(statuses)))
    require(len(story_ids) == len(set(story_ids)), "Story IDs must be globally unique")
    observed_paths = {folder.relative_to(ROOT).as_posix() for folder in folders}
    require(observed_paths == set(by_path), "Inventory does not exactly match story folders")
    totals = []
    active_scenarios = 0
    for folder in folders:
        item = by_path.get(folder.relative_to(ROOT).as_posix())
        status = item["status"] if item else "active"
        result = check_story(folder, status)
        totals.append(result)
        if status == "active":
            active_scenarios += result[1]
    sources = [ROOT / "specs", ROOT / ".specify"]
    markdown = [p for source in sources for p in source.rglob("*.md")]
    require((ROOT / "specs/_shared/README.md").is_file(), "Missing shared specification index")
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
    print(f"PASS: {len(markdown)} Markdown files, {len(features)} features, "
          f"{sum(t[0] for t in totals)} user stories, {sum(t[1] for t in totals)} "
          f"acceptance scenarios, {len(features)} JSON API contracts and story/task traceability.")
    counts = {status: sum(item["status"] == status for item in records)
              for status in ["active", "withdrawn", "blocked"]}
    print(f"Scope: {counts['active']} active stories; {len(retired)} retired ID tombstones; "
          f"{active_scenarios} active acceptance scenarios.")
    print("These are documentation checks; actual application results are recorded separately in feature evidence.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
