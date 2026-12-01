import datetime as dt
import unittest
from automation.catalog_freshness_decision import decide

NOW = dt.datetime(2026,12,1,20,tzinfo=dt.timezone.utc)
OLD = '2026-12-01T01:57:24+00:00'
FRESH = '2026-12-01T19:00:00+00:00'


class RecoveryDecisionTests(unittest.TestCase):
    def test_http403_does_not_block_independently_proven_stale_main(self):
        r=decide(None,OLD,NOW)
        self.assertEqual(r['action'],'refresh_once')
        self.assertEqual(r['evidence'],'current_main_snapshot_stale')
        self.assertIsNone(r['public_age_hours'])

    def test_blocked_http_without_source_proof_never_triggers(self):
        self.assertEqual(decide(None,None,NOW)['action'],'blocked')

    def test_fresh_main_stale_public_needs_deploy_not_reimport(self):
        self.assertEqual(decide(OLD,FRESH,NOW)['action'],'check_deployment')
        self.assertEqual(decide(None,FRESH,NOW)['action'],'check_deployment')

    def test_existing_job_prevents_duplicate_recovery(self):
        self.assertEqual(decide(None,OLD,NOW,True)['action'],'wait')

    def test_fresh_public_is_not_refreshed(self):
        self.assertEqual(decide(FRESH,OLD,NOW)['action'],'none')

    def test_naive_invalid_or_future_source_cannot_prove_staleness(self):
        for stamp in ['bad','2026-12-01T01:00:00','2026-12-02T00:00:00Z']:
            self.assertEqual(decide(None,stamp,NOW)['action'],'blocked')


if __name__ == '__main__': unittest.main()
