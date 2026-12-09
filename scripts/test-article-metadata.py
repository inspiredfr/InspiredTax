"""Check generated article metadata in a disposable publishing tree."""
import contextlib
import io
import json
import runpy
import shutil
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
builder = runpy.run_path(str(ROOT / 'scripts/build-articles.py'))


class ArticleHead(HTMLParser):
    def __init__(self):
        super().__init__()
        self.descriptions = []
        self.structured = []
        self.in_json = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'script':
            self.in_json = attrs.get('type') == 'application/ld+json'
        if tag == 'meta' and (attrs.get('name') or attrs.get('property')) in (
            'description', 'og:description', 'twitter:description'
        ):
            self.descriptions.append(attrs.get('content'))

    def handle_data(self, data):
        if self.in_json:
            self.structured.append(json.loads(data))

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_json = False


class ArticleMetadataTest(unittest.TestCase):
    def test_metadata_survives_publication(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            for folder in ('templates', 'content/articles/sources', 'content/articles/data'):
                shutil.copytree(ROOT / folder, project / folder)
            (project / 'articles').mkdir()
            sources = project / 'content/articles/sources'
            sample = '''A "quoted" cost & a <label> </script> {{TITLE}}'''
            (sources / 'metadata-test.md').write_text(
                f'TITLE: {sample}\nDESCRIPTION: {sample}\nFAQ: {sample}|{sample}\n\nExample.'
            )
            with contextlib.chdir(project), contextlib.redirect_stdout(io.StringIO()):
                builder['build_articles']()
            for src in sorted(sources.iterdir()):
                if src.suffix not in ('.md', '.txt'):
                    continue
                with self.subTest(article=src.stem):
                    head = ArticleHead()
                    head.feed((project / 'articles' / (src.stem + '.html')).read_text())
                    meta, _, faqs = builder['parse_file'](src)
                    schemas = {schema['@type']: schema for schema in head.structured}
                    self.assertEqual(head.descriptions, [meta['DESCRIPTION']] * 3)
                    self.assertEqual(schemas['Article']['description'], meta['DESCRIPTION'])
                    self.assertEqual(schemas['Article']['headline'], meta['TITLE'])
                    crumb = schemas['BreadcrumbList']['itemListElement'][-1]
                    self.assertEqual(crumb['name'], meta['TITLE'])
                    self.assertEqual(crumb['item'], schemas['Article']['mainEntityOfPage']['@id'])
                    if faqs:
                        questions = schemas['FAQPage']['mainEntity']
                        self.assertEqual([(q['name'], q['acceptedAnswer']['text']) for q in questions],
                                         [(f['q'], f['a']) for f in faqs])


if __name__ == '__main__':
    unittest.main()
