#!/usr/bin/env python3
"""Offline checks for the Gemini run handling (no network). Run: python3 research/gemini/test_ingest.py"""
import datetime, os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ingest as I
R = I.R
CFG = I.load_cfg()
TODAY = datetime.date(2026, 12, 10)
TEXT = R.norm("Bessent also warned of a \"devastating response\" if Iran retaliates against U.S. forces or allies, according to Barron's. "
              "Separately, the minister said Tehran would face sanctions. Last year in 2019 Japan restricted exports to South Korea.")


def item(**kw):
    base = {"actor": "USA", "target": "IRN", "type": "other", "date": "2026-12-08",
            "summary": "The United States warned of a devastating response if Iran retaliates against U.S. forces or allies.",
            "quote": "Bessent also warned of a \"devastating response\" if Iran retaliates against U.S. forces or allies, according to Barron's."}
    base.update(kw)
    return base


def check(it, text=TEXT):
    return R.verify(it, text, set(CFG["countries"]), {"other"}, TODAY, CFG["aliases"])


class Verify(unittest.TestCase):
    def test_accepts_a_supported_item(self):
        sig, why = check(item())
        self.assertIsNone(why); self.assertEqual(sig["actor"], "USA")

    def test_rejects_a_paraphrased_quote(self):
        self.assertEqual(check(item(quote="Bessent warned of a devastating response if Iran strikes American forces."))[1], "quote not found in article")

    def test_rejects_summary_that_says_more_than_the_quote(self):
        sig, why = check(item(summary="The United States condemned Iran's sponsorship of terrorism and imposed new sanctions."))
        self.assertEqual(why, "summary says more than the quote supports")

    def test_rejects_quote_that_does_not_name_both_countries(self):
        t = R.norm("Separately, the minister said Tehran would face sanctions.")
        sig, why = check(item(quote="Separately, the minister said Tehran would face sanctions.", summary="The minister said Iran would face sanctions."), t)
        self.assertEqual(why, "quote does not itself name both countries")

    def test_rejects_background_from_earlier_years(self):
        q = "Last year in 2019 Japan restricted exports to South Korea."
        sig, why = check(item(actor="JPN", target="KOR", quote=q, summary="Japan restricted exports to South Korea."))
        self.assertEqual(why, "quote refers to an earlier year (background, not news)")

    def test_rejects_unknown_codes_and_judging_words(self):
        self.assertEqual(check(item(actor="XXX"))[1], "country code not allowed")
        self.assertEqual(check(item(summary="The United States knowingly lied about Iran retaliating against U.S. forces."))[1], "summary fails language rules")

    def test_rejects_links_in_summary(self):
        self.assertEqual(check(item(summary="See https://example.com: the United States warned Iran about forces."))[1], "summary fails language rules")


class Shape(unittest.TestCase):
    codes = set(CFG["countries"])

    def test_good_run(self):
        run = {"period": {"from": "2026-12-03", "to": "2026-12-09"}, "items": [{"actor": "USA", "target": "IRN", "summary": "x", "quote": "y", "url": "https://a.example/b"}]}
        self.assertEqual(I.check_shape(run, self.codes), [])

    def test_bad_runs(self):
        self.assertTrue(I.check_shape([], self.codes))
        self.assertTrue(I.check_shape({"period": {"from": "x", "to": "y"}, "items": []}, self.codes))
        run = {"period": {"from": "2026-12-03", "to": "2026-12-09"}, "items": [{"actor": "USA", "target": "ZZZ", "summary": "x", "quote": "y", "url": "https://a.example/b"}, {"actor": "USA"}]}
        self.assertEqual(len(I.check_shape(run, self.codes)), 2)


class Hosts(unittest.TestCase):
    def test_private_addresses_are_refused(self):
        for h in ("127.0.0.1", "10.0.0.5", "169.254.169.254", "localhost"):
            self.assertFalse(R.is_public_host(h), h)


if __name__ == "__main__":
    unittest.main(verbosity=2)
