# SWE 2026-1 Project: Trip Planning and Booking Platform

# Team Guide
In general, we will follow the **Feature Branching** policy as stated in the official document provided on Teams. The info provided below is team management rules to make working together easier.

## 1. The Kanban Board (GitHub Projects)
Primary work is tracked on our GitHub project board (minor tweaks may not be tracked). 

* **Todo:** Tasks that are ready to be picked up.
* **In Progress:** You are actively writing code for this.
* **In Review:** You have opened a Pull Request and are waiting for an approval.
* **Done:** The PR is merged, and the code is in the `main` branch.

**Your Responsibility:** Move your issue cards across the board as your work progresses. Do not leave cards in "Todo" if you are currently coding them.

## 2. Issue Assignment
Before coding (Skip if continuing on a task):
1.  Find an unassigned issue in the **Todo** column.
2.  Assign yourself to the issue.
3.  Read the **Tasks** and **Requirements** (if any) carefully.
4.  Move the card to **In Progress**.

## 3. Branch Naming Convention
**Format:** `<type>/<issue-number>-<short-description>`
**Valid Types:** `feat`, `fix`, `refactor`, `docs`, `chore`

* ✅ `feat/12-javafx-login-ui`
* ✅ `fix/45-astah-diagram-export`
* ❌ `my-new-feature`
* ❌ `fixing_stuff`

## 4. Writing Commits
We use [Conventional Commits](https://www.conventionalcommits.org/). This keeps our Git history readable.
**Format:** `<type>: <description>`

* ✅ `feat: add user authentication controller`
* ✅ `fix: resolve null pointer in process scheduler`
* ❌ `updated files`
* ❌ `fixed bug`

## 5. Pull Requests (PRs) & Code Review
Once your code satisfies the issue's requirements, open a Pull Request.

### A. The PR Title
The PR title must match the commit convention and include the issue number at the end:
`feat: implement JavaFX UI skeleton for dashboard (#12)`

### B. The Automation Keyword 
In the description box of your PR, you **must** use a closing keyword linked to your issue. This automates the project board.
> **Closes #12**

### C. The Review Process
1.  **1 Approval is required** to merge any PR.
2.  If the reviewer selects **Request Changes**, fix the code locally, commit, and push to the same branch. Do not open a new PR.
3.  If the reviewer approves, **the Author of the PR is responsible for merging.**

### D. Merge
When merging your approved PR, merge it with **Create a merge commit** using the PR title as commit message. Delete your feature branch immediately after merging if no follow up updates are needed.

## 6. Warnings

* **Binary Files (Astah Diagrams):** Git cannot automatically merge `.astah` or `.png` files. If you need to update a shared diagram, communicate with the team in chat first so no one attempt to edit the same file.

***

### Daily Workflow Summary for a Feature:
1. Assign Issue #22 to yourself -> Move to **In Progress**.
2. `git checkout main` -> `git pull`
3. `git checkout -b feat/22-add-sidebar`
4. Write code -> `git commit -m "feat: implement sidebar UI"` -> `git push`
5. Open PR named `feat: implement sidebar (#22)`. Put `Closes #22` in description.
6. Get 1 Approval.
7. Click **Create a merge commit**.
8. Verify Issue #22 automatically moved to **Done**.
