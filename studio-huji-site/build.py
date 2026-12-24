"""Bundle home.html and its images into one file that opens anywhere: dist/studio-huji-homepage.html"""
import base64, mimetypes, pathlib, re
here = pathlib.Path(__file__).parent
mimetypes.add_type("image/webp", ".webp")
def embed(m):
    f = here / m[1]
    return f'src="data:{mimetypes.guess_type(f.name)[0]};base64,{base64.b64encode(f.read_bytes()).decode()}"'
html = (here / "home.html").read_text().replace("{{site}}", "https://mnf.ynv.mybluehost.me")
(here / "dist").mkdir(exist_ok=True)
(here / "dist/studio-huji-homepage.html").write_text(re.sub(r'src="(images/[^"]+)"', embed, html))
