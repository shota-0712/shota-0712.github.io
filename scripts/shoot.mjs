// 作品のサイトを開いて画面を撮り直す。うまく開けなかったサイトは、前の画像を残す。
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const SITES = [
  { file: "ichibi", url: "https://i-chi-bi.com", title: "一期一美", button: "席のご予約" },
  { file: "reply", url: "https://meo.keyexpress.co.jp", title: "KeyExpress Reply", button: "無料相談", hide: ".top-strip" }, // 期間限定の料金の帯は写さない
  { file: "palcrepe", url: "https://pal-crepe.com", title: "Palcrepe", button: "Contact" },
];

// ヘッダーのボタンが最初の演出に隠れておらず、終わりのある動きがすべて止まっているか
function introFinished(label) {
  const button = [...document.querySelectorAll("a, button")].find((e) => e.textContent.trim() === label && e.getBoundingClientRect().width > 0);
  if (!button) return false;
  const { x, y, width, height } = button.getBoundingClientRect();
  if (!button.contains(document.elementFromPoint(x + width / 2, y + height / 2))) return false;
  return document.getAnimations().every((a) => a.playState !== "running" || a.effect.getComputedTiming().endTime === Infinity);
}

async function shoot(browser, { file, url, title, button, hide }) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1.25 });
  const res = await page.goto(url, { waitUntil: "load", timeout: 45_000 });
  if (!res?.ok()) throw new Error(`HTTP ${res?.status()}`);
  if (!(await page.title()).includes(title)) throw new Error(`題名が違う: ${await page.title()}`);
  if (hide) await page.addStyleTag({ content: `${hide}{display:none!important}` });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(introFinished, button, { timeout: 60_000, polling: 500 });
  await page.waitForTimeout(2_000);
  const image = await page.screenshot({ type: "jpeg", quality: 86, clip: { x: 0, y: 0, width: 1280, height: 660 } });
  if (image.length < 40_000) throw new Error(`画像が小さすぎる: ${image.length} バイト`);
  await writeFile(new URL(`../site/img/${file}.jpg`, import.meta.url), image);
}

const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
const results = await Promise.allSettled(SITES.map((site) => shoot(browser, site)));
await browser.close();

results.forEach((r, i) => console.log(SITES[i].file, r.status === "fulfilled" ? "撮り直した" : `::warning::前の画像を残す（${r.reason.message}）`));
if (results.every((r) => r.status === "rejected")) process.exit(1);
