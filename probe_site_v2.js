
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: "new",
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();

  // Log all requests
  page.on('request', request => {
    console.log('REQ:', request.url(), request.method());
  });

  page.on('response', async response => {
    const url = response.url();
    const contentType = response.headers()['content-type'];
    
    if (contentType && contentType.includes('application/json')) {
        try {
            const data = await response.json();
            console.log('JSON RESP:', url);
            // Log a snippet, but safely
            const strData = JSON.stringify(data);
            console.log(strData.substring(0, 500)); 
        } catch (e) {
            console.log('Error parsing JSON for:', url);
        }
    }
  });

  console.log('Navigating to page...');
  await page.goto('https://condominios.minvu.cl/administradores/4574', {
    waitUntil: 'networkidle0',
    timeout: 60000 
  });
  console.log('Navigation complete.');

  await browser.close();
})();
