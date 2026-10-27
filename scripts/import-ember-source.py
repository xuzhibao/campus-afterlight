"""Extract the canonical user archive without overwriting local source edits."""
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parent.parent
source = root / 'ember-campus-source.zip'
target = root / 'reference' / 'ember-campus-source'
with zipfile.ZipFile(source) as archive:
    entries = []
    for item in archive.infolist():
        destination = (target / item.filename).resolve()
        if not destination.is_relative_to(target.resolve()):
            raise ValueError('Archive path leaves the import directory')
        if item.is_dir():
            continue
        data = archive.read(item)
        if destination.exists() and destination.read_bytes() != data:
            raise FileExistsError('Local source differs; preserve it before importing: ' + str(destination))
        entries.append((destination, data))
    for destination, data in entries:
        if destination.exists():
            continue
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
print('Canonical source available at', target)
