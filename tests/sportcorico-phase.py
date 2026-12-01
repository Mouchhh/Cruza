"""Offline check: picking the right Sportcorico table when the team is in several (invented data)."""
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('update_sportcorico', Path(__file__).resolve().parents[1] / 'scripts/update-sportcorico.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
pick = module.pick_table

PHASE1 = {'championship_name': 'U17 Division 1', 'pool_name': 'Groupe A'}
PHASE2 = {'championship_name': 'U17 Division 1', 'pool_name': 'Groupe B'}
CUP = {'championship_name': 'Coupe Test U17', 'pool_name': 'Poule Unique'}
COMPETITIONS = [
    {'fullName': 'U17 Division 1', 'name': 'GROUPE A', 'phaseSlug': 'phase-1'},
    {'fullName': 'U17 Division 1', 'name': 'GROUPE B', 'phaseSlug': 'phase-2'},
    {'fullName': 'Coupe Test U17', 'name': 'POULE UNIQUE', 'phaseSlug': 'phase-1'},
]

class PickTableTests(unittest.TestCase):
    def test_single_table_unchanged(self):
        self.assertIs(pick([PHASE1], [], []), PHASE1)

    def test_latest_phase_wins(self):
        self.assertIs(pick([PHASE1, PHASE2], COMPETITIONS, []), PHASE2)
        self.assertIs(pick([PHASE2, PHASE1, CUP], COMPETITIONS, []), PHASE2)

    def test_tie_uses_latest_played_game(self):
        games = [{'begin_date_timestamp': 100, 'championship_name': 'U17 Division 1'},
                 {'begin_date_timestamp': 200, 'championship_name': 'Coupe Test U17'},
                 {'begin_date_timestamp': 900, 'championship_name': 'U17 Division 1'}]  # not played yet
        self.assertIs(pick([PHASE1, CUP], COMPETITIONS, games, now=500), CUP)

    def test_ambiguous_fails_closed(self):
        with self.assertRaises(ValueError):
            pick([PHASE1, PHASE2], [], [])  # no phase info, same championship name
        with self.assertRaises(ValueError):
            pick([], COMPETITIONS, [])

if __name__ == '__main__':
    unittest.main()
