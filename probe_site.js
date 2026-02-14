
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: "new",
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();

  page.on('request', request => {
    if (request.url().includes('api')) {
      console.log('API Request:', request.url(), request.method());
    }
  });

  page.on('response', async response => {
    if (response.url().includes('api') && response.request().method() === 'GET') {
        try {
            const data = await response.json();
            console.log('API Response for:', response.url());
            // Log a snippet of the data to see if it contains useful info
            console.log(JSON.stringify(data).substring(0, 500)); 
        } catch (e) {
            // Ignore non-json responses
        }
    }
  });

  await page.goto('https://condominios.minvu.cl/administradores/4574', {
    waitUntil: 'networkidle0',
  });

  await browser.close();
})();
