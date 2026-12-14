"""Generate Spanish copy locally with Argos Translate before publishing."""
import argparse
import json
from pathlib import Path

CATALOG = Path(__file__).resolve().parents[1] / 'files/json/lastest.json'


def translate_post(post, translate, force=False):
    for key in ('title', 'description', 'body'):
        if post.get(key + 'Es') and not force:
            continue
        if key == 'body':
            post['bodyEs'] = [
                [tag, text if tag == 'pre' else translate(text), *metadata]
                for tag, text, *metadata in post[key]
            ]
        else:
            post[key + 'Es'] = translate(post[key])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slug')
    parser.add_argument('--force', action='store_true', help='Replace reviewed Spanish fields')
    args = parser.parse_args()
    catalog = json.loads(CATALOG.read_text(encoding='utf-8'))
    matches = [post for post in catalog['blogs'] if post['slug'] == args.slug]
    if len(matches) != 1:
        parser.error('Expected one blog post with this slug')

    from argostranslate import package, translate
    if not any(p.from_code == 'en' and p.to_code == 'es'
               for p in package.get_installed_packages()):
        package.update_package_index()
        model = next(p for p in package.get_available_packages()
                     if p.from_code == 'en' and p.to_code == 'es')
        package.install_from_path(model.download())

    translate_post(matches[0], lambda text: translate.translate(text, 'en', 'es'), args.force)
    temp = CATALOG.with_suffix('.tmp')
    temp.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    temp.replace(CATALOG)


if __name__ == '__main__':
    main()
