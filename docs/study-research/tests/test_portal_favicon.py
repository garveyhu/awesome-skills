"""Portal favicon survives rebuilds in both hub and standalone layouts."""
from html.parser import HTMLParser
from pathlib import Path
import sys
import tempfile
import unittest
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import portal


class IconLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.icons = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'link' and attrs.get('rel') == 'icon':
            self.icons.append(attrs)


class PortalFaviconTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent)
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)

    def assert_icon(self, asset_dir):
        links = IconLinks()
        links.feed((self.root / 'index.html').read_text(encoding='utf-8'))
        self.assertEqual(len(links.icons), 1)
        icon = links.icons[0]
        self.assertEqual(icon['type'], 'image/svg+xml')
        self.assertEqual(icon['sizes'], 'any')
        url = urlsplit(icon['href'])
        self.assertEqual(url.path, f'{asset_dir}/favicon.svg')
        self.assertTrue(url.query)
        image = self.root / url.path
        self.assertEqual(image.read_bytes(), (portal.ASSETS / 'favicon.svg').read_bytes())
        self.assertEqual(ET.parse(image).getroot().tag, '{http://www.w3.org/2000/svg}svg')

    def test_hub_build_copies_icon_and_restores_it_on_rebuild(self):
        portal.hub_build(self.root)
        self.assert_icon('hub')
        (self.root / 'hub/favicon.svg').write_text('stale')
        portal.hub_build(self.root)
        self.assert_icon('hub')

    def test_standalone_library_build_copies_icon(self):
        portal.build(self.root, standalone=True)
        self.assert_icon('portal')

    def test_registering_library_removes_generated_icon_not_registry(self):
        portal.build(self.root, standalone=True)
        portal.build(self.root)
        self.assertFalse((self.root / 'portal/favicon.svg').exists())
        self.assertFalse((self.root / 'index.html').exists())
        self.assertTrue((self.root / 'portal/registry.js').exists())


if __name__ == '__main__':
    unittest.main()
