import sys, asyncio
from playwright.async_api import async_playwright
import os
OUT = os.environ.get("PREVIEW_OUT", "/tmp/controlants-preview")
# Uso: python3 tools/preview/shot.py "nombre|/household?section=compra|390|844|light"
shots = sys.argv[1:]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        for spec in shots:
            name, route, w, h, scheme = spec.split("|")
            ctx = await b.new_context(viewport={"width":int(w),"height":int(h)}, color_scheme=scheme, device_scale_factor=1)
            page = await ctx.new_page()
            errs=[]
            page.on("console", lambda m: errs.append(m.text) if m.type in ("error","warning") else None)
            page.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
            await page.goto("file://"+OUT+"/index.html#"+route)
            await page.wait_for_timeout(700)
            await page.screenshot(path=f"{OUT}/{name}.png", full_page=False)
            print(name, errs[:4])
            await ctx.close()
        await b.close()
asyncio.run(main())
