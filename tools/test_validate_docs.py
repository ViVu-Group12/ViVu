"""Completed checkboxes require an identified, story-traced evidence report."""
import tempfile
import json
import unittest
from unittest.mock import patch
from pathlib import Path
import validate_docs as validator

class ActiveScopeContracts(unittest.TestCase):
    def check_contract(self, paths, schemas, feature_name='feature'):
        with tempfile.TemporaryDirectory() as temporary:
            feature = Path(temporary) / feature_name
            (feature / 'contracts').mkdir(parents=True)
            api = {
                'openapi': '3.0.3', 'x-scope-status': 'active',
                'paths': {path: {'get': {'operationId': f'op{index}',
                    'responses': {'200': {'description': 'OK'}}}}
                    for index, path in enumerate(paths)},
                'components': {'schemas': schemas},
            }
            (feature / 'contracts/openapi.json').write_text(json.dumps(api), encoding='utf8')
            validator.errors.clear()
            with patch.object(validator, 'ROOT', Path(temporary)):
                validator.check_contract(feature)
            return list(validator.errors)

    def test_provider_onboarding_and_server_granted_role_are_active(self):
        errors = self.check_contract(['/provider/profile'], {
            'Account': {'type': 'object', 'properties': {
                'role': {'type': 'string', 'enum': ['TRAVELER', 'PROVIDER', 'ADMIN']}}}})
        self.assertEqual(errors, [])

    def test_booking_slots_checkout_and_payments_remain_withdrawn(self):
        for path in ['/bookings', '/admin/bookings', '/slots', '/checkout', '/payments']:
            with self.subTest(path=path):
                self.assertTrue(self.check_contract([path], {}))

    def test_public_registration_still_rejects_a_requested_provider_role(self):
        errors = self.check_contract(['/auth/register'], {
            'Registration': {'type': 'object', 'additionalProperties': False,
                'properties': {'role': {'type': 'string', 'enum': ['PROVIDER']}}}},
            feature_name='user-management')
        self.assertTrue(any('Public registration must assign Traveler' in e for e in errors))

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
