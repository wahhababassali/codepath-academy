"""Authoring helpers for CodePath Academy topic files.

Why this exists: Java code is full of quotes and backslashes, which makes
hand-written JSON error-prone. Write each topic as a small Python script that
uses raw triple-quoted strings (r'''...'''), then call write_topic(...) to
produce src/content/topics/<id>.json. Java code, quotes and backslashes can
then be typed exactly as they appear in Java.

Rules for raw strings: never put three single quotes (''') inside the text.
"""
import json
import os
import textwrap

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'content', 'topics')


def c(s):
    """Dedent a raw triple-quoted code block and trim blank lines at both ends."""
    return textwrap.dedent(s).strip('\n').rstrip()


def p(text):
    return {'type': 'p', 'text': text.strip()}


def ul(*items):
    return {'type': 'list', 'items': [i.strip() for i in items]}


def ol(*items):
    return {'type': 'list', 'ordered': True, 'items': [i.strip() for i in items]}


def code(s, caption=None):
    b = {'type': 'code', 'code': c(s)}
    if caption:
        b['caption'] = caption
    return b


def note(kind, text):
    assert kind in ('tip', 'warning', 'version')
    return {'type': 'note', 'kind': kind, 'text': text.strip()}


def table(head, *rows):
    return {'type': 'table', 'head': list(head), 'rows': [list(r) for r in rows]}


def section(heading, *body):
    return {'heading': heading, 'body': list(body)}


def _lines(spec, lines, where):
    """Resolve a note's line reference. Plain numbers or "5-8" are used as they are. A string starting
    with "@" is an anchor that finds the line by its text, so notes cannot drift out of step with the code:
      '@text'            first line containing text
      '@a ~ @b'          from the first line containing a to the first later line containing b
      '@=}'              a token starting with "=" must equal the whole stripped line
      trailing ' +N'     extends the range end by N lines (to include a closing brace)"""
    if not (isinstance(spec, str) and spec.startswith('@')):
        return str(spec)
    extra = 0
    if ' +' in spec and spec.rsplit(' +', 1)[1].isdigit():
        spec, n = spec.rsplit(' +', 1)
        extra = int(n)

    def find(tok, start):
        for i in range(start, len(lines)):
            ln = lines[i].strip()
            if (ln == tok[1:]) if tok.startswith('=') else (tok in lines[i]):
                return i
        raise ValueError('note anchor not found in example %s: %r' % (where, tok))

    parts = [x.strip() for x in spec.split(' ~ ')]
    a = find(parts[0][1:], 0)
    if len(parts) == 1:
        return str(a + 1)
    b = find(parts[1][1:], a) + extra
    return '%d-%d' % (a + 1, b + 1)


def example(id, title, description, source, output=None, *, stdin=None, notes=None, requires=None, local_output=None):
    """Three kinds of example:

    * output="..."        runnable on any plain JDK and in the online editor; verified by the validator.
    * local_output="..."  needs a real machine (sockets, files, threads timing) but is plain JDK code;
                          also verified by the validator, shown as "run on your computer". Needs `requires`.
    * neither             a reference example that needs a library or project setup. Needs `requires`.
    """
    e = {'id': id, 'title': title, 'description': description.strip(), 'code': c(source)}
    if output is not None:
        e['runnable'] = True
        e['expectedOutput'] = output.strip('\n')
        if stdin is not None:
            e['stdin'] = stdin
    else:
        e['runnable'] = False
        e['requires'] = requires
        if local_output is not None:
            e['verifiedLocally'] = True
            e['expectedOutput'] = local_output.strip('\n')
            if stdin is not None:
                e['stdin'] = stdin
    if notes:
        lines = e['code'].split('\n')
        e['lineByLine'] = [{'lines': _lines(n, lines, id), 'text': t.strip()} for n, t in notes]
    return e


def mistake(title, wrong, fix, explanation):
    return {'title': title, 'wrong': c(wrong), 'fix': c(fix), 'explanation': explanation.strip()}


def exercise(id, title, prompt, starter, solution, output, hint, *, stdin=None):
    e = {'id': id, 'title': title, 'prompt': prompt.strip(), 'starterCode': c(starter), 'solution': c(solution),
         'expectedOutput': output.strip('\n'), 'hint': hint.strip()}
    if stdin is not None:
        e['stdin'] = stdin
    return e


def question(id, kind, difficulty, text, correct, wrong, pos, explanation, *, code=None, verified=False):
    """Place `correct` at index `pos` (0-3) among the three `wrong` options.

    Vary `pos` across a topic's questions so the answer key is balanced
    (the validator wants each position correct 3 to 9 times out of 20).
    """
    assert len(wrong) == 3 and pos in (0, 1, 2, 3), id
    opts = list(wrong)
    opts.insert(pos, correct)
    q = {'id': id, 'kind': kind, 'difficulty': difficulty, 'question': text.strip(), 'options': opts, 'answer': pos,
         'explanation': explanation.strip()}
    if code:
        q['code'] = c(code)
    if verified:
        q['verified'] = True
    return q


def term(term, definition, category, example=None, related=None):
    g = {'term': term, 'definition': definition.strip(), 'category': category}
    if example:
        g['example'] = example.strip()
    if related:
        g['related'] = list(related)
    return g


def write_topic(topic):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, topic['id'] + '.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(topic, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('wrote', os.path.relpath(path, ROOT))
