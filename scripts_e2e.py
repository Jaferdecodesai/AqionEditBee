import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":1440,"height":1000})
        await pg.goto("http://localhost:3000/edit"); await pg.wait_for_timeout(1000)
        await pg.set_input_files("input[type=file]", ["/tmp/test_landscape.mp4","/tmp/test_broll.mp4"])
        await pg.wait_for_selector("text=Ready >> nth=1", timeout=60000)
        await pg.click("text=Auto-edit")
        await pg.wait_for_selector("video[controls]", timeout=300000); await pg.wait_for_timeout(1500)
        await pg.screenshot(path="screenshots/edit-video-result.png", full_page=True)
        await b.close()
asyncio.run(main())
