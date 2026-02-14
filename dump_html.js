
const puppeteer = require('puppeteer');
const fs = require('fs');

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

  // Get the HTML
  const html = await page.content();
  
  // Save to file
  fs.writeFileSync('page_dump.html', html);
  console.log('HTML saved to page_dump.html');

  await browser.close();
})();
