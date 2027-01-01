"""Makes the icons of the installed app from pole.webp, the whole pole as a small planet, rendered from the game.
Run it after a change of the picture: python tools/icon/make.py"""
import pathlib
from PIL import Image,ImageDraw,ImageFilter
HERE=pathlib.Path(__file__).parent;OUT=HERE.parents[1]/'apps/client/public/app';OUT.mkdir(parents=True,exist_ok=True);pole=Image.open(HERE/'pole.webp').convert('RGB')
def small(size,zoom):
    """zoom under 1: more sky around, because Android cuts the icon to a circle or a drop."""
    s=round(1080*zoom);sky=pole.resize((1080,1080)).filter(ImageFilter.GaussianBlur(60));m=Image.new('L',(s,s),0);ImageDraw.Draw(m).ellipse((8,8,s-8,s-8),fill=255)
    sky.paste(pole.resize((s,s),Image.LANCZOS),((1080-s)//2,)*2,m.filter(ImageFilter.GaussianBlur(12)) if zoom<1 else None);return sky.resize((size,size),Image.LANCZOS)
def rounded(i):
    b=i.size[0]*4;m=Image.new('L',(b,b),0);ImageDraw.Draw(m).rounded_rectangle((0,0,b-1,b-1),b*.2,fill=255);i=i.convert('RGBA');i.putalpha(m.resize(i.size,Image.LANCZOS));return i
def save(i,n,most=256):(i.quantize(most,method=Image.Quantize.FASTOCTREE if i.mode=='RGBA' else Image.Quantize.MEDIANCUT,dither=Image.Dither.FLOYDSTEINBERG)).save(OUT/n,optimize=True);print(n,(OUT/n).stat().st_size)
save(rounded(small(192,1)),'icon-192.png');save(rounded(small(512,1)),'icon-512.png');save(small(512,.84),'maskable-512.png');save(small(180,1),'apple-180.png');save(rounded(small(48,1)),'icon-48.png')
