"""Offline checks for the public site and its generated reading pages."""
import json
import re
import runpy
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
BUILD = runpy.run_path(str(ROOT / 'scripts/build-articles.py'))
ORIGIN = 'https://inspiredtax.co.za/'


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids = []
        self.references = []
        self.screens = []
        self.calculators = {}
        self.links = []
        self.cards = []
        self.in_schema = False
        self.feed(path.read_text(encoding='utf-8'))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        for key in ('aria-labelledby', 'aria-describedby', 'aria-controls', 'for'):
            if attrs.get(key):
                self.references.extend(attrs[key].split())
        if 'data-screen' in attrs:
            self.screens.append(attrs['data-screen'])
        if 'data-calculator' in attrs:
            self.calculators[attrs['data-calculator']] = attrs['href']
        if tag == 'a' and 'data-topic' in attrs:
            self.cards.append(attrs['href'])
        for key in ('href', 'src', 'poster'):
            if attrs.get(key):
                self.links.append(attrs[key])
        if tag == 'meta' and attrs.get('http-equiv') == 'refresh':
            self.links.append(attrs['content'].partition('url=')[2])
        if tag == 'source' and 'srcset' in attrs:
            self.links.extend(src.split()[0] for src in attrs['srcset'].split(','))
        if tag == 'meta' and (attrs.get('property') or attrs.get('name')) in ('og:image', 'twitter:image'):
            self.links.append(attrs['content'])
        if tag == 'script':
            self.in_schema = attrs.get('type') == 'application/ld+json'

    def handle_data(self, data):
        if self.in_schema:
            json.loads(data)

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_schema = False


class SiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folders = ('', 'articles', 'calculators', 'faq', 'guides', 'get', 'join',
                   'support', 'content/faq', 'content/guides', 'content/calculators')
        cls.pages = {p.relative_to(ROOT): Page(p) for folder in folders
                     for p in (ROOT / folder).glob('*.html')}

    def check_link(self, source, href):
        url = urlsplit(urljoin(ORIGIN + str(source), href))
        if url.hostname != 'inspiredtax.co.za':
            return
        target = Path(unquote(url.path).lstrip('/'))
        if (ROOT / target).is_dir():
            target /= 'index.html'
        message = f'{source} links to {href}'
        self.assertTrue((ROOT / target).is_file(), message)
        if url.fragment and target in self.pages:
            self.assertIn(unquote(url.fragment), self.pages[target].ids, message)
        if url.fragment and target.suffix == '.svg':
            svg = ElementTree.parse(ROOT / target)
            self.assertIsNotNone(svg.find(f".//*[@id='{url.fragment}']"), message)

    def test_links_and_anchors(self):
        for path, page in self.pages.items():
            with self.subTest(page=str(path)):
                self.assertEqual(len(page.ids), len(set(page.ids)), 'duplicate id')
                for element_id in page.references:
                    self.assertIn(element_id, page.ids, f'{path} refers to #{element_id}')
                for href in page.links:
                    self.check_link(path, href)
        for css in (ROOT / 'assets').glob('*.css'):
            for url in re.findall(r'''url\(["']?([^"')]+)''', css.read_text()):
                self.check_link(css.relative_to(ROOT), url)
        sitemap = ElementTree.parse(ROOT / 'sitemap.xml')
        for loc in sitemap.findall('.//{*}loc'):
            self.check_link('sitemap.xml', loc.text)

    def test_app_tour_and_calculator_assets(self):
        home = self.pages[Path('index.html')]
        self.assertTrue(home.screens)
        self.assertEqual(len(home.screens), len(set(home.screens)))
        for screen in home.screens:
            for extension in ('jpg', 'webm'):
                self.check_link('index.html', f'assets/app/phone-{screen}.{extension}')
        self.assertEqual(set(home.calculators), {'home-office', 'medical', 'retirement'})
        for name, fallback in home.calculators.items():
            self.assertEqual(fallback, f'calculators/{name}-light.html')
            dark = self.pages[Path(f'calculators/{name}-dark.html')]
            self.assertCountEqual(self.pages[Path(fallback)].ids, dark.ids,
                                  f'Controls must match when switching {name} themes')

    def test_library_and_related_links(self):
        pages = {p.name for p in self.pages if p.parent == Path('articles') and p.name != 'index.html'}
        library = self.pages[Path('articles/index.html')].cards
        self.assertCountEqual(library, pages)
        for name in pages:
            links = self.pages[Path('articles') / name].cards
            self.assertNotIn(name, links)
            self.assertEqual(len(links), len(set(links)))
            self.assertTrue(set(links) <= pages)

    def test_article_formatting(self):
        html = BUILD['to_html']('## A heading\n\n|Item|Years|\n|---|---|\n|Camera|5|\n'
                                '1. **Record** the purchase\n   - Keep the receipt\n\n'
                                '2. [Read the guide](../guides/tax-guide.html)\n'
                                '```\nincome < threshold\n```')
        content, toc = BUILD['contents_nav'](html)
        self.assertIn('<h2 id="section-1">A heading</h2>', content)
        self.assertIn('<a href="#section-1">A heading</a>', toc)
        self.assertIn('<th scope="col">Years</th>', content)
        self.assertIn('<td>Camera</td><td>5</td>', content)
        self.assertIn('<strong>Record</strong>', content)
        self.assertIn('<li>Keep the receipt</li>', content)
        self.assertIn('<ol start="2">', content)
        self.assertIn('<a href="../guides/tax-guide.html">', content)
        self.assertIn('<pre><code>income &lt; threshold</code></pre>', content)


if __name__ == '__main__':
    unittest.main()
