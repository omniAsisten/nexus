const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
    console.log('Launching browser...');
    const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    const url = 'https://condominios.minvu.cl/'; 

    console.log(`Navigating to ${url}...`);

    // Capture network responses
    const fs = require('fs');
    page.on('response', async response => {
        if (response.url().includes('condominios-api.minvu.cl/administradores')) {
            console.log('Target API found!');
            try {
                const json = await response.json();
                fs.writeFileSync('minvu_api_final.json', JSON.stringify(json, null, 2));
                console.log('API JSON saved to minvu_api_final.json');
            } catch (e) {
                console.error('Error getting JSON:', e);
            }
        }
    });

    try {
        await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
        console.log('Page loaded. Waiting for API capture...');
        await new Promise(r => setTimeout(r, 10000));

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await browser.close();
    }
})();
