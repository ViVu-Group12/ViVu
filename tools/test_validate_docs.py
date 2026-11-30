"""Completed checkboxes require an identified, story-traced evidence report."""
import tempfile
import unittest
from pathlib import Path
import validate_docs as validator

class CompletedTaskEvidence(unittest.TestCase):
    def test_completed_task_requires_build_and_each_criterion_outcome(self):
        with tempfile.TemporaryDirectory() as temporary:
            feature=Path(temporary)
            story=feature/'us-001-example'
            (story/'checklists').mkdir(parents=True)
            (story/'spec.md').write_text("### US001 Example (Priority: P1)\nAs a Traveler, I want access, so that I can plan.\n**Independent verification:** Exercise access.\n**US001-AC01:** Given proof, when submitted, then create an account.\n",encoding='utf8')
            for name in ['plan.md','checklists/requirements.md']:
                (story/name).write_text('Review',encoding='utf8')
            tasks='- [x] T001 [US001] Implement access.\nAcceptance evidence: [local results](../acceptance-evidence.md)\n'
            (story/'tasks.md').write_text(tasks,encoding='utf8')
            def check():
                validator.errors.clear(); validator.check_story(story); return list(validator.errors)
            self.assertTrue(check())
            evidence=feature/'acceptance-evidence.md'
            evidence.write_text('Source build SHA-256: `'+ 'a'*64 +'`.\n| npm test | Exit0 |\n| US001-AC01 | Pass | Test trace |\n',encoding='utf8')
            self.assertEqual(check(),[])
            evidence.write_text('Unidentified historical result',encoding='utf8')
            self.assertTrue(check())

if __name__=='__main__':
    unittest.main()
