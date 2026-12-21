"""Offline pattern check. Report locations only, never values."""
import re, subprocess, sys
from pathlib import Path

def git(*args):
    return subprocess.check_output(['git', *args])

rules = [
    rb'-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----',
    rb'\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[\w]{50,}|gsk_[\w]{30,}|sk-[\w-]{32,}|xkeysib-[\w-]{32,}|AKIA[A-Z0-9]{16}|AIza[\w-]{35})',
    rb'(?:NEXT_PUBLIC_|VITE_|EXPO_PUBLIC_)\w*(?:SECRET|TOKEN|PASSWORD|PRIVATE_KEY|SERVICE_ROLE|API_KEY)',
    rb"""\b(?:REMINDERS_TOKEN|PASSWORD_SECRET|BREVO_API_KEY|GROQ_API_KEY|CLIENT_SECRET|SERVICE_ROLE_KEY|VAPID_PRIVATE_KEY)["']?\s*[:=]\s*["']?[\w+/=-]{20,}""",
    rb'\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?)://[^/\s:]+:[^@\s]+@'
]
pattern = re.compile(b'|'.join(b'(?:'+rule+b')' for rule in rules), re.I)
found = False
seen = set()
def check(name, data):
    global found
    if b'\0' in data: return
    for number, line in enumerate(data.splitlines(), 1):
        if pattern.search(line):
            print(f'{name!r}:{number} possível segredo, revisar')
            found = True

if '--history' in sys.argv:
    for commit in git('rev-list','--all').decode().splitlines():
        for item in git('ls-tree','-rz',commit).split(b'\0'):
            if not item: continue
            meta, name = item.split(b'\t',1)
            _, kind, oid = meta.split()
            if kind != b'blob' or oid in seen: continue
            seen.add(oid)
            check(commit[:8]+':'+name.decode(errors='replace'),git('cat-file','blob',oid))
staged = '--staged' in sys.argv
args = ['diff','--cached','--name-only','--diff-filter=ACMR','-z'] if staged else ['ls-files','-co','--exclude-standard','-z']
for raw in git(*args).split(b'\0'):
    if not raw: continue
    path = Path(raw.decode())
    if staged: check(str(path),git('show',':'+str(path)))
    elif not path.is_symlink() and path.is_file(): check(str(path),path.read_bytes())
sys.exit(int(found))
