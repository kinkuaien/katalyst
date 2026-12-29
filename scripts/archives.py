"""Write portable UTF-8 filenames without local user or group metadata."""

import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


def bundle(target, folder, content, prefix=Path()):
    names = []
    with ZipFile(target, "x", compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for source in content:
            if source.is_symlink():
                raise ValueError("压缩包不接受符号链接")
            name = (prefix / source.relative_to(folder)).as_posix()
            archive.write(source, name)
            names.append(name)
    with ZipFile(target) as check:
        if check.testzip() or check.namelist() != names or len(set(names)) != len(names):
            raise ValueError("压缩包校验失败")


def source_files(roots):
    skip = {"xcuserdata", "project.xcworkspace", ".DS_Store", "__pycache__"}
    for root in map(Path, roots):
        if root.is_absolute() or ".." in root.parts or root.is_symlink():
            raise ValueError("无效的源码路径")
        for item in sorted(root.rglob("*")) if root.is_dir() else [root]:
            if skip.intersection(item.parts):
                continue
            if item.is_symlink():
                raise ValueError("压缩包不接受符号链接")
            if item.is_file():
                yield item
            elif not item.is_dir():
                raise ValueError("缺少源码文件")


if sys.argv[1] == "--source":
    bundle(Path(sys.argv[2]), Path(), source_files(sys.argv[3:]))
else:
    folder = Path(sys.argv[1])
    program = sys.argv[2]
    files = sorted(p for p in folder.rglob("*") if p.is_file())
    sheets = [p for p in files if p.suffix == ".svg" and p.parent in (folder, folder / "maps")]
    if len(sheets) != 56:
        raise ValueError("图谱数量不符")
    bundle(folder.parent / (program + ".maps.zip"), folder, sheets, Path(program))
    bundle(folder.parent / (program + ".zip"), folder, files, Path(program))
