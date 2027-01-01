"""The text of the shaders gives what the tested functions give: the film curve and the sky, run on a real graphics chip.

Needs Node 24 and the browser of the other tests. No build. Exit code 0 = everything works.

    python tests/online/test_shaders.py
GPU=1 uses the real graphics chip on Windows and Macs.

The unit tests read the text of a shader: a matrix written sideways, or two numbers sent in the wrong order, would pass them.
Here the same text is compiled, fed the numbers of shader_cases.ts, and the pixel it paints is compared with the function.
"""
import json
import os
import pathlib
import subprocess
import sys
from typing import Any

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
# a pixel holds 256 steps: one and a half of them is rounding, more is a different sum
CLOSE = 1.5
bad: list[str] = []

# compiles each program, paints one pixel for each case, returns what was painted
RUN = """(programs)=>{const c=document.createElement('canvas');c.width=c.height=2;
const gl=c.getContext('webgl',{antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true});if(!gl)return{error:'no WebGL'};const out=[];
for(const P of programs){
 const make=(kind,text)=>{const s=gl.createShader(kind);gl.shaderSource(s,text);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};
 let p;try{p=gl.createProgram();gl.attachShader(p,make(gl.VERTEX_SHADER,P.vertex));gl.attachShader(p,make(gl.FRAGMENT_SHADER,P.fragment));
  gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p))}
 catch(e){out.push({error:String(e.message).slice(0,400)});continue}
 gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 const got=[],px=new Uint8Array(4);
 for(const k of P.cases){
  for(const[name,v]of Object.entries(k.uniforms)){const at=gl.getUniformLocation(p,name);if(at)v.length==16?gl.uniformMatrix4fv(at,false,v):gl['uniform'+v.length+'fv'](at,v)}
  gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);got.push([px[0],px[1],px[2]])}
 out.push({got})}
const e=gl.getExtension('WEBGL_debug_renderer_info');return{out,chip:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):''}}"""


def check(name: str, ok: bool, info: str = "") -> None:
    """One line for each thing checked, as the other tests print them."""
    print("ok  " if ok else "FAIL", name, info, flush=True)
    if not ok:
        bad.append(name)


def cases() -> list[dict[str, Any]]:
    """The shaders, what to feed them and what the functions say, from shader_cases.ts."""
    made = subprocess.run(
        ["node", str(ROOT / "tests" / "online" / "shader_cases.ts")],
        capture_output=True, text=True, encoding="utf-8", cwd=ROOT, check=False,
    )
    check("the cases are written", made.returncode == 0, made.stderr[-400:])
    return json.loads(made.stdout) if made.returncode == 0 else []


def paint(programs: list[dict[str, Any]]) -> dict[str, Any]:
    """Runs the shaders in the browser and returns the pixels."""
    flags = ["--mute-audio", "--ignore-gpu-blocklist"]
    with sync_playwright() as p:
        if os.environ.get("GPU"):
            angle = "metal" if sys.platform == "darwin" else "d3d11"
            browser = p.chromium.launch(channel="chromium", args=[f"--use-angle={angle}", "--enable-gpu", "--force_high_performance_gpu", *flags])
        else:
            browser = p.chromium.launch(args=flags)
        try:
            return browser.new_page().evaluate(RUN, programs)
        finally:
            browser.close()


def compare(program: dict[str, Any], painted: dict[str, Any]) -> None:
    """Each pixel against the colour the function gives for the same numbers."""
    name = program["name"]
    if painted.get("error"):
        check(f"{name}: the shader compiles", False, painted["error"])
        return
    far = [(max(abs(a - 255 * e) for a, e in zip(got, case["expect"])), case) for got, case in zip(painted["got"], program["cases"])]
    worst, where = max(far, key=lambda f: f[0])
    check(f"{name}: {len(far)} colours, the shader paints what the function says", worst <= CLOSE,
          f"worst {worst:.2f} / 255" + ("" if worst <= CLOSE else " at " + json.dumps(where)[:300]))
    # a shader that painted one grey would not pass by luck: the colours asked for are not all alike
    asked = {tuple(round(255 * v) for v in case["expect"]) for case in program["cases"]}
    check(f"{name}: the colours differ from each other", len(asked) > len(far) * 0.6, f"{len(asked)} different")


def main() -> int:
    try:
        programs = cases()
        result = paint(programs) if programs else {"error": "no cases"}
        check("the browser draws", not result.get("error"), result.get("error") or result.get("chip", "")[:80])
        for program, painted in zip(programs, result.get("out", [])):
            compare(program, painted)
    except Exception as e:  # noqa: BLE001  whatever went wrong is a failed test, with its reason
        check("the test ran", False, repr(e)[:400])
    print("\nRESULT:", "everything works" if not bad else f"{len(bad)} problem(s): {bad}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
