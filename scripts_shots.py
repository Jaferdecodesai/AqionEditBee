import asyncio
from playwright.async_api import async_playwright
PAGES=[("generate-text-to-video","/generate/text-to-video"),("generate-image-to-video","/generate/image-to-video"),("generate-image","/generate/image"),("generate-assets","/generate/assets"),("generate-favorites","/generate/favorites"),("edit-video","/edit"),("settings","/settings")]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page(viewport={"width":1440,"height":1000},device_scale_factor=1)
        for n,u in PAGES:
            await pg.goto("http://localhost:3000"+u); await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f"screenshots/{n}.png",full_page=True)
        await b.close()
asyncio.run(main())
