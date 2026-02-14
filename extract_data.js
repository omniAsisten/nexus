
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: "new",
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();

  console.log('Navigating...');
  await page.goto('https://condominios.minvu.cl/administradores/4574', {
    waitUntil: 'networkidle0',
    timeout: 60000
  });

  const text = await page.evaluate(() => document.body.innerText);
  
  console.log('\n--- Text Content (First 1000 chars) ---');
  console.log(text.substring(0, 1000));

  // Find email
  const emails = await page.evaluate(() => {
    const emailRegex = /[\w.-]+@[\w.-]+\.\w+/g;
    return document.body.innerText.match(emailRegex) || [];
  });
  console.log('\n--- Emails Found ---');
  console.log(emails);

  // Find structure around email
  const emailContext = await page.evaluate(() => {
    const emailRegex = /[\w.-]+@[\w.-]+\.\w+/;
    const elements = Array.from(document.querySelectorAll('*'));
    const found = elements.find(el => emailRegex.test(el.innerText) && el.children.length === 0);
    return found ? {
        tagName: found.tagName,
        className: found.className,
        text: found.innerText,
        parentClass: found.parentElement?.className
    } : null;
  });
  console.log('\n--- Email Context ---');
  console.log(emailContext);

  await browser.close();
})();
