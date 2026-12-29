"""Write portable UTF-8 filenames without local user or group metadata."""

import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

folder = Path(sys.argv[1])
program = sys.argv[2]
files = sorted(p for p in folder.rglob("*") if p.is_file())
sheets = [p for p in files if p.suffix == ".svg" and p.parent in (folder, folder / "maps")]


def bundle(suffix, content):
    target = folder.parent / (program + suffix + ".zip")
    with ZipFile(target, "x", compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for source in content:
            if source.is_symlink():
                raise ValueError("压缩包不接受符号链接")
            archive.write(source, Path(program) / source.relative_to(folder))
    with ZipFile(target) as check:
        if check.testzip() or len(check.namelist()) != len(content):
            raise ValueError("压缩包校验失败")


if len(sheets) != 56:
    raise ValueError("图谱数量不符")
bundle(".maps", sheets)
bundle("", files)
