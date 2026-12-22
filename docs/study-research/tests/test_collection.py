"""Collection generator contract; stdlib unittest, fixtures never touch real libraries/config."""
import argparse
import contextlib
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import portal
import study


class CollectionTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent)
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.put('library.json', {'kinds': study.DEFAULT_KINDS, 'topics': [{'id': 'a2a', 'title': 'A2A'}]})
        self.put('site.json', {'id': 'ai-tech', 'title': 'AI 技术概念', 'description': '合集摘要',
                               'collection': True, 'entry': 'docs/intro/index.html'})
        self.doc('intro', topic='overview', order=1)
        self.doc('mechanism', topic='a2a', order=2)
        self.doc('draft', topic='a2a', order=3, hidden=True)

    def put(self, path, obj):
        p = self.root / path
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(obj, ensure_ascii=False), encoding='utf-8')

    def doc(self, did, **meta):
        self.put(f'docs/{did}/doc.json', {'title': did, 'summary': 'one', 'kind': '原理精讲', **meta})
        p = self.root / 'docs' / did
        (p / 'content.js').write_text(f'READER.docs["{did}"]={{html:""}};', encoding='utf-8')
        (p / 'index.html').write_text('fixture', encoding='utf-8')

    def test_scan_retains_topics_and_all_articles_but_registry_has_one_card(self):
        docs = portal.build(self.root)
        self.assertEqual(len(docs), 3)
        self.assertEqual(next(d for d in docs if d['id'] == 'mechanism')['topic'], 'a2a')
        reg = json.loads((self.root / 'portal/registry.json').read_text())
        self.assertEqual(len(reg['docs']), 1)
        self.assertEqual(reg['docs'][0]['title'], 'AI 技术概念')
        self.assertEqual(reg['docs'][0]['summary'], '合集摘要')
        self.assertEqual(reg['docs'][0]['href'], 'docs/intro/index.html')

    def test_collection_entry_is_not_overridden_by_legacy_route(self):
        self.doc('intro', topic='overview', order=1, route='/old-landing')
        portal.build(self.root, standalone=True)
        card = json.loads((self.root / 'portal/registry.json').read_text())['docs'][0]
        self.assertEqual(card['href'], 'docs/intro/index.html')
        self.assertNotIn('route', card)

    def test_svg_cover_falls_back_without_pillow_crash(self):
        self.doc('intro', cover='cover.svg', topic='overview', order=1)
        (self.root / 'docs/intro/cover.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')
        portal.build(self.root)
        card = json.loads((self.root / 'portal/registry.json').read_text())['docs'][0]
        self.assertEqual(card['thumb'], 'docs/intro/cover.svg')

    def test_reader_keeps_visible_articles_and_collection_metadata(self):
        with patch.object(study, 'hub_path', return_value=None):
            study.build(self.root)
        data = (self.root / 'library.js').read_text().split('Object.assign(window.READER, ', 1)[1].rsplit(');', 1)[0]
        meta = json.loads(data)
        self.assertTrue(meta['collection'])
        self.assertEqual(meta['landingId'], 'intro')
        self.assertEqual(meta['topics'], [{'id': 'a2a', 'title': 'A2A'}])
        self.assertEqual({d['id'] for d in meta['library']}, {'intro', 'mechanism'})
        m = next(d for d in meta['library'] if d['id'] == 'mechanism')
        self.assertEqual((m['topic'], m['order']), ('a2a', 2))
        self.assertEqual(m['src'], 'docs/mechanism/content.js')

    def test_legacy_library_still_shows_individual_cards(self):
        self.put('site.json', {'title': 'old library'})
        self.put('library.json', {'kinds': study.DEFAULT_KINDS})
        with patch.object(study, 'hub_path', return_value=None):
            study.build(self.root)
        reg = json.loads((self.root / 'portal/registry.json').read_text())
        self.assertEqual({d['id'] for d in reg['docs']}, {'intro', 'mechanism'})
        data = (self.root / 'library.js').read_text()
        self.assertIn('"collection": false', data)
        self.assertIn('"topics": []', data)

    def test_hidden_or_missing_landing_is_rejected(self):
        for entry in ('docs/draft/index.html', 'docs/nope/index.html'):
            with self.subTest(entry=entry):
                self.put('site.json', {'title': 'collection', 'collection': True, 'entry': entry})
                with self.assertRaises(ValueError):
                    portal.build(self.root)

    def test_offline_build_never_reads_or_registers_hub(self):
        with patch.object(study, 'hub_path', side_effect=AssertionError('must not read global hub')), \
             patch.object(portal, 'hub_add', side_effect=AssertionError('must not register')):
            study.build(self.root, offline=True)
        self.assertTrue((self.root / 'library.js').exists())

    def args(self, **changes):
        return argparse.Namespace(lib=str(self.root), kind='原理精讲', slug='new', title='New',
                                  date='261201', prefix=None, topic=None, order=None, **changes)

    def test_new_collection_article_requires_known_topic_before_writing(self):
        for topic in (None, 'invalid'):
            a = self.args(); a.topic = topic
            with self.subTest(topic=topic), patch.object(study, 'build'), \
                 contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                study.cmd_new(a)
        self.assertFalse((self.root / 'docs/261201-study-new').exists())

    def test_new_article_topic_order_and_draft(self):
        a = self.args(); a.topic = 'a2a'
        with patch.object(study, 'build'), patch.object(study, 'web_links', return_value={}):
            study.cmd_new(a)
        meta = json.loads((self.root / 'docs/261201-study-new/doc.json').read_text())
        self.assertEqual((meta['topic'], meta['order']), ('a2a', 4))
        self.assertTrue(meta['hidden'])

    def test_new_legacy_article_does_not_require_topic(self):
        self.put('site.json', {'title': 'legacy'})
        self.put('library.json', {'kinds': study.DEFAULT_KINDS})
        with patch.object(study, 'build'), patch.object(study, 'web_links', return_value={}):
            study.cmd_new(self.args())
        meta = json.loads((self.root / 'docs/261201-study-new/doc.json').read_text())
        self.assertNotIn('topic', meta)


if __name__ == '__main__':
    unittest.main()
