from pathlib import Path
import shutil
ui=Path('desktop/ui')
ui.mkdir(exist_ok=True)
for f in Path('docs').iterdir():
 if f.is_file() and f.suffix in {'.webp','.png','.js','.jpg','.svg','.css','.html','.txt','.json'} and f.name not in {'app.js','desk.js','store.js','backup.js','index.html','documents.js'}:
  shutil.copy(f,ui)
shutil.copy('desktop/local.js',ui)
