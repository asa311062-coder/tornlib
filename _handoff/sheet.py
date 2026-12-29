import sys
from PIL import Image, ImageDraw
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in fs]; h = int(w * ims[0].height / ims[0].width)
o = Image.new('RGB', (cols * w, -(-len(ims) // cols) * h))
for i, im in enumerate(ims):
    im = im.resize((w, h), Image.LANCZOS); ImageDraw.Draw(im).text((6, 4), fs[i].rsplit('_', 1)[-1][:-4], fill=(255, 255, 0)); o.paste(im, (i % cols * w, i // cols * h))
o.save(out)
